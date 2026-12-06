qa: capability R1.54 — the BoldSign sandbox signing works end to end (walk 1); one Major Gap, QA-878

Lead 32's ask, 6 Dec, local qa on the Mac, main 7312709e4. Builds on #5283 (the earlier "not scored" record). The founder started the copy in his own Terminal, because a Claude Code session's sandbox cannot start one. Live AI off, US$0, no priced call.

* Free read `GET api-ca.boldsign.com/v1/document/list` = 200 with the Keychain sandbox key.
* **Walk 1 (copy r154a), against P-916's narrowed Done when: PASS.** A retainer was sent by screens to the **BoldSign sandbox** (provider BOLDSIGN). The client signed through our door: emailed link, code, consent, then BoldSign's frame. The representative signed. The sealed PDF and the audit file were fetched from BoldSign, hashed and downloadable with the same sha256, and listed in the person's documents. An uploaded one-page PDF was signed by two people, filed on both, and did not move the prospect. Refusals 422 and 401.
* The webhook leg is a local relay (`tests/qa/r154-boldsign-hook-relay.mjs`, in #5283) on Lead 32's three conditions. The live webhook proof is a staging item.
* New: **QA-878** Gap Major (no screen for the representative's countersignature), **QA-879** journey gap (j_54 signs only on the stand-in page), **QA-880** UX Minor (vendor thank-you words and advert, early "has been signed").
* Walk 2 on a fresh copy follows on this branch (BoldSign's 50/h limit).
* Report: `product/qa/reports/2026-12-06-capability-r154-boldsign.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
