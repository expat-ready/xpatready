qa: GJ3 re-walked after #7107 on main 66f35504f1 — QA-1263 closed by evidence; GJ3 part (stale walks j_23, j_35: QA-1266, QA-1267); 11/15 stays

Records only (the tech lead's answer, 14 Dec): the GJ3 walk record (`qa/golden-journeys-2026-12-14b.md`, batch 7), QA-1263 moved from `qa/BUGS.md` to `qa/BUGS-CLOSED.md`, two new Test · Minor rows, and this body. Nothing in the app or the tests changes. This is a new branch from origin/main, because P-611 refused the old lane branch once #7051, #7112 and #7144 had merged.

* **QA-1263 closed by evidence (fix #7107, AG18-PEOPLE (2)).** On a fresh isolated copy, qa_gj3b :4479 (never :4400, US$0), Settings › Import › People with a "Client: yes" column makes the person a client (preview "Becomes a client…", `case_client` linked). Their open case then imports: CREATE, "Starts at: First delivery stage", and the run creates it for that client. `check_qa_gj3_import_cases_screens` 21/22, twice; the one FAIL is QA-1264.
* **GJ3: part, 11/15 stays.** Every step works by screens. j_92 24/0, j_5 41/0, j_87 13/0, and j_57 keyed success (walks-stripe 49382649324). Builder checks: ag7_importcase 23/23, ag18_case 35/35, ag18_people 26/26, pf10s_import_browser 21/21. Two walks are stale:
  * **QA-1266:** j_23 W1 looks for Branding in My account, and ADOPT-13 moved it to Settings, where it works (probed). The walk fails 14/1, three runs out of three.
  * **QA-1267:** j_35 W1 expects the old six-column People template, and #7107 added three columns. The walk fails 20/1.
* **QA-1264 (UX · Minor)** stays open: Cases › Search cases ignores the old number.
* Question 4 (fix the two walk lines so that GJ3 counts, 12/15) is with the tech lead. The check's three new GJ3 lines ship with that change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
