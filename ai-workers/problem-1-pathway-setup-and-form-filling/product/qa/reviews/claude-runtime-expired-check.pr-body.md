Title: runtime: R1.80 QA612-EXPIRED-CHECK — an identity check stops counting once its document expires; the panel says "Expired" (P-1025, QA-612)

No migration, no schema change. The identity list's answer gains one field, `expired` (front-office identity contract, `web/src/modules/front-office/compliance/identity/contract.ts`; not a `contracts/` file). Live AI off, US$0.

## Explainer
What changed: before this PR, the retainer Send counted any recorded identity check, so a check of a passport that expired last month still cleared the "No identity check" warning. The panel also never said a document had expired. Now a check counts only while its document is in date. That means no expiry was given, or the expiry is on or after the firm's today, in the firm's time zone. This is the same rule FO-13i part 2 uses to refuse a past expiry, so an expiry of today still counts today.
* Send for a signer whose only checks have expired still sends, with the warning "No in-date identity check is recorded for <name>." on the answer and the audit line. The warning code stays `NO_IDENTITY_CHECK`.
* On the person's Identity check panel, an expired check's row shows an "Expired" mark beside its expiry date. When every check has expired, the panel shows the Send's warning word for word.
Why: P-1025 (the founder, 14 Dec, answering QA-612): "an identity check stops counting once its document expires, and the panel shows 'Expired'". This is the firm's own rule (P-735). Legal point: Unconfirmed: no counsel.
What could break: other places that read identity checks (person export, firm export, demo seed) only list checks and decide nothing, so they are unchanged. FO-13i's own refusal now uses the shared `inDate` rule; its suite still passes 27/27.

## Plan
1. One rule in `compliance/identity/service.ts`: `firmToday` and `inDate`. `countingChecks` filters a person's checks with that same `inDate`, never a second copy as a query filter (review r1 I-1).
2. The retainer Send's warning uses `countingChecks`, and the list answer gains `expired`.
3. On the panel: the "Expired" mark, and the in-date warning when every check has expired.
4. Tests: a new API suite and a QA-612 case in the panel's browser suite, plus the mutation.

## Done when; stop after 3 tries
A test shows that a check whose passport expired yesterday no longer clears the warning and reads "Expired" on the panel, and that an in-date check still counts. A mutation that ignores expiry FAILS it.
* `tests/check_qa612_expired_check.ts` (API, test clock): on day 0, a signer whose only check expires on the firm's today gets no warning, and neither does one whose only check has no expiry. Then a check with an expiry of today is recorded and the clock moves one day on. Send then warns "No in-date identity check is recorded for Client X Sample." on the answer and the audit line, and the list says `expired: true`. An in-date check gives no warning and `expired: false`.
* `tests/check_fo13s_identity_browser.ts`, QA-612 case: a passport that expired yesterday shows "Expired" on its row and the in-date warning on the panel. One expiring today shows neither.

## Checks and results
* `check_qa612_expired_check.ts`: **9 passed, 0 failed**. Mutations, each run on its own:
  * At 2b1c047ed1, expiry ignored (`inDate` always true and the count ignoring expiry): **2 FAILs**.
  * At 6f1e66257c, `countingChecks` ignoring expiry: **1 FAIL** (the expired Send's warning).
  * At 6f1e66257c, `>=` changed to `>` in `inDate`: **5 FAILs**.
  * At 6f1e66257c, a null expiry not counting: **1 FAIL** (the no-expiry Send).
  * Restored after each: 9/0.
* `check_fo13s_identity_browser.ts`: **39/39 passed**. `check_fo13i_identity.ts`: **27 passed, 0 failed**.
* `graph.mjs --check` **exit 0**; `count-any.mjs --against origin/main` **exit 0** (413 = 413); `run-suites.sh --changed origin/main..HEAD` selects ALL, because a shared file is touched. Here I run the 21 suites that use the identity check or the retainer Send, by `--only`; all **21 PASS, exit 0** at 3ae4ec5479. They include fo5_retainers 248/0, fo5s retainer screens 66/66, fo6 signing 71/0, fo13c 46/0, pf6b 42/0 and ir2c demo 16/0. The PR's GitHub check runs the rest.

Mutation: compliance/identity/service.ts countingChecks returns every check, expiry ignored -> check_qa612_expired_check.ts FAILS (the expired Send's in-date warning); inDate >= changed to > FAILS 5; a null expiry not counting FAILS 1
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (QA612, QA-612, expired identity), open PRs (expir, identity, QA-612), main's code (`git grep -i expir` in retainers/ and compliance/identity/), qa/BUGS.md (QA-612 is the source bug); none
Docs read: none (no new library API; the Send counts a person's checks in code with the shared `inDate` rule, no new Prisma query form)

On the demo: at :4400, open a lead whose identity check has an expired document. Its row shows "Expired" and the panel shows the in-date warning. Then send that person's retainer: the answer carries the in-date warning.
Cost: US$0. Context share: small.

## Review
* Round 1 on 2b1c047ed1 (`qa/reviews/qa612-expired-check-review-r1.md`): Changes, 1 Important.
  * I-1: the Send's count wrote the in-date rule a second time as a Prisma filter, and the expiry-day and no-expiry cases were untested. Fixed in 6f1e66257c: one `inDate` rule, and both Sends are tested, each with its mutation.
  * The reviewer also checked time zones (four session zones), the other callers, the warning and audit lines, and the panel. No other findings. Journey score 9/10.
* Round 2 on 6f1e66257c, diff only (`qa/reviews/qa612-expired-check-review-r2.md`): **Approve**, 0 findings. The reviewer confirmed 9/9 passing and reran the `>=`→`>` mutation (5 FAILs) and the null-expiry mutation (1 FAIL).
* Round 3, a fresh reviewer (REVIEW.md §6, no earlier round on this PR), whole head c673409fa5224dd702980180bdb04baef939ed77 (`qa/reviews/claude-runtime-expired-check.review-r3-fresh.md`): **Approve**, 0 Important, 2 Nit, 0 Pre-existing. Reruns: qa612 9/0, fo13i 27/0, fo13s browser 39/39 (exit 0); mutations `>=`→`>` (5 FAILs) and the Send counting every check (1 FAIL), both restored. Journey score 9/10.
  * Nit 1 (two reads in the retainer Send, `retainers/service.ts:627-628`, only the warning's wording can race): left as is, a Nit.
  * Nit 2 (this body's "Docs read" line named a Prisma `count` the code no longer has): fixed in this body.
* Commits after c673409 change only this branch's own records files (`qa/reviews/claude-runtime-expired-check.*`), the records tail reviewer-gate carries.

## Questions
Two questions from the reviewer, left out of this row (they are not in its Done when).
1. **A panel left open past the firm's midnight** shows "Expired" only after the list loads again. Recommendation: no change. The Send, where the rule matters, always decides on the server.
2. **A retainer already sent is not warned again** when its signer's document expires later. Recommendation: the tech lead decides whether a follow-up row is wanted. P-1025 speaks of the check counting, and the warning is on Send.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovBqA66bSCbBr6BJPb
