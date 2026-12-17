Title: qa: close-by-evidence shard 3 — open Minors QA-505 to QA-1064: 1 fixed, 56 still, 2 not checked

**Run:** /qa explore close-by-evidence, shard 3 of the bulk Minor close sweep (the founder, 16 Dec). Main **4cb1d34531** (origin/main at 17:14 IST). Records only: one TSV, no app code, no edit to `qa/BUGS.md` or `qa/BUGS-CLOSED.md`. Lane QA-CLOSE-SWEEP applies these verdicts.

**File:** `product/qa/reports/2026-12-16-close-shard-3.tsv` — one line per open Minor row of `qa/BUGS.md` numbered QA-505 to QA-1064 (59 rows; QA-1059 is Major, so it is not in the shard): QA id · fixed | still | not-checked · main sha · evidence · reason.

**Counts: 1 fixed · 56 still · 2 not-checked (59 rows).**
* **Fixed (1):** QA-516. MINOR-BATCH-F3 is on main: the refusal's words stay on the form line until the next upload, and a counted read-back says "Barcodes n of m read" in words (`web/src/runtime/forms.tsx:131-133`; `tests/check_forms_minor_batch_f3_browser.ts`).
* **Not checked (2):** QA-657 needs a real cloud restore drill. QA-755's open question needs a read-only query on the Mac's demo database. Neither can be checked from a cloud copy.
* **Still (56):** each line gives the file:line on main, or a check that still fails, as its evidence.

**How it was checked:**
* **Isolated copy of main:** a git worktree at 4cb1d34531. The golden copy `qa_shard3` (:4477) was built with `tools/demo-golden.sh 4477`, which printed PASS, then restarted with PLATFORM_IDENTITY=local. :4400 was never touched.
* **Walked on screen:** QA-505 (Team at 375 px, as the Owner) and QA-509 (the submitted family case's questionnaire, as staff). Both still happen.
* **Pure checks run, all still failing:** `tests/qa/qa_pl16_wording.ts` (QA-1064), `tests/qa/check_qa920_922_clock_words.ts` (QA-922), and `item-proof.mjs detect` (QA-607). For QA-841, PostgreSQL in this container answers "localtime" with 22023, as the row says.
* **The rest is code read:** for every row, its cited files were compared with main. 292 non-test files changed since the 15 Dec sweep (3896d0d92f). Of the files these rows cite, only seven changed: `retainers/service.ts`, `case-decision.tsx`, `cases.tsx`, `templates-page.tsx` (message templates), `messages.ts`, `link-page.tsx` and `trust/party.tsx`. Each was re-read on main.
* **Screenshots** are local only (png is git-ignored). The TSV names them, with the measured widths for QA-505.

**Seen in passing (not logged here; shards do not edit BUGS.md):** the Team table's "Last sign-in" column reads "12/16/2026, 11:54:40 AM", an all-number date with no zone, the same class as QA-922. It could be folded into QA-922 or QA-505.

**Clean-up:** the isolated copy was stopped and its database dropped, and the worktree was deleted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqXPZLQaUcPGZ8Dn8z
