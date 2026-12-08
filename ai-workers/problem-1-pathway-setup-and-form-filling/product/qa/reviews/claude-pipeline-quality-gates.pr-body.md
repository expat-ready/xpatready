pipeline: L-PIPE9 P7-P10 — four quality gates block in ci: lint, audit, migration and route safety; cross-tenant denial; real two-step sign-in; suites by risk

**L-PIPE9, the pipeline lane for the four quality gates the founder approved (P-946: "you have my approval for yes all four"; P-949 (c): a fresh unbound lane, a claude/pipeline-* branch, rows in the PR body).** Tooling, workflow and test files only; no product behaviour changes. Branch `claude/pipeline-quality-gates`, started from main after #5859 (L-PIPE8 P1-P6) merged, with main merged in at 5acd2d83 and 78f27604. Live AI off, US$0. The founder merges (pipeline and policy files).

## Explainer
What changed: four checks that only reported now stop a merge. (1) Job `gates` in ci.yml runs lint, npm audit, the migration check, the own-migration guard and the route sweep, and `ci` needs it. Today's findings are baselined, so main stays green and only a new finding fails. (2) A new suite proves firm A's staff, simulated people and client link never read firm B's rows on any of 345 firm-scoped GET routes. (3) A new suite signs in through the real two-step doors with codes made by the otplib library, and proves the Owner/Admin recovery path. (4) A PR that touches the walls, sign-in, migrations or money always runs the suites that prove that risk. The tenant walls core and the schema also count as #5859's risky class, so they get the full set on the PR.
Why: P-946. Failures are caught before merge instead of after.
What could break: (1) a PR that adds an eslint finding, a new or more severe npm advisory of any severity, an unsafe migration, a test that creates its own migration, or an unguarded write route now fails `ci`. Each failure names the file, route or package and the fix. (2) A new firm-scoped GET route that leaks another firm's id fails check_pipe9_cross_tenant.ts. (3) More suites run on PRs touching risky paths, and the full set runs for the walls core and schema, so those PRs take longer.

## P7 — lint, dependency audit, migration and route safety block in ci (commit 1bb0057b, plus the FO-11 ALLOW line in c534adec)
* `.github/workflows/ci.yml` gains job **gates**, which needs kind and is skipped for notes, the docs route and mode same. It does a full-history checkout, the pr-base test merge and `npm ci --ignore-scripts`, then:
  * migration-check.py: self-test, then `--base`; a warning is an error.
  * own-migration-guard.py.
  * route-sweep.ts: self-test, then the run.
  * npm audit of head and base, 3 tries each, then `npm-audit-report.py --block`: a new or more severe finding fails.
  * `eslint . --pass-on-unpruned-suppressions --format json`, then `eslint-report.py`.
  * Job `ci` needs `gates` and has a step "the quality gates' result" (docs route ⇒ skipped, else success).
* Removed, now covered by `gates`: `studio-lint.yml`, `studio-audit.yml`, safety.yml's report-only job `safety`, and fast's report-only own-migration step. safety.yml keeps its live route walk (`walk`) as report-only (it needs a running app).
* Baselines, so main stays green:
  * eslint: the studio's `eslint-suppressions.json` (ESLint's own bulk suppressions, `--suppress-all`) holds 246 findings in 99 file × rule rows (E1-E99 below).
  * Route sweep: `BASELINE` in route-sweep.ts holds 24 open writes marked "unreviewed (P7 baseline)" (B1-B24 below). A new open write fails.
  * POST /api/hooks/whatsapp, which main gained in FO-11, was reviewed, not baselined: Meta's X-Hub-Signature-256 is checked first in `WhatsAppHook.receive`. It goes on ALLOW beside the Stripe and signing hooks.
  * npm audit: 0 findings today, so nothing is baselined.
  * Migration check: 0 reported, so nothing is baselined.
* **Test:** `product/tools/check-quality-gates.sh`, 14/14 passed, exit 0. Its mutations: G13, one held route dropped from BASELINE, fails the sweep and names it; G14, a planted open write, fails the sweep. `check-npm-audit-report.sh` 9/9, exit 0 (N1-N9, the `--block` cases).
* **Expected effect:** `ci` goes red on a new lint finding, a new or more severe npm advisory of any severity, an unsafe migration, a test that creates its own migration, or an unguarded write. Today's findings stay held until fixed.

