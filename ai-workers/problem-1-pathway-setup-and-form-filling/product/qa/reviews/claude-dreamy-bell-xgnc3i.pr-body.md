**What and why.** Item R1.3 (Walls between firms), bug QA-896 (Major, qa capability R1.3, 6 Dec): firm B's signed-in person typed firm A's case address (`/cases/<A's id>`) and saw A's whole case, because the Studio's case pages act as a simulated person (`x-actor`, Known gap Q2) and never send the staff session. Started by Founder desk 2 for Lead 43 (00:08 IST 7 Dec): "QA-896 first, then CS-W4". No BACKLOG row exists for QA-896 (its bug line says "the Lead to shape"); this PR shapes it as the smallest server-side fix and names what it leaves to QA-622.

* **Web (`web/src/lib/api.ts`):** on `/runtime/*` calls, a signed-in staff member's session (`staffToken()`) travels beside the simulated person as `x-staff-session`. Never as `Authorization`, which `ConfigReadGuard` keeps for link sessions (403 link-only).
* **Server (`api/src/features/case-firm-door.ts`, CS-W3's case door):** when that header is present, the door asks PF-4's identity (`PlatformIdentity.authenticate`: deactivated, revoked, second step) which firm the session belongs to. If the firm the door found (the simulated person's, or the case's for a simulated client) is a different firm, it refuses. A case in the path gets 404 "No such case", the same answer as another firm's lead. Any other runtime route gets 403 `SIMULATED_PERSON_OTHER_FIRM`: "Choose a person of your own firm".
* **The header only narrows:** a session that is not valid (expired, revoked, unknown) is read as no session, which is the same as leaving the header out. So no caller gains anything. An over-long header (over 8 KB) is never sent to the identity port. A server with no staff sign-in never reads the header.
* **Not in this PR:** a request with no staff session at all is still the simulated person's door (Q2). qa's walk line "W2 API under the screen … with no staff session at all" stays red until QA-622 (case work runs as the signed-in staff member, about 127 routes) closes the door. Closing it here would break the 700+ suites that drive the case side with `x-actor` alone. See question 1.

**Plan:** (1) the door's check and the web header; (2) `tests/check_qa896_staff_session_door.ts`, with a pass and a fail per rule, by itself and on an isolated copy; (3) qa's two-firm walk on a fresh copy; (4) the touched files' suites; (5) reviewer and breaker (permissions).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no QA-896 row), open and closed PRs for "QA-896" (#5499 and #5501 are the Lead's records naming this focus; #5488 is CS-W2 evidence for QA-897; none touches the door), origin/main `api/src` and `web/src` for `x-staff-session` (none), qa/BUGS.md (QA-896 Open; QA-622 is the wider gap, named, not done here); none.

Done when: `tests/check_qa896_staff_session_door.ts` passes, both parts. Its fail cases: B's session with firm A's simulated person on A's case gets 404 with nothing of A's case; on the case list, 403 with no A case listed; opening a case gets 403; a simulated client on A's case under B's session gets 404; B's own person on A's case is refused. Its pass cases: A's session reads A's case (200); B's session with B's own person reads B's case (200); a made-up session reads as none; no header behaves as before; an over-long header is not looked up. Also qa's `tests/qa/check_qa_r13_two_firm_walk.ts` line "W2 B (signed in) types A's case URL (/cases/<id>…): nothing of A's case shows (QA-896)" passes on a fresh copy at 1440 px. Stop after 3 tries on the same test and ask the tech lead.

**Checks (local)**
* `tsx studio/tests/check_qa896_staff_session_door.ts` (no server): 11 passed, 0 failed.
* `isolated.sh rt_qa896 4588 start --ttl 60 PLATFORM_IDENTITY=local && … check_qa896_staff_session_door.ts 4588 xr_studio_rt_qa896` (fresh copy, started and stopped in one command): **20 passed, 0 failed**.
* qa's walk `tests/qa/check_qa_r13_two_firm_walk.ts qar13 4478` at 1440 px on a fresh copy of this branch: **31 passed, 2 failed, exit 1** (main de676f74: 30/33). The QA-896 screen line now passes: B sees "This case could not be opened · No such case." The 2 lines still failing are not this fix: "W2 API … with no staff session at all" (200: Q2, QA-622, question 1), and "W4 data … refused at the database" (QA-897, the CS-W4 walls).
* `node product/tools/typecheck.mjs`: no new type errors (15 known). `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `count-any.mjs --against origin/main`: 413 = 413.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (486; `lib/api.ts` is shared). Per /next §4 the touched files' suites ran here (`--only`, below); the PR's own check runs the rest.
* `run-suites.sh --only "check_qa896_staff_session_door.ts check_csw3_firm_scope.ts check_bk4a.ts check_bk3_frame.ts check_pf6a_frame_browser.ts check_fo4_sales_browser.ts check_pf1_module_routes.ts check_pf4_identity.ts"`: running at this push; its exit code is added on the next push.
* `module-cards.py pr`: the two card rows are added (`api/src/features/MODULE.rows/QA-896.md`, `web/src/MODULE.rows/QA-896.md`). `MODULE.cases.md: 41 lines, over 40` also fails on main (Pre-existing, not touched).

Card unchanged: api/src/features/MODULE.md, web/src/MODULE.md — the invariants still hold (the door only tags or refuses; the person still travels as x-actor); the new entry points and test are in the two QA-896 row files.
Mutation: by hand, run here. With `staffSessionAgrees`'s firm comparison made always-pass, the 4 door fail cases fail (7 passed, 4 failed; restored). Without the web header (main de676f74), the walk's QA-896 screen line fails (qa's report, 30/33).
Explainer: N/A (no new screen; the existing case page's error box says "No such case").
Docs read: none (no new library API: NestJS guard, HttpException and @Optional as the file already uses them).
On the demo: sign in at `/account` as the Sample solo firm (sample-solo), keep "Case officer" (the Sample firm's simulated person) in the person picker, and open a Sample firm case's address: "This case could not be opened · No such case". Choose "Solo representative" and that firm's own cases open as before. With no sign-in, nothing changes (Q2).
Cost: US$0 (no model call, live AI off). Context: about 40% of 400k at this push.

**Questions for the tech lead**
1. **QA-896's API line (no staff session at all) is QA-622's, not this PR's.** qa's walk asks that `GET /api/runtime/cases/<A>` with only `x-actor: user-O` is not 200 on a local copy. That needs the persona door closed for case reads. Every case suite (700+) uses that door, and so does the demo with no sign-in. Recommendation: QA-896 closes on the screen line with this PR, and qa's W2 API line moves to QA-622 (case work as the signed-in staff member). Production is already closed for case opening (QA-621). A later QA-622 part could close persona reads in production the same way.
2. Other runtime fetches that bypass `lib/api.ts` (file links in `forms.tsx`, `add-form.tsx`, `documents-drawer.tsx`, `document-preview.tsx`, `preview.tsx`) send `x-actor` only, as before. They are reached only from a page that already loaded through `api()`. Recommendation: leave them to QA-622, not this PR.

Not the item's last PR: R1.3 also needs QA-897 (the CS-W4 walls), so no Completes line.

https://claude.ai/code/session_0193mKov7yE2Ux49C8iwCSCn

🤖 Generated with [Claude Code](https://claude.com/claude-code)
