# #4841 (CS-D1 part 3): lines for the PR (branch claude/stoic-hawking-vatrp4)

Batch failures covered: 47263289797, regression job 144809515477 (16 capabilities on the checkpoint: only C6.4 red twice, C6.4-screen crashed at 6/7 waiting 15 s for Received; C6.17, C6.11, C7.6, C7.7, C8.3, C10.2 and the rest green) and ci job 144824038631 (red only because regression was), cause #4841 (batch of one, tested alone on main: the checklist upload now needs a staff session and gate B started copies without the run line's PLATFORM_IDENTITY=local, so C6.4-screen could not sign in), fix 35cae1916c1142b1bbc6615b4c25f5d3140572b5 (gate-b.mjs passes a run line's start settings; C6.4-screen signs the officer in; check-gate-b's 3 new checks failed first, 236/236 now; gate B on the checkpoint: C6.4-screen 17/17, C6.4 30/30).

Reviewer: Approve ef3af9aadc7745f15e17d78b7d0fc76ddd5bc68d

(Diff review of 0932330..35cae19: 0 Important, 1 Nit, the start-setting filter is a denylist, not an allowlist. ef3af9a adds only the hand-over line in pr-body-part3.md; the commit after it adds only this file.)

--- comment ---

Answer to Lead 16 (C6.4 on the checkpoint, 4 Dec): the cause is this PR. The checklist line's upload now goes through the staff upload door, which needs the officer's staff session; gate B started its copies without the run line's start settings, so C6.4-screen could not sign in, the upload was refused (401), the line never reached Received and `waitFor` timed out at 15 s (the crash counted as 6/7). Fix in 35cae1916c1142b1bbc6615b4c25f5d3140572b5: gate-b.mjs passes a run line's KEY=VALUE start settings to isolated.sh (as run-suites does; *_LIVE and ANTHROPIC_API_KEY dropped), and C6.4-screen names PLATFORM_IDENTITY=local and signs the officer in (it stops with a named reason if it cannot). Fail first: check-gate-b's 3 new checks failed, 236/236 after. Proof at head c4b477590b6875a5daa671db8884f5f4e99f0414 (isolated copies through gate B, GATE_B_DATA=checkpoint, live AI off): C6.4-screen.test.ts exit 0, 17/17 (the pack prints 17 checks when it runs to its end; 6/7 was the crash count), C6.4.test.ts 30/30, "Gate B: passed".

Batch failures covered: 47263289797 (#4841 alone on main) and 47265747326 (#4858 stacked on #4841), each regression job (144809515477, 144817566655: of 16 capabilities only C6.4 red twice, C6.4-screen crashed waiting for Received) and its ci job (144824038631, 144831543778: red only because regression was), cause #4841 (staff upload door; gate B copies had no local staff sign-in), fix 35cae1916c1142b1bbc6615b4c25f5d3140572b5 (gate B on the checkpoint at c4b4775: C6.4-screen 17/17, C6.4 30/30); #4858 not the cause.

Reviewer: Approve c4b477590b6875a5daa671db8884f5f4e99f0414 (the commit after it adds only this answer to this file)

--- comment (fresh runtime lane, 4 Dec, for Lead 17: posting refused, gh pr comment needs GraphQL) ---

Reviewer: Approve ec70a3649ab9bee5ebabcc6743957061582542c5

(Fresh runtime lane, diff-only review of 0932330c19..ec70a3649a, Lead 17's C6.4 ask: 0 Important, 1 Nit (start-setting filter is a denylist of *_LIVE and ANTHROPIC_API_KEY, not an allowlist), 1 Pre-existing (setup_vv_m3.ts S7a "Cannot PUT /api/library/fees" and S2w fail on this copy; files outside this diff). gate-b.mjs: runPlan collects KEY=VALUE after "start", runPack passes them to isolated.sh start only; plan is in scope. Proof on isolated copies of the head, live AI off: check-gate-b.mjs 236/236 exit 0; C6.4-screen.test.ts exit 0, 17/17 (its full run; the queue's 6/7 was the crash count); C6.4.test.ts 30/30 exit 0; check_vv_prepare_api.ts 42/42 exit 0; graph.mjs --check exit 0. Merge is the founder's (gate-b.mjs is pipeline): not labelled.)

Hand-over: CS-D1 part 3 (R1.64) diff-only review of 0932330c19..ec70a3649a done, Approve ec70a3649ab9bee5ebabcc6743957061582542c5, C6.4-screen 17/17 on an isolated copy (Lead 17 asked 7/7: the pack prints 17 checks when it runs to its end); state: lines in this file, not posted (gh pr comment refused, GraphQL 403); next step: the Lead posts the Reviewer and Hand-over lines on the PR, then the founder merges #4841 by hand (gate-b.mjs is pipeline; no label); head ec70a3649ab9bee5ebabcc6743957061582542c5 (the commit after it adds only this file).
