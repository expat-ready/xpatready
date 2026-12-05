# Comments for the Founder desk to post on the PR (this session cannot open or comment on PRs)

## 1. Review round 1 (post as one comment)
Reviewer (Opus, P-303) round 1 on 09a951559707b1a2a42020b863b1cfda4eadc674 (the tests commit): Approve. 0 Important, 2 Nit, 1 Pre-existing; full text in `product/screens/MAIN-FIRM-DAY/review.md`.
* Nit 1 (import of `firmDay` mid-`try` in check_fo7r_statement_send.ts): kept as is: the file already loads `MoneyStatement` and `auditEvent` the same way a few lines below; changing it would need a new round for no behaviour change.
* Nit 2 (statement S1/S3/S5 lines still use the UTC day): kept: they follow the statement's own UTC periods and passed inside the window (46/46). Not changed here (one small PR).
* Pre-existing: `trust/service.ts:317,346` (and document dates `:147,:210,:248`) count the UTC day while the panel counts the firm's: question for the tech lead in the PR body (recommend one runtime row with a fixed-clock test inside the window).

## 2. The Approve line (post once, after checking the note below)
Reviewer: Approve 09a951559707b1a2a42020b863b1cfda4eadc674

Note: the commits after 09a9515597 add only this folder (`product/screens/MAIN-FIRM-DAY/`: pr-body.md, README.md, review.md, this file), the hand-over because the PR could not be opened here; no code. A file cannot name the SHA of the commit that adds it, so the line above names the reviewed tests commit. Check `git diff --stat 09a9515597..<head>` shows only this folder, then post `Reviewer: Approve <full head SHA>` with the head's SHA, mark the PR ready, and add the label `review: approved`.
