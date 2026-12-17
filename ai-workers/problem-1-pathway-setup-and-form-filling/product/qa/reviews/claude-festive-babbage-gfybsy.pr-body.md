Title: screens: bulk Minor fixes, group A (api) — QA-541, QA-618, QA-759, QA-832, QA-840, QA-869, QA-914, QA-521, QA-603

No migration. No shared contract changed. Live AI off, US$0.

Touches: prototype/studio/api/src/front-office/retainers/service.ts, prototype/studio/api/src/platform/messages/platform-templates/catalogue.ts, prototype/studio/api/src/platform/messages/platform-templates/service.ts, prototype/studio/api/src/platform/messages/templates/templates.ts, prototype/studio/api/src/platform/identity/session/sign-in.ts, prototype/studio/api/src/front-office/sales/web-form-settings.ts, prototype/studio/api/src/features/case-at-risk.ts, prototype/studio/api/src/client-money/reports/exports.ts, prototype/studio/api/src/platform/files/file-type.ts, prototype/studio/api/src/platform/messages/staff-routes.ts, prototype/studio/api/src/platform/messages/send/messages.ts, prototype/studio/tests/check_bulk_minor_api_a.ts, prototype/studio/tests/check_pf4bs_sign_in.ts

**Bulk Minor lane A (api).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

## Plan (step 1 map, on origin/main 4cb1d34531)
Candidates read on main, files named, and the file list checked against every open PR's files (49 open PRs read over the REST API: touch-overlap.py's own read needs GraphQL, which a cloud session cannot use; the same comparison done by hand): no open PR changes any file above.

| Row | Still happens on main? | Fix | File |
|---|---|---|---|
| QA-541 | yes: `"client.phone": contact?.phone ?? null` | an unreadable phone (Fix number) is left out of the merge (null) | front-office/retainers/service.ts |
| QA-618 | yes: NO_CONSENT_WORDING, no ensureBookingWording | switching the web form on makes the firm's Sample marketing wording first, as the booking page does | front-office/sales/web-form-settings.ts |
| QA-759 | yes: `body.length` (UTF-16 units) | the message's limit counts characters (code points), on the firm and the system templates | platform-templates/catalogue.ts, service.ts, templates/templates.ts |
| QA-832 | yes: `expired()` after the 5th wrong code | the 5th wrong code says "Too many wrong codes. Start again." (code stays ATTEMPT_EXPIRED, so the page restarts as before) | identity/session/sign-in.ts |
| QA-840 | yes: try counted, then `/^\d{6}$/` | spaces are taken out of the code before it is read | identity/session/sign-in.ts |
| QA-869 | yes: read and write outside one transaction | the switch's read, compare and write run in one transaction under a per-firm, per-switch lock | features/case-at-risk.ts |
| QA-914 | yes: audit line, then done.json, no dedupe | a retry does not write a second `money_export.created` for one export id | client-money/reports/exports.ts |
| QA-521 | yes: signature and header only | a PNG must walk to IEND through well-formed chunks; a JPEG's segments must be well formed up to its scan and it must end with EOI | platform/files/file-type.ts |
| QA-603 | yes: `fromName: firm?.operatingName` at read time | the From name is read from the stored rendered message | platform/messages/staff-routes.ts, send/messages.ts |

Not taken (for qa):
* **QA-1292: already fixed on main** by effacf8e3e (NIGHTLY-FIX-1215, 15 Dec 17:13 UTC): `case-delivery/corporate/routes.ts` `idOf` answers 404 to a malformed id on all four routes. qa can close it on retest (`tests/journeys/j_10.ts` W5).
* QA-912, QA-913 (money: a schema or ledger change, larger than a Minor), QA-187 (about 30 routes; its own row recommended), QA-755 (needs the demo database on the Mac), QA-627 (a design choice: service mail carries List-Unsubscribe on purpose), QA-155 (not reproduced in the time; left), the web-only rows (lane B).

## Done when; stop after 3 tries
* `tests/check_bulk_minor_api_a.ts` exits 0 (one section per row, each fails on origin/main and passes here).
* `tests/check_pf4bs_sign_in.ts` exits 0 with its new QA-832 and QA-840 lines.
* `run-suites.sh --only` on the touched areas' suites exits 0 (listed under Checks).
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: (filled when run)

Docs read: none (no new library API)

## Explainer
What changed: nine small fixes in the API: words, limits, a race and file checks.
Why: open Minor bug rows with no lane (the founder's ask of 16 Dec).
What could break: sign-in's code door, template publishing at the length limit, the firm switches, money exports, image uploads, the Messages box's From.

## Checks and results
(filled as each fix lands)

Duplicate check: no open PR is a bulk Minor lane for this area (49 open PRs read 16 Dec); origin/main 4cb1d34531.
