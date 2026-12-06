# PR #5289 (QA-877, R1.118: plan-gated features record their usage line): comments for the PR

Posted by: runtime lane (branch claude/epic-mayer-ydav4k), 6 Dec, for Lead 33 (the brief was Lead 32's). A cloud lane cannot post as the opener or mark ready; post these as they are.

## Status (one comment)
QA-877 wired: `featureUsed` at the three plan-gated entry points on main (new invitation, single and batch: staff_invite; new case: case_open; new file through the upload rail: document_upload). A demo firm's events are kept and the nightly count leaves them out at run time (SA-9-23), so a demo firm adds nothing to any Usage number. `check_qa877_feature_usage.ts` 15/15 twice on fresh copies at f3e96ee29b; touched suites green (check_pf118_snapshot 45/0 after the demo fix; csd1u 30/30; pf15_limits 69/0; pf15c 11/11; pf4c 24/0; pff2 52/0; pf4_identity 120/120 by its usage line). graph.mjs and count-any exit 0. No migration. Live AI off, US$0. Copilot: no findings on the draft yet; the lane answers them when they come.

## Lead read needed (read-first path)
`api/src/platform/identity/service.ts` is on `product/tools/lead-read-paths.txt` (line 30, permissions: roles and identity). The diff there is one import and two lines: `await featureUsed(actor.firmId, PLAN_GATED.staffInvite)` after `invite`'s transaction commits, and the same in `inviteBatch` only when a row was invited. No permission, role, seat or guard logic changed. The lane asks for the Lead's read line on the PR.

## Questions for the tech lead (three comments, one each)
1. Question for the tech lead: "plan-gated" read as the three entry points that check the plan's limits. qa had recommended the five SA-9-9 modules; assessments run and automatic messages sent are not plan-gated on main, and SA-09 marks the plan-gated feature list FOUNDER-CONFIRM (open item 5). Recommendation: keep these three; add one line per feature when PF-17's or SA-12's feature list lands.
2. Question for the tech lead: resending an invitation and reactivating someone also check seats but are not a new use, so they record nothing. Recommendation: keep that.
3. Question for the tech lead: Demo › Sample case opens a case through `createCase`, so it records `case_open` (the button is closed in production, QA-621). Recommendation: leave as is.

## Review rounds
* Round 1 on 81cb835a572f6857f8627551a8e7d271ca4ed5bc: Changes (I1 fail side for case_open and document_upload; N2 zone; N3 run lines). All fixed in 3235872fe7.
* Round 2 on 3235872fe74ce3f33083d033ea79cfa31f32e27a: Approve (N4: limit put back outside restore; fixed in f3e96ee29b).
* check_pf118_snapshot then failed SA-9-23 (the write-time demo skip); fixed in e70e6ad560. Fresh reviewer (REVIEW.md §6) on e70e6ad560b80c4886a47f97e1e886a7a14c0935, the whole head: Changes (I1 records said "a demo firm writes none"; N1 restore; N2 unbound note); all fixed in f3e96ee29b and 2408a921d3. Fresh reviewer on the diff since: Approve, 0 Important. Two Nits left, with reasons, so the approved head stays the last code: N3 (on a non-fresh copy that hits one of the check's two STOP lines, the plans' seats stay at 100; isolated copies are fresh and stopped after the run); N4 (the Done-when bullet's opening words "adds none" where the brackets say "the nightly Usage numbers count none of them"; the brackets are the test).

## Gate line (post as is)
Fresh reviewer: Approve 2408a921d31fd8a545394f4e39dbf9f8d1df073d
Reviewer: Approve 2408a921d31fd8a545394f4e39dbf9f8d1df073d

2408a921d3 is the head the reviewer approved; f3e96ee29b is the last commit with code. The commit after it adds only this `qa/reviews/` records file, so if the label guard needs the exact head, name the PR's head at posting time: `git diff 2408a921d3 HEAD -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` is empty.

## CI fix after the ready check (6 Dec, ~01:2x UTC)
`parts (8)` failed on 59869ff124: `check_fo15b_assessment_api.ts` DW8, "the 17 public, link and portal controllers and the 231 files they import never reach the assessment code or tables — [api/src/platform/analytics/nightly.ts]". This PR's: the upload rail (imported by the link-upload controller) imported `analytics/usage.ts`, which imported `nightly.ts` only for `BUSINESS_ZONE`, and nightly's count query names the assessment table. Fix in 982a9db997: `BUSINESS_ZONE` moved to its own `analytics/zone.ts` (value unchanged; `nightly.ts` re-exports it), `usage.ts` imports it from there. The check was not loosened. check_fo15b_assessment_api 40/0, check_pf118_snapshot 45/0, check_qa877_feature_usage 15/15 on a fresh copy. A fresh reviewer on the diff 59869ff124..982a9db997 re-ran DW8's walk (231 files with the leak before, 229 files and no leak after): Approve, 0 findings.

## Gate line for the new head (post as is)
Fresh reviewer: Approve 982a9db997b8346ee525eabba3bcf368cef8bc04
Reviewer: Approve 982a9db997b8346ee525eabba3bcf368cef8bc04

982a9db997 is the last commit with code; the commit after it adds only this records file.
