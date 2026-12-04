# OpenSign API v1.1 — Create Document (confirmed from docs.opensignlabs.com, 2026-12-02)

Source: the OpenAPI spec embedded in https://docs.opensignlabs.com/docs/API-docs/v1.1/createdocument

## Endpoint
`POST {base}/createdocument`

| Base URL | Use |
|---|---|
| `https://sandbox.opensignlabs.com/api/v1.1` | testing (free sandbox token, self-signed certs) |
| `https://app.opensignlabs.com/api/v1.1` | production (paid-plan token) |
| `https://eu-app.opensignlabs.com/api/v1.1` | EU production |

(v1.2 also exists, with the same endpoint and fields plus a few extras: `cc`, `file_password`, `send_in_order_strict`, `allow_offline_sign`.)

## Auth
Header `x-api-token: <token>` · `Content-Type: application/json`

## Request body
Required: `file`, `title`, `signers`

```json
{
  "file": "<base64 PDF, no data: prefix>",
  "title": "Work-for-Hire Agreement – Client Name",
  "note": "optional note",
  "description": "optional",
  "timeToCompleteDays": 15,
  "send_email": true,
  "email_subject": "optional",
  "email_body": "optional",
  "sendInOrder": true,
  "enableOTP": false,
  "enableTour": false,
  "redirect_url": "optional",
  "sender_name": "optional",
  "sender_email": "optional",
  "merge_certificate": false,
  "notify_on_signatures": true,
  "signers": [
    {
      "role": "Creator",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "phone": "",
      "widgets": [
        { "type": "signature", "page": 3, "x": 72,  "y": 640, "w": 180, "h": 36 },
        { "type": "date",      "page": 3, "x": 300, "y": 650, "w": 110, "h": 20,
          "options": { "signing_date": true, "format": "mm/dd/yyyy" } },
        { "type": "name",      "page": 3, "x": 72,  "y": 690, "w": 180, "h": 20 }
      ]
    }
  ]
}
```

### Widget coordinates — important
- `x`, `y` = the **upper-left corner** of the widget, measured from the **top-left of the page** (unlike PDF-native coordinates, which start bottom-left).
- Units match OpenSign's Debug UI (https://app.opensignlabs.com/debugpdf), which uses PDF points (1/72 in). For a US Letter page, that's 612 × 792.
- `page` starts at 1.
- Widget types: signature, stamp, initials, name, email, date, textbox, checkbox, dropdown, radio button, image, number, cells, job title, company.
- `date` with `options.signing_date: true` auto-fills the date the person signs. Don't combine it with `default`.

## Responses
**200**
```json
{
  "objectId": "hji2zxcv2P",
  "signurl": [ { "email": "mail@example.com", "url": "https://url-to-sign-document.com" } ],
  "message": "Document sent successfully!"
}
```
**400** `{ "error": "Something went wrong, please try again later!" }`
**405** `{ "error": "Invalid API token!" }` (note: a bad token returns 405, not 401)

## Related endpoints (v1.1)
draftdocument, createdocumentwithtemplateid, getdocument, getsigninglinks, resendrequestmail, revokedocument, deletedocument, get-webhook
