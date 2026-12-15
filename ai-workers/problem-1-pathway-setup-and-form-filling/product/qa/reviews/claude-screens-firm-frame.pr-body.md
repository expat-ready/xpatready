Title: screens: QA-1302 — the case area keeps the firm's frame, and the case is worked as the signed-in person

Changes a shared contract: `GET /api/platform/me` gains `actorId` (additive; the web `Me` contract reads it as optional). Permissions and audit: read the diff.

## Explainer
What changed: a staff member signed in to their firm (for example the Sample firm's Owner, Elena Marchetti, Sample) who opens Home › Cases › a case now keeps the firm's own frame: the firm's name, their name, Sign out, and the Work and Settings menu. The case is worked as that person. Before, the header switched to "ExpatReady · Cases" with only Cases, Clients and "Content →", there was no way back to Home or Settings, and the page quietly switched the browser to the simulated Case officer (`web/src/runtime/cases.tsx:80`).
Why: QA-1302 (Major, film path, top priority; qa explore film-path, 15 Dec, PR #7258): the investor film's case → settings step had no path, and the page showed the Owner's work as the Case officer's.
What could break: who the case pages think the person is. A signed-in browser now takes the person from the session, never from the simulated picker. With no one signed in (a local copy only), the case area is unchanged: the simulated picker, and the case officer for a browser with no person chosen.

## What and why
**The cause.** The firm's pages (`PlatformFrame`) and the case area (`RuntimeApp`, `ClientsApp`) drew two different frames, and the case area chose its person from the browser's simulated person (`xr-actor`), with the Case officer as the default. The server already ran every case call as the signed-in session (IJ-1), so the page and the server could disagree about who was working.

**The fix, at the root:**
* **One frame.** Signed in, `/cases/*` and `/clients/*` render inside `PlatformFrame`, the same frame as Home and Settings (`runtime/cases.tsx` `RuntimeApp`, `runtime/clients.tsx` `ClientsApp`). With no one signed in, the local copy's simulated case area is kept as it was (`SimulatedCaseArea`, the picker, BK-4a).
* **The person comes from the session.** `GET /api/platform/me` returns `actorId`, the same id the case door runs this person as (`session/case-person.ts` `staffActorOf`: their Sample actor id, else their staff id). `PlatformFrame` calls `actAsSession(token, actorId)` (`lib/api.ts`) before it shows the page. While that session's token is live, `getActor()`, `useActorId()` and every call's `x-actor` give the signed-in person. This is not a change of simulated person: nothing is stored in `xr-actor` and no "Now: … (simulated)" notice shows. A sign-out, an expired token or a newer sign-in gives the simulated person back at once (the override is kept only for its own token).
* **The old workaround goes.** `clients.tsx` `actAs` (breaker M1 on CS-K1s) rewrote `xr-actor` to the staff member's id before opening a case, with a "Now: Representative (simulated)" notice. The frame now does this properly, so `actAs` and its unused `viewer` props are removed. Check CS-K1s DW3 now expects the opposite: the stored simulated person is left as it was, and no notice shows.
* **Hand-offs** (BK-4c) change the simulated person, so they are the local copy's demo chrome and no longer show to a signed-in person (`hand-off.tsx`).
* **Narrow widths** (the QA-1302 check's 390 px lines): the firm's header hid the firm's name below 640 px on every firm page, Home included. On the firm's frame only (`Frame nameOnPhone`), below 640 px the brand mark stands in for the wordmark and the firm's name takes the wordmark's width (88 px, cut, the whole name in its tip). So the controls keep exactly the room they had (measured at 390 px: 152 to 374 px, before and after). Below 375 px nothing changes. This is a design call, listed under Questions.

## Plan
1. Read the bug row, the check and the code (done). 2. Server `actorId`, web contract, `actAsSession`, one frame for cases and clients (done). 3. This row's own check `tests/check_qa1302_firm_frame_browser.ts`, plus QA's `check_qa_film_path_1215.cjs` QA-1302 lines, on an isolated copy (done). 4. Mutation (done). 5. Suites: `--changed`, PL-1, IJ-4, IJ-1, IJ-3, the audit suites, CS-K1s, BK-4c. 6. Fresh reviewer and breaker (roles and audit) on the exact head.

## Done when; stop after 3 tries
* The QA-1302 lines of qa's `tests/qa/check_qa_film_path_1215.cjs` (PR #7258) pass at 1440 and 390 px on an isolated golden copy built from this branch: 4 of 4 PASS.
* `tests/check_qa1302_firm_frame_browser.ts` passes: one frame at 1440 and 390 px (FF1), case → Settings in one click (FF2), the case write goes as `user-R` and the firm's audit lines name Elena Marchetti (FF3), a stored simulated client does not take over (FF4), and the simulated picker still works with no one signed in (FF5).
* `check_pl1_case_page_speed_browser.ts` (PL-1), `check_ij4_studio_session.ts` (IJ-4) and the audit suites (`check_aud4s_activity_log_browser.ts`, `check_pf0a_audit_port.ts`) stay green.

Mutation: `runtime/cases.tsx` RuntimeApp without the signed-in branch (`if (token && false)`, the old frame) -> `check_qa1302_firm_frame_browser.ts` exit 1, 8 failed, including "FF3 pass: the case write goes as the signed-in person" with `[{"actor":"user-O","session":true}]` (the bug) and both FF1 lines at 1440 and 390 px.

## Checks and results
To be filled with the exit codes as each run finishes (isolated copies on the screens ports, 4441 to 4449, never :4400).
* QA's check (the QA-1302 lines), isolated golden copy scr_ff :4441: `PASS QA-1302 … @1440` ×2, `PASS QA-1302 … @390` ×2. The other 15 lines are QA's other open findings (QA-1300 to QA-1315) and fail as before; they are not this row.
* `check_qa1302_firm_frame_browser.ts` :4441: 16 passed, 0 failed (exit 0).

## On the demo
Your firm › sign in as the Owner › Home › Cases › C-2026-00001: the header keeps "Sample immigration firm", "Elena Marchetti" and Sign out, and the side menu keeps Work, Clients and cases, Settings and My account. Settings is one click from the case. Generate a new copy on a form: Settings › Activity log shows "Elena Marchetti".

## Cost and context
US$0: no model call, live AI off. Context: about 40% of the session.

## Questions
1. For the tech lead: the narrow firm header (below 640 px, the brand mark plus the firm's name in place of the wordmark, firm frame only). QA's check asks for the firm's name at 390 px, and every firm page hid it. Recommendation: keep it. The controls' room is unchanged, and below 375 px nothing changes.
2. For the tech lead: with no one signed in, the local copy's case area still defaults to the case officer (BK-4a, QA-35). The ask kept the simulated picker for local development, so I left that default in the simulated area only. Off a local copy every case call needs a session (IJ-3).

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs (titles and the files they touch), qa/BUGS.md and main's code for QA-1302, "firm frame" and the cases.tsx:80 default; none (#7258 is qa's own report of it). Open PRs touching nearby files: #6896 (simulated-people.ts, session.ts: not touched here) and #7245 (components/frame.tsx: other lines).

Docs read: none (no new library API)
