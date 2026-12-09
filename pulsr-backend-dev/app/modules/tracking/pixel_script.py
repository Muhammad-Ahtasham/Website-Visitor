_PIXEL_SCRIPT_TEMPLATE = """(function () {{
  var _currentFp = '';
  var _consent = {{ analytics: false, enrichment: false }};
  var _consentGateActive = false;
  var _consentRoot = null;
  var _gateBlockTypes = ['click', 'mousedown', 'touchstart', 'keydown', 'submit', 'pointerdown'];

  function _attachGateBlockers() {{
    for (var i = 0; i < _gateBlockTypes.length; i++) {{
      document.addEventListener(_gateBlockTypes[i], _blockWhileGate, true);
    }}
  }}

  function _detachGateBlockers() {{
    for (var i = 0; i < _gateBlockTypes.length; i++) {{
      document.removeEventListener(_gateBlockTypes[i], _blockWhileGate, true);
    }}
  }}

  function _canvasSnippet() {{
    try {{
      var c = document.createElement('canvas');
      var ctx = c.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('Pulsr\u2022fp', 2, 2);
      return c.toDataURL().slice(-50);
    }} catch (e) {{ return ''; }}
  }}

  function _fnv1a(str) {{
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {{
      h ^= str.charCodeAt(i);
      h = (h * 0x01000193) >>> 0;
    }}
    return 'fp_' + h.toString(16);
  }}

  function _safeBool(v) {{
    return v === true;
  }}

  function _readConsent() {{
    var dnt = (navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack || '').toString();
    if (dnt === '1' || dnt.toLowerCase() === 'yes') {{
      return {{ analytics: false, enrichment: false }};
    }}

    try {{
      if (window.__pulsrConsent && typeof window.__pulsrConsent === 'object') {{
        return {{
          analytics: _safeBool(window.__pulsrConsent.analytics),
          enrichment: _safeBool(window.__pulsrConsent.enrichment)
        }};
      }}
    }} catch (e) {{}}

    try {{
      var raw = localStorage.getItem('pulsr_consent');
      if (raw) {{
        var parsed = JSON.parse(raw);
        return {{
          analytics: _safeBool(parsed.analytics),
          enrichment: _safeBool(parsed.enrichment)
        }};
      }}
    }} catch (e) {{}}

    return {{ analytics: false, enrichment: false }};
  }}

  function _shouldShowConsentModal() {{
    var dnt = (navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack || '').toString();
    if (dnt === '1' || dnt.toLowerCase() === 'yes') return false;
    try {{
      if (window.__pulsrConsent && typeof window.__pulsrConsent === 'object') return false;
    }} catch (e) {{}}
    try {{
      return localStorage.getItem('pulsr_consent') === null;
    }} catch (e) {{
      return true;
    }}
  }}

  function _saveConsent(analytics, enrichment) {{
    var o = {{ analytics: !!analytics, enrichment: !!enrichment }};
    try {{
      localStorage.setItem('pulsr_consent', JSON.stringify(o));
    }} catch (e) {{}}
    try {{
      window.__pulsrConsent = o;
    }} catch (e) {{}}
  }}

  function _removeConsentUI() {{
    _consentGateActive = false;
    _detachGateBlockers();
    try {{
      document.documentElement.style.overflow = '';
      if (document.body) document.body.style.overflow = '';
    }} catch (e) {{}}
    if (_consentRoot && _consentRoot.parentNode) {{
      _consentRoot.parentNode.removeChild(_consentRoot);
    }}
    _consentRoot = null;
  }}

  function _showConsentModal(done) {{
    _consentGateActive = true;
    _attachGateBlockers();

    function mount() {{
      try {{
        document.documentElement.style.overflow = 'hidden';
        if (document.body) document.body.style.overflow = 'hidden';
      }} catch (e) {{}}

    var z = '2147483647';
    var root = document.createElement('div');
    root.id = 'pulsr-consent-root';
    root.setAttribute('role', 'presentation');
    root.style.cssText = 'position:fixed;inset:0;z-index:' + z + ';pointer-events:auto;';

    var backdrop = document.createElement('div');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.style.cssText = 'position:absolute;inset:0;background:rgba(15,23,42,0.55);';

    var panel = document.createElement('div');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'pulsr-consent-title');
    panel.style.cssText = [
      'position:fixed','z-index:' + z,
      'width:420px','max-width:calc(100vw - 32px)','min-width:320px',
      'bottom:24px','right:24px','left:auto','top:auto',
      'background:#fff','color:#0f172a','border-radius:12px',
      'box-shadow:0 25px 50px -12px rgba(0,0,0,0.35)',
      'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
      'font-size:14px','line-height:1.5','padding:20px 20px 16px',
      'pointer-events:auto'
    ].join(';');

    var title = document.createElement('h2');
    title.id = 'pulsr-consent-title';
    title.textContent = 'Analytics & enrichment';
    title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:600';

    var p = document.createElement('p');
    p.textContent = 'This site uses analytics and optional form enrichment services. Choose whether to allow them. You can change this later by clearing site data for this domain.';
    p.style.cssText = 'margin:0 0 16px;color:#334155';

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end';

    function finish(accept) {{
      _saveConsent(accept, accept);
      _removeConsentUI();
      if (typeof done === 'function') done();
    }}

    var btnReject = document.createElement('button');
    btnReject.type = 'button';
    btnReject.textContent = 'Reject';
    btnReject.style.cssText = [
      'cursor:pointer','border:1px solid #cbd5e1','background:#fff','color:#0f172a',
      'border-radius:8px','padding:10px 16px','font-size:14px','font-weight:500'
    ].join(';');

    var btnAccept = document.createElement('button');
    btnAccept.type = 'button';
    btnAccept.textContent = 'Accept';
    btnAccept.style.cssText = [
      'cursor:pointer','border:none','background:#0f172a','color:#fff',
      'border-radius:8px','padding:10px 16px','font-size:14px','font-weight:600'
    ].join(';');

    btnReject.addEventListener('click', function () {{ finish(false); }});
    btnAccept.addEventListener('click', function () {{ finish(true); }});

    row.appendChild(btnReject);
    row.appendChild(btnAccept);
    panel.appendChild(title);
    panel.appendChild(p);
    panel.appendChild(row);
    root.appendChild(backdrop);
    root.appendChild(panel);

    var parent = document.body || document.documentElement;
    parent.appendChild(root);
    _consentRoot = root;

    try {{ btnAccept.focus(); }} catch (e) {{}}
    }}

    if (document.body) {{
      mount();
    }} else {{
      document.addEventListener('DOMContentLoaded', mount);
    }}
  }}

  function _blockWhileGate(e) {{
    if (!_consentGateActive) return;
    var t = e.target;
    if (_consentRoot && t && _consentRoot.contains(t)) return;
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
  }}

  function _scheduleFire() {{
    function go() {{ _fire(); }}
    if (document.readyState === 'loading') {{
      document.addEventListener('DOMContentLoaded', go);
    }} else {{
      go();
    }}
  }}

  function _fire() {{
    _consent = _readConsent();
    if (!_consent.analytics) return;

    var raw = [
      navigator.userAgent || '',
      navigator.language || '',
      (screen.width || 0) + 'x' + (screen.height || 0),
      new Date().getTimezoneOffset(),
      navigator.platform || '',
      _canvasSnippet()
    ].join('|');

    _currentFp = _fnv1a(raw);

    var payload = {{
      fp: _currentFp,
      pageUrl: window.location.href,
      referrer: document.referrer || null,
      consentAnalytics: true
    }};

    try {{
      fetch('{ingest_url}', {{
        method: 'POST',
        mode: 'no-cors',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify(payload),
        keepalive: true
      }});
    }} catch (e) {{}}
  }}

  // ── Form capture ────────────────────────────────────────────────────────────

  var _SKIP_TYPES = {{
    password: 1, hidden: 1, submit: 1, button: 1,
    checkbox: 1, radio: 1, file: 1, image: 1, reset: 1
  }};

  function _labelText(el) {{
    if (!el.id) return '';
    var lbl = document.querySelector('label[for="' + el.id + '"]');
    return lbl ? lbl.textContent.toLowerCase().trim() : '';
  }}

  function _normalizeToken(s) {{
    return (s || '')
      .toLowerCase()
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }}

  function _classifyField(el) {{
    var type = (el.type || 'text').toLowerCase();
    if (_SKIP_TYPES[type]) return null;

    var hay = _normalizeToken([
      type,
      (el.name        || '').toLowerCase(),
      (el.id          || '').toLowerCase(),
      (el.placeholder || '').toLowerCase(),
      (el.autocomplete|| '').toLowerCase(),
      (el.getAttribute('aria-label') || '').toLowerCase(),
      (el.getAttribute('data-name') || '').toLowerCase(),
      (el.className || '').toLowerCase(),
      _labelText(el)
    ].join(' '));

    // Email
    if (type === 'email' || /\b(e ?mail|your email|email address)\b/.test(hay)) return 'email';

    // Phone
    if (type === 'tel' || /\b(phone|mobile|cell|tel|telephone|contact number)\b/.test(hay)) return 'phone';

    // Name variants (specific → general so first/last win over bare "name")
    if (/\b(first name|firstname|fname|given name|givenname)\b/.test(hay)) return 'first_name';
    if (/\b(last name|lastname|lname|surname|family name|familyname)\b/.test(hay)) return 'last_name';
    if (/\b(middle name|middlename|mname)\b/.test(hay)) return 'middle_name';
    if (/\b(full name|your name|contact name|name)\b/.test(hay)) return 'name';

    // Street address
    if (/\b(street address|address 1|addr 1|address line 1|address|addr|street)\b/.test(hay)) return 'street_address';

    // Location (generic location/coordinates fields)
    if (/\b(location|gps|coordinates|place)\b/.test(hay)) return 'location';

    // Locality (city / town)
    if (/\b(locality|city|town)\b/.test(hay)) return 'locality';

    // Region (state / province)
    if (/\b(region|state|province)\b/.test(hay)) return 'region';

    // Postal code
    if (/\b(zip|zip code|postal|postcode|pin code|postal code)\b/.test(hay)) return 'postal_code';

    // Country
    if (/\bcountry\b/.test(hay)) return 'country';

    // Birth date
    if (/\b(dob|birth date|date of birth|birthday|born)\b/.test(hay)) return 'birth_date';

    // Company / employer
    if (/\b(company|organization|organisation|employer|business|job company)\b/.test(hay)) return 'company';

    // School / institution
    if (/\b(school|university|college|institution|alma mater|education)\b/.test(hay)) return 'school';

    // LinkedIn URL (lid)
    if (/\b(linkedin|linkedin url|linkedin profile)\b/.test(hay)) return 'lid';

    return null;
  }}

  function _captureForm(form) {{
    _consent = _readConsent();
    if (!_consent.enrichment) return;

    var fields = {{}};
    var els = form.querySelectorAll('input, select, textarea');
    for (var i = 0; i < els.length; i++) {{
      var el = els[i];
      var val = (el.value || '').trim();
      if (!val) continue;
      var key = _classifyField(el);
      if (key && !fields[key]) {{
        fields[key] = val;
      }}
    }}

    if (!Object.keys(fields).length) return;

    var payload = {{
      fp: _currentFp,
      pageUrl: window.location.href,
      referrer: document.referrer || null,
      consentEnrichment: true,
      fields: fields
    }};

    try {{
      fetch('{form_url}', {{
        method: 'POST',
        mode: 'no-cors',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify(payload),
        keepalive: true
      }});
    }} catch (e) {{}}
  }}

  // Capture on submit (fires before the page navigates away)
  document.addEventListener('submit', function (e) {{
    if (_consentGateActive) {{
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      return;
    }}
    if (e.target && e.target.tagName === 'FORM') {{
      _captureForm(e.target);
    }}
  }}, true);

  // ── Boot ────────────────────────────────────────────────────────────────────
  if (_shouldShowConsentModal()) {{
    _showConsentModal(function () {{
      _scheduleFire();
    }});
  }} else {{
    _scheduleFire();
  }}
}})();
"""


def render_pixel_script(pixel_id: str, api_public_root: str) -> str:
    """Return the JS tracking snippet with the ingest and form-capture URLs baked in."""
    base = api_public_root.rstrip("/")
    ingest_url = f"{base}/ingest/{pixel_id}"
    form_url = f"{base}/form"
    return _PIXEL_SCRIPT_TEMPLATE.format(ingest_url=ingest_url, form_url=form_url)
