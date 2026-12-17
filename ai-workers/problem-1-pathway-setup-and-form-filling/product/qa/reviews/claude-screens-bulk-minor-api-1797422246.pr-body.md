Title: screens: bulk Minor fixes, group A (api) — QA-541, QA-618, QA-759, QA-832, QA-840, QA-869, QA-914, QA-603, QA-188

No migration. No shared contract changed. Live AI off, US$0.

Touches: prototype/studio/api/src/front-office/retainers/service.ts, prototype/studio/api/src/front-office/sales/web-form-settings.ts, prototype/studio/api/src/platform/messages/platform-templates/catalogue.ts, prototype/studio/api/src/platform/messages/templates/templates.ts, prototype/studio/api/src/platform/identity/session/sign-in.ts, prototype/studio/api/src/features/case-at-risk.ts, prototype/studio/api/src/client-money/reports/exports.ts, prototype/studio/api/src/platform/messages/staff-routes.ts, prototype/studio/api/src/platform/messages/send/messages.ts, prototype/studio/api/src/main.ts, prototype/studio/api/src/features/platform-messages.ts, prototype/studio/api/src/front-office/MODULE.rows/QA-618.md, prototype/studio/tests/check_bulk_minor_api_a.ts, prototype/studio/tests/check_pf4bs_sign_in.ts, prototype/studio/tests/check_fo4w_web_form_settings_browser.ts

**Bulk Minor lane A (api).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

**Why a second PR:** #7415 was opened from this lane's first push, which held only the PR-body file; Mergify took it as records-only and merged it (11:5x UTC). Force-pushes are not allowed, so the fix commits moved to this new branch, rebased on main 5f7ee82fbd.

## Plan (step 1 map, on origin/main 4cb1d34531, re-read on 5f7ee82fbd)
Candidates read on main and their files named; the file list compared with every open PR's files (53 open PRs read over the REST API at 17:3x IST: touch-overlap.py reads them through GraphQL, which a cloud session cannot use, so the same comparison was done by hand): no open PR changes any file above.

