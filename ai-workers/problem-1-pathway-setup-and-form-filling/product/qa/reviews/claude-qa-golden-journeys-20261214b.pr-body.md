qa: golden journeys 14 Dec (b), batch 5 — GJ3 walked by screens on main f383b08e10: part (QA-1263, QA-1264); 11/15 stays

The follow-up to #7051 (merged), on the same lane branch restarted from main. It changes qa records and adds one qa check; nothing in the app changes.

* **GJ3 "Firm ready to work": part.** AG18-CASE (#6661) works by screens for a firm's existing clients: Settings › Import › Open cases, columns matched by name, Programs mapped and confirmed, the preview's "Starts at: Submitted", the run, the case found by its old number in the find box. Unknown emails are refused in words, and "Not a case" rows are skipped. axe 0, no sideways scroll at 400 px, no page error. Run on the isolated copy qa_gj3 :4477 (never :4400), US$0.
* **QA-1263 (Gap · Major):** people imported in Settings › Import are not clients, so the open-cases import refuses their rows ("no client of your firm has this email"). A firm cannot import clients and then their cases (GJ3's order). The planned fix is AG18-PEOPLE (2). This is question 2 for the tech lead.
* **QA-1264 (UX · Minor):** Cases › Search cases does not find the old system number; the find box does.
* Evidence: `tests/qa/check_qa_gj3_import_cases_screens.ts` gives 17/19 twice, failing the same two lines. `check_ag18_case` 35/35 and `check_pf10s_import_browser` 21/21 on the same copy.
* Records the tech lead's GJ14 answer from #7051: GJ14 stays a fail, and the GJ14-FIX lane fixes QA-1210 and QA-1211.
* Next in this lane: GJ10 when #6805 merges, then GJ14 after GJ14-FIX.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
