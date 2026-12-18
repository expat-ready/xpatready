# CL-A (bug cluster A, R1.80): review round 1

PR https://github.com/expat-ready/xpatready/pull/7792 · branch `claude/bug-cluster-a-shell-route-guard` · head `532a29b3adaacbe8cb9cd9ce9ac4a929ecb46f9f`
Reviewer: a fresh Opus context that did not build it. Root `REVIEW.md` governs. Rows read on origin/main `product/qa/BUGS.md`: QA-1345, QA-1330, QA-1351.
Risky PR (REVIEW.md §5): yes, it touches sign-in and a server permission (`api/src/main.ts`).

**0 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship (Approve).

## What I ran (my own isolated copy `rev_cla` :4501, PLATFORM_IDENTITY=local, AI_LIVE=off, US$0; stopped afterwards)
* `tests/check_cluster_a_shell_route_guard.ts 4501 xr_studio_rev_cla`: **run 1 26/26 exit 0, run 2 26/26 exit 0** (1440 and 390 px, axe 0 serious or critical, no sideways scroll, no page error).
* Neighbour suites on the same head (the PR body still says "running"): `check_qa1302_firm_frame_browser.ts` **32 passed, 0 failed, exit 0**; `check_adopt03_error_boundary_browser.ts` **88/88, exit 0** (the test switch that relies on the no-actor 401 still works).
* My own walk (scratch Playwright, not committed): A keyboard only at 1024 px as the Case officer at `/library`; B two tabs signed in as the Owner, Sign out in one; C a simulated-person tab in the same browser while another tab signs out; D Sign out at 390 px.
* Fails on main: not rerun on a main copy. By reading: on main `App.tsx` draws the notice before its routes (QA-1345 lines fail), `/api/demo/status` is a configuration read so `readerOf` gives the Case officer 403 (QA-1351 API and console lines fail), and QA-1330 is the row's own repro. This agrees with the PR body's 13/22, exit 9 on 05a5c7bc13.

