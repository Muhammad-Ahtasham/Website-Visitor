import csv
import io
import os
import smtplib
from datetime import date, datetime, time, timezone
from email.message import EmailMessage
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field

from app.core.database import db
from app.core.logging import get_logger
from app.core.security import require_permissions
from prisma import Json

logger = get_logger(__name__)
router = APIRouter(tags=["Exports"])

EXPORT_TYPE_PIXEL_HITS = "pixel_hits"


class PixelHitsExportBody(BaseModel):
    pixelId: str | None = None
    clientId: str | None = None
    dateFrom: str | None = None
    dateTo: str | None = None
    exportHistoryId: str | None = Field(default=None, description="Re-run export from history row")
    delivery: str | None = Field(default=None, description="download|email (optional)")
    emailTo: str | None = Field(default=None, description="Required when delivery=email")


def _attachment_content_disposition(filename: str) -> str:
    escaped = filename.replace("\\", "\\\\").replace('"', '\\"')
    encoded = quote(filename, safe="")
    return f'attachment; filename="{escaped}"; filename*=UTF-8\'\'{encoded}'


def _day_start_utc(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def _day_end_utc(d: date) -> datetime:
    return datetime.combine(d, time(23, 59, 59, 999999), tzinfo=timezone.utc)


def _parse_date_range_bounds(
    date_from: str | None,
    date_to: str | None,
) -> tuple[datetime | None, datetime | None]:
    """Map YYYY-MM-DD (or ISO) strings to inclusive UTC day range for createdAt filter."""
    start: datetime | None = None
    end: datetime | None = None
    if date_from and date_from.strip():
        s = date_from.strip()
        if len(s) <= 10:
            d = date.fromisoformat(s[:10])
            start = _day_start_utc(d)
        else:
            start = datetime.fromisoformat(s.replace("Z", "+00:00"))
    if date_to and date_to.strip():
        s = date_to.strip()
        if len(s) <= 10:
            d = date.fromisoformat(s[:10])
            end = _day_end_utc(d)
        else:
            end = datetime.fromisoformat(s.replace("Z", "+00:00"))
    return start, end


def _normalize_id(v: str | None) -> str | None:
    if v is None:
        return None
    t = v.strip()
    return t if t else None


def _filters_for_history(
    pixel_id: str | None,
    client_id: str | None,
    date_from: str | None,
    date_to: str | None,
    *,
    delivery: str | None = None,
    email_to: str | None = None,
) -> object | None:
    d: dict = {}
    if pixel_id:
        d["pixelId"] = pixel_id
    if client_id:
        d["clientId"] = client_id
    if date_from and date_from.strip():
        d["dateFrom"] = date_from.strip()[:10]
    if date_to and date_to.strip():
        d["dateTo"] = date_to.strip()[:10]
    if delivery:
        d["delivery"] = delivery
    if email_to:
        d["emailTo"] = email_to
    if not d:
        return None
    return Json(d)


async def _load_params_from_history(
    agency_id: str,
    export_history_id: str,
) -> tuple[str | None, str | None, str | None, str | None]:
    row = await db.exporthistory.find_first(
        where={"id": export_history_id, "agencyId": agency_id},
    )
    if not row:
        raise HTTPException(status_code=404, detail="Export not found")
    raw = row.filters
    f: dict = raw if isinstance(raw, dict) else {}
    pixel_id = _normalize_id(f.get("pixelId"))
    client_id = _normalize_id(f.get("clientId"))
    date_from = f.get("dateFrom") or _iso_date_only(f.get("from"))
    date_to = f.get("dateTo") or _iso_date_only(f.get("to"))
    return pixel_id, client_id, date_from, date_to


def _iso_date_only(v: object | None) -> str | None:
    if v is None:
        return None
    if isinstance(v, str) and v:
        return v[:10] if len(v) >= 10 else v
    return None


def _history_row_to_api(r: object, agency_id: str) -> dict:
    f_raw = getattr(r, "filters", None)
    f: dict = f_raw if isinstance(f_raw, dict) else {}
    date_from = f.get("dateFrom") or _iso_date_only(f.get("from")) or ""
    date_to = f.get("dateTo") or _iso_date_only(f.get("to")) or ""
    exp_type = getattr(r, "exportType", "") or "pixel_hits"
    ui_type = "b2b" if exp_type == "b2b" else "b2c"
    delivery = f.get("delivery") or "download"
    if delivery not in ("download", "email"):
        delivery = "download"
    created_at = getattr(r, "createdAt", None)
    created_iso = created_at.isoformat() if created_at is not None else ""
    return {
        "id": getattr(r, "id", ""),
        "agencyId": agency_id,
        "pixelId": f.get("pixelId"),
        "clientId": f.get("clientId"),
        "type": ui_type,
        "status": "completed",
        "delivery": delivery,
        "recordCount": getattr(r, "rowCount", None),
        "fileUrl": None,
        "emailSentTo": f.get("emailTo") if delivery == "email" else None,
        "dateFrom": date_from,
        "dateTo": date_to,
        "createdAt": created_iso,
        "completedAt": created_iso,
    }


def _smtp_settings() -> tuple[str | None, int, str | None, str | None, str | None]:
    host = os.getenv("SMTP_HOST", "").strip() or None
    port_raw = os.getenv("SMTP_PORT", "").strip()
    try:
        port = int(port_raw) if port_raw else 587
    except Exception:
        port = 587
    user = os.getenv("SMTP_USER", "").strip() or None
    password = os.getenv("SMTP_PASS", "").strip() or None
    from_addr = os.getenv("SMTP_FROM", "").strip() or user
    return host, port, user, password, from_addr


def _send_csv_email(
    *,
    to_addr: str,
    subject: str,
    body_text: str,
    filename: str,
    csv_text: str,
    from_name: str = "Pulsr Platform",
) -> None:
    host, port, user, password, from_addr = _smtp_settings()
    if not host or not from_addr:
        raise HTTPException(
            status_code=501,
            detail="Email export is not configured. Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM.",
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    # Show a friendly display name in the inbox while preserving the real sender address.
    msg["From"] = f'{from_name} <{from_addr}>'
    msg["To"] = to_addr
    msg.set_content(body_text)
    msg.add_attachment(
        csv_text.encode("utf-8"),
        maintype="text",
        subtype="csv",
        filename=filename,
    )

    with smtplib.SMTP(host, port, timeout=20) as smtp:
        smtp.ehlo()
        if user and password:
            try:
                smtp.starttls()
                smtp.ehlo()
            except Exception:
                # Some local SMTP servers don't support STARTTLS; proceed without it.
                pass
            smtp.login(user, password)
        smtp.send_message(msg)


async def _build_pixel_hits_csv(
    pixel_id: str | None,
    client_id: str | None,
    range_start: datetime | None,
    range_end: datetime | None,
) -> tuple[str, int]:
    where: dict = {}
    if pixel_id:
        where["pixelId"] = pixel_id
    if client_id:
        where["pixel"] = {"is": {"clientId": client_id}}
    if range_start or range_end:
        where["createdAt"] = {}
        if range_start:
            where["createdAt"]["gte"] = range_start
        if range_end:
            where["createdAt"]["lte"] = range_end

    hits = await db.pixelhit.find_many(
        where=where if where else None,
        include={"pixel": True, "enrichedData": True},
        order={"createdAt": "desc"},
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "pixelId",
            "pixelName",
            "pageUrl",
            "ipAddress",
            "userAgent",
            "referrer",
            "fpHash",
            "createdAt",
            "isIdentified",
            "firstName",
            "middleName",
            "lastName",
            "gender",
            "birthDate",
            "linkedinUrl",
            "personalEmail",
            "workEmail",
            "jobTitle",
            "companyName",
            "companyWebsite",
            "companyIndustry",
            "ipCountry",
            "ipRegion",
            "ipLocality",
            "ipPostalCode",
            "country",
            "region",
            "locality",
            "postalCode",
        ]
    )
    for h in hits:
        enriched = getattr(h, "enrichedData", None)
        writer.writerow([
            h.id,
            h.pixelId,
            getattr(h.pixel, "name", "") if h.pixel else "",
            h.pageUrl,
            h.ipAddress or "",
            h.userAgent or "",
            h.referrer or "",
            h.fpHash or "",
            h.createdAt.isoformat(),
            "true" if enriched is not None else "false",
            getattr(enriched, "firstName", "") if enriched else "",
            getattr(enriched, "middleName", "") if enriched else "",
            getattr(enriched, "lastName", "") if enriched else "",
            getattr(enriched, "gender", "") if enriched else "",
            getattr(enriched, "birthDate", "") if enriched else "",
            getattr(enriched, "linkedinUrl", "") if enriched else "",
            getattr(enriched, "personalEmail", "") if enriched else "",
            getattr(enriched, "workEmail", "") if enriched else "",
            getattr(enriched, "jobTitle", "") if enriched else "",
            getattr(enriched, "companyName", "") if enriched else "",
            getattr(enriched, "companyWebsite", "") if enriched else "",
            getattr(enriched, "companyIndustry", "") if enriched else "",
            getattr(enriched, "ipCountry", "") if enriched else "",
            getattr(enriched, "ipRegion", "") if enriched else "",
            getattr(enriched, "ipLocality", "") if enriched else "",
            getattr(enriched, "ipPostalCode", "") if enriched else "",
            getattr(enriched, "country", "") if enriched else "",
            getattr(enriched, "region", "") if enriched else "",
            getattr(enriched, "locality", "") if enriched else "",
            getattr(enriched, "postalCode", "") if enriched else "",
        ])
    output.seek(0)
    return output.getvalue(), len(hits)


@router.get(
    "/agencies/{agency_id}/exports/history",
    dependencies=[Depends(require_permissions("exports:view"))],
)
async def list_export_history(
    agency_id: str,
    limit: int = Query(default=50, ge=1, le=200),
) -> dict:
    rows = await db.exporthistory.find_many(
        where={"agencyId": agency_id},
        order={"createdAt": "desc"},
        take=limit,
    )
    return {
        "items": [
            {
                "id": r.id,
                "exportType": r.exportType,
                "filters": r.filters,
                "filename": r.filename,
                "rowCount": r.rowCount,
                "createdAt": r.createdAt.isoformat(),
            }
            for r in rows
        ],
    }


@router.get(
    "/agencies/{agency_id}/exports",
    dependencies=[Depends(require_permissions("exports:view"))],
)
async def list_exports(agency_id: str, limit: int = Query(default=50, ge=1, le=200)) -> dict:
    """JSON list for the app UI (not a CSV download)."""
    rows = await db.exporthistory.find_many(
        where={"agencyId": agency_id},
        order={"createdAt": "desc"},
        take=limit,
    )
    data = [_history_row_to_api(r, agency_id) for r in rows]
    return {
        "success": True,
        "statusCode": 200,
        "message": "OK",
        "data": data,
        "error": None,
    }


@router.get(
    "/agencies/{agency_id}/exports/pixel-hits",
    dependencies=[Depends(require_permissions("exports:view"))],
)
async def export_pixel_hits_get(
    agency_id: str,
    pixelId: str | None = Query(default=None),
    clientId: str | None = Query(default=None),
    dateFrom: str | None = Query(default=None),
    dateTo: str | None = Query(default=None),
    exportHistoryId: str | None = Query(default=None),
) -> Response:
    return await _export_pixel_hits_response(
        agency_id,
        pixel_id=_normalize_id(pixelId),
        client_id=_normalize_id(clientId),
        date_from=dateFrom,
        date_to=dateTo,
        export_history_id=_normalize_id(exportHistoryId),
    )


@router.post(
    "/agencies/{agency_id}/exports/pixel-hits",
    dependencies=[Depends(require_permissions("exports:view"))],
)
async def export_pixel_hits_post(agency_id: str, body: PixelHitsExportBody) -> Response:
    return await _export_pixel_hits_response(
        agency_id,
        pixel_id=_normalize_id(body.pixelId),
        client_id=_normalize_id(body.clientId),
        date_from=body.dateFrom,
        date_to=body.dateTo,
        export_history_id=_normalize_id(body.exportHistoryId),
    )


@router.post(
    "/agencies/{agency_id}/exports/pixel-hits/email",
    dependencies=[Depends(require_permissions("exports:view"))],
)
async def export_pixel_hits_email(agency_id: str, body: PixelHitsExportBody) -> dict:
    pixel_id = _normalize_id(body.pixelId)
    client_id = _normalize_id(body.clientId)
    export_history_id = _normalize_id(body.exportHistoryId)
    email_to = (body.emailTo or "").strip()

    if export_history_id:
        pixel_id, client_id, date_from, date_to = await _load_params_from_history(
            agency_id, export_history_id
        )
    else:
        date_from, date_to = body.dateFrom, body.dateTo

    if not email_to:
        raise HTTPException(status_code=422, detail="emailTo is required for email delivery")

    range_start, range_end = _parse_date_range_bounds(date_from, date_to)
    csv_body, row_count = await _build_pixel_hits_csv(pixel_id, client_id, range_start, range_end)
    filename = f"pixel-hits-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}.csv"

    subject = "Your export is here"
    details = [
        "Hi,",
        "",
        "Your Pulsr export is ready. The CSV file is attached to this email.",
        "",
        f"- Records: {row_count}",
        f"- Filename: {filename}",
        f"- Agency: {agency_id}",
    ]
    if pixel_id:
        details.append(f"- Pixel ID: {pixel_id}")
    if client_id:
        details.append(f"- Client ID: {client_id}")
    if date_from or date_to:
        details.append(f"- Date range: {(date_from or '—')} → {(date_to or '—')}")
    details += [
        "",
        "If you didn’t request this export, you can safely ignore this message.",
        "",
        "— Pulsr Platform",
    ]

    _send_csv_email(
        to_addr=email_to,
        subject=subject,
        body_text="\n".join(details),
        filename=filename,
        csv_text=csv_body,
        from_name="Pulsr Platform",
    )

    try:
        await db.exporthistory.create(
            data={
                "agencyId": agency_id,
                "exportType": EXPORT_TYPE_PIXEL_HITS,
                "filters": _filters_for_history(
                    pixel_id,
                    client_id,
                    date_from,
                    date_to,
                    delivery="email",
                    email_to=email_to,
                ),
                "filename": filename,
                "rowCount": row_count,
            },
        )
    except Exception:
        logger.exception("export_history_write_failed", agency_id=agency_id)

    return {
        "success": True,
        "statusCode": 200,
        "message": "Export emailed successfully",
        "data": {"rowCount": row_count, "filename": filename, "emailTo": email_to},
        "error": None,
    }


async def _export_pixel_hits_response(
    agency_id: str,
    *,
    pixel_id: str | None,
    client_id: str | None,
    date_from: str | None,
    date_to: str | None,
    export_history_id: str | None,
) -> Response:
    is_redownload = bool(export_history_id)
    if export_history_id:
        pixel_id, client_id, date_from, date_to = await _load_params_from_history(
            agency_id, export_history_id
        )

    range_start, range_end = _parse_date_range_bounds(date_from, date_to)
    csv_body, row_count = await _build_pixel_hits_csv(pixel_id, client_id, range_start, range_end)
    filename = f"pixel-hits-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}.csv"

    if not is_redownload:
        try:
            await db.exporthistory.create(
                data={
                    "agencyId": agency_id,
                    "exportType": EXPORT_TYPE_PIXEL_HITS,
                    "filters": _filters_for_history(pixel_id, client_id, date_from, date_to, delivery="download"),
                    "filename": filename,
                    "rowCount": row_count,
                },
            )
        except Exception:
            logger.exception("export_history_write_failed", agency_id=agency_id)

    payload = csv_body.encode("utf-8")
    return Response(
        content=payload,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": _attachment_content_disposition(filename),
            "X-Export-Filename": filename,
            "Cache-Control": "no-store",
        },
    )
