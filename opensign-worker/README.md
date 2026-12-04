# E-signature setup (OpenSign + Cloudflare Worker)

GitHub Pages can't keep secrets, so the OpenSign API token lives in this small,
free Cloudflare Worker. The generator page sends the PDF here, and the Worker
forwards it to OpenSign.

## 1. Get an OpenSign API token
OpenSign → Settings → API Token. Start with the **sandbox** token while testing.

## 2. Deploy the Worker
From this folder:

```bash
npx wrangler login
```

```bash
npx wrangler secret put OPENSIGN_API_TOKEN
```

```bash
npx wrangler secret put ACCESS_CODE
```

```bash
npx wrangler deploy
```

`ACCESS_CODE` is the passcode you give your friends. Without it, nobody can
send documents through your OpenSign account, even if they find the page.

`deploy` prints a URL like `https://tbw-esign.<you>.workers.dev`.

## 3. Point the page at it
In `agreement-generator.html`, set `CONFIG.signEndpoint` to that URL, then
commit the page to your GitHub Pages repo.

## What it sends
The Worker turns the page's request into OpenSign's v1.1 `createdocument` call
(full spec in `OPENSIGN-API.md`). Each signer gets a signature box on the signature
line and a date box that fills in automatically with the day they sign. After
sending, the page shows each person's signing link with a copy button.

If OpenSign rejects the token (it answers 405 for that), the page says the
token needs updating, so check `OPENSIGN_API_TOKEN` first.

## 4. Go live
Once a sandbox test signs correctly, change `OPENSIGN_BASE_URL` in
`wrangler.toml` to production (`https://app.opensignlabs.com/api/v1.1`, or
`https://eu-app.opensignlabs.com/api/v1.1` for an EU account), put the production token in with
`npx wrangler secret put OPENSIGN_API_TOKEN`, and run `npx wrangler deploy` again.

## Testing locally
`ALLOWED_ORIGINS` only allows thomasbrownworks.com. To test from your own
computer, temporarily add your local address, for example `http://localhost:8000`.
