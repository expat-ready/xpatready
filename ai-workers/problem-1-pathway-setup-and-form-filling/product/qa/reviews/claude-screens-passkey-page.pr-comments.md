# PR comments for branch claude/screens-passkey-page (PF-4bp part 3, R1.5 passkeys; PR #5767) — the Lead posts these

Comment 1 (the review rounds so far, the worse of reviewer and breaker each round):

Reviewer: Changes c783e3e9d (round 1: reviewer Changes, breaker Changes)
Reviewer: Changes 9be752bc8de9d48568f3be46bf1c0cfa778ffee0 (round 2: reviewer Approve, breaker Changes R2-M1)
Fresh reviewer: Changes 93761559dab3166d58b55059da3bf1f674af533e (round 3: fresh reviewer Approve on the whole head, breaker Changes R3-M1)
Fresh reviewer: Block de17e5537c8922b4df0c6306a05d0ffe9e885a8a (round 4: breaker Approve, fresh reviewer Block on R4-1)

Posted by Lead 52 on #5767 (7 Dec): comment 1's round lines, "Lead accepts R4-1 for part 3 …", and the body refresh.

Comment 2 (round 5, fresh reviewer, diff-only since de17e5537 after the Lead's acceptance of R4-1: Approve 9089edfc4, 1 Nit fixed in records). The final line names the head that holds this file: a file cannot carry its own commit's id, so the lane gives that full SHA in its PR comment, confirmed diff-only (records only) by the round 5 fresh reviewer. Post it as:

Reviewer: Approve <full head SHA from the lane's PR comment>

Then mark the PR ready and add the label "review: approved". Nothing is pushed to this branch after that head.

Comment 3 (for your ruling, one line each, recommendation first):

Try counter: recommend accepting the omission of concept BR-2's per email + address counter for part 3 — the per-address limit (25 tries in 15 minutes, test "R1.5 BR-2 fail (m1)") and one try per attempt already hold, Cognito adds its own per-user throttling, and a per-email counter lets anyone lock a known person out; revisit with part 4's staging proof.

Part 4 row: recommend one row PF-4bp part 4, runtime lane, 2 PRs — (1) PasskeyPort list and remove on both adapters with the contract, BR-4 passkey MFA on/off and the reset clean-up, the Cognito refresh cookie through the Passkey client (SECRET_HASH); (2) the Profile list with Remove — then the staging proof on the real pool (registration and sign-in, the decoy's Cognito shape and refusal timing (R4-1, R3-2), whether 4+ passkeys need a wider decoy count), which is what lets R1.5 say Completes.

Earlier text (kept, P-188): the question and recommendation for R4-1, answered by the Lead's acceptance above.

Comment 2 (question for the tech lead, the one open Important; the lane stopped here under the brief's 3-tries rule: the decoy has needed a fix in rounds 1, 2 and 3):

Question for the tech lead (recommendation first): R4-1 (fresh reviewer) — on Cognito, a server task that has served no real passkey start answers an unknown email with a default decoy shape that has no `rpId`, while a real start's options carry Cognito's `rpId`; so after each deploy, until a real start on that task, a decoy may be told apart (BR-5). It cannot be seen or tested here: Cognito passkeys answer 503 until part 4 creates the Passkey client, so no real Cognito option exists to copy. **Recommend option (c):** accept for part 3 with this one line, and put "decoy before a task's first real start has Cognito's fields in Cognito's order" in part 4's staging proof (with R3-2's refusal timing). The alternative (a) gives CognitoPasskeys a configured relying-party id and Cognito's field order now, which would be guessed (Unconfirmed) without the pool. If accepted, post:

Lead accepts R4-1 for part 3: Cognito passkeys are off (503) until part 4; the decoy's Cognito shape is checked in part 4's staging proof.

Then the lane (or a fresh reviewer) posts the final line on the head, and the Lead marks the PR ready and adds the label "review: approved":

Reviewer: Approve <full head SHA>

Comment 3 (body refresh): the PR body on GitHub is the first version; please refresh it from `product/qa/reviews/claude-screens-passkey-page.pr-body.md` (the lane's `gh api -X PATCH` was refused by hook P-911).

Comment 4 (after ci's types job went red on a7cb49860, Lead 53 on #5767): the 17 null-narrowing errors in tests/check_pf4bp_passkey_page_browser.ts are fixed (tests only), and Lead 53's read is folded in (passkey-door.ts: the stand-in finish refuses an answer for another person than the attempt named, with a fail test; 2 lines). Row test 41/41 then (42/42 at 640446c49, after the decoy-count test fix below), typecheck.mjs PASS. A fresh reviewer checks the diff from a7cb49860 to the new head without writing a file; the lane gives that head's full SHA and the verdict in its PR comment (a file cannot carry its own commit's id). Post it as:

Reviewer: Approve <full head SHA from the lane's PR comment>

Then the Lead read, ready and the label "review: approved", as before.

Comment 5 (Lead 54's ruling, 20:2x IST: push the decoy-count test fix, then a fresh reviewer reads only a7cb49860..<new head>). A fresh Opus reviewer, its own context, no file written, diff-only a7cb49860c78d440a1fb2c8a69c1a76cd8d64585..640446c49cfb5c888b817fbf841c5711191ac808: 0 Important, 2 Nit. The Nits: (1) the in-process decoy-count check draws a random key and stops at the third count seen, so it is not fully reproducible (about 3e-7 failure chance) — for L-4bp4, a fixed key and all 40 emails; (2) this file's comment 4 still said 41/41 — fixed here. Row test 42/42 twice on :4445, typecheck.mjs PASS (15 known, web 0). The commit holding this file changes this file only. Post alone on its line:

Reviewer: Approve 640446c49cfb5c888b817fbf841c5711191ac808

Comment 6 (Lead 54, 20:5x IST: fix the failed batch's parts; rejoin only on a green full run plus a "Batch failures covered:" line, then the diff-only Approve on the code head). The PR body's Checks now opens with the "Batch failures covered:" line. Code head a6e139dd456aa6df18dfabca0628ccf6e7fe7592 = a merge of main (no conflict: merge-tree's tree equals the merge's) plus `exact: true` on two "Sign in" clicks. A fresh Opus reviewer, its own context, no file written, diff-only 640446c49..a6e139dd4: 0 Important, 0 Nit (this PR's own files unchanged by the merge). The commit holding this file changes review files only (this file and the PR body). Post alone on its line, then start the full run (workflow_dispatch, pr 5767, head = the PR's head):

Reviewer: Approve a6e139dd456aa6df18dfabca0628ccf6e7fe7592