## The rows against the code
* **QA-1345** (a case person's unknown Content address): fixed at the root. `web/src/lib/shell-route-guard.ts` gives `shellView`, which uses react-router's own `matchPath` (`caseSensitive: false`, `end: true`, the same way `<Routes>` matches). `App.tsx:127,197` draws `NotFoundBody` for `not-found`. Check line G keeps `STUDIO_PAGES` the same as the Shell's route table, so the two cannot drift apart. Walk A: "Page not found", `/library`, **Go to your home** reached in 6 Tab presses, Enter opens `/cases`, the tab title is right.
* **QA-1330** (Sign out lands on an error): fixed at the root. There were two causes and the PR proves each by taking it out. `lib/api.ts:58-63` `releaseKept` runs only from `onForget`, which fires on an explicit Sign out here or the same person's broadcast. A session that ends by itself never calls `forget()`, so QA-1302 option 1 (keep the page when the session ends by itself) still holds, and `check_qa1302_firm_frame_browser` passes 32/32. `session-restored.tsx:36-46` `leftAt` holds the firm frame until `workspace.tsx` `startAlone` replaces the tab. Walks B and D: both tabs land on `/` with **Sign in**, no red card, and `xr-actor` stays unset.
* **QA-1351** (a 403 on every case page): `main.ts:144` `@CaseRead()`. `ConfigReadGuard` (`core.ts:181`) still calls `actorOf` for a case read: nobody or an unknown name get 401 (check lines pass), and every known simulated person gets 200. `demoOff` mounts first, so off a local copy it is still a bare 404. `useDemoOn`'s `local`/`on` result is unchanged for a case person (403 and 200 both counted as local before), and `ThrowRoute` (`App.tsx:115`) now throws for a case person on a local copy too, which is the page's purpose. What opens up: a case person on a **local copy only** now reads configuration counts and file hashes (`demo.ts:131`). That is scaffolding, already open to them through the picker, so it is not a finding.

## Your questions
* **Can `leftAt` leave a page stuck in the firm frame with no session?** Not on the paths I tried. Failing server sign-out: `frame.tsx:217` ends the session here whatever the server answers, so `onStaffChange` runs `startAlone`. Another window's broadcast: `drafts.tsx:76` calls `forget(); endSession(null)`, so that window's workspace goes from NOBODY to local and also runs `startAlone`. Walk B, tab 2, landed on `/`. Walk C: the simulated tab stayed in the simulated area and did not flip. The one leftover is Nit 2.
* **Does releaseKept break QA-1302?** No (above).
* **Does the check test what the rows say at 1440 and 390?** Yes, one pass line and one fail-side line per row at each width. Nit 1 covers the one gap in wording.

## Findings
1. **Nit, weak assertion:** `tests/check_cluster_a_shell_route_guard.ts:90` checks only that "Go to your home" links to `/cases`, not its words. `not-found-page.tsx:24-25` also has a "Go to the home page" variant. Fix: also assert `innerText === "Go to your home"`, the row's Expected.
2. **Nit, state never cleared:** `web/src/runtime/session-restored.tsx:36-37` `leftAt` is never reset. If the same area instance comes back to that address without remounting (in-app Back before the front door replaces the tab, or a later simulated pick), it draws the firm frame with no session instead of the simulated area. I could not reproduce this (walk B's Back left the app). Fix: `setLeftAt(null)` when the token changes or the pathname leaves `leftAt`.
3. **Pre-existing, configuration reads made as a case person:** `App.tsx:129` and the Shell's other queries. The Case officer on any Content address (`/library` and `/content` both, so unchanged by this PR) logs five 403s: `/api/runs` ×2, `/api/draft`, `/api/review-queue` ×2. Same class as QA-1351 but outside its rows (case screens and platform pages). Fix in a later row: skip those queries when `casePerson`.

## Checklist (screen-review skill, scoped to a bug-cluster fix; no concept.md, P-26)
(1) The fit to the rows is above. (2) Keyboard at 1024 px: met. 200 % zoom: not checked. (3) Words: "Page not found", "Go to your home" and "Sign in" are as in IR-12 (the front door and its error pages). Demo chrome stays separate. (4) [M] lines touched: the server sets permissions (met), WCAG 2.2 AA with axe 0 at 1440 and 390 (met), no sideways scroll (met). (5) Code: there is no migration, no per-row request and no race. The rule's test fails when the rule is taken out (PR mutation runs, both halves of QA-1330). (6) Retrofit: the card row files `MODULE.rows/CL-A.md` ×3 are present. (7) BIC-01 to BIC-20: N/A, as no case screen's content changed. Only the Sign out landing touches the case area, and it is covered by walks B and D. D1 to D20: D17 and D20 simulated only. I did not score the others: this is a fix with no concept.
Graph (P-86): `graph.mjs` not run by me. The PR body reports `graph.mjs --check` exit 0.
REVIEW.md §9 judgement rules: no breach seen. Rule 12: every file belongs to the row. Rule 80: nothing is signed up for.

## Journey test (journey-test skill, reviewer role: the one score for this check)
Journeys: (1) the Case officer mistypes a Content address and goes home; (2) the Owner signs out on a case; (3) the same with two tabs; (4) a simulated tab in the same browser as a sign-out; (5) the Case officer walks cases with the console open (the check's QA-1351 lines); (6) wrong role by URL (API as nobody, an unknown name, the Case officer, the Owner).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Walks A, B, D and the check's 26 lines |
| Next step obvious | 1 | One button, "Go to your home"; "Sign in" on the front door |
| Plain words | 1 | IR-12's wording, no codes |
| Feedback and state | 1 | Place line "No such page", tab title "Page not found" |
| Correct data | 1 | No writes. Server roles: 200, 200, 401, 401 as designed |
| Error recovery | 1 | After Sign out the way back in is one click |
| Accessibility and sizes | 1 | axe 0 at 1440 and 390, keyboard at 1024, no sideways scroll |
| Speed | ½ | Not timed against the budgets; `JOURNEY_STRICT=1` not run |
| Visual quality | 1 | Screenshot A-1024: centred card in the team look |
| Trust and sources | 1 | The Sample banner is on every page |
**Score 9.5/10: pass** (8 or more, no 0). Not tested: a real screen reader, 200 % zoom, an intended user's unaided walk (D17 and D20 stay with the founder), the six other neighbour suites (`pr-suites` runs them).

Note for the builder: this checkout had 13 modified `screens/SIGNIN-LANDING/screenshots/*.png` before my review (probably the neighbour-suite run). I did not touch them. Do not stage them on this branch (rule 12).

Reviewer: Approve 532a29b3adaacbe8cb9cd9ce9ac4a929ecb46f9f

## Round 2 (diff only: `git diff 532a29b3ad..fcdbe72f69`, head `fcdbe72f6904b40641625e2fea624fee8c76a13a`)
Reviewer: a fresh Opus context that did not build it. Root `REVIEW.md` governs. Round 2 is diff only (P-277, P-293); nothing outside the diff is raised.

**0 Important, 2 Nit, 0 Pre-existing.**

### What I ran
* Own isolated copy `rev2_cla` :4521 (`PLATFORM_IDENTITY=local`, `AI_LIVE=off`, US$0; stopped afterwards, database and files removed): `tests/check_cluster_a_shell_route_guard.ts 4521 xr_studio_rev2_cla` **run 1 28/28 exit 0, run 2 28/28 exit 0** (1440 and 390 px, axe 0 serious or critical, no sideways scroll, no page error). This includes the new "Go to your home" words line and the tech lead's sign-in-again line.

### Round 1 findings
* **n1 (weak assertion): fixed.** `tests/check_cluster_a_shell_route_guard.ts:106-108` reads `[data-not-found-home]` and requires `innerText === "Go to your home"`, so the "Go to the home page" variant (`not-found-page.tsx:25`) would fail.
* **n2 (state never cleared): fixed.** `web/src/runtime/session-restored.tsx:43-44`: `leaving = leftAt === pathname && !fresh`, and `leftAt` is cleared in render whenever it is set and not leaving.
* **Pre-existing (Content shell's configuration reads):** unchanged and still a follow-up, as stated in the PR body.

### The question asked: can `leaving` now turn false while the front door has not yet replaced the page, so the simulated area draws and stores the Case officer again (QA-1330's bug)?
No. On the Sign-out address there is now only one new way for `leaving` to turn false: `fresh` becomes true, which needs a token that differs from the handle the Sign out left and that the picker did not make. In that same render `if (fresh && !seen) setSeen(true)` runs, so `firm` is true. The simulated branch (`!firm && !leaving && ...`, line 45) cannot run. `seen` is only set back to false by `onForget`, and that same callback sets `leftAt` again (line 37). So on the address where Sign out was made, `leaving || firm` holds from Sign out until another address is open. At any other address the behaviour is the same as at 532a29b3ad (`leftAt === pathname` was already false there), so the diff adds no new state that draws the simulated area. The ordinary path (the session ends, token null, `fresh` false) keeps `leaving` true until `startAlone` changes the address, as before. Both render-phase updates are guarded (`leftAt !== null`, `!seen`), so render cannot loop. The check's QA-1330 lines (front door, `xr-actor` unset) pass at both widths on my copy.

### The breaker's S1: is it fair to leave it out of this PR?
Yes, as a Should with a reason. S1 needs a simulated person picked earlier in the same browser (`xr-actor` stored), and it happens on a local copy only. The landing is then that picked person's own simulated home, which is SIGNIN-LANDING's accepted behaviour (IR-12 BR-1: `/` hands a chosen person on to their home; `check_qa1302` FF8 and FF9 accept it). There is no "no longer valid" card and nothing of the Owner. QA-1330's repro (BUGS.md: sign in as the Owner, open a case, Sign out) stores no person, and the PR fixes that repro. Forgetting a deliberately picked simulated person on a firm Sign out changes P-484 (3)'s picker, which is new scope for this cluster. The step's 3 tries are also used up (stop rule). The recommendation (its own follow-up row) can be undone. Weight for films: a recording copy where the picker was used before signing in would show the simulated home after Sign out. The tech lead should decide this before Film 1 (P-1114), and it is not a blocker for this PR. See Nit 1 on where the row is recorded.

### Findings
1. **Nit, deferral not recorded in the repository (P-557, always committed):** `product/screens/CL-A/break-report.md:14-27` (S1) and PR comment 7845741866 say S1 becomes "its own small follow-up row", but no row exists in `product/qa/BUGS.md` or `BACKLOG.md` on this branch or in the diff. Fix: log S1 as a QA row (local copy, SIGNIN-LANDING area, the question to the tech lead attached), or name the tech lead's row in the PR body when the tech lead assigns one.
2. **Nit, the tech lead's line does not test the n2 change:** `tests/check_cluster_a_shell_route_guard.ts:168-175` signs in again through `/account` after the front door has replaced the case page. The case area is mounted again, so its `leftAt` starts as null whether or not line 44 exists, and the line passes either way. It proves the tech lead's promise (firm frame, no simulated person), which is what was asked, but not the n2 change. Fix (optional): note this in the check's header, or add a probe where the same area instance comes back to the address (in-app Back before `startAlone`). Walk B in round 1 showed this is hard to reach, so a note is enough.

### Other parts of the diff
* `break-report.md`: 0 Must. The tech lead's off-local proof is shown: `/api/demo/status` is a bare 404 with 0 bytes for every header and path variant on a copy run as staging. S2 and S3 are Minor and are answered in the PR comment with reasons (local copy only and no new reach; `useRootTarget` unchanged). I accept both.
* PR body: the round 1 summary matches `review.md`. The check counts (28/28 twice) match my runs. The neighbour-suite results replace "running".

### Journey test (reviewer role, round 2)
Journeys from round 1, plus (7): the Owner signs out on a case, signs in again as the same person and opens the same case. Result: the firm's frame with Sign out, `xr-actor` null, no simulated area (check line, both widths). No criterion changes from round 1. Speed was still not timed.
**Score 9.5/10: pass.**

Reviewer: Approve fcdbe72f6904b40641625e2fea624fee8c76a13a
