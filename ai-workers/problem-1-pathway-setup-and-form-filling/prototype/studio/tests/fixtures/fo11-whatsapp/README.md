# Recorded Meta answers for WhatsApp (FO-11 parts (b), (c))

Used by `tests/check_fo11_whatsapp.ts` through `meta-server.ts` (a fetch stand-in): no network in CI (the row's rule).

**These answers were not captured from a live Meta account.** They are written from Meta's WhatsApp Cloud API and Graph
API documentation as the gate note `product/design/tech-gate-whatsapp-2026-12-07.md` lists it; Meta's pages were refused
by the cloud network on 7 Dec 2026, so every shape here is **to confirm** against Meta's own developer pages. The Lead
confirms them in the built-in browser before this PR's label and posts quote and date on the PR (Lead 47, 7 Dec, answer 3).
The row's one Mac check (Lead B, a Meta test number, the founder's test business) is where a wrong shape would show.

| File | Call | What it stands for |
|---|---|---|
| `token.json` | `GET /oauth/access_token?client_id&client_secret&code` | the business token Embedded Signup's code is exchanged for |
| `code-refused.json` | the same, 400 | a code used twice or expired (OAuthException, code 100) |
| `phone-numbers.json` | `GET /{waba-id}/phone_numbers?fields=id` | the account's numbers |
| `phone-number.json` | `GET /{phone-number-id}?fields=id,display_phone_number,verified_name` | the number as Meta shows it |
| `success.json` | `POST /{phone-number-id}/register`, `POST /{waba-id}/subscribed_apps` | `{ "success": true }` |
| `region-refused.json` | `POST /{phone-number-id}/register` with `data_localization_region`, 400 | Canada storage not offered for the number (code 100, invalid parameter) |
| `phone-number-b.json` | `GET /{phone-number-id}` (the second Sample number) | the account's second number, used by a second Sample firm |
| `pin-mismatch.json` | `POST /{phone-number-id}/register`, 400 | code 133005: the number already holds another two-step PIN (code to confirm) |
| `token-revoked.json` | any call, 401 | code 190: the token is invalid or revoked |
| `not-found.json` | any object call, 400 | code 100, subcode 33: no such object for this token |
| `rate-limited.json` | any call, 400 | code 80007: the account's rate limit |
| `templates-page-1.json`, `templates-page-2.json` | `GET /{waba-id}/message_templates` | two pages (a `paging.next` link), statuses APPROVED, PENDING, REJECTED and one Meta status we do not know (read as OTHER); one template with named parameters (`parameter_format: NAMED`) |

Every id, number, name and text here is Sample. Graph version `v24.0` is Sample (`meta.adapter.ts` GRAPH_VERSION).

Page 1's `paging.next` repeats the token as `access_token=`, as Meta's own next links do (break m3); the stand-in refuses any URL carrying a token, so the suite proves the adapter takes it out before following the link.
