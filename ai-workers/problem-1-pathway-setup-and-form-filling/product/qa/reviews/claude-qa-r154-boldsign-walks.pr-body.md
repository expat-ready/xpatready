qa: capability R1.54 — PASS on two BoldSign sandbox walks (P-916 Done when); QA-888 (FO-6ds), QA-879, QA-880

Lead 32's ask, 6 Dec, local qa on the Mac, main 7312709e4. Builds on #5283 (the earlier "not scored" record). The founder started the copy in his own Terminal, because a Claude Code session's sandbox cannot start one. Live AI off, US$0, no priced call.

* Free read `GET api-ca.boldsign.com/v1/document/list` = 200 with the Keychain sandbox key.
* **Walks 1 and 2 (fresh copies r154a and r154b), against P-916's narrowed Done when: PASS on both, step for step.** Both clauses are confirmed in `clauses.tsv`. The CAPABILITIES row stays Partial: Works needs a GitHub pack (P-339), and that waits on QA-879's j_54 BoldSign mode. The Lead rules. A retainer was sent by screens to the **BoldSign sandbox** (provider BOLDSIGN). The client signed through our door: emailed link, code, consent, then BoldSign's frame. The representative signed. The sealed PDF and the audit file were fetched from BoldSign, hashed and downloadable with the same sha256, and listed in the person's documents. An uploaded one-page PDF was signed by two people, filed on both, and did not move the prospect. Refusals 422 and 401.
* The webhook leg is a local relay (`tests/qa/r154-boldsign-hook-relay.mjs`, in #5283) on Lead 32's three conditions. The live webhook proof is a staging item.
* New: **QA-888** Gap Major (no screen for the representative's countersignature; Lead 33: FO-6ds's, does not hold R1.54), **QA-879** journey gap (j_54 signs only on the stand-in page), **QA-880** UX Minor (vendor thank-you words and advert, early "has been signed").
* Report: `product/qa/reports/2026-12-06-capability-r154-boldsign.md`.
* Merged origin/main 6 Dec (Lead 37: conflict in `qa/BUGS.md`, P-270). Main had taken QA-878 for R1.91, so this branch's QA-878 became QA-887; main then gave QA-887 to a runtime bug (Lead 37), so it is now **QA-888** (Lead 38, second merge of main, 6 Dec). QA-879 and QA-880 keep their numbers: main's FO-6jb row and j_54 already cite QA-879. Suites (`run-suites.sh --changed`): 5 PASS, 1 quarantined (check_screen01_api.ts, P-205).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
