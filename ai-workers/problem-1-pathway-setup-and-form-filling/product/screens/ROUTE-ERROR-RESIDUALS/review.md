# ROUTE-ERROR-RESIDUALS: review, round 1 (PR 7031)

Commit 68a6bc696c6250cda78ff3f170af37929542b796 (branch claude/screens-route-errors), diff against origin/main ceed1f1e7.
Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (wins on severity and rounds), screen-review skill.
Copy used: the isolated copy on :4471 (database xr_studio_screens_rer, PLATFORM_IDENTITY=local, AI_LIVE=off). Never :4400.

**0 Important, 2 Nit, 2 Pre-existing**

Verdict: **Ship** (Approve). It is a fix PR, and both changes fix the root cause:
- the malformed address part is now caught where it is decoded (`guess()`);
- focus is moved on purpose after Try again, where before it was simply lost.

Not a risky PR (no money, permissions, schema or CI). Journey score: **8/10, pass** (`journey-test-reviewer-2026-12-14.md`).

## Done when: checked myself, not on trust
| Line | Evidence | Met |
|---|---|---|
| (a) all five malformed addresses, signed in and out, draw a visible page with no uncaught URIError | My run of `tests/check_route_error_residuals_browser.ts 4471 xr_studio_screens_rer`: 41/41; the 20 M3 lines (2 roles × 1440/375 px × 5 addresses) are all PASS with 0 URI errors. Screenshots of /c/%E0%A4%A at 1024 and 375 px: the frame and the menus are drawn and the page's own error card shows. | Met |
| (a) also: every other decodeURIComponent that reads the address has a try | grep of `web/src`: where.ts:17, hub-sections.ts:28, timings-page:96, statement-page:17, help-page:18, manage-page:38, case-index:21 and questionnaire:923 already had one. account-page.tsx:71 decodes a path the app built itself (from step-up storage), not the address. | Met |
| (b) after Try again on /pricing and /tasks, at 1024 and 375 px, activeElement is the h1 or main | Same run: `H1:Plans for immigration firms in main` and `H1:Tasks in main` at both widths, each reached by keyboard (Tab, then Enter). | Met |
| Both fail on main | Mutation run: I patched the served bundle with Playwright route interception, so the build itself was untouched. With the try in `guess()` removed, /c/%E0%A4%A and /money/pay/%E0%A4%A leave `#root` empty with "URI malformed". With `focusPage()` stubbed, focus after Try again on /pricing is BODY. With nothing patched, both pass. | Met |
| axe: no new findings | axe-core WCAG 2.2 A/AA after Try again at 1024 px on /pricing and /tasks: 0 violations. | Met |
| (c) m2: a link to the same address clears a failed page | Covered by the test's m2 line (PASS); no code change was needed (`nav={key}`, route-boundary.tsx:88). | Met |

