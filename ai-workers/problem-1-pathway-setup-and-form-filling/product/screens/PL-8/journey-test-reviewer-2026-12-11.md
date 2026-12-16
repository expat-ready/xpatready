# PL-8 part 1: journey test (reviewer, 11 Dec 2026)

Commit 471c552f8cb234de8aa0d8f264be2cd3b7203469, branch `claude/runtime-pl8-status`. Isolated copy `pl8r` on :4709
(`AI_LIVE=off`, local sign-in stand-ins), never :4400. US$0, no model call. A headless Playwright walk of my own
(scratchpad, not committed), plus the builder's two checks run again here.

## Journeys
| # | Who · goal | Steps | Result |
|---|---|---|---|
| J1 | A firm's client, signed out · "is ExpatReady down?" | /pricing → Tab to the footer "Status" → Enter | Held: lands on /status, five parts in words with an icon; only `GET /api/public/plans` and `GET /api/health/status` called |
| J2 | Same, on a small laptop at 200 % zoom | 1024 px at 200 % (512 CSS px) | Held: no sideways scroll (0 px) |
| J3 | Same, during maintenance, a fresh load | Platform Owner turns it on; open /status in a new tab | Held: "Under maintenance / En maintenance", both messages (long and mixed-script English text wraps), "No end time was given" in both languages; the firm app's cover does **not** show; the read answers 200 `no-store` |
| J4 | A firm user in maintenance | /cases (cover shows) → full load of /status | Held: /status not covered |
| J5 | Builder's walk (main, maintenance on/off, fake failure, failed read, links, axe, firm-data scan) | `check_pl8_public_status_browser.ts 4709 xr_studio_pl8r` | 16/16, exit 0; on seen in 58 s, off in 58 s; axe 0 at 1440/1024/375 in every state |
| J6 | Rules in Node | `check_pl8_public_status.ts` | 16/16, exit 0 |

## Break it
* 300 parallel `GET /api/health/status`: all 200 in 529 ms (one shared reading; it cannot load the database).
* `/API/HEALTH/STATUS` and `?x=1`: 200. `/api/health/status/../../platform/me` during maintenance: 503 (the guard is not fooled). POST/PUT/PATCH/DELETE: 404.
* No firm data: the answer's keys are only `asOf, maintenance, on, parts, id, state` (S5, P6).
* No page error; one console 503 line comes from /pricing's plans read, not from /status.

## Findings (numbers as in `review.md`)
* **1 (Important)** App reads Working while sign-in is down: the "App" hint promises "Signing in", but App ignores PF-119's `firm-sign-in` check row.
* **2 (Nit)** "Checked at Dec 11, 2026, 1:13 p.m.." ends with two full stops (screenshot j3).
* **3 (Nit)** No summary line while a part is "Not checked yet" and none is Not working (the first 5 minutes after a start).
* Seen, not a finding: during maintenance App and Client links read "Working" under the banner (Question 1 in `review.md`).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J3, J4 |
| Next step obvious | 1 | Footer and Trust links; Trust link back from /status |
| Plain words | 1 | Part names and one-line hints; both languages |
| Feedback and state | ½ | Asks again each minute, says a failed read in words (P3); but no summary while parts are "Not checked yet" (finding 3) |
| Correct data | ½ | Mapping matches readiness, fill queue and the email and files rows; App ignores the sign-in check (finding 1) |
| Error recovery | 1 | A failed read says so and retries; a part read that fails or is late reads Not working, never a 500 |
| Accessibility and screen sizes | 1 | axe 0 in every state; keyboard path; 200 % zoom; 375 px no scroll; focus ring 2 px |
| Speed | 1 | 300 calls in 529 ms; shared 30 s reading |
| Visual quality | 1 | Team `Frame`, `Notice`, `Pill`; sizes 12/14/16/24 px only |
| Trust and sources | 1 | "Checked at" time shown; Sample values labelled in code; no AI on the page |

**9 / 10, no 0: pass.** To raise it: fix finding 1 (correct data), then finding 3 (feedback).

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a hosted copy (Cognito, SES, S3 real adapters).
