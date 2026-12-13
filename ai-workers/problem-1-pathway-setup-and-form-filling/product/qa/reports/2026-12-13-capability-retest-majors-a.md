# qa capability retest — Majors A (QA-885, QA-867, QA-866, QA-843, QA-842, QA-921, QA-817), 13 Dec

Started by Founder desk 2 on the founder's ask (Major bugs to 0). Cloud qa lane, branch `claude/qa-retest-majors-a-1213`.
Runs on main 010f9a31ec; main moved to fd0a6e0bd7 during the run with no change under `studio/api`, `web/src`, `tests`, `prisma`, `tools` or the bug files, so every run below stands for fd0a6e0bd7. Each app run on its own fresh isolated copy (never :4400). Live AI off, US$0, no model call.

## Verdict
6 of 7 settled: **5 closed** (QA-843, QA-842, QA-867, QA-866, QA-921), **QA-817 leftover line removed** (it was closed on 3 Dec), **QA-885 not retested: needs staging (a keyed run)**. Open Majors from this set: 7 → 1.

| Bug | Command (from `prototype/`, unless named) | Result | Verdict |
|---|---|---|---|
| QA-843 | `cd studio/api && npx tsx ../tests/check_fo7r_statement.ts`; same for `check_fo7r_statement_send.ts` (each makes its own scratch database) | 46/0 exit 0; 43/0 exit 0 at 05:28 UTC | Closed |
| QA-843 (window control) | the same two, with `platform.time_zone`'s default set to America/Los_Angeles in `api/src/platform/settings.ts:221` for the run only (reverted; firm day 12 Dec, UTC day 13 Dec, the bug's condition) | 46/0 exit 0; 43/0 exit 0 | (proof that the checks take the firm's day) |
| QA-842 | `zsh studio/tools/isolated.sh qa_842 4476 start --ttl 20 PLATFORM_IDENTITY=local && trap '… stop' EXIT && tsx studio/tests/check_qa814_manual_lead_seed.ts 4476 xr_studio_qa_842` | 7/0 exit 0: unseeded firm → 201, setup seeded once, same Add → same lead, bad Add → 422 | Closed |
| QA-867 | `zsh studio/tools/isolated.sh qa_867 4479 start --ttl 15 PLATFORM_IDENTITY=local && trap '… stop' EXIT && node studio/tests/qa/check_qa867_legal_links.cjs 4479` (new) | 3/0 exit 0: from /sign-up the three links open "Terms of Service", "Privacy Notice", "Data Processing Terms", each under the Sample data ribbon; direct URLs also 3/3 | Closed |
| QA-866 | `zsh studio/tools/isolated.sh qa_866 4594 start --ttl 30 PLATFORM_IDENTITY=local && … tsx tests/check_qa866_upload_menu_focus.ts 4594 xr_studio_qa_866`; `node studio/tests/journeys/walk.mjs j_70` | 6/6 exit 0; j_70 29/0 exit 0; no 401 in the run | Closed |
| QA-921 | `node studio/tests/journeys/walk.mjs j_100`; `… walk.mjs j_77` | j_100 27/0 exit 0; j_77 77/0 exit 0 | Closed |
| QA-817 | `node studio/tests/journeys/walk.mjs j_64` twice | 27/0 exit 0, twice | Leftover line removed (row in BUGS-CLOSED since 3 Dec) |
| QA-885 | needs `walks-stripe` j_57 at head (Stripe test key; not in the cloud) | not run | Open: not retested, needs staging |

## QA-885 detail
The last keyed walks-stripe on main is [49042630396](https://github.com/expat-ready/xpatready/actions/runs/49042630396) on 80f2916683 (13 Dec 00:03 UTC): j_57 27 PASS 0 FAIL (W4 pays 4242…, W5 Paid, W6 declines 4000…0002 with the processor's reason, W9 reaches R1.58's first step). From 80f2916683 to head the app diff touches `case-checklist.ts`, notifications, tasks, `checklist.tsx` and an evidence migration; nothing under `client-money/`, the card rail or `j_57.ts`. `stripe-rail.ts:63` keeps `allowed_payment_method_types: ["card"]`. Strong evidence that it is fixed, but the rule is a green run at head, so the bug stays open.

## Notes
* The walks rewrote six tracked screenshots under `product/screens/CS-D1u/` (j_64's journey shots). They are restored, not committed.
* The first run of the new legal check failed because the container lacked the browser build of the studio's own Playwright (`chrome-headless-shell-1248`). Environmental: the check now launches through `acceptance/lib/launch-options.cjs`, as the other qa checks do, and passed 3/0.
* The QA-843 window control changes the app's default zone for one run in a scratch tree. It is not committed and not an app fix.
* No suites, coverage or graph this round: the scope is these seven retests.

## Questions for the Lead
1. QA-885: dispatch `walks-stripe` (j_57) on main's head, or say which scheduled keyed run qa should read. A green j_57 at head closes it.
2. `CURRENT-LEAD.md` on main names Lead 2; the starting message named Lead 4. This report goes to the PR only (a cloud lane cannot reach a local session).

## Suggestions
* *Later · Scaffolding*: walk.mjs runs should not write into tracked `product/screens/` folders (j_64 overwrote CS-D1u shots); point the journey's shots at the walk's out-dir.