## Code (D-checks that apply)
- **workspace.tsx:58-64:** a correct and minimal guard. It returns "Page" only when decoding fails; an address that decodes gives the same words as before (the test's fail-side line on /c/nothing-here).
- **route-boundary.tsx:36-64:** `col` is captured in the click handler, and keyboard Enter fires the click too. `focusPage` runs only after a commit where the page is no longer failed, and it leaves alone any focus a person (or the page) has already placed. It falls back to `main` after 3 s.
- All three boundary sites sit inside a `<main>`: components/frame.tsx:142, portal/frame.tsx:72, and the platform frame, which renders through Frame. So the fallback always finds a `main`.
- There is no server, data or concurrency surface. There are no per-row requests.

## Findings
1. **Nit** (unbounded retry loop): route-boundary.tsx:44. Once the 3 s are up, if no `h1` and no `main` is found, `step` keeps scheduling `requestAnimationFrame` for as long as `col` is still on the page and focus is on BODY. Today no route can reach this, because every boundary sits inside `<main>`. Fix: `if (!to) { if (Date.now() <= until) requestAnimationFrame(step); return; }`.
2. **Nit** (test proves one page only): the builder found the /tasks focus line timing-dependent on main, so the "fails on main" proof for (b) rests on /pricing. My mutation run confirms that /pricing proof holds. Fix: say so in the PR's evidence lines. No code change.
3. **Pre-existing** (focus lost after a failed retry): route-boundary.tsx:59 and 61-64. If Try again fails again, focus lands on BODY: the test's own fail-side line records `"BODY"`, and main does the same. The comment "its own Try again stays" reads as if focus stays on the button; it does not. Fix (later row): when the retry fails again, focus the error state's h1 (it is `titleLevel={1}`).
4. **Pre-existing** (raw server message shown): pages/combination.tsx:81. On /c/%E0%A4%A the error card shows the API's own text, "Failed to decode param '%E0%A4%A'" (`/api/combinations/%E0%A4%A` answers 400 with that text). That breaks plain words (D10). The page also has no h1. Fix (later row): plain words such as "This address is incomplete. Open the combination from Immigration programs.", plus an h1.

## D1–D20 (only those this row touches; the rest N/A, since this is a cross-page fix, not a screen)
D1 Requirement fit: Met, every Done-when line above. · D5 Stability and recovery: Met, no blank tab, and Try again recovers the page with focus. · D10 Language: Partly, finding 4 (pre-existing). · D11 Feedback and state: Met. · D13 Accessibility and responsive: Met, keyboard walk, 375/1024 px, axe 0. · D16 Testability: Met, both mutations fail the check. · D17/D20: simulated only, with no intended user.

## BIC scorecard (EXPERIENCE.md §6)
BIC-20 (accessible and keyboard-complete): **Met** for the retry path; the keyboard reaches Try again and focus lands on the h1. BIC-01–BIC-19: N/A (no case-side screen in scope).

## What I could not check
- A real screen reader.
- An intended user's unaided walk (D17/D20 stay with the founder).
- 200 % zoom: covered only by the 375 px run, which is narrower than 1024 px at 200 %.
- The graph tool (`graph.mjs`) was not run, because it writes `qa/GRAPH.md` and this review may write only this file and the journey report.
- I did not rebuild main itself; the "fails on main" line was checked by patching the bundle.

## Questions (left-out work, P-582)
- Findings 3 and 4 need a row each (or one shared row): focus after a failed retry, and plain words plus an h1 on the combination page's error card for an undecodable id.

Reviewer: Approve 68a6bc696c6250cda78ff3f170af37929542b796

---

# Round 2 (PR 7031): diff only

Commit 0cc8072be3fa60d23c3c2e6de7670c9be29ff94d. I read only `git diff 68a6bc696c..0cc8072be3` (REVIEW.md §6, P-277). The code changes are in
`web/src/components/ui/route-boundary.tsx` (focusPage) and `tests/check_route_error_residuals_browser.ts`; the rest is the review and break files.
Copy used: :4471 (db xr_studio_screens_rer), serving bundle index-BOjwlMOb.js, which holds the new focusPage. Never :4400.

**0 Important, 1 Nit, 0 Pre-existing**

There were no Important findings in round 1, so nothing was open going in. It is a fix PR, and each change fixes the root cause.

## Earlier findings: what the diff did with them
| Round-1 item | Diff | Checked |
|---|---|---|
| Review Nit 1 (unbounded retry loop) | route-boundary.tsx:49: rAF is scheduled again only while `Date.now() <= until` | Fixed. The loop now ends after 3 s on every path. |
| Review Nit 2 (the /tasks focus proof is timing-dependent) | No code change, as asked | Nothing further to check. |
| Review Pre-existing 3 (focus on BODY after a failed retry) | Only comments: the test header lines 11-12 and route-boundary.tsx:62 now say BODY, a later row | The words now match what happens. The row is still owed (round-1 Questions). |
| Breaker m1 (a page with no h1 left focus on BODY for 3 s) | route-boundary.tsx:44-48: focus goes to `main` at once and moves to the h1 if one appears within 3 s; a person's own move is kept (`a !== placed`) | Fixed at the root. See the evidence below. |
| Breaker m2 (the test crashed when the /tasks setup did not fail) | test:99 `continue` after the setup line records FAIL; the fallback click has a 5 s timeout and a `.catch` that records FAIL | Fixed. A failed setup is now a FAIL line, not a crash. |

## Evidence (my own runs on :4471)
- `tests/check_route_error_residuals_browser.ts 4471 xr_studio_screens_rer`: **42/42**. The new line is PASS with `{"at":"MAIN in main","h1":0}`.
- `tests/check_adopt03_error_boundary_browser.ts 4471 xr_studio_screens_rer`: **88/88**.
- **Mutation:** I swapped round 1's focusPage into the served bundle by Playwright route interception, leaving the build untouched. On /c/nothing-here, focus 1 s after Try again is **BODY** with the old code and **MAIN** with the head code; at 4 s both are MAIN. So the new test line (test:138) fails without the change.
- **A person's move is kept:** on /c/nothing-here I pressed Tab 300 ms after Try again. Focus went to a link (A) and was still there at 4 s, so the loop did not take it back.
- **No side effect when the h1 is there at once:** on /pricing, focus is on the H1 and `main` gets no tabindex. Only pages without a ready h1 get `tabindex="-1"` on main, as round 1's 3 s fallback already did.
- A focus ring on `main` (index.css:26 `:focus-visible`) shows only on pages that have no h1. That is a visible focus indicator, as WCAG 2.4.7 asks, so it is not a finding.

## Findings
1. **Nit** (focus taken back after a click, edge race): route-boundary.tsx:45 and 48.
   - What happens: once `main` holds focus and has `tabindex="-1"`, a click on plain text inside main also focuses `main`. That element is `placed`, so the loop takes it for "not moved" and moves focus to a late h1 within the 3 s window.
   - Why it is only a Nit: the move uses preventScroll, it can happen only in the first 3 s, and it only matters on a page whose h1 comes late.
   - Fix if wanted: also stop on a `pointerdown` or `keydown` seen after `put()`, for example a one-time `document` listener that sets `placed = null` and lets the loop return.

## Journey (reviewer role)
I did not walk a new journey in round 2: the diff changes only focus timing on the retry path, and I walked that path myself above (keyboard Enter on Try again, Tab during the wait, at 1440 px). Round 1's score stands at **8/10, pass** (`journey-test-reviewer-2026-12-14.md`), not re-scored; this round adds no journey report.

## Questions (left-out work, P-582)
- These are unchanged from round 1. Findings 3 and 4 there (focus after a failed retry, and the raw server message with no h1 on /c/%E0%A4%A) still need their rows.

Verdict: **Approve**. No Important is open.

Reviewer: Approve 0cc8072be3fa60d23c3c2e6de7670c9be29ff94d
