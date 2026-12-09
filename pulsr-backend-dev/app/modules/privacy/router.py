from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field

from app.core.database import db
from app.core.response import ok
from app.core.security import require_permissions
from app.utils.ip import extract_ip

router = APIRouter(prefix="/privacy", tags=["Privacy"])


class SubjectLookupRequest(BaseModel):
    ipAddress: str | None = Field(default=None, min_length=3, max_length=128)
    email: str | None = Field(default=None, min_length=3, max_length=255)


class PublicDeleteRequestCreate(BaseModel):
    email: str | None = Field(default=None, min_length=3, max_length=255)
    ipAddress: str | None = Field(default=None, min_length=3, max_length=128)


def _normalized_email(email: str | None) -> str | None:
    if not email:
        return None
    return email.strip().lower()


async def _erase_subject_data(ip_address: str | None, email: str | None) -> tuple[int, int]:
    ip = ip_address.strip() if ip_address else None
    normalized_email = _normalized_email(email)

    enrichment_rows = []
    seen_enrichment_ids: set[str] = set()
    if ip:
        row = await db.enrichmentresults.find_unique(where={"ipAddress": ip})
        if row:
            enrichment_rows.append(row)
            seen_enrichment_ids.add(row.id)
    if normalized_email:
        email_rows = await db.enrichmentresults.find_many(
            where={"OR": [{"personalEmail": normalized_email}, {"workEmail": normalized_email}]}
        )
        for row in email_rows:
            if row.id in seen_enrichment_ids:
                continue
            enrichment_rows.append(row)
            seen_enrichment_ids.add(row.id)

    enrichment_ids = [row.id for row in enrichment_rows]
    hit_clauses: list[dict] = []
    if ip:
        hit_clauses.append({"ipAddress": ip})
    if enrichment_ids:
        hit_clauses.append({"enrichmentId": {"in": enrichment_ids}})

    deleted_hits = 0
    if hit_clauses:
        deleted_hits = await db.pixelhit.delete_many(where={"OR": hit_clauses})

    deleted_enrichment = 0
    if enrichment_ids:
        deleted_enrichment = await db.enrichmentresults.delete_many(where={"id": {"in": enrichment_ids}})

    return deleted_hits, deleted_enrichment


@router.post("/subject/access", dependencies=[Depends(require_permissions("rbac:manage"))])
async def subject_access(body: SubjectLookupRequest) -> dict:
    ip = body.ipAddress.strip() if body.ipAddress else None
    email = _normalized_email(body.email)

    enrichment_rows = []
    seen_enrichment_ids: set[str] = set()
    if ip:
        row = await db.enrichmentresults.find_unique(where={"ipAddress": ip})
        if row:
            enrichment_rows.append(row)
            seen_enrichment_ids.add(row.id)
    if email:
        email_rows = await db.enrichmentresults.find_many(
            where={"OR": [{"personalEmail": email}, {"workEmail": email}]}
        )
        for row in email_rows:
            if row.id in seen_enrichment_ids:
                continue
            enrichment_rows.append(row)
            seen_enrichment_ids.add(row.id)

    enrichment_ids = [row.id for row in enrichment_rows]
    where_clauses: list[dict] = []
    if ip:
        where_clauses.append({"ipAddress": ip})
    if enrichment_ids:
        where_clauses.append({"enrichmentId": {"in": enrichment_ids}})

    hits_where = {"OR": where_clauses} if where_clauses else {"id": "__no_match__"}
    hit_count = await db.pixelhit.count(where=hits_where)
    latest_hits = await db.pixelhit.find_many(where=hits_where, take=50, order={"createdAt": "desc"})

    return ok(
        {
            "match": {
                "ipAddressProvided": bool(ip),
                "emailProvided": bool(email),
            },
            "summary": {
                "hitCount": hit_count,
                "enrichmentRecordCount": len(enrichment_rows),
            },
            "hits": [
                {
                    "id": h.id,
                    "pixelId": h.pixelId,
                    "ipAddress": h.ipAddress,
                    "pageUrl": h.pageUrl,
                    "createdAt": h.createdAt.isoformat(),
                }
                for h in latest_hits
            ],
            "enrichment": [
                {
                    "id": row.id,
                    "ipAddress": row.ipAddress,
                    "firstName": row.firstName,
                    "lastName": row.lastName,
                    "personalEmail": row.personalEmail,
                    "workEmail": row.workEmail,
                    "companyName": row.companyName,
                    "createdAt": row.createdAt.isoformat(),
                }
                for row in enrichment_rows
            ],
        },
        message="Subject access report generated",
        status_code=200,
    )


