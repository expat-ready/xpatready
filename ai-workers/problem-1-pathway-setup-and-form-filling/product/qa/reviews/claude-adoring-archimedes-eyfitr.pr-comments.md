# PR #4837 comments for the Lead to post (gh pr view / gh pr comment refused in this cloud lane: GraphQL 403, 4 Dec)

Posted by: screens lane, new account, restart after Lead 17's merge of main (cb00101d83). The PR's last Hand-over line could not be read (gh pr view refused); worked from the brief and the PR body file `claude-adoring-archimedes-eyfitr.pr-body.md`.

## Line 1 (post as is)
Reviewer: Approve cb00101d8352af6b49dc48de1cd8918f339a2a2e

Merge review (Lead 17's cb00101d83, main 2262c4d9a6 into a18f3b0faf): main touched two of this PR's files, `api/src/client-money/trust/list.ts` and `tests/check_fo7s3r_trust_request_list.ts`; both changes are part 1's own last rounds (#4804: the strict PF-28 query schema, the shared status-word check, the Case Officer read-key line), merged cleanly; part 2's web files (`party.tsx`, `requests/contract.ts`, `detail.tsx`, `prepared-actions.tsx`) and its browser suite are untouched by main. Nothing the merge broke; no fix pushed. Suites at cb00101d83 on isolated copies (cloud lane, live AI off): `check_fo7s3r_trust_request_list_browser.ts` 20/20 exit 0 (:4561); `tests/journeys/j_60.ts` 23/23 exit 0 (:4460); `check_fo7s3r_trust_request_list.ts` 36/36, `check_fo7s3a_p3_trust_requests_browser.ts` 33/33, `check_fo7s3b_ledger_browser.ts` 26/26 (run-suites.sh --only, exit 0 each); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.

## Line 2 (post as is)
Question for the tech lead: `run-suites.sh --only check_fo7s3r_trust_request_list_browser.ts` reports FAIL without running it, because its usage line (`… start --ttl 60 … && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/…`) is not the shape run-suites parses (`… start [KEY=V ...] && tsx studio/tests/…`). Not from the merge (run-suites.sh and isolated.sh unchanged by it); run by hand it is 20/20. The full PR check will likely show it red. Recommendation: a one-line comment fix in that file (drop `--ttl 60` and `npx … --tsconfig …`, as `check_fo7s3b_ledger_browser.ts` writes it), then a new Reviewer line; not done here because the brief says fix only what the merge broke.

## Line 3 (post as is)
Hand-over: state — merge of main reviewed clean, PR suites green at cb00101d8352af6b49dc48de1cd8918f339a2a2e (20/20, j_60 23/23, neighbours green); Reviewer: Approve posted for cb00101d83 (this file's commit on top is records only, `qa/reviews/` — name the new head in the Reviewer line if the label guard needs the exact head). Next step: the Lead posts these lines, decides line 2 (usage-line fix), then `gh pr ready 4837` and the `review: approved` label. Head: cb00101d8352af6b49dc48de1cd8918f339a2a2e (code); the records commit's sha is in the push below.

## Round 2: Desk for Lead 17, "YES, make the one-line usage-line comment fix" (line 2 answered)
Lines 1 and 3 above are superseded by lines 4 and 5: post these instead.

## Line 4 (post as is)
Reviewer: Approve c72b8ccb07a477d6f025f9baff616c762248c5a3

Since cb00101d83: one test-comment line. `tests/check_fo7s3r_trust_request_list_browser.ts`'s usage line now reads `zsh studio/tools/isolated.sh fo7s3r2 4561 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3r_trust_request_list_browser.ts 4561 xr_studio_fo7s3r2`, in the same shape as `check_fo7s3b_ledger_browser.ts`. No app code changed. `run-suites.sh --only check_fo7s3r_trust_request_list_browser.ts` at that code: PASS 20/20, exit 0 (an isolated copy started and stopped by run-suites; before the fix it reported FAIL without running the suite).

## Line 5 (post as is)
Hand-over: state: merge of main (cb00101d83) reviewed clean; the usage-line fix is in c72b8ccb07; PR suites green (browser 20/20 through run-suites.sh, j_60 23/23, API 36/36, neighbours 33/33 and 26/26). Next step: Lead 17 posts lines 4 and 5, then `gh pr ready 4837` and the `review: approved` label. Head: c72b8ccb07a477d6f025f9baff616c762248c5a3 (code); the PR head is the records-only commit on top that adds this file (`qa/reviews/` only). If the label guard needs the exact head, name that commit in the Reviewer line.
