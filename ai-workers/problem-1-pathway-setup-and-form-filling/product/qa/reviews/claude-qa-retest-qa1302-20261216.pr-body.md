Title: qa: capability retest QA-1302 — closed on main 397f344b24 (the case area keeps the firm's frame and the signed-in person)

## What
Retest of the Major bug QA-1302 after its fix #7272 (merge 6efab17055). Main `397f344b24cb16efe89b21809887d7bdc8fc7fe7`; the branch adds only qa files. Fresh isolated golden copy (:4473), live AI off, recording on, US$0.

| Step (1440, 1024 and 390 px, twice) | Verdict |
|---|---|
| 1. Sign in as the Owner › Home: the firm's frame | PASS |
| 2. Home › Cases: frame kept, no picker, `xr-actor` unset (was `user-O`) | PASS |
| 3. Cases › C-2026-00001: frame kept, worked as Elena Marchetti | PASS |
| 4. Case page › Settings in one click, then Home | PASS |
| 5. Reload on the case page | PASS |
| 6. Sign out on the case page | PASS |
| Underneath: `GET /api/platform/me` 200 `actorId user-R`; the case write goes with `x-actor=user-R` and the staff session; both audit lines name Elena Marchetti | PASS |
| The bug's own check `check_qa_film_path_1215.cjs`, QA-1302 lines | 4/4 pass |
| The fix's check `check_qa1302_firm_frame_browser.ts` | 31/0, exit 0 |
| `check_se2_picker_session_browser.ts`, with SE-2 P4 | 7/0, P4 PASS |

New check `tests/qa/check_qa1302_retest_1216.cjs`: 37/37, exit 0, both runs.

Files: `qa/BUGS.md` (QA-1302 row out, note on the film-path line), `qa/BUGS-CLOSED.md` (its row, with the sha and evidence), `qa/reports/2026-12-16-capability-qa1302.md`, `tests/qa/check_qa1302_retest_1216.cjs` + README line. No app code.

`BUGS.md` holds open findings only, so the row moved to `BUGS-CLOSED.md` with status Closed, as earlier retests did.

## Question for the tech lead
1. After Sign out on a case page, the local copy shows a red card "This case could not be opened. Your sign-in is no longer valid …" with no sign-in link. Log it as a Minor UX row?
2. At 390 px the header clips the person's name to "E" (not new with this fix). Its own Minor row, or part of QA-1128?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqjbXdzDLEJ5wiy8Qc