## P8 — blocking cross-tenant denial suite (commit 35f12ccb)
* `prototype/studio/tests/check_pipe9_cross_tenant.ts` builds on the R1.3 walls suites' doors and samples, with no new harness. It runs under run-suites like every suite, so it blocks in the merge-queue batch and on PRs whose paths pick it (P10).
* Set-up:
  * Firm A is sample-firm and firm B is sample-solo.
  * B gets rows on every kind it can hold: cases, partners, notes, a lead, a prospect and a link. Its ids are harvested from every table with a uuid `firm_id`.
* **X1:** 345 GET routes (58 exempt with reasons) are walked as A's Owner, A's simulated people (x-actor), and A's client link. No answer holds a B id or B's marker.
* **X2:** the oracle is proven live. B's own walk sees B's ids on 54 routes (at least 15 required). A reads its own case (200) and gets 404 on B's.
* **X3:** an inbound API-key census. None exists yet (row X-5), so the suite fails the day one appears without a cross-firm case.
* **Result:** 10/10, exit 0. Rerun on the merged head 8dc21ae1 via `run-suites.sh --only`: PASS, 10/10.
* **Mutation:** removing `firmId: listFirm` from the case list (runtime.ts:1127) fails X1, naming GET /runtime/cases, exit 1. Two other mutations survived, because the walls are double: removing the `firmIdOfActor` clause at runtime.ts:186 (whole() also checks), and lifting all 213 forced database walls (the app checks hold). See Rows for the Lead.
* **Expected effect:** any firm-scoped read that returns another firm's row fails the suite.

## P9 — real two-step sign-in tests (commit 887f462d)
* `prototype/studio/tests/check_pipe9_two_step.ts` uses **otplib 13.6.0** (devDependency) as the independent RFC 6238 implementation. The codes go through the real doors: `/api/platform/session/sign-in`, `/sign-in/code` and `/session/local` with `PLATFORM_IDENTITY=local`.
* **T1, set-up:** the otpauth URI is parsed by `@otplib/uri`. A code from the wrong key is refused with 401 CODE_REFUSED.
* **T2, code step:**
  * A code is accepted.
  * Its replay, a code from −90 s and one from +90 s are refused.
  * The next step's code is accepted.