| Row | Still happens on main? | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-541 | yes: `"client.phone": contact?.phone ?? null` | a number still marked Fix number (unreadable) is left out of the retainer's merge values | `check_bulk_minor_api_a.ts` QA-541 |
| QA-618 | yes: 422 NO_CONSENT_WORDING | switching the web form on gives a firm with no wording its Sample one first, as the booking page does (the line names the person) | QA-618 (3 lines) |
| QA-759 | yes: `body.length` (UTF-16 units) | the system catalogue's and firm templates' refusals count characters (code points), as zod's max already does | QA-759 (6 lines; 3 fail on main) |
| QA-832 | yes: `expired()` after the 5th wrong code | "Too many wrong codes. Start again." (same code ATTEMPT_EXPIRED: the page restarts as before) | `check_pf4bs_sign_in.ts` QA-832 |
| QA-840 | yes: "123 456" refused and counted | spaces are taken out of the code before it is checked | `check_pf4bs_sign_in.ts` QA-840 (2 lines) |
| QA-869 | yes: 6 of 6 changed: true, 6 lines | the switch's read, compare and write run in one transaction under a per-firm, per-switch lock | QA-869 (5 rounds of 6 at once) |
| QA-914 | yes: 2 created lines on a retry | the created line is written only if the export has none, under the export's lock | QA-914 (stand-in files and database) |
| QA-603 | yes: the firm's name now | the From name is read back from the message's stored file (the firm's name only when it cannot be read back) | QA-603 (a message written, the firm renamed) |
| QA-188 | yes: Client A 200 | a client gets 403 on GET /api/releases (the tech lead's ruling on #720); case staff and configuration people keep it | QA-188 |

Not taken (for qa):
* **QA-1292: already fixed on main** by effacf8e3e (NIGHTLY-FIX-1215, 15 Dec): `case-delivery/corporate/routes.ts` `idOf` answers 404 to a malformed id on all four routes. qa can close it on retest (`tests/journeys/j_10.ts` W5).
* QA-521 (images judged by header only): a strict PNG/JPEG structure check would refuse the header-only PNGs several suites upload (`check_c64_storage_api.ts`, `check_csd5_preview.ts`, `check_pf13_branding_browser.ts`); recommendation: its own row that changes those fixtures with it (`platform/branding/image-walk.ts` already walks both formats).
* QA-811 (a Failed message raises no alert): needs a new AlertPort kind and its CloudWatch alarm (`deploy/cdk`, a founder-merged path).
* QA-912, QA-913 (money: a schema or ledger change), QA-187 (about 30 routes; its own row), QA-755 (the demo database on the Mac), QA-627 (service mail carries List-Unsubscribe by design), QA-571 (a calendar CANCEL to the old host: larger than a Minor), QA-155 (not reproduced in the time), the web-only rows (lane B) and the forms rows (lane C).
* Pool: 10 to 15 was the aim; 9 api Minors were free, still failing and fit one review.

## Done when; stop after 3 tries
* `tests/check_bulk_minor_api_a.ts` exits 0 (16/16; on main's code 11/16, each new API section failing).
* `tests/check_pf4bs_sign_in.ts` exits 0 with its QA-832 and QA-840 lines (each fails without its fix).
* `run-suites.sh --only` on the touched areas' suites exits 0 (below).
* Stop after 3 tries on any one bug, then drop it and say why here. (None hit 3.)

Mutation: QA-869 — take out the `pg_advisory_xact_lock` line in `features/case-at-risk.ts` → `check_bulk_minor_api_a.ts` QA-869 fails. Run: with the line removed the suite exits 1 (6 of 6 answered changed: true, 6 lines, every round); put back: 16/16.

Docs read: none (no new library API; zod's string max counting code points was checked by running it: `z.string().max(1)` takes one emoji)

## Explainer
What changed: nine small API fixes: words on the code door, a code typed with spaces, the message limit's count, a switch race, an export retry's audit line, the web form switch on a firm with no wording, a retainer's phone, the Messages box's From, and a client's read of releases.
Why: open Minor rows with no lane (the founder's ask of 16 Dec).
What could break: the sign-in code door, publishing a template at its limit, the firm switches, money exports, the web form switch, the Messages box, the releases read.

## Checks and results
All on this cloud lane's own copies (never :4400), live AI off, 16 Dec.
* Each fix's check fails without it and passes with it: `check_bulk_minor_api_a.ts` 11/16 on main's code (the five API sections fail), 16/16 here; `check_pf4bs_sign_in.ts` fails its QA-832 and QA-840 lines without the fixes, 107/107 here.
* `run-suites.sh --only` on the touched areas, 20 suites (main.ts makes `--changed` pick every suite, so these were picked by the files and routes they exercise; the PR's GitHub check runs the rest): check_bulk_minor_api_a 16/16, check_pf4bs_sign_in 107/107, check_pf121_switches 37/37, check_pf121_switches_browser 35/35, check_fo4w_web_form_settings_browser 51/51, check_fo7r3_exports 55/55, check_pf19b3_delivery 24/24, check_pf19b3_panel_browser 24/24, check_qa808_merged_messages 15/15, check_pf120_templates 38/38, check_pf28_a2_fields 7/7, check_sa5_case_fields 23/23, check_fo5_retainers 248/248, check_fo5p_preview 25/25, check_forms_qa53 53/53, check_ij3_no_actor_header 39/39, check_g1_sources_api 55/55, check_pf19r_every_sender 23/23, check_pf19b_sending 42/42, check_pf19s_templates_browser 30/30. Exit 0 (the seven touched by round 1 re-run after it: exit 0).
* `npm run typecheck`: no new type errors (15 known, 0 new). `count-any.mjs --against origin/main`: 413, the same as the base. `graph.mjs --check`: passes.
* Walk: no screen changed (API only); the screens that read these answers were run by their browser suites above (web form settings, firm switches, templates, Messages panel).

## Review
* Round 1 (`7a14ac69d7`): Changes, 1 Important, 3 Nit, 1 Pre-existing (`qa/reviews/claude-screens-bulk-minor-api-1797422246.review.md`).
  * Important 1 (QA-617's stand-in in `check_fo4w_web_form_settings_browser.ts` broke: the save now asks the seed for a wording): fixed in round 1's commit; the stand-in is now a firm whose wording the seed finds and the save's newest read cannot link, so the 422 path stays tested (51/51). Results above filled.
  * Nit `retainers/service.ts` phoneReadable optional: fixed (required).
  * Nit `messages.ts` files read inside a transaction: fixed (the hashes in one short read, the files in parallel in the firm's scope).
  * Nit `exports.ts` a retry's audit line keeps the first run's row counts: kept: the line records the export as first made; the retry rewrites the same period's files from a repeatable read; said here for qa.
  * Pre-existing `sign-in.ts:271` (a try after the attempt ended says "took too long"): left; that try comes after the attempt is over, and the fifth wrong code's own answer now names the cause.
  * Card: `front-office/MODULE.rows/QA-618.md` added (saveEnabled now writes a wording through ensureBookingWording).
  * Question for the tech lead: QA-188's second half (`/api/activity` showing case staff case events only) is not in this PR: `studio.ts` keeps configuration lines for firm staff on purpose (C6.11, QA-225). Recommendation: qa re-reads that half against C6.11 and splits it if it still stands.
  * The sender sweep (`check_pf19r_every_sender.ts`) counted `staff-routes.ts` as a port holder; the From read now has its own token `SENT_FROM` (bound to the message service in `features/platform-messages.ts`), so the Messages read holds no sending port.

Duplicate check: no open PR is a bulk Minor lane for this area (53 open PRs read 16 Dec); origin/main 4cb1d34531, then 5f7ee82fbd.
