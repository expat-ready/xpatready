Title: runtime: IR-1 — demo-recording mode hides the demo chrome; off a local copy the pill, the footer, the picker and the Local stand-in sign-in are gone

**IR-1 (runtime; second track, Lead 44; brief word for word in `product/design/second-track-IR-rows-2026-12-07.md`, "IR-1 · Demo-recording mode" and "IR-1 widened"; Lead 56's addition of 8 Dec).** Web only. No migration, no API change, no shared contract changed. None of the 13's no-touch paths. IR-1 owns `App.tsx`'s pill and footer lines (IR-12 waits for it).

## Explainer
What changed: one switch, recording mode, for filming the product.
* **Turn it on:** Demo › Recording mode, or `?recording=on` on any address. **Off:** `?recording=off`. It is kept in this browser (localStorage `xr-demo-recording`, every tab hears it) and the word leaves the address bar at once, so it is never filmed. `web/src/lib/demo-chrome.ts` holds it: `useRecording()`, `useDemoChrome()`, `setRecording()`.
* **Recording on hides:** "Acting as" and Simulated (the whole person picker), the "Prototype · demo workspace" pill (Content and the sign-in page), the Content area's Demo menu, the "Simulated people…" box, the staff frame's Demo group, the "Stand-in" chips (`StandIn` and `ProposedStandIn`), the "(as Configuration author)" / "(as Case officer)" words on the release pill and the Cases/Content link, the "(simulated)" words on the hand-off buttons and their tips, the "Now: … (simulated)" notice, and the client page's "Simulated client login…" line. The hand-off buttons stay ("Hand to Client A"), so the film still moves from the officer to the client.
* **Off a local copy (widened, and Lead 56's addition):** the pill, the "Simulated people…" box, the "Local stand-in" sign-in block and the person picker ("Acting as") show only where GET /api/demo/status answers (a local copy; DEMO-OFF makes it a 404 elsewhere), whatever the switch says. A local copy keeps them.

Why: the investor-ready audit's fix 1 (screens 8, 9, 10 and Content read as "a prototype" on video) and the production-config copy must never show demo chrome.
What could break: a browser suite that reads the picker before the demo status answers (it now appears after it on a local copy): `check_bk4a_browser.cjs` read its options without waiting; fixed by a wait (one line).

## Plan
1. The switch (`lib/demo-chrome.ts`) and each chrome place gated (done). 2. `tests/check_ir1_recording_browser.ts` (done). 3. Lead 56's addition: the picker on the pill's switch; "Release 1 screens" and "Acting as" in the forbidden list; the signed-in staff frame walked (done). 4. Suites touching these files; reviewer last on the exact head.

## Done when; stop after 3 tries on any failing step
* `tests/check_ir1_recording_browser.ts` passes (exit 0) on its own isolated copy, finished story loaded: with recording on, screens 8 (the case list and the family case's page), 9 (the client's questionnaire, reached by the officer's hand-off, toast included) and 10 (the Submission to IRCC section), the Content area, the sign-in card and the signed-in staff frame show none of: Acting as, Simulated, (simulated), Prototype · demo workspace, Simulated people / Not production, Stand-in, "(as …)", Release 1 screens; with `?recording=off` all are back; the same copy restarted with a production configuration shows no pill, no box and no "Local stand-in" block; the local copy keeps them.

Mutation: PersonPicker's `if (!demoChrome) return null;` removed -> `tests/check_ir1_recording_browser.ts` fails (run here on d653f57: 20/23 passed, exit 1; "the case list / the family case's page / the client's questionnaire shows none of the demo chrome strings" each found Acting as and Simulated)

## Checks and results
* `tsx --tsconfig api/tsconfig.json tests/check_ir1_recording_browser.ts ir1rec 4479`: **23/23 passed, exit 0** (on a623a38 plus the test's lint fix). The first run (b0954ea) was 17/20: a proposed Stand-in chip outside `StandIn`, and the check looked the client up on a route that does not carry it; both fixed in a623a38.
* `check_demo_menu_browser.ts demomenu 4477`: 9/9, exit 0.
* On one isolated copy (`isolated.sh rt_ir1s 4471`, PLATFORM_IDENTITY=local): `check_bk4b_handoffs_browser.cjs` 45/45 exit 0; `check_bk4a_browser.cjs` 47/48 exit 1 on the first run (break m4 read the picker's options before it rendered), **48/48, exit 0** on a fresh copy after the wait (d653f57); `check_bk4c_browser.cjs` 46/46 exit 0; `check_fo4_sales_browser.ts` 47/47 exit 0.
* `check_bk4a.ts` 22/22, `check_bk3_frame.ts` 156/156, `check_stand_ins.ts` 9/0, `check_bk4c.ts` 16/16, `check_pf1_module_routes.ts` 28/28 (exit 0 each).
* `web` `tsc --noEmit`: exit 0. eslint on the touched files: no new error (`App.tsx`'s `react-hooks/immutability` and `modules/platform/frame.tsx`'s unused `staffApi` are on main too).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (exit 0) · `count-any.mjs --against origin/main`: 413 explicit `any`, the same as the base.
* `run-suites.sh --changed` selects every browser suite (`App.tsx` is shared): per the skill, the suites of the touched files are run above by their usage lines; the PR's GitHub check runs the rest.

Duplicate check: searched BACKLOG.md (IR-1's own row only; DEMO-MENU, DEMO-OFF done), history/BACKLOG-done-*.md (no recording mode), the open PRs (#5772 IR-3 touches `components/frame.tsx` and `modules/platform/frame.tsx` in other hunks — the Frame's header and PlatformFrame's title; #5775 IR-15 touches `main.tsx`, which this PR does not), main's code (`useDemoOn` gates the Demo menu and group only; no switch existed) and qa/BUGS.md; none.
Docs read: react@19 `useSyncExternalStore` (https://react.dev/reference/react/useSyncExternalStore); none else (no new library API).
Card: `web/src/MODULE.rows/IR-1.md` (Entry points `lib/demo-chrome.ts`; Tests), `web/src/components/MODULE.rows/IR-1.md` (Tests).

Touched files (under `prototype/studio/`): `web/src/lib/demo-chrome.ts` (new), `web/src/App.tsx`, `web/src/pages/sign-in.tsx`, `web/src/components/frame.tsx`, `components/hand-off.tsx`, `components/stand-in.tsx`, `web/src/modules/platform/frame.tsx`, `web/src/runtime/cases.tsx`, `runtime/hand-off.tsx`, `runtime/privacy.tsx`, the two MODULE.rows files, `tests/check_ir1_recording_browser.ts` (new), `tests/check_bk4a_browser.cjs` (one wait);. `product/DEMO.md` is not touched (the tech lead's file, P-314): its line is proposed below.

On the demo: open http://localhost:4400/?recording=on, sign in as firm staff first if needed; walk Cases → the family case → hand to Client A; then `?recording=off`.
Cost: US$0 (live AI off, no paid call, no priced button).

Not in this row (left, for a later row if wanted): the open-case dialog's "Client A (simulated)" options and the "(simulated) works in Content" notice for a Studio person in Cases; neither is on screens 8-10.

## Questions for the tech lead
0. **Proposed line for `product/DEMO.md`** (after "Start With an LMIA…", before "Form roles"), the tech lead's file (P-314, P-521), so not changed here: "**Recording mode (IR-1), for filming:** Demo › Recording mode, or `?recording=on` on any address, hides the demo chrome in this browser (the person picker's "Acting as" and Simulated, the Prototype pill, the Demo menu, the "Simulated people…" box, the "Stand-in" chips, the "(as …)" and "(simulated)" words and the "Now: …" notice); the hand-off buttons still move from the officer to the client. `?recording=off` brings it all back. Sign in as firm staff before turning it on (the "Local stand-in" sign-in is chrome too). Off a local copy the pill, the box, the picker and the "Local stand-in" block never show, whatever the switch says." Recommended: add it.
1. **"Release 1 screens" box (Lead 56's addition):** main has no such box on screen: BK-384 (P-926, 5 Dec) replaced it with the staff left menu's Work group (Leads, Prospects, Bookings, Clients, Cases, Reports, Complaints, Web form: real navigation) and a "Demo · public pages" group, which DEMO-MENU already hides off a local copy and this PR also hides while recording. `git grep "Release 1 screens"` on main finds only code comments. I added the string to the forbidden list (the check finds none) and did not hide the Work group. Recommended: keep; if the 5 hits came from a deployed copy, it may be serving an older build.

Review: a fresh reviewer (Opus) runs last, on this file's own head; its verdict and the staged `Reviewer: Approve <head>` line go to the tech lead in the lane's answer (P-911), not as another commit.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxRQGziQ7x9dAVcnLy
