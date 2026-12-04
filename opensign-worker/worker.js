// Cloudflare Worker: receives a finished agreement PDF from the generator page and
// sends it out for signature through the OpenSign API. The API token never reaches
// the browser.
//
// Secrets / vars (set with `wrangler secret put NAME` or in the Cloudflare dashboard):
//   OPENSIGN_API_TOKEN  (secret)  API token from OpenSign → Settings → API Token
//   ACCESS_CODE         (secret)  passcode you give your friends
//   ALLOWED_ORIGINS     (var)     comma-separated, e.g. "https://thomasbrownworks.com,https://www.thomasbrownworks.com"
//   OPENSIGN_BASE_URL   (var)     sandbox while testing, production when live (see wrangler.toml)

const MAX_PDF_BYTES = 8 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Access-Code',
          'Access-Control-Max-Age': '86400' }
      : {};
    const reply = (status, obj) => new Response(JSON.stringify(obj), {
      status, headers: { 'Content-Type': 'application/json', ...cors } });

    if (request.method === 'OPTIONS') return new Response(null, { status: allowed.includes(origin) ? 204 : 403, headers: cors });
    if (request.method !== 'POST') return reply(405, { error: 'Method not allowed' });
    if (!allowed.includes(origin)) return reply(403, { error: 'This page is not allowed to send documents.' });
    if (!env.OPENSIGN_API_TOKEN || !env.ACCESS_CODE) return reply(500, { error: 'E-signing is not configured.' });
    if (!safeEqual(request.headers.get('X-Access-Code') || '', env.ACCESS_CODE)) {
      return reply(401, { error: 'Wrong access code.' });
    }

    let body;
    try { body = await request.json(); } catch { return reply(400, { error: 'Bad request.' }); }

    const problem = validate(body);
    if (problem) return reply(400, { error: problem });

    let res, out;
    try {
      res = await fetch(`${env.OPENSIGN_BASE_URL.replace(/\/$/, '')}/createdocument`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-token': env.OPENSIGN_API_TOKEN },
        body: JSON.stringify(toOpenSign(body)),
      });
      out = await res.json().catch(() => ({}));
    } catch {
      return reply(502, { error: 'Could not reach OpenSign. Try again in a minute.' });
    }
    if (!res.ok) {
      console.log('OpenSign error', res.status, JSON.stringify(out).slice(0, 500));
      // OpenSign answers a bad or expired token with 405, not 401.
      if (res.status === 405 || res.status === 401) {
        return reply(502, { error: 'OpenSign didn’t accept this site’s API token. The page owner needs to update it.' });
      }
      return reply(502, { error: `OpenSign couldn’t create the document (${res.status}). ${out.error || out.message || ''}`.trim() });
    }
    // Return only what the page needs: never echo the token or the raw upstream response.
    const links = (Array.isArray(out.signurl) ? out.signurl : [])
      .filter(l => l && typeof l.url === 'string' && /^https:\/\//.test(l.url))
      .map(l => ({ email: String(l.email || ''), url: l.url }));
    return reply(200, { ok: true, documentId: out.objectId || null, links });
  },
};

function validate(b) {
  if (!b || typeof b !== 'object') return 'Bad request.';
  if (typeof b.file !== 'string' || !b.file) return 'Missing PDF.';
  if (b.file.length * 0.75 > MAX_PDF_BYTES) return 'PDF is too large.';
  if (!Array.isArray(b.signers) || b.signers.length !== 2) return 'Two signers are required.';
  for (const s of b.signers) {
    if (!s || !String(s.name || '').trim()) return 'Each signer needs a name.';
    if (!EMAIL_RE.test(String(s.email || ''))) return `“${s.email || ''}” isn’t a valid email.`;
    if (!s.fields || !s.fields.signature) return 'Missing signature placement.';
  }
  if (b.signers[0].email.toLowerCase() === b.signers[1].email.toLowerCase()) return 'Creator and client need different emails.';
  if (!Number.isInteger(b.page) || b.page < 1) return 'Bad page number.';
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Maps the page's request to OpenSign's v1.1 create-document body
// (see OPENSIGN-API.md). The page sends, per signer, boxes in PDF points measured
// from the TOP-LEFT of the signature page (US Letter 612 × 792 pt): { x, y, w, h }.
// That is the same origin and units OpenSign uses for widgets.
// ─────────────────────────────────────────────────────────────────────────────
function toOpenSign(b) {
  const widget = (type, box, options) => ({ type, page: b.page, x: box.x, y: box.y, w: box.w, h: box.h,
    ...(options ? { options } : {}) });
  return {
    file: b.file,
    title: String(b.title || 'Creative Services Agreement').slice(0, 120),
    note: String(b.note || '').slice(0, 500),
    timeToCompleteDays: 15,   // link expiry
    send_email: true,
    sendInOrder: !!b.sendInOrder,
    signers: b.signers.map(s => ({
      role: s.role,
      name: String(s.name).trim(),
      email: String(s.email).trim(),
      widgets: [
        widget('signature', s.fields.signature),
        // Filled in automatically with the day each person signs.
        ...(s.fields.date ? [widget('date', s.fields.date, { signing_date: true, format: 'mm/dd/yyyy' })] : []),
      ],
    })),
  };
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
