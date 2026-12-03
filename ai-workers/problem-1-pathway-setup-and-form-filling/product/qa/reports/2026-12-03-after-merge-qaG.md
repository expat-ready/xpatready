# qa after-merge, lane G: walk lines from 3 Dec 09:4x IST

Cloud qa lane G for Lead 5 (Opus 5.5 medium, P-788), replacing qa D (stopped; its hand-over #4704: merges owed after 9bc22f15a, R1.60/R1.107 re-walk). Isolated copies :4471-:4476 only, CI's Sample data, live AI off, US$0. Branch `claude/vibrant-keller-gtwk9h`. Watching main every 5 min.

**Verdict on main d2ff37d43 (09:50 IST):** no regression from the merges below. One new finding outside them: **QA-820 (Bug · Major), R1.6's journey j_6 stops at W1 step 2 on two fresh copies** (accept lands on Home, the journey waits for My account). R1.6 stays Works until a GitHub run of j_6 on main's head shows it (P-339). R1.111 stays Works.

## Walk lines (merges to main after 9bc22f15a, #4684)
| Merge | Landed (IST) | Main | App code? | Walk | Verdict |
|---|---|---|---|---|---|
| #4629 lane D hand-over records | 08:33 | 7b815f828 | no (product/qa only) | — | no regression; app the same as 9bc22f15a |
| #4502, #4505 enforcement sprint records | 08:33-08:34 | 06e2df2dc, 92a5d8d8b | no (product/design only) | — | no regression |
| #4404 lab L2 challenge file | 08:34 | 4e75ae6c9 | no (product/screens only) | — | no regression |
| #4413 records P-839-P-841, BACKLOG rows | 08:35 | 9435c2ce7 | no (BACKLOG, DECISIONS, RULES) | — | no regression |
| #4542 qa hand-over note (1 Dec) | 08:35 | 9c000a626 | no (product/qa only) | — | no regression |
| #4671 lab audit records | 08:36 | 0166f8421 | no (product/design only) | — | no regression |
| #4704 qa D hand-over | 09:03 | 331ca3733 | no (product/qa only) | — | no regression |
| #4552 tests: check_csd6 DW6 same-week rule on pinned clocks | 09:12 | 9d1249bd7 | tests only (`tests/check_csd6_reads_keep.ts`) | GitHub: item-proof 47029663572 prove skipped, walks 47029663370 no journey planned. Here: check_csd6_reads_keep 51/51 twice (:4472) | no regression; the DW6 check no longer depends on today's week |
| #4690 qa E records R1.64 R1.66 R1.3; j_64 W2 race fixed (QA-817); QA-818 check | 09:12 | ce049f8e7 | tests only (j_64 W2, tests/qa/check_qa818_case_document_scan_gate.ts) | GitHub: walks 47029682920 job 143991274535 **j_64 20 PASS 0 FAIL**. Here: j_64 20/20 twice; check_qa818_case_document_scan_gate 2/4 twice (A and B fail: SCANNING and QUARANTINED case documents are served, 200 with the PDF), as filed: the check fails until the gap is fixed (now QA-819 after #4713's renumbering) | no regression; QA-817 fixed (closed by qa H in #4713) |
| #4678 R1.5 PF-4bs part 2b: Cognito sign-in adapter (API, recorded answers) | 09:16 | 6cee989ee | yes (identity/session sign-in.ts, cognito-sign-in.ts, platform-staff-read.ts, ports contract, suite, fixture) | GitHub: walks 47030271873 job 143993347893 **j_5 28 PASS 0 FAIL**; item-proof 47030271876 prove skipped. Here: check_pf4bs_sign_in 89/89 twice (no server: SignInPort's contract on LocalSignIn and CognitoSignIn); on :4471 j_5 28/28 twice, check_pf4bs_signin_page_browser 30/30 twice | **no regression; R1.5 parts missing (passkeys, lock-out on leaving, later PF-4bs parts), no verdict (P-606)** |
| #4706 lab clean-up checklist | 09:23 | 52d3f0203 | no (product/design only) | GitHub: walks 47031149778 no journey planned | no regression |
| #4713 qa H records R1.64 R1.66 R1.3 R1.75; QA-817 closed, QA-818 → QA-819 | 09:4x | d2ff37d43 | no (product/qa only) | — | no regression |
| #4709 tooling: migration slots, a new schema area uses the shared slot | 09:57 | 22d647b28 | no (product/tools migration-slots.py, test-spd-2.sh) | test-spd-2.sh 103/103 twice | no regression; app the same as 52d3f0203 |
| #4716 qa G records (this report, QA-820) | 09:58 | b802cf7b0 | no (product/qa only) | clauses check clean (302, 0 problems) | no regression |
| #4718 qa G records (#4709, #4716 lines) | 10:1x | f8bada1cb | no (product/qa only) | — | no regression |
| #4656 R1.62 PF-4pa part 1: a client activates their portal account with a password (migration `20261202120000_platform-client-identity__pf4pa_client_credential`) | 10:2x | a5176c1dc | yes (api client-identity activation.ts, credential.ts, routes.ts; prisma schema and migration; suites) | GitHub: walks 47036747662 no journey planned, item-proof 47036747757 prove skipped (no j_62 yet). Here (after `prisma generate` for the new table; before it the suite's first run failed 500 on `prisma.platform_client_credential` undefined, a stale local client, not the app): check_pf4pa_activation 52/52 twice (live link + 12-char password → session, /api/portal/me as that client, ACTIVE, one audit line, one SIGN_IN event; used, 7-day-old, resent and re-invited links refused 404 in words), check_pf4p_client_identity 67/67 twice; check_forms_qa53 52/52 twice on fresh copies (the migration applied by isolated.sh; a third run on a reused copy failed `the demo loads 409`: copy reuse, not counted) | **no regression; R1.62 parts missing: PF-4pa part 2 (sign-in with email and password), PF-4pm (merge closes the portal account), the portal screens and the progress stream; no verdict (P-606)** |
| #4721 qa G records (#4656 line) | 10:3x | e26237e35 | no (product/qa only) | — | no regression |
| #4711 R1.58 FO-7s3b part 1c: Refund to client from trust (panel; the route refuses the client's own name as another payee) | 11:0x | e04d2d8dd | yes (client-money trust/service.ts, web trust/refund-to-client.tsx, party.tsx; browser suite) | GitHub: walks 47041796294 job 144031816685 **j_58 24 PASS 0 FAIL**; item-proof 47041796255 prove skipped. Here (two fresh copies, web rebuilt by isolated.sh, AI_LIVE=off): check_fo7s3c_refund_browser 33/33 twice; j_58 24/24 twice; j_111 18/18 twice (R1.111's statement and exports beside the new refund) | **no regression; R1.58 parts missing: FO-7s3b part 1d (Pay from trust on issue), part 2 (To move), part 3 (another case's money), FO-7m (monthly trust check); no verdict (P-606).** R1.111 stays Works |
| #4730 records: lab clean-up progress, CI quick wins, AWS staging needs | 11:0x | 884a4cf41 | no (product/design only) | — | no regression; app the same as e04d2d8dd |
| #4732 qa G records (#4711, #4730 lines) | 11:3x | 624bbf1c0 | no (product/qa only) | — | no regression |
| #4657 R1.113 PF-113 part 1: platform-wide maintenance mode, schema + runtime (migration `20261202233700_shared__pf113_maintenance`; a guard on every `/api` path except `/api/system/*`, `/api/health*`) | 11:4x | 5a4a58600 | yes (api platform/maintenance guard, state, routes, bypass; feature; prisma; suites) | GitHub: walks 47045090352 no journey planned, item-proof 47045090469 prove skipped. Here (after `prisma generate`): check_pf113_maintenance 26/26 twice, check_pf4s_system_signin 104/104 twice, check_pf19r_every_sender 21/21 twice. Guard installed and off, two fresh copies (migration applied, AI_LIVE=off): j_5 28/28, j_58 24/24, j_64 20/20, j_111 18/18 on each; /api/health 200 | **no regression (every walked route answers as before with maintenance off); R1.113 parts missing: PF-113 part 2 (console page, indicator, the firm and client app's maintenance page), no verdict (P-606)** |
| #4735 qa G records (#4657 line) | 12:0x | c2ed00c1e | no (product/qa only) | — | no regression |
| #4734 pipeline: approvals policy, narrower risky list (founder merge) | 12:3x | fb3168220 | no (`.claude/approvals.yml` only) | approvals.yml parses; check-approvals-policy PASS twice (enforcing, catch-all rule, 27 protected paths, 25 no-sign-in door files strict) | no regression; app the same as 5a4a58600 |
| #4748 qa G records (#4734 line) | 12:4x | 37a23d70c | no (product/qa only) | — | no regression |
| #4750 pipeline: deploy, staging alone; production optional until its role variable is set (founder merge) | 13:0x | 5f996c714 | no (`.github/workflows/deploy.yml`, deploy RUNBOOK) | deploy.yml parses (yaml); no deploy check in the repository to run; not dispatched (a deploy is outside qa) | no regression; app the same as 5a4a58600 |
| #4751 tooling: PR opener, a builder lane's branch with a body file gets a draft PR | 13:1x | 8893dfc40 | no (product/tools qa-pr-opener.sh, its check) | check-qa-pr-opener 62/62 twice | no regression; app the same as 5a4a58600 |
| #4766 qa G records (#4750 line) | 13:3x | 6f1366fa0 | no (product/qa only) | — | no regression |
| #4738 qa I records R1.5 R1.36 R1.91 (Partial; QA-831-833) and two qa checks (tests/qa) | 13:3x | 32f838c9d | tests/qa only | clauses check 302, 0 problems; no duplicate QA ids in BUGS.md | no regression; app the same as 5a4a58600 |
| #4757 pipeline: approvals policy, paid Code Review on request only; gate files still founder-merged (founder merge) | 13:4x | 40ef0bb19 | no (`.claude/approvals.yml`, CONTRIBUTING.md, its check) | approvals.yml parses; check-approvals-policy PASS twice on main 40ef0bb19 ("enforcing, a catch-all rule, no seat for people, Code Review named in no rule, 17 gate paths blocked with no override"). Noted: the check no longer lists the 25 no-sign-in door files as strict (it did at #4734); a founder policy change, not a test finding | no regression; app the same as 5a4a58600 |
| #4771 qa G records (#4751, #4766, #4738, #4757 lines) | 14:0x | 9f549a526 | no (product/qa only) | — | no regression |
| #4742 R1.60 FO-7s3n part 1: the bell's words and link for a prepared deposit request (trust-request labeller) | 14:2x | 9269df9e9 | yes (client-money trust/notification-labels.ts, feature wiring, web notifications contract; suite) | GitHub: walks 47068517020 job 144121788670 **j_60 22 PASS 1 FAIL** (was 21/23: W3b now passes; W4 fails, needing FO-7s3a part 2, the trust request list, which no R1.60 part lists). Here (three fresh copies, web rebuilt, AI_LIVE=off): check_fo7s3n_trust_request_label 17/17 twice; j_60 21/2 three times (W4 as on GitHub; W3b fails here: the step reads the bell before its list loads, **new QA-834**, test only); j_105 19/3 twice (parts missing) | **no regression; R1.60 re-walked: parts missing FO-7s3r and the trust request list (FO-7s3a part 2, no R1.60 part names it: question for the Lead), no verdict (P-606)** |
| #4712 qa F records R1.58 R1.61 R1.105 R1.106 (QA-816 closed; j_105 changed) | 14:3x | 5cb69174c | tests only (j_105) | GitHub: walks 47069055501: j_58 24/0, j_61 17/3, j_105 19/3, j_106 4/6 (every FAIL names a missing part, as before); here j_105 19/3 twice | no regression |
| #4782 qa G records (#4742, #4712 lines; QA-834) | 14:2x | ac879a01e | no (product/qa only) | — | no regression |
| #3650 R1.22 PF-11 part 1b: firm export hygiene (shared contract `ports/firm-export.ts`, stricter) | 14:5x | b5a68301f | yes (api platform/firm-export service.ts, bypass; ports contract; suite) | GitHub: walks 47070223670 no journey planned, item-proof 47070223718 prove skipped. Here (two fresh copies, AI_LIVE=off): check_pf11_firm_export 59/59 twice; j_21 17/17 twice (ends at R1.22's first step); j_105 19/3 twice (parts missing, as before) | **no regression; R1.22 parts missing (PF-11 later parts and panel, PF-5 part 2, per its row), no verdict (P-606)** |

## Smoke near the change (identity) and R1.111
* **R1.111 (Works):** j_111 18/18 twice on :4473 on main 52d3f0203 (the app is the same on d2ff37d43). No merge since its GitHub Works runs (item-proof 47014252507, walks 47014261849, on c4f09d6d2) touched client money's statement or exports except #4659 and #4662 (pay from trust, signing link), both walked by lane D with j_111's neighbours green. Stays Works. For the Lead: a walks run of j_111 on main's head would refresh its run id.
* **R1.6 (Works), j_6:** run 1 on the copy shared with j_111: 46/2 (P1-A3 money-keys line count; copy reuse, not counted); run 2 same copy 47/1 (seats limit reached: the first run's people). On two fresh copies (:4474, :4475): **48 PASS, 0 FAIL, then exit 1**: `j_6.ts:238` waits 30 s for `[data-account]` with the new Billing and finance person's email after Accept. A probe copy of the journey (scratch, deleted) caught the page: `/home`, the header names the person, Sign out shown, so the person is signed in; Home has no `[data-account]` (only My account's details list has it). The callback page sends every hand-off to Home (PF-18h, `callback-page.tsx:61-62`). **New QA-820.** No GitHub j_6 run exists in the last 60 walks runs, so the row is not demoted here (P-339).

## Rows the merges name
* R1.5 (#4678): parts missing, no verdict.
* R1.64 (#4690, #4713): qa E and qa H already scored it Partial in those PRs; j_64 green on GitHub and here.
* R1.62 (#4656, merged 10:2x IST): part 1 walked above, parts missing, no verdict. R1.113 (#4657, merged 11:4x IST): part 1 walked above, part 2 missing, no verdict.
* R1.60: re-walked on #4742 (FO-7s3n part 1), j_60 22/1 on GitHub; parts missing FO-7s3r and the trust request list; no verdict. R1.107: FO-7s3r not merged; re-walk when it lands.

## Could not test
* Dispatching walks or item-proof on main from this session (lane D was refused; not tried again): the Lead runs j_6 and j_111 on main's head.
* Headed walk by a person: these merges are API, tests and records; j_5's screens were walked headless at the journey's widths.
* Coverage (c8) and the graph: not rerun for a test-only and an API-adapter merge in this window.

## Questions for the tech lead
1. Please start Actions › walks on main with journeys "j_6 j_111": j_6 decides QA-820 (red on GitHub → R1.6 held and re-scored; green → a local-only failure, closed), j_111 refreshes R1.111's run id on main's head.
3. R1.60 W4 needs FO-7s3a part 2 (the trust request list), which no R1.60 part lists: should it be added to R1.60's parts (a BACKLOG row)?
2. QA-820: should an accepted invitation land on Home (PF-18h, the code today) or My account (what j_6 W1 step 2 waits for)? If Home, the fix is j_6's wait (screens lane).

## Suggestions
* *Later · Scaffolding:* j_6 shares state across runs on one copy (seats, audit lines); a note in its usage line that each run needs a fresh copy would save the next qa a false red.

## Hand-over
* **15:0x IST 3 Dec: hand-over (context near 70%), lane G stops; the main watch is stopped.** Walk lines complete to b5a68301f (#3650); every merge from #4629 to #3650 has a line here and a merged or open qa PR (#4716, #4718, #4721, #4732, #4735, #4748, #4766, #4771, #4782 merged; this push holds #4782's merge and #3650).
* **Next qa lane:** `/qa after-merge`, from this file: (1) walk every merge after b5a68301f (`git log --first-parent b5a68301f..origin/main`); (2) re-walk R1.107 when FO-7s3r lands, and R1.60 when FO-7s3r and the trust request list land; (3) R1.111 stays Works, refresh its run id with a GitHub walk of j_111 on main.
* **Open, waiting on the Lead (PR comments):** #4716: walks `j_6 j_111` on main to decide QA-820 (R1.6 j_6 stops at W1 step 2; R1.6 not demoted until a GitHub run shows it) and Home vs My account after Accept; #4782: add FO-7s3a part 2 to R1.60's parts? and QA-834 (j_60 W3b race, test only, runtime lane).
* Local-copy notes for the next lane: run `npx prisma generate` in studio after a merge with a new table (else suites 500 on an undefined model); start a fresh copy per j_6 run (it lends seats and writes audit lines); restore `product/screens/*` screenshots the journeys rewrite before committing (`git checkout -- product/screens/`); a push while our records PR is labelled `queued` is refused by B193: wait for its merge.
* 14:4x IST: walk lines complete to 5cb69174c (#4712); new QA-834.
* 13:5x IST: walk lines complete to 40ef0bb19 (#4757).
* 13:3x IST: walk lines complete to 32f838c9d (#4738).
* 13:0x IST: walk lines complete to 5f996c714 (#4750).
* 12:3x IST: walk lines complete to fb3168220 (#4734).
* 11:5x IST: walk lines complete to 5a4a58600 (#4657). Both named merges walked; next: R1.60/R1.107 when FO-7s3n/FO-7s3r land, and any later merge.
* 11:1x IST: walk lines complete to 884a4cf41 (#4730). Next: #4657 R1.113.
* 10:3x IST: walk lines complete to a5176c1dc (#4656). Next: #4657 R1.113.
* 10:0x IST: walk lines complete to b802cf7b0 (#4716).
* 09:50 IST: walk lines complete to d2ff37d43 (#4713). Watching main; next: #4656 R1.62 and #4657 R1.113 when they merge, R1.60/R1.107 when FO-7s3n/FO-7s3r land.
