qa: GJ3 passes (12/15) — re-walked after #7107; QA-1263 closed; stale walk lines j_23, j_35 fixed (QA-1266, QA-1267)

Records and qa walks only, per the tech lead's answers (14 Dec): the GJ3 walk record (`qa/golden-journeys-2026-12-14b.md`, batches 7 and 8), QA-1263, QA-1266 and QA-1267 moved to `qa/BUGS-CLOSED.md`, one line each in walks j_23 and j_35, qa's GJ3 check, and this body. Nothing in the app changes. This is a new branch from origin/main, because P-611 refused the old lane branch once #7051, #7112 and #7144 had merged.

* **QA-1263 closed by evidence (fix #7107).** Settings › Import › People with a "Client: yes" column makes the person a client. Their open case then imports (CREATE, "Starts at: First delivery stage") and is created for that client.
* **The two walks were stale against merged, approved PRs, not against a wrong app.** The old and new lines are quoted in the record.
  * **j_23 W1 (QA-1266):** it looked for Branding in My account. ADOPT-13 (#6813) moved it to the settings hub, so W1 now opens it there, as j_35 already did.
  * **j_35 W1 (QA-1267):** it expected the six-column People template. #7107 added Client, Old system number and File owner's email.
* **GJ3: pass, 12/15.** On main bb2090745e, with fresh copies (never :4400, US$0):
  * j_23 15/0 and j_35 21/0, each twice.
  * `check_qa_gj3_import_cases_screens` 22/23, twice. The one FAIL is QA-1264 (UX · Minor, Cases › Search cases ignores the old number), which stays open and does not hold GJ3.
  * Batch 7 on 66f35504f1: j_92 24/0, j_5 41/0, j_87 13/0, j_57 keyed success; the builder checks ag7_importcase, ag18_case, ag18_people and pf10s are all green.
* **Diff-only review** of the walks and the check: a fresh reviewer agent's line is staged in `qa/reviews/claude-qa-golden-journeys-gj3-rewalk.pr-comments.md`.
* Tech lead: please label this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
