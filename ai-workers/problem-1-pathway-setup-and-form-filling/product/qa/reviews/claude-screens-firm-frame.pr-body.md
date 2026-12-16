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
* **The case and client areas stay in the firm's frame (tech lead, option 1, comment 7744964130).** CI on a250f44e87 found that a sign-in ending under a case page (elsewhere, expired, refused) made the frame put its sign-in card where the page was. CS-DL3 DW11, CS-C1s Decision and CS-D6 reads lost their sections' own "not sent" notice, embedded sign-in and typed drafts. `PlatformFrame keepsPage` is a contract for `/cases/*` and `/clients/*` only (named in a comment on `PlatformFrame`). Once a page there has been shown, the frame never swaps it for its sign-in card or its "Checking" line. The page stays the person it was shown to: `lib/api.ts`, a keeping holder counts until its frame puts the next one in or unmounts. `runtime/session-restored.tsx` `useFirmFrame` keeps the area from the first sign-in until an explicit Sign out (`lib/sync/drafts` `onForget`). Every other firm page keeps the sign-in card in place of the page. On a local copy, a sign-in made inside a page of the simulated area (File details' embedded stand-in) keeps that page, open dialog and all, and the firm's frame takes over at the next address, as the workspace already does (Lead 22).
* **Narrow widths** (the QA-1302 check's 390 px lines): the firm's header hid the firm's name below 640 px on every firm page, Home included. On the firm's frame only (`Frame nameOnPhone`), below 640 px the brand mark stands in for the wordmark and the firm's name takes the wordmark's width (88 px, cut, the whole name in its tip). So the controls keep exactly the room they had (measured at 390 px: 152 to 374 px, before and after). Below 375 px nothing changes. This is a design call, listed under Questions.

## Plan
1. Read the bug row, the check and the code (done). 2. Server `actorId`, web contract, `actAsSession`, one frame for cases and clients (done). 3. This row's own check `tests/check_qa1302_firm_frame_browser.ts`, plus QA's `check_qa_film_path_1215.cjs` QA-1302 lines, on an isolated copy (done). 4. Mutation (done). 5. Suites: PL-1, IJ-4, IJ-1, IJ-3, the audit suites, CS-K1s, BK-4c and the other touched suites (done). 6. Reviewer and breaker (roles and audit), two rounds (done); a fresh whole-head review on the final head, its line in the hand-over comment, no commit after it.

## Done when; stop after 3 tries
* The QA-1302 lines of qa's `tests/qa/check_qa_film_path_1215.cjs` (PR #7258) pass at 1440 and 390 px on an isolated golden copy built from this branch: 4 of 4 PASS.
* `tests/check_qa1302_firm_frame_browser.ts` passes: one frame at 1440 and 390 px (FF1), case → Settings in one click (FF2), the case write goes as `user-R` and the firm's audit lines name Elena Marchetti (FF3), a stored simulated client does not take over (FF4), the simulated picker still works with no one signed in (FF5), an invited staff member with no Sample id keeps the frame and the staff case, review and eligibility views and every call goes as their own id (FF6, breaker B1), hand-offs show their words but no button when signed in (FF7, reviewer I2), and an explicit Sign out on a case page leaves for the simulated case area while Home, after a session ended elsewhere, still shows the frame's sign-in card (FF8, option 1).
* `check_csdl3_milestones_browser.ts` DW11 passes every run (6 of 6), and `check_csc1s_decision_browser.cjs` and `check_csd6_reads_browser.ts` pass (the CI failures at a250f44e87).
* `check_pl1_case_page_speed_browser.ts` (PL-1), `check_ij4_studio_session.ts` (IJ-4) and the audit suites (`check_aud4s_activity_log_browser.ts`, `check_pf0a_audit_port.ts`) stay green.

Mutation: `runtime/cases.tsx` RuntimeApp without the signed-in branch (`if (token && false)`, the old frame) -> `check_qa1302_firm_frame_browser.ts` exit 1, 8 failed, including "FF3 pass: the case write goes as the signed-in person" with `[{"actor":"user-O","session":true}]` (the bug) and both FF1 lines at 1440 and 390 px.

## Checks and results
All on isolated copies on the screens ports (4441 to 4449), never :4400. Final code is `99efb68a85` (the last commit changed tests only; app code last changed at `af5c3a7647`).
* QA's check (the QA-1302 lines), fresh golden copy scr_film :4445 on the final code: `PASS QA-1302 … @1440` ×2, `PASS QA-1302 … @390` ×2. The other 15 lines are QA's other open findings (QA-1300 to QA-1315) and fail as on main; they are not this row.
* `check_qa1302_firm_frame_browser.ts`: 24 passed, 0 failed (exit 0) at af5c3a7647.
* Touched and named suites at af5c3a7647 (`run-suites.sh --only`), all exit 0: ADOPT-05 43/43, AUD-4 33, AUD-4s 63/63, BK-4a 22/22, IJ-1 45, IJ-3 39, IJ-4 54, IR-3 19/19, IR-6 46/46, PF-0a 24, PF-12b 70, PF-18ns 29/29, BK-4c browser 46.
* Three tests that pinned the old frame failed at af5c3a7647 and were updated in 99efb68a85 (BK-4c sites pin; BK-384 N4 runs its Cases part not signed in; CS-K1s DW1 reads the firm menu's Clients and Cases links). Re-run, exit 0: BK-384 34/34, BK-4c 16, CS-K1s 33/33.
* J-72 (`tests/journeys/j_72.ts`, its wait now reads the firm menu's Clients link) on scr_j72 :4444: 31/31, exit 0.
* PL-1 (`check_pl1_case_page_speed_browser.ts`): every behaviour line passes (PL1-D1 to D4, B0 to B2). The two speed budget lines miss on this cloud machine on both sides: branch S1 1151 ms, S2 2135 ms; **origin/main b3d8c6f5 on the same machine** (scr_pl1main :4448) S1 1153 ms, S2 2201 ms. So the miss is the machine's speed, not this change; the GitHub check runs it on its own runner.
* `tsc` and lint for the changed files: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as base. `module-cards.py`: only `MODULE.cases.md` at 41 lines, already so on main (#6958 fixes it).
* **Option 1 (8adc937121 and after), isolated copies:**
  * `check_csdl3_milestones_browser.ts`: 22/22 in 6 of 6 runs, every DW11 line.
  * `check_csc1s_decision_browser.cjs`: 52/52.
  * `check_csd6_reads_browser.ts`: 16/16.
  * `check_qa1302_firm_frame_browser.ts`: 26/26, with FF8.
  * BK-4a 22/22, BK-4c 16, CS-K1s 33/33.
  * `run-suites.sh --only` (16 suites), all PASS: ADOPT-05 43/43, AG-1 leaver 6/6, AUD-4 33, AUD-4s 63/63, BK-384 34/34, BK-3 156/156, BK-3 browser 431/431, IJ-1 45, IJ-3 39, IJ-4 54, IR-3 19/19, PF-0a 24, PF-18ns 29/29, PF-4br web 40/40, PF-6a 52/52.
  * PL-1 again misses only its two speed limits (S1 1277 ms, S2 2540 ms, run beside 15 suites); every behaviour line passes.
* **Fresh review r1 Nit 1, fixed (the tech lead asked for it before merge):** a page now compares the session's *handle* (`useStaffToken`'s first token, which a refresh keeps) in both places, `lib/api.ts` `live()` and `useFirmFrame`'s Sign-out record, through the new `session.ts` `staffHandle()`. Before, it compared the handle with the current token, so from the first refresh (about 59 min) non-case firm pages fell back to the simulated person.
  * `check_qa1302_firm_frame_browser.ts` FF9, a remembered password-and-code sign-in whose token is refreshed (Sample key ring in the usage line): the refresh happens (fail stand-in); case calls after it name the person's own id; Sign out after it still leaves. 29/29.
  * CS-DL3 22/22; PF-4br web refresh 40/40.
  * What FF9 cannot show: no firm page outside Cases and Clients sends `x-actor` (they call through `staffApi`), and Sign out also restarts the workspace tab. So putting the old comparison back does not turn an FF9 line red. It guards the outcome, not the line.
* **The server never lets B act as A (tech lead, comment 7748720940).** A keeping holder can still send person A's case-side id next to a new sign-in's token (person B). The server takes the person from the token:
  * `api/src/features/case-firm-door.ts` `sessionPerson` (l.166-167): whenever a valid `x-staff-session` is sent on a case path, the door replaces `x-actor` with a one-request marker only it knows.
  * `api/src/core.ts` `actorOf` (l.110): that marker gives the session's staff member, whatever the header named.
  * An unknown session is refused (401 SESSION_ENDED). Off a local copy, `x-actor` without a session is refused 401 (`core.ts` `refuseActorHeader`).
  * No client change is needed.
  * `check_qa1302_firm_frame_browser.ts` FF10 (API, no page): with B's session plus `x-actor: user-R`, a case opens 201 and its audit lines name B (`staff:<B's id>`), never user-R. Fail stand-in: A's own session is written as user-R. 32/32 on an isolated copy.
  * Mutation: with the door's `req.headers["x-actor"] = marker` removed, the same write is written as user-R and FF10's pass line is red (run against a mutated isolated copy; restored, nothing committed).
* **SE-2 × QA-1302 (CI part 19 on 9574e3283f, after the merge of main):** main's `check_se2_picker_session_browser.ts` (SE-2: the person picker's own staff session for "Front office") expects the simulated case area, its picker and hand-off buttons while that picker-made session is in the tab. This branch had drawn the firm's frame for any session, so P2 found no picker and P5 no hand-off button.
  * `session.ts` `pickerMade(handle)`: true when the session is the picker's own. `useFirmFrame` never counts it as a firm sign-in: a picker session is local scaffolding for a simulated person; a real sign-in (the staff card, password and code) still gets the firm's frame.
  * The one test change, SE-2 P4 (a session made on purpose on the staff sign-in card is kept when the person changes): since QA-1302 a signed-in `/cases` has no simulated picker (FF1), so P4 changes the person on the Sign in page's cards (P3's path). Its assertion is unchanged. The pair is the same: the card "Client A" is `user-P` in the Sample seed (`web/src/lib/simulated-people.ts:24`, `api/src/core.ts:67`), the person the old P4 chose in the picker; P3 asserts that card's calls go as `x-actor: user-P`. The tech lead agreed to keep P4 on the cards (Lead 4, 08:4x IST).
  * Isolated copies: SE-2 7/7 (P1 to P7); `check_qa1302_firm_frame_browser.ts` 32/32.
* Reviews: round 1 at 785ab9a2d4, Block (breaker B1 = reviewer I1, invited staff sent to sign-in; reviewer I2, hand-off words hidden), both fixed with fail tests (FF6, FF7) in 97442ce3cd and af5c3a7647. Round 2 at af5c3a7647: reviewer Approve (0 Important, journey 8.5/10), breaker re-test Approve.

## On the demo
Your firm › sign in as the Owner › Home › Cases › C-2026-00001: the header keeps "Sample immigration firm", "Elena Marchetti" and Sign out, and the side menu keeps Work, Clients and cases, Settings and My account. Settings is one click from the case. Generate a new copy on a form: Settings › Activity log shows "Elena Marchetti".

## Cost and context
US$0: no model call, live AI off. Context: about 40% of the session.

## Questions
1. For the tech lead: the narrow firm header (below 640 px, the brand mark plus the firm's name in place of the wordmark, firm frame only). QA's check asks for the firm's name at 390 px, and every firm page hid it. Recommendation: keep it. The controls' room is unchanged, and below 375 px nothing changes.
2. For the tech lead: with no one signed in, the local copy's case area still defaults to the case officer (BK-4a, QA-35). The ask kept the simulated picker for local development, so I left that default in the simulated area only. Off a local copy every case call needs a session (IJ-3).

3. For the tech lead, Minors from the breaker, not fixed here (none is a Major): (a) the eligibility page names an invited staff member with no Sample id "Someone else" in "Run by" (`eligibility.tsx` NAMES, from this change; their calls and rights are right); (b) a Read only person sees an enabled "Generate a new copy" (`forms.tsx:211`; the server answers 403; pre-existing); (c) a stored unknown `xr-actor` plus a live sign-in still sends to sign-in by guard order (pre-existing); (d) a sign-out on a case page falls back to the simulated case officer's local view (local copy only); (e) at 390 px a long firm name is cut short (whole in its tip; control room unchanged); (f) the release pill's `leaveCasesAsStudio` path (pre-existing); (g) the firm menu shows Clients to staff without case:show, the same as Home (ADOPT-05). Recommendation: a small follow-up row for (a) and (b).

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, open PRs (titles and the files they touch), qa/BUGS.md and main's code for QA-1302, "firm frame" and the cases.tsx:80 default; none (#7258 is qa's own report of it). Open PRs touching nearby files: #6896 (simulated-people.ts, session.ts: not touched here) and #7245 (components/frame.tsx: other lines).

Docs read: none (no new library API)
