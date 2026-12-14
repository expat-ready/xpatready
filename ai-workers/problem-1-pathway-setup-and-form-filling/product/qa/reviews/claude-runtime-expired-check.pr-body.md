Title: runtime: R1.80 QA612-EXPIRED-CHECK — an identity check stops counting once its document expires; the panel says "Expired" (P-1025, QA-612)

No migration, no schema change. The identity list's answer gains one field, `expired` (front-office identity contract, `web/src/modules/front-office/compliance/identity/contract.ts`; not a `contracts/` file). Live AI off, US$0.

## Explainer
What changed: before this PR, the retainer Send counted any recorded identity check, so a check of a passport that expired last month still cleared the "No identity check" warning. The panel also never said a document had expired. Now a check counts only while its document is in date. That means no expiry was given, or the expiry is on or after the firm's today, in the firm's time zone. This is the same rule FO-13i part 2 uses to refuse a past expiry, so an expiry of today still counts today.
* Send for a signer whose only checks have expired still sends, with the warning "No in-date identity check is recorded for <name>." on the answer and the audit line. The warning code stays `NO_IDENTITY_CHECK`.
* On the person's Identity check panel, an expired check's row shows an "Expired" mark beside its expiry date. When every check has expired, the panel shows the Send's warning word for word.
Why: P-1025 (the founder, 14 Dec, answering QA-612): "an identity check stops counting once its document expires, and the panel shows 'Expired'". This is the firm's own rule (P-735). Legal point: Unconfirmed: no counsel.
What could break: other places that read identity checks (person export, firm export, demo seed) only list checks and decide nothing, so they are unchanged. FO-13i's own refusal now uses the shared `inDate` rule; its suite still passes 27/27.

## Plan
1. One rule in `compliance/identity/service.ts`: `firmToday`, `inDate` and `countingChecks`.
2. The retainer Send's warning uses `countingChecks`, and the list answer gains `expired`.
3. On the panel: the "Expired" mark, and the in-date warning when every check has expired.
4. Tests: a new API suite and a QA-612 case in the panel's browser suite, plus the mutation.

## Done when; stop after 3 tries
A test shows that a check whose passport expired yesterday no longer clears the warning and reads "Expired" on the panel, and that an in-date check still counts. A mutation that ignores expiry FAILS it.
* `tests/check_qa612_expired_check.ts` (API, test clock): a check with an expiry of today is recorded, then the clock moves one day on. Send then warns "No in-date identity check is recorded for Client X Sample." on the answer and the audit line, and the list says `expired: true`. An in-date check gives no warning and `expired: false`.
* `tests/check_fo13s_identity_browser.ts`, QA-612 case: a passport that expired yesterday shows "Expired" on its row and the in-date warning on the panel. One expiring today shows neither.

## Checks and results
* `check_qa612_expired_check.ts`: **7 passed, 0 failed**. Mutation (`inDate` always true, `countingChecks` ignoring expiry): **2 FAILs**, the list's `expired: true` and the Send's warning. Restored: 7/0.
* `check_fo13s_identity_browser.ts`: **39/39 passed**. `check_fo13i_identity.ts`: **27 passed, 0 failed**.
* `graph.mjs --check` **exit 0**; `count-any.mjs --against origin/main` **exit 0** (413 = 413); `run-suites.sh --changed origin/main..HEAD`: running (result added here when it ends).

Mutation: compliance/identity/service.ts inDate returns true and countingChecks drops the expiry filter (expiry ignored) -> check_qa612_expired_check.ts FAILS 2 (the list's expired: true; the Send's in-date warning)
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (QA612, QA-612, expired identity), open PRs (expir, identity, QA-612), main's code (`git grep -i expir` in retainers/ and compliance/identity/), qa/BUGS.md (QA-612 is the source bug); none
Docs read: none (no new library API; Prisma `count` with an OR on a DATE column, as used elsewhere in this code)

On the demo: at :4400, open a lead whose identity check has an expired document. Its row shows "Expired" and the panel shows the in-date warning. Then send that person's retainer: the answer carries the in-date warning.
Cost: US$0. Context share: small.

## Review
* Round 1 on 2b1c047ed1: in progress (Opus reviewer agent).

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovBqA66bSCbBr6BJPb