* **T3, the algorithm:** the RFC 6238 test vectors match, and otplib and the app agree on 200 random keys.
* **T4, recovery:** Release 1 recovers by an Owner/Admin reset (question 3's decision; there are no recovery codes).
  * Resetting yourself is 403.
  * The Owner's reset is 200, and the person's method becomes null.
  * Their token then gets 401.
  * The audit line `platform.staff.two_step_reset` is written.
  * One notice row goes to msg_outbox, addressed to them.
  * GET /platform/staff/:id shows twoStep null.
* **Result:** 16/16, exit 0. Rerun on the merged head via `run-suites.sh --only`: PASS, 16/16. One KNOWN line is printed and not counted (see Rows for the Lead).
* **Mutation:** the code check accepting any code ⇒ 11/16, exit 1.
* **Expected effect:** a change that weakens the code check, replay or window, or the reset path fails the suite.

STANDARDS §1: gap — no TOTP implementation independent of the app's own `totp()` exists in the stack, so tests compared the app with itself; options — otplib (MIT, RFC 4226/6238, maintained, the standard Node library), speakeasy (unmaintained since 2017), a hand-written HMAC in the test (a second copy of the same code, P-502); chosen — otplib 13.6.0 as a devDependency for tests only, never shipped in the app; npm audit 0 findings.

## P10 — suites chosen by risk (commits e158f7c4, c534adec)
* **`product/tools/risk-suites.tsv`** maps a class and a path regex to the suites that prove it:
  * tenant → check_pipe9_cross_tenant, csw3_firm_scope, csw4_walls, pf12_walls, pf12b_doors (any routes, controller or door file picks the cross-tenant suite)
  * two-step → pipe9_two_step, pf4bs_sign_in, pf4br_refresh, pf4b_session_reads
  * migration → csw4_walls, pf12_walls, pf8b_f7_data_walls, prisma_schema
  * money → fo7t_trust, fo7t_money_out, fo7b_invoices, csmv1_money_visibility, pf16_billing_rules
* **`risk-suites.py`** prints the suites for the changed paths. `--check` proves every suite exists and every line parses. A bad map is exit 2.
* **`run-suites.sh --changed`** adds those suites to select-suites.mjs or module-suites.py's pick, de-duplicated, unless the pick is already ALL. A broken map makes it run no suite and exit 2 (fails closed). This covers pr-suites (`--changed … --modules`) and any batch run with `--changed`.
* **#5859's `full-suites-when.py`:**
  * risk-suites.tsv lines with a 4th column `full` are the risky class too. These are the tenant walls core (firm-scope, identity, client-identity, firm-lock, staff-read, case-firm-door, core.ts, main.ts) and the schema, which .mergify.yml's product-alone pattern does not cover.
  * The lines are read from **main's** copy, so a PR cannot loosen its own; the head's copy is used only when main has none.
  * The full set still runs nightly and in every merge-queue batch.
* `select-suites.mjs`: a change to the map or the tool runs every suite.
* **Tests:**
  * `check-risk-suites.sh`, 12/12, exit 0. R7 mutation: the map without its tenant lines stops picking the cross-tenant suite. R8: a broken map makes run-suites exit 2. R10: the nightly and batch full set. R12: a 4th column other than `full` is refused.
  * `check-full-suites-when.sh`, 24/24, exit 0. Six cases are new: a walls path, the case firm door and a schema file are full; a routes file is not; a PR dropping `full` from its own map is still full; a bad regex on main's full line is exit 2. Mutation: the new clause removed ⇒ 4 failures, exit 1.
* **Expected effect:** a PR touching walls, sign-in, migrations or money runs those suites even when the import graph misses them. The walls core and schema run the full set on the PR.

## #5888's first run (head 0694d11e, 11:00 IST): what failed and what was done
| Failed | Cause | Done |
|---|---|---|
| gates (exit 2) | the eslint step runs `cd "$S"` and then called `"$P/tools/eslint-report.py"` by a relative path: no such file | absolute path (`$GITHUB_WORKSPACE/$P/...`); new guard case G15 (passes on the fix, fails on the old line) |
| fast: check-risk-suites.sh R2-R5 | the probe commits (`git commit-tree`) need an author; a runner has no git user | the probe sets its own identity; 12/12 with no git config at all |
| fast: flaky guard | four bounded waits in the two new suites had no reason | `Flaky-reason:` on each line (condition polls for a mail or a notice row, and RFC 6238's 30-second step); flaky-guard exit 0 |
| fast: the "lr138-no-such-ref" error line | not a failure: utc-day-check.py's self-test prints it on purpose | none |
| gates on today's main (found re-running locally) | main gained `tests/qa/check_qa920_922_clock_words.ts` with one eslint finding (`cond ? pass++ : fail++`) | if/else, the same fix as P8; that check's result unchanged (0/2 before and after: a failing-first qa check) |
| pr-suites parts 12, 14, 17, 18: check_qa165_taiwan_israel_api, check_qa165_readiness_paths_api, check_runtime_r1c, check_qa395_q8a_counts | **already on main**: the merge-queue batch of main 07e5123 (run 47987821860, checking #5856) fails the same four suites, shards 12/14/17/18, same lines (an Indian passport now reads "Afghanistan" after PL-16's country names) | none on this branch; for the Lead |
| pr-suites part 4: check_fo3st3_types_browser J-T3 (Asia/Dubai 18:00) | **already on main**: main 20bffd06 alone fails it here, 55/56, the same line; it passed in the 04:36Z batch, so the cause looks like the time of day | none on this branch; for the Lead |

## Main stays green with the gates (first shown on 8dc21ae1 = this branch + main 78f27604; re-run after run 1 on this branch + main 20bffd06: the same exits, eslint after the qa920 fix)
| Gate | Exit | Result |
|---|---|---|
| migration-check.py --self-test / --base origin/main | 0 / 0 | 0 reported |
| own-migration-guard.py | 0 | 858 test files, 0 refused |
| route-sweep.ts --self-test / run | 0 / 0 | 591 writes; 52 open = 28 reviewed (ALLOW) + 24 held (BASELINE) |
| eslint (--pass-on-unpruned-suppressions) + eslint-report.py | 0 / 0 | no finding beyond the baseline |
| npm audit head vs main + npm-audit-report.py --block | 0 | 0 packages with a finding; 0 new |
| run-suites.sh --only check_pipe9_cross_tenant.ts check_pipe9_two_step.ts | 0 | PASS 10/10, PASS 16/16 |

Guard suites for every touched tool, on the same head: check-quality-gates.sh 14/14, check-npm-audit-report.sh 9/9, check-risk-suites.sh 12/12, check-full-suites-when.sh 24/24, check-select-suites.sh 101/101, test-spd-2.sh 103/103, check-workflow-security.sh 24/24, check-mergify-scopes.sh (queue rules 137/137), ci-and-lists.mjs: all exit 0. actionlint is not installed in this copy, so it was not run here; CI's own workflow checks run on the PR.

Duplicate check: read origin/main 78f27604 at 06:01 IST. Searched:
* BACKLOG.md for PIPE9, cross-tenant, otplib, TOTP, "lint blocking" and "suites by risk"; there is no row for P7-P10 beyond P-946/P-949.
* Open PRs for PIPE9, otplib, cross-tenant and eslint blocking.
* `product/tools/` and `.github/workflows/`: studio-lint.yml, studio-audit.yml, safety.yml, run-suites.sh, select-suites.mjs, module-suites.py and full-suites-when.py, each extended or folded in, not copied.
No duplicate.
Docs read: otplib 13.6.0 README and its `@otplib/uri` types (in node_modules); ESLint bulk suppressions (`--suppress-all`, `--pass-on-unpruned-suppressions`).
Card unchanged: yes, no module card is touched (tests and tools only; no app code).
Cost: US$0.

## Baselined findings (P7)
### Route sweep: 24 open writes held "unreviewed (P7 baseline)" in route-sweep.ts BASELINE
| # | Route | Why it is open today |
|---|---|---|
| B1 | `ALL /api/runtime/cases/:id/lead-assessment` | a read-only answer on an ALL route (AssessmentsController.readOnly) |
| B2 | `POST /api/public/pay/:token/session` | a public pay page: a one-time token in the path |
| B3 | `ALL /api/link/files/uploads` | a client link's upload door (LinkUploadsController.upload) |
| B4 | `POST /api/public/fake-calendar/consent/allow` | the fake calendar provider's page (local copies) |
| B5 | `POST /api/public/fake-calendar/consent/cancel` | the fake calendar provider's page (local copies) |
| B6 | `POST /api/public/fake-calendar/calendar/busy` | the fake calendar provider's page (local copies) |
| B7 | `POST /api/public/fake-calendar/calendar/clear` | the fake calendar provider's page (local copies) |
| B8 | `POST /api/public/fake-calendar/calendar/revoke` | the fake calendar provider's page (local copies) |
| B9 | `POST /api/public/fake-calendar/calendar/restore` | the fake calendar provider's page (local copies) |
| B10 | `POST /api/public/sign/:token/pay` | a signer pays: a one-time token in the path |
| B11 | `POST /api/portal/session/local` | portal sign-in itself (local stand-in) |
| B12 | `POST /api/portal/session/end` | portal sign-out |
| B13 | `POST /api/portal/invitations/:firmKey/:token/activate` | a portal invitation: a one-time token in the path |
| B14 | `POST /api/portal/session/sign-in` | portal sign-in itself |
| B15 | `POST /api/platform/session/sign-in` | staff sign-in itself (StaffSignIn) |
| B16 | `POST /api/platform/session/sign-in/code` | staff sign-in, the two-step code (StaffSignIn) |
| B17 | `POST /api/platform/session/refresh` | staff session refresh (StaffSignIn) |
| B18 | `POST /api/platform/session/end` | staff sign-out (StaffSignIn) |
| B19 | `POST /api/platform/session/passkey/start` | staff passkey sign-in, start (StaffSignIn) |
| B20 | `POST /api/platform/session/passkey` | staff passkey sign-in, finish (StaffSignIn) |
| B21 | `POST /api/public/fake-mailbox/consent/allow` | the fake mailbox provider's page (local copies) |
| B22 | `POST /api/public/fake-mailbox/consent/cancel` | the fake mailbox provider's page (local copies) |
| B23 | `POST /api/system/invites/look` | a system invitation: a token in the body (SystemSignIn) |
| B24 | `POST /api/system/invites/accept` | a system invitation: a token in the body (SystemSignIn) |

### eslint: 246 findings in 99 file × rule rows, held in prototype/studio/eslint-suppressions.json
| # | File (studio/) | Rule | Findings held |
|---|---|---|---|
| E1 | `api/src/client-money/card/fake-pay-page.ts` | `no-useless-assignment` | 1 |
| E2 | `api/src/client-money/card/rail.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E3 | `api/src/client-money/trust/on-signed.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E4 | `api/src/documents/staff-door.ts` | `no-useless-assignment` | 1 |
| E5 | `api/src/front-office/sales/saved-view-lists.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E6 | `api/src/front-office/signing/service.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E7 | `api/src/library-score-grids.ts` | `no-misleading-character-class` | 3 |
| E8 | `api/src/platform/audit/chain/anchor.ts` | `no-useless-assignment` | 1 |
| E9 | `api/src/platform/automation/engine.ts` | `no-control-regex` | 1 |
| E10 | `api/src/platform/client-identity/firm-allows.ts` | `@typescript-eslint/no-unused-vars` | 2 |
| E11 | `api/src/platform/identity/session/first-owner.ts` | `no-control-regex` | 1 |
| E12 | `api/src/platform/identity/session/service.ts` | `no-useless-assignment` | 1 |
| E13 | `api/src/platform/integrations/redact.ts` | `no-control-regex` | 1 |
| E14 | `api/src/platform/system-identity/routes.ts` | `no-useless-escape` | 3 |
| E15 | `deploy/cdk/bin/secrets-live-check.ts` | `@typescript-eslint/no-explicit-any` | 1 |
| E16 | `deploy/cdk/lib/secrets-proof.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E17 | `deploy/cdk/test/secrets-proof.test.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E18 | `deploy/cdk/test/service.test.ts` | `@typescript-eslint/no-explicit-any` | 6 |
| E19 | `deploy/cdk/test/service.test.ts` | `no-useless-escape` | 4 |
| E20 | `ports/mail-match.ts` | `no-control-regex` | 1 |
| E21 | `tests/check_as1c_express_entry_cited.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E22 | `tests/check_as1g_score_grids.ts` | `@typescript-eslint/no-explicit-any` | 15 |
| E23 | `tests/check_as1g_score_grids.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E24 | `tests/check_as1g_score_grids.ts` | `no-useless-assignment` | 1 |
| E25 | `tests/check_as1x_grid_language.ts` | `@typescript-eslint/no-unused-vars` | 3 |
| E26 | `tests/check_aud3b_support_session.ts` | `@typescript-eslint/no-explicit-any` | 3 |
| E27 | `tests/check_aud3b_support_session.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E28 | `tests/check_aud3b_support_session.ts` | `no-control-regex` | 1 |
| E29 | `tests/check_csnt1t_person_timeline.ts` | `@typescript-eslint/no-unused-expressions` | 2 |
| E30 | `tests/check_csnt1t_person_timeline.ts` | `no-useless-escape` | 4 |
| E31 | `tests/check_csw2_review.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E32 | `tests/check_csw3_firm_scope.ts` | `@typescript-eslint/no-explicit-any` | 2 |
| E33 | `tests/check_fo14_activity.ts` | `@typescript-eslint/no-explicit-any` | 1 |
| E34 | `tests/check_fo14_activity.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E35 | `tests/check_fo7c2b_fake_pay_page.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E36 | `tests/check_fo7c_card_payments.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E37 | `tests/check_fo7c_pay_link.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E38 | `tests/check_ir9_plain_words.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E39 | `tests/check_pf10b_import_engine.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E40 | `tests/check_pf10b_import_engine.ts` | `no-irregular-whitespace` | 1 |
| E41 | `tests/check_pf118_demo_marker.ts` | `@typescript-eslint/no-explicit-any` | 1 |
| E42 | `tests/check_pf118_demo_marker.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E43 | `tests/check_pf118_demo_marker.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E44 | `tests/check_pf119_integrations.ts` | `@typescript-eslint/no-explicit-any` | 10 |
| E45 | `tests/check_pf119_integrations.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E46 | `tests/check_pf119_integrations.ts` | `@typescript-eslint/no-unused-vars` | 2 |
| E47 | `tests/check_pf11_firm_export.ts` | `@typescript-eslint/no-explicit-any` | 5 |
| E48 | `tests/check_pf11_firm_export.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E49 | `tests/check_pf11_firm_export.ts` | `@typescript-eslint/no-unused-vars` | 2 |
| E50 | `tests/check_pf16_stripe_setup.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E51 | `tests/check_pf22a_custom_fields.ts` | `@typescript-eslint/no-explicit-any` | 2 |
| E52 | `tests/check_pf22a_custom_fields.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E53 | `tests/check_pf22a_custom_schema.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E54 | `tests/check_pf22v_saved_views.ts` | `@typescript-eslint/no-explicit-any` | 2 |
| E55 | `tests/check_pf22v_saved_views.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E56 | `tests/check_pf22v_saved_views.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E57 | `tests/check_pf26_person_export.ts` | `@typescript-eslint/no-explicit-any` | 32 |
| E58 | `tests/check_pf26_person_export.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E59 | `tests/check_pf26_person_export.ts` | `@typescript-eslint/no-unused-vars` | 2 |
| E60 | `tests/check_pf26_person_export.ts` | `prefer-const` | 2 |
| E61 | `tests/check_pf26_person_export.ts` | `preserve-caught-error` | 1 |
| E62 | `tests/check_pf26s_export_browser.ts` | `prefer-const` | 1 |
| E63 | `tests/check_pf4bs_sign_in.ts` | `@typescript-eslint/no-explicit-any` | 4 |
| E64 | `tests/check_pf4bs_sign_in.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E65 | `tests/check_pf4p_client_identity.ts` | `@typescript-eslint/no-explicit-any` | 6 |
| E66 | `tests/check_pf4p_client_identity.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E67 | `tests/check_pff2_resume_browser.ts` | `@typescript-eslint/no-explicit-any` | 42 |
| E68 | `tests/check_pff2_resume_browser.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E69 | `tests/check_pff2_resume_browser.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E70 | `tests/check_pfr3_reports_browser.ts` | `no-irregular-whitespace` | 1 |
| E71 | `tests/check_r143p0_google_client.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E72 | `tests/check_r160_deposit_prepare.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E73 | `tests/check_r160_deposit_prepare.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E74 | `tests/check_tk1_tasks.ts` | `@typescript-eslint/no-explicit-any` | 2 |
| E75 | `tests/check_tk1_tasks.ts` | `@typescript-eslint/no-unused-expressions` | 1 |
| E76 | `tests/check_walk_plan.ts` | `no-regex-spaces` | 4 |
| E77 | `tests/journeys/j_79.ts` | `no-irregular-whitespace` | 1 |
| E78 | `tests/qa/qa_r117_api_probe.ts` | `@typescript-eslint/no-explicit-any` | 1 |
| E79 | `tests/qa/r1106_answers_walk.ts` | `@typescript-eslint/no-unused-vars` | 2 |
| E80 | `tests/qa/walk_r1107_five_streams_screens.ts` | `@typescript-eslint/no-unused-vars` | 1 |
| E81 | `tools/safety/route-walk.ts` | `no-useless-assignment` | 1 |
| E82 | `tools/walk-plan.mjs` | `no-useless-assignment` | 5 |
| E83 | `web/src/App.tsx` | `react-hooks/immutability` | 1 |
| E84 | `web/src/modules/client-money/pay/pay-page.tsx` | `no-useless-assignment` | 1 |
| E85 | `web/src/modules/client-money/settings/card-payments/section.tsx` | `react-hooks/purity` | 1 |
| E86 | `web/src/modules/client-money/settings/card-payments/section.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E87 | `web/src/modules/client-money/trust/pay-from-trust.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E88 | `web/src/modules/front-office/automation/message-many-dialog.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E89 | `web/src/modules/front-office/person-export/api.ts` | `react-hooks/purity` | 1 |
| E90 | `web/src/modules/front-office/person-export/export-dialog.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E91 | `web/src/modules/front-office/person-export/export-menu.tsx` | `react-hooks/refs` | 3 |
| E92 | `web/src/modules/front-office/person-export/export-menu.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E93 | `web/src/modules/platform/frame.tsx` | `@typescript-eslint/no-unused-vars` | 1 |
| E94 | `web/src/modules/platform/saas/export/export-page.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E95 | `web/src/modules/platform/saas/plan-change-panel.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E96 | `web/src/runtime/checklist.tsx` | `react-hooks/exhaustive-deps` | 1 |
| E97 | `web/src/runtime/checklist.tsx` | `react-hooks/immutability` | 2 |
| E98 | `web/src/runtime/checklist.tsx` | `react-hooks/set-state-in-effect` | 1 |
| E99 | `web/src/runtime/other-documents.tsx` | `react-hooks/set-state-in-effect` | 1 |

## Rows for the Lead (P-314: builders never edit BACKLOG.md)
1. **PIPE9-B (route sweep baseline):** review the 24 held routes B1-B24. Move each to ALLOW with its reason (most are sign-in doors, token pages or local fake providers), or guard it. The sweep fails when a held route is dropped without a decision (G13).
2. **PIPE9-E (eslint baseline):** fix the 99 rows E1-E99 (246 findings), most of them react-hooks and no-unused-vars. Each fix prunes eslint-suppressions.json with `eslint --prune-suppressions`.
3. **PIPE9-K (two-step reset, KNOWN):** on the local identity stand-in, an Owner/Admin reset does not invalidate the old authenticator. The key is derived from the staff id, and set-up is not asked again. Check whether the real pool (Cognito) behaves the same; if so, a reset must force a new key.
4. **PIPE9-W (database walls):** lifting all 213 forced database walls was not caught by the cross-tenant walk, because the app checks hold. A suite that proves the walls alone (the app's check removed) belongs with check_csw4_walls/pf12_walls. runtime_case has no wall yet (#5865).
5. **PIPE9-G (own-migration test):** own-migration-guard.py names a test, check-own-migration-guard.sh, that does not exist. Add it, or fix the name.
6. **Main's red suites (found on #5888):** check_qa165_taiwan_israel_api, check_qa165_readiness_paths_api, check_qa395_q8a_counts and check_runtime_r1c fail in main's own merge-queue batch since PL-16. check_fo3st3_types_browser J-T3 (Asia/Dubai) fails on main alone, depending on the time of day.
7. **PIPE9-X (API keys):** when API keys (row X-5) arrive, check_pipe9_cross_tenant.ts X3 fails on purpose. Add firm A's key reading firm B's rows to the walk then.

## Questions (for the Lead; the lane cannot message across sessions, desk 7 relays)
1. **Recovery code (P-946 P9 says "plus a recovery code"):** Release 1 has no recovery codes; question 3 decided recovery by an Owner/Admin reset. P9 tests that reset path, not a code. Recommendation: accept the reset as the recovery for Release 1, and add a code test when recovery codes are built. Founder's call if not.
2. **Blocking without a report-only trial (P-717 (b)):** P7's gates block from merge, as P-946 asked. This is the same exception P-949 (a) granted for P1/P4. Recommendation: record it for P7 too.

Rows were not written to BACKLOG.md, STATE.md, RULES.md or DECISIONS.md (P-314, P-949 (b)). No `.claude/lane` file. max_parallel_checks unchanged at 6.

Reviewer: the fresh reviewer agent runs on the exact pushed head that holds this file. Its verdict is staged in the lane's answer, which desk 7 relays; it is not a commit (L-PIPE9 brief: push nothing after the Approve).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowGbBJQjvJDbT7fKwZ
