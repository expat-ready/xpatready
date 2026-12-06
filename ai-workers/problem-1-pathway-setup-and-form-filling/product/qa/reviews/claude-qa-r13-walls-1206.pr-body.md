qa: capability R1.3 — Partial (unchanged). PF/FO walls hold; the case side waits on CS-W4 (#5286); new QA-896, QA-897, QA-898

Lead 39's ask, 6 Dec. Cloud qa run on main **de676f74**, which holds #5314 (CS-W3 part 4 export and Studio, merged as ab9df4d41). Live AI off, US$0.

**R1.3 stays Partial. Both clauses are `not`.** R1.3's text needs CS-W4, and CS-W4 part 1 (#5286) is still open.

* **Suites, on fresh copies, twice:**

  | Suite | Round 1 | Round 2 |
  |---|---|---|
  | check_pf12_walls | 110/110 | 110/110 |
  | check_csw2_cases | 21/21 | 21/21 |
  | check_csw2_cases_3b | 27/27 | 27/27 |
  | check_csw2_answers | 26/26 | 26/26 |
  | check_csw3_firm_scope (#5314's suite: it extended this file, no new one) | 160/160 | 160/160 |
  | check_pf117_deactivate_handover (touched by #5314) | 34/34 | 34/34 |

* **Two-firm walk** (new `tests/qa/check_qa_r13_two_firm_walk.ts`): sample-firm and sample-solo, one Owner each, signed in on the card. Two fresh copies, at 1440 px and 400 px: **30 passed, 3 failed** both times, the same 3.
* **PF/FO holds by screen, URL, API and database.** B typing A's lead URL gets "Lead not found". Each firm's list shows only its own lead. B's token is refused on 4 reads and 4 writes of A's records, and nothing changes underneath. The app role with B's firm set reads none of A's `fo_lead` or `fo_person` rows.
* **QA-896 (Major):** B, signed in, types `/cases/<A's case>` and sees A's whole case. The `/cases` pages run as the Studio's simulated person. `GET /api/runtime/cases/<A>` with only `x-actor: user-O` answers 200 with no session at all.
* **QA-897 (Major, clause 1):** the case side is not walled at the database. A's `runtime_case` row reads for B's firm. 52 of 184 `firm_id` tables are not forced, and 6 of 40 `case_id` tables are forced. 4 case tables have no `firm_id` (CS-W2 `evidence`).
* **QA-898 (Major, clause 2):** no merge-queue gate on real case walls. The CS-W3 checks run against a fixture.
* **CS-W3 census on main:** ALLOW 4, PROVEN 54, SETS_FIRM 11. It was ALLOW 25 on 5 Dec.
* **No GitHub run on de676f74 ran the R1.3 pack** (P-339). #5314's PR ci skipped its shards, and item-proof skipped prove.
* Report: `product/qa/reports/2026-12-06-capability-R1.3.md`. CAPABILITIES R1.3 and clauses.tsv are updated, and the 3 rows are in `qa/BUGS.md`.

**Questions for the tech lead** (also in the report):
1. Is QA-896 Critical (cross-firm data through the UI) or Major (the labelled Q2 scaffolding)? Should reads through the persona door be closed in production, as QA-621 did for case opening?
2. Who owns CS-W2 `evidence` (4 case tables with no `firm_id`)?

Not done: the built-in browser (none in a cloud session; the walk is headless Playwright), the :4400 read-only walk, c8 coverage, axe and 200 % zoom. Lead 39's session is local and cannot be messaged from the cloud, so this PR is the record.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQctm6mMsXCtnzxgJc
