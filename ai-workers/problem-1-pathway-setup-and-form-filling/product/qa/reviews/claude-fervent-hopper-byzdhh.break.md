# Break report: PR #6891 (CP1-ACTIVITY, R1.62: client acts leave an activity event and a case-history line)

Branch `claude/fervent-hopper-byzdhh`, head `8678dd32bd`. Diff `e57e8e959..8678dd32bd`. The tests ran on an isolated copy `brk1` on :4437
(`AI_LIVE=off PLATFORM_IDENTITY=local`, fresh database each start; :4400 was never used), with a Sample family from
`tests/runtime/cp1-family.ts`, the fake card rail and synthetic PDFs. Cost: US$0, no model call. The copy was stopped and its database dropped.
Scripts: `/tmp/claude-0/s/594150584446/scratchpad/breaker/{attack.mts,attack2.mts,poll.mts,rollback-test.sh}`.

**Verdict: Changes.** The PR's rule held under every attack on the doors: one event and one line per successful act, none for a refused act, none for staff, none across firms. One Major remains. A screen that polls a door writes one case-history line per poll, so a tab left open floods the history, which is append-only. The other findings are Minor or Nit.

## Findings

**M1 (Major): `GET /api/link/documents` writes one `client.documents_viewed` line per HTTP read, and the person-link page reads it on a timer.**
After each upload, `web/src/runtime/link-page.tsx:182,186-192` asks again every 4 s for 2 minutes. While any file is still being
checked (`SCANNING`/`SCAN_PENDING`), it then asks every 30 s with no end. Each ask reaches `features/case-document-door.ts:57` and writes one line
into the case history, which keeps every line (append-only). The person did nothing; the page asked again.
Reproduction (`poll.mts`): open a spouse link, consent, then read `/api/link/documents` 5 times at the page's 4 s cadence. Result: **6 new lines**
(the first read plus 5 polls). A held scan leaves 120 lines/hour per open tab. Expected: one line when the person opens their documents.
Two ways to fix it: log only reads the screen marks as user-initiated, or collapse repeat views (for example one per link per N minutes).

**m1 (Minor): VIEW and VIEW_DOCUMENT count automatic refetches, not views.** Reproduction: three sequential portal `GET /api/portal/cases/:id` wrote 3 VIEW
events and 3 lines. Five parallel GETs wrote 5 and 5. The portal case query sets `refetchOnWindowFocus: true` (`web/src/modules/portal/case-page.tsx:44`), so every return to
the tab is another VIEW. The family "documents list" is the Still-needed panel mounted under the questionnaire overview
(`web/src/runtime/cases.tsx:598,616`, also `refetchOnWindowFocus: true`). As a result `client.documents_viewed`/VIEW_DOCUMENT is written each
time the client lands on the questionnaire overview or refocuses it, not when they open their documents. Three family still-needed GETs gave 3 events and 3 lines.
The page load itself is clean: case + still-needed + stream + todos + cases wrote **0** extra events.

**m2 (Minor): the failure warning cannot be found by its name, and it names the wrong door.** `client-acts.ts:113` logs
`front_office.client_act_not_logged`, but the logger only accepts `^[a-z][a-z0-9_]{0,60}$` (`platform/observability/log.ts:73`). The dot
fails that check, so the line is written as `"event":"message"`. For a family-link act `src` is undefined (the act is passed as a lookup function), so
`source` falls back to `"link"` (`client-acts.ts:112-113`).
Reproduction: roll back the migration while the copy runs, then `GET /api/runtime/cases/:id/still-needed` as `user-P`. The door returns 200 (fire-and-forget holds) and no
event or line is written. The only trace is:
`{"level":"warn","event":"message","kind":"VIEW_DOCUMENT","source":"link","error":"PrismaClientKnownRequestError"}`. An alert on
the event name would never fire. The same dotted-name issue exists elsewhere (`messages/public-routes.ts:58`); that one is not this PR's.

**n1 (Nit): the PAID line names the case by its id, not its number.** `client-money/card/payments.ts:89` passes no `caseNumber`, so the summary reads
"The client paid by card through the pay link (case cbaf3be1)". Every other line reads "(case C-2026-00001)".

**n2 (Nit, code reading, not reproduced): `finishedUploads` (`client-acts.ts`, module Map keyed by link id) is filled inside the rail's
transaction and emptied only after `rail.handle` returns.** If `handle` throws after `onComplete` noted an upload, the count stays in the Map. The
link's next successful tus request then writes it as an UPLOAD line that belongs to no finished upload. Six parallel good+bad finish
pairs and four parallel finishes on one line all counted correctly (below), so this is only a risk.

**n3 (Nit): a save that changes nothing still counts.** Re-saving the same value with the current `expectedId` returns 200 with a new answer id and writes one
QUESTIONNAIRE_PROGRESS event and one line. That is defensible as an act; it is recorded here so it is known.

## What held (attempt: result)
- Portal: another client's case 404, junk id 404, no token 401, a staff bearer on the portal 401 → 0/0. Uppercase case id → 200, one event,
  written with the canonical id.
- Family questionnaire: stale `expectedId` 409, a 100 000-character value 400, an unknown question 404, a junk group 404, removing a missing row 404 → 0/0.
  Non-English value (`Ñoño 李 أحمد`) → 1/1. `user-Q` save, still-needed and upload on Client A's case 404 → 0/0. `user-P` on Client B's case 404 → 0/0.
- Staff: successful saves by `user-O`, `user-R` and `user-T` (200), their still-needed reads (200) and uploads (201) → 0/0. `user-S` (other firm) 404 and
  `user-A` 403 → 0/0. A staff bearer on `/api/runtime` 403 and no actor 401 → 0/0. The `client` persona alias is `user-P` → 1/1 (correct).
- Family upload: OK → 1/1. Same version again 409, no file 409, non-PDF bytes carrying planted instructions 400, junk line 404 → 0/0. Three
  concurrent uploads on one version → 201/409/409 and exactly 1/1. Client A uploading on the spouse's line → 1/1, as the case's client.
- Person link (spouse): before "Read this first" 403 → 0/0. Save → line only (no event, actor `person:<spouse>`). Unknown field 404, the principal's
  subject 403, another case 404, junk token 401, an `x-actor` header on the link 400 → 0/0. tus: created but never finished, half
  PATCH, HEAD → 0. Finishing the rest → 1 line. HEAD or PATCH again after the finish → 0. Creation-with-upload in one POST → 1. An unopenable PDF with
  planted instructions → 400 and 0. The other person's line 404 → 0. Six races of one good and one bad finish → 6 lines for 6 good. Four parallel finishes on one
  line → 204/409/409/409 and 1 line.
- PAID: pay → 1/1 (303). The page paid again 404 → 0. Pay, pay and decline in parallel → one 303 and 1/1. An invoice with no case → event plus a line keyed
  by the payment. The hourly poll forced twice through `platform_jobs.job` (account ACTIVE, intents in its look-back) → no second payment, 0/0.
- Integrity over every run: events whose firm ≠ the case's firm 0, lines whose firm ≠ the case's firm 0, events whose person ≠ the case's client 0, events whose person firm ≠ the event firm 0,
  lines or events on Client B's case 0. A solo-firm case for `user-P` → event and line in the solo firm. No names or emails in any
  summary or detail (actors are `person:<id>`). The other firm reads Client A's engagement and the case history as the one 404, and under the firm
  wall (`xr_app`, other firm) sees 0 events. `audit_event` has no row-level security, but that was so before this PR.
- Migration rollback: with a VIEW_DOCUMENT row present → "Rollback stopped: 1 documents-list event(s)… Nothing was changed"
  (the type is unchanged). With none → a clean rollback: seven kinds; triggers `fo_activity_kept`/`no_truncate`/`person`, RLS
  (FORCE on) and policy `pf12_firm` intact; the `_prisma_migrations` row removed; update still refused. The running app survived (the door
  returned 200 and the failed write became a warning). Re-applying `migration.sql` worked, and the next VIEW and VIEW_DOCUMENT were written.
- Not exercised: `groups/.../rows` and `none-apply` succeeding (vv.single offered no repeatable group to the client). The person-link role
  `principal` cannot occur (409).