@router.post("/subject/erase", dependencies=[Depends(require_permissions("rbac:manage"))])
async def subject_erase(body: SubjectLookupRequest) -> dict:
    deleted_hits, deleted_enrichment = await _erase_subject_data(
        ip_address=body.ipAddress,
        email=body.email,
    )

    return ok(
        {
            "deletedHits": deleted_hits,
            "deletedEnrichmentRecords": deleted_enrichment,
        },
        message="Subject erase completed",
        status_code=200,
    )


@router.post("/public/delete-request")
async def create_public_delete_request(body: PublicDeleteRequestCreate, request: Request) -> dict:
    ip = body.ipAddress.strip() if body.ipAddress else extract_ip(request)
    email = _normalized_email(body.email)
    if not ip and not email:
        return ok(
            {"accepted": False},
            message="Missing identifier. Provide email or a valid requester IP.",
            status_code=200,
        )

    row = await db.privacydeleterequest.create(
        data={
            "email": email,
            "ipAddress": ip,
            "status": "pending",
        }
    )
    return ok(
        {"requestId": row.id, "status": row.status},
        message="Delete request submitted successfully",
        status_code=201,
    )


@router.get("/delete-requests", dependencies=[Depends(require_permissions("rbac:manage"))])
async def list_delete_requests(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
) -> dict:
    skip = (page - 1) * limit
    total, rows = await db.privacydeleterequest.count(where={"status": "pending"}), await db.privacydeleterequest.find_many(
        where={"status": "pending"},
        order={"createdAt": "desc"},
        skip=skip,
        take=limit,
    )
    pages = (total + limit - 1) // limit if total > 0 else 1
    return ok(
        {
            "items": [
                {
                    "id": row.id,
                    "email": row.email,
                    "ipAddress": row.ipAddress,
                    "status": row.status,
                    "createdAt": row.createdAt.isoformat(),
                }
                for row in rows
            ],
            "total": total,
            "page": page,
            "limit": limit,
            "pages": pages,
        },
        message="Delete requests fetched successfully",
        status_code=200,
    )


@router.post("/delete-requests/{request_id}/accept", dependencies=[Depends(require_permissions("rbac:manage"))])
async def accept_delete_request(request_id: str) -> dict:
    row = await db.privacydeleterequest.find_unique(where={"id": request_id})
    if row is None:
        return ok({"accepted": False}, message="Request not found", status_code=404)
    if row.status == "accepted":
        return ok({"accepted": True}, message="Request already accepted", status_code=200)

    deleted_hits, deleted_enrichment = await _erase_subject_data(
        ip_address=row.ipAddress,
        email=row.email,
    )
    await db.privacydeleterequest.update(
        where={"id": row.id},
        data={"status": "accepted", "acceptedAt": datetime.now(tz=timezone.utc)},
    )
    return ok(
        {
            "accepted": True,
            "deletedHits": deleted_hits,
            "deletedEnrichmentRecords": deleted_enrichment,
        },
        message="Delete request accepted and data removed",
        status_code=200,
    )


@router.post("/retention/purge", dependencies=[Depends(require_permissions("rbac:manage"))])
async def run_retention_purge(request: Request) -> dict:
    await request.app.state.arq_pool.enqueue_job("gdpr_retention_purge_task")
    return ok(
        {"queued": True},
        message="Retention purge job queued",
        status_code=202,
    )
