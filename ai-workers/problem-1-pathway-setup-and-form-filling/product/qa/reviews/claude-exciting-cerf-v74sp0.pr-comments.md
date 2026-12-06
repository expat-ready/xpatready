# PR comment lines for branch claude/exciting-cerf-v74sp0 (PF-4bp concept r2 and part 1), for Lead 32 and the desk to post

This cloud lane cannot open the PR or comment on it (the qa PR opener App opens it from `claude-exciting-cerf-v74sp0.pr-body.md`).
Post each line as its own comment, in this order, if not already posted.

## For the desk: the founder's early look (one question, recommendation first)

1. **Question for the founder (PF-4bp, R1.5 passkeys; the board is `product/screens/PF-4bp/design/board.html`, concept §4 and §9):**
   Staff will be able to sign in with a passkey (fingerprint, face or device PIN) instead of password plus code. Where should we offer "Add a passkey"?
   * **A (recommended): only in My account › Profile**, next to "Two-step sign-in". No new card, no other screen moves; people who want it find it where their sign-in settings are, as on GitHub and most banks.
   * B: also a one-time card after a password sign-in ("Sign in faster next time", with Not now remembered). More people would add one, but it puts a new card on Home and touches another screen.
   Consequence of A: fewer people try passkeys at first; we can add the card later as its own small row.

## For the tech lead (Lead 32)

2. Question for the tech lead (concept r2 §9, recommendation first): (1) a second staff app client `Passkey` with a client secret for USER_AUTH, so the public client id never signs anyone in around our door (its secret supplied at deploy; the guard takes both ids)? (2) our own WebAuthn check over `node:crypto` for the local stand-in (passkeys in memory, no migration, no new package), rather than a library through STANDARDS §1? (3) split the row's page PR into API then page (3 PRs in all, row text says 2)? Recommend yes to all three. The challenge's Lead response section (`screens/PF-4bp/challenge.md`) is yours to fill.
3. Question for the tech lead: part 1 became a pin test (`deploy/cdk/test/passkey-rp.test.ts`), not a new setting. Staging is in domain mode (`xr:domain=lab.expatready.com`), and both staff pools already take passkeys with relying party `staging.lab.expatready.com`, which covers app.staging.lab.expatready.com (4 Dec AWS read). An earlier draft's `xr:passkeyRp` is reverted. Recommend: part 1 counts as done with the pin.
4. Not here (named in the PR body): the row's own Done-when (virtual-authenticator browser test, another relying party's passkey refused, QA-643 re-tested) belongs to parts 2 and 3.

## Gate line (do NOT post the earlier `Reviewer: Approve b6861fe4ad…`: it approved reverted code)

5. FRESH_REVIEWER_LINE
