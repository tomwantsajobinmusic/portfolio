# Handoff: finish the OpenSign Worker (run this on the tank)

This branch (`agreement-generator`) holds the work-for-hire agreement generator and its OpenSign Worker. It's kept off `main`, so nothing here goes live on thomasbrownworks.com until it's merged.

**Still missing:** `agreement-generator.html`, `opensign-worker/worker.js` and `opensign-worker/README.md` are on the tank. Copy them into this branch (the HTML at the repo root for now, the two Worker files into `opensign-worker/`), commit and push. Never commit an API token, `.dev.vars` or `.wrangler/`.

`opensign-worker/OPENSIGN-API.md` is the confirmed OpenSign create-document spec.

To finish the Worker, paste everything below the line into a Claude Cowork / Claude Code session opened in this branch.

---

You're picking up a project in this folder: `agreement-generator.html` (a work-for-hire agreement generator for creatives, which will live at a hidden URL on thomasbrownworks.com) and `opensign-worker/` (`worker.js` + `README.md`, a Cloudflare Worker that checks the request's origin and an access code, then forwards the PDF to OpenSign for e-signature). Everything is built except `sendToOpenSign()` in `worker.js`, which was written before the OpenSign API format was confirmed. Fix it to match the spec below, then check the signature-widget placement.

## Confirmed OpenSign API v1.1: Create Document
- `POST https://sandbox.opensignlabs.com/api/v1.1/createdocument` for testing; `https://app.opensignlabs.com/api/v1.1/createdocument` for production. Make the base URL a Worker env var (`OPENSIGN_BASE`), defaulting to sandbox.
- Headers: `x-api-token: <token>` (from the Worker secret, never in the page) and `Content-Type: application/json`.
- Required body fields: `file` (base64 PDF, **no** `data:` prefix), `title`, `signers`.
- Useful optional fields: `note`, `timeToCompleteDays` (e.g. 15), `send_email` (default true), `sendInOrder` (default true; set **false** so both parties get the email at once), `enableOTP`, `merge_certificate`, `notify_on_signatures`, `email_subject`, `email_body`, `sender_name`, `sender_email`.
- Signer: `{ "role": "Creator", "name": "...", "email": "...", "widgets": [ ... ] }`
- Widget: `{ "type": "signature", "page": N, "x": .., "y": .., "w": .., "h": .. }`. Other types include `name`, `date`, `initials`, `email`, `textbox`. A date widget with `"options": { "signing_date": true, "format": "mm/dd/yyyy" }` auto-fills the date the person signs.
- **Coordinates:** x/y are the widget's **upper-left corner, measured from the TOP-LEFT of the page**, in PDF points (Letter = 612 × 792). `page` starts at 1. If the current code measures from the bottom-left (PDF-native / jsPDF-style), convert: `y_top = pageHeight - y_bottom - h`. Unit check: jsPDF often works in mm or px. If it does here, convert to points (1 mm = 2.8346 pt).
- 200 response: `{ "objectId": "...", "signurl": [ { "email": "...", "url": "..." } ], "message": "Document sent successfully!" }`. Return `objectId` and `signurl` to the page, and show the signing links in the send panel so the sender can copy them.
- Errors: 400 → `{ "error": "..." }`; **405** → invalid API token (not 401). Map both to clear messages in the page.

## Tasks
1. Read `worker.js`, `README.md`, and the PDF/send code in `agreement-generator.html`.
2. Rewrite `sendToOpenSign()` per the spec; keep the existing origin and access-code checks.
3. Verify the signature/name/date widgets land on the signature lines of the last page (check the coordinate origin and units). For each signer, include a `signature`, a `name`, and a `date` with `signing_date: true`.
4. Make the page show the returned signing links and handle the errors.
5. Update the README: `OPENSIGN_BASE` var, sandbox → production switch, and the secret name.
6. Test locally with `npx wrangler dev` and a **sandbox** token (stored with `wrangler secret put` or `.dev.vars`, never committed): generate an agreement, send it to two of my own email addresses, and confirm the boxes are in the right place in the OpenSign email.
7. Stop before `wrangler deploy` and before touching thomasbrownworks.com; we'll do Cloudflare together.
