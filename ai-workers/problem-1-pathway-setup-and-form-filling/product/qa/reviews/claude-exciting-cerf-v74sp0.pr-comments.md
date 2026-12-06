# PR comment lines for expat-ready/xpatready#5293 (branch claude/exciting-cerf-v74sp0; PF-4bp concept r2.1 and part 1), for Lead 33 and the desk to post

This cloud lane cannot open the PR or comment on it (the qa PR opener App opens it from `claude-exciting-cerf-v74sp0.pr-body.md`).
Post each line as its own comment, in this order, if not already posted.

0. **First, for the desk:** #5293 was opened from this branch's first body file, before the fresh reviewer's I1. Replace its title and body with `claude-exciting-cerf-v74sp0.pr-body.md` at the head: the title is its `Title:` line, the body everything after it. The old title names a relying party `app.staging.lab.expatready.com` and an `xr:passkeyRp` setting, which are reverted. This lane's PR edit was refused.

## Answer to Lead 33's comment on #5293 (6 Dec 00:56 UTC: "no gate line yet ... a diff-only re-review on the new head first")

That re-review was already done before the comment.
* After b6861fe4ad, a fresh reviewer reviewed the whole head 41675d2cfb and found I1 (staging is in domain mode, passkeys live).
* 085cddb8d1 reverts the `xr:passkeyRp` code. Under deploy/cdk, `lib/` and `README.md` equal origin/main; only `test/passkey-rp.test.ts`, a pin test, remains.
* The fresh reviewer's round 2, diff-only `41675d2cfb..085cddb8d1`, approved it with 0 Important (`screens/PF-4bp/review-fresh.md`). Line 5 below stages that verdict; b6861fe4ad is not to be posted.
* Everything after 085cddb8d1 is records only: this file and the review file.

Question for the tech lead: post line 5 on the head as it stands, or run a records-only round first? Recommend posting it (REVIEW.md §6). This lane's PR comment was refused, so the answer is here.

## For the desk: the founder's early look (one question, recommendation first)

1. **Question for the founder (PF-4bp, R1.5 passkeys; the board is `product/screens/PF-4bp/design/board.html`, concept §4 and §9):**
   Staff will be able to sign in with a passkey (fingerprint, face or device PIN) instead of password plus code. Where should we offer "Add a passkey"?
   * **A (recommended): only in My account › Profile**, next to "Two-step sign-in". No new card, no other screen moves; people who want it find it where their sign-in settings are, as on GitHub and most banks.
   * B: also a one-time card after a password sign-in ("Sign in faster next time", with Not now remembered). More people would add one, but it puts a new card on Home and touches another screen.
   Consequence of A: fewer people try passkeys at first; we can add the card later as its own small row.

## For the tech lead (Lead 33, from Lead 32's brief)

2. Question for the tech lead (concept r2 §9, recommendation first): (1) a second staff app client `Passkey` with a client secret for USER_AUTH, so the public client id never signs anyone in around our door (its secret supplied at deploy; the guard takes both ids)? (2) our own WebAuthn check over `node:crypto` for the local stand-in (passkeys in memory, no migration, no new package), rather than a library through STANDARDS §1? (3) split the row's page PR into API then page (3 PRs in all, row text says 2)? Recommend yes to all three. The challenge's Lead response section (`screens/PF-4bp/challenge.md`) is yours to fill.
3. Question for the tech lead: part 1 became a pin test (`deploy/cdk/test/passkey-rp.test.ts`), not a new setting. Staging is in domain mode (`xr:domain=lab.expatready.com`), and both staff pools already take passkeys with relying party `staging.lab.expatready.com`, which covers app.staging.lab.expatready.com (4 Dec AWS read). An earlier draft's `xr:passkeyRp` is reverted. Recommend: part 1 counts as done with the pin.
4. Not here (named in the PR body): the row's own Done-when (virtual-authenticator browser test, another relying party's passkey refused, QA-643 re-tested) belongs to parts 2 and 3.

## Gate line (do NOT post the earlier `Reviewer: Approve b6861fe4ad…`: it approved reverted code)

5. `Fresh reviewer: Approve 085cddb8d1c5e114d8db91928c8a38b910a92bf7` (`screens/PF-4bp/review-fresh.md`, rounds 1 and 2; 0 Important open). The fresh reviewer's round 1 found I1 (staging is in domain mode, passkeys live), which was fixed in 085cddb8d1, and round 2 approved that commit. The commit after it, which adds this list, its round 2 section and the step 0 line, is records only (REVIEW.md §6). Post this line on the branch head after checking that with the compare API.
