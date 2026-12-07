# PR comments for branch claude/screens-passkey-page (PF-4bp part 3, R1.5 passkeys; PR #5767) — the Lead posts these

Comment 1 (the review rounds so far, the worse of reviewer and breaker each round):

Reviewer: Changes c783e3e9d (round 1: reviewer Changes, breaker Changes)
Reviewer: Changes 9be752bc8de9d48568f3be46bf1c0cfa778ffee0 (round 2: reviewer Approve, breaker Changes R2-M1)
Fresh reviewer: Changes 93761559dab3166d58b55059da3bf1f674af533e (round 3: fresh reviewer Approve on the whole head, breaker Changes R3-M1)
Fresh reviewer: Block de17e5537c8922b4df0c6306a05d0ffe9e885a8a (round 4: breaker Approve, fresh reviewer Block on R4-1)

Comment 2 (question for the tech lead, the one open Important; the lane stopped here under the brief's 3-tries rule: the decoy has needed a fix in rounds 1, 2 and 3):

Question for the tech lead (recommendation first): R4-1 (fresh reviewer) — on Cognito, a server task that has served no real passkey start answers an unknown email with a default decoy shape that has no `rpId`, while a real start's options carry Cognito's `rpId`; so after each deploy, until a real start on that task, a decoy may be told apart (BR-5). It cannot be seen or tested here: Cognito passkeys answer 503 until part 4 creates the Passkey client, so no real Cognito option exists to copy. **Recommend option (c):** accept for part 3 with this one line, and put "decoy before a task's first real start has Cognito's fields in Cognito's order" in part 4's staging proof (with R3-2's refusal timing). The alternative (a) gives CognitoPasskeys a configured relying-party id and Cognito's field order now, which would be guessed (Unconfirmed) without the pool. If accepted, post:

Lead accepts R4-1 for part 3: Cognito passkeys are off (503) until part 4; the decoy's Cognito shape is checked in part 4's staging proof.

Then the lane (or a fresh reviewer) posts the final line on the head, and the Lead marks the PR ready and adds the label "review: approved":

Reviewer: Approve <full head SHA>

Comment 3 (body refresh): the PR body on GitHub is the first version; please refresh it from `product/qa/reviews/claude-screens-passkey-page.pr-body.md` (the lane's `gh api -X PATCH` was refused by hook P-911).
