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

## Fresh whole-head review (REVIEW.md §6, after the two-round limit): de5d27bbd5371848600783d218ec23e1e6895255

A reviewer with no earlier round on this PR. I read the whole change against main (`git diff origin/main...de5d27bbd5`) and judged the code myself; the earlier rounds' notes were used only to avoid repeating findings.

**1 Important, 0 Nit, 1 Pre-existing.** Risky PR (permissions: `GET /api/demo/status` opens to case people), so the Important must be fixed or resolved before Approve.

### What I ran (US$0, live AI off, never :4400)
* Own isolated copy `rev3_cla` :4531 (`PLATFORM_IDENTITY=local`, `AI_LIVE=off`; stopped afterwards, database and files removed): `tests/check_cluster_a_shell_route_guard.ts 4531 xr_studio_rev3_cla` **28/28 exit 0** (1440 and 390 px, axe 0 serious or critical, no sideways scroll, no page error).
* `tests/check_bulk_minor_messages_f_panel.ts` (CI part 13's suite): **5/5, 0 failed**. Also `check_qa1078_join_kept.ts` 10/10 and `check_bulk_minor_d_dates.ts` 15/15 (the other Node suites that load web modules).
* Load-order probe (a one-line `await import(...)` per module, `tsx --tsconfig web/tsconfig.json`), head against an origin/main worktree: see finding 1.
* My own browser walk (system Chrome, 1024 px) as the Case officer (user-O), Client A (user-P) and the Configuration author (user-A) on `/CONTENT/`, `/content/zz`, `/library/fields/x/y`, `/review/change/1`, `/library`, `/content`, `/cases`, with every response of 400 or more listed.
* Note: while I reviewed, uncommitted edits appeared in this checkout (`api/src/main.ts`, `tests/check_cluster_a_shell_route_guard.ts`, `tests/check_forms_qa53.ts`, timestamps 17:06-17:07 UTC; not mine, untouched). They are not part of de5d27bbd5 and are not reviewed here; every run above used the committed head (the check printed no "breaker S2" line; a client still got the 2430-byte full status).

### The questions asked about de5d27bbd5
* **Can a kept holder exist without the listener?** No. `keeps` is set only when a holder is made, in `actAsSession` (`web/src/lib/api.ts:47-49`), and that function registers `releaseKept` before it pushes the holder; nothing else writes `keeps = true`. The flag is set before the call, but `onForget` cannot throw by then (drafts.tsx has loaded once any React frame runs). Registered once per page, never removed: fine.
* **Does listener order matter?** No. `forget()` (`lib/sync/drafts.tsx:119-124`) runs every listener synchronously; `releaseKept` only clears `keeps` and pokes the viewers' `setState`, and the workspace's `startAlone`, `useFirmFrame`'s `setLeftAt` and the sign-in gate's state are all batched into the same render (a React click handler in this window; one message-handler task, `forget(); endSession(null)`, in the same person's other windows, where `startAlone` also opens `/`). Whichever listener runs first, the render after them sees `keeps` false. One small point: when Sign out is made while the session is still live, `live()` still returns the holder by its handle until `endSession` runs, which is the intended order (the page stays that person's until the session ends).
* **Does any other module-load-time call in the diff have the same cycle risk?** Yes, through the diff's new import edge rather than a new call: finding 1.

### Findings
1. **Important, import cycle (load-order TDZ, `Cannot access … before initialization`); de5d27bbd5 fixes the symptom, not the root cause.** `web/src/lib/api.ts:14` adds `import { onForget } from "./sync/drafts"`, closing the cycle `session.ts → api.ts → drafts.tsx → session.ts`. `drafts.tsx` itself calls `session.ts` while it loads: `let who = staffScope();` (`lib/sync/drafts.tsx:32`) and `onStaffChange(...)` (`:36`). So whenever `session.ts` is the first module of the cycle to load, `drafts.tsx` runs before `session.ts` has set up its state, and loading fails. The comment at `api.ts:11-13` says the cycle is safe; it is not.
   Repro (`prototype/studio`, `node_modules/.bin/tsx --tsconfig web/tsconfig.json probe.mts`, where probe.mts is `await import("<abs>/web/src/<module>")`):
   | module loaded first | origin/main | de5d27bbd5 |
   |---|---|---|
   | `modules/platform/session.ts` | ok | `ReferenceError: Cannot access 'memory' before initialization` (`session.ts:77`, via `drafts.tsx:32`) |
   | `modules/client-money/trust/state.ts` (an app module whose first import is session.ts) | ok | same ReferenceError |
   | `lib/sync/drafts.tsx`, `lib/api.ts` | ok | ok |
   The browser app works today only because `main.tsx` reaches `api.ts` before `session.ts`, and no Node suite yet imports a session-first module. About 20 web modules import `session.ts` before any `lib/api` (all of `modules/client-money/**`, `platform/client-access/panel.tsx`, `platform/mailbox/thread-panel.tsx`). So the next Node suite that loads one of them, or a lazy chunk or test entry that reaches `session.ts` first, fails the way CI part 13 did.
   Fix (root cause): take the cycle out. Move `forgotten` and `onForget` into a module that imports nothing (for example `lib/sync/forget-bus.ts`). `drafts.tsx` imports it and re-exports `onForget` for its current callers, and `api.ts` imports the bus instead of `drafts.tsx`. Then `releaseKept` can even be registered at module load. Correct the comment at `api.ts:11-13`. Add a fail-first line to the CL-A check: a child `tsx` that imports `modules/platform/session.ts` first and `modules/client-money/trust/state.ts` first, each exiting 0 (both fail on de5d27bbd5).

### Pre-existing (not caused by this PR; for a later row)
* **P1, stale tab title (Configuration author's Page not found):** `web/src/App.tsx:157-161`. For a person who is not a case person, `view` is always `"page"`, so the Shell's title effect still runs on its own catch-all Page not found. As user-A: `/content/zz` has h1 "Page not found" but the tab reads "ExpatReady · Content", and `/library/fields/x/y` reads "Fields · ExpatReady · Content" (the case person's view, new here, correctly reads "Page not found · ExpatReady"). Fix: skip the effect on the Shell's own `*` route too (for example, a not-found flag from `isStudioPage(loc.pathname)` for every person).
* Already raised in round 1 (the Content shell's configuration reads), not repeated: my walk shows the Case officer's new Page not found at `/content/zz` and `/library` still logs three 403s (`/api/runs?active=1`, `/api/draft?summary=1`, `/api/review-queue?filter=needs`), as `/content` does on main. The PR's console-error lines cover the case pages only, so the PR's claims hold.

### Other parts of the diff
* `lib/shell-route-guard.ts` + `App.tsx`: correct. The case person's notice is shown only where `matchPath` finds a Content page (case-insensitive, trailing slash allowed), which matches the default `Routes` matching. The check's G line keeps the list equal to the Shell's route table. My walk: `/content/zz` and `/library/fields/x/y` show Page not found with "Go to your home" → `/cases` for user-O and user-P, and `/review/change/1` still shows the configuration people's notice. (`/CONTENT/` is Page not found for every person, the author too: the top-level router does not send it to the Shell. Consistent, not a finding.)
* `runtime/session-restored.tsx` (`leftAt`/`leaving`): correct for this window and for the same person's other windows (there the workspace's `onForget` sets NOBODY, then `endSession(null)` makes `startAlone` open `/`, so the address changes and `leaving` ends). A window of another person never hears the message (`drafts.tsx:74`).
* `api/src/main.ts` `@CaseRead()` on `demo/status`: off a local copy, still a bare 404 first. Nobody and an unknown name still get 401 (check line). A client gets the full status, about 0.17 s per page load on my copy (3 calls: 0.165, 0.182, 0.160 s): this is breaker S2, already answered as Minor, not repeated.
* Card rows (`MODULE*.rows/CL-A.md`) and records: consistent with the code.

### Journey test (reviewer role, fresh)
Journeys: (1) Case officer at a mistyped Content address → Page not found, "Go to your home" → their cases; (2) the same at a real Content page → the configuration people's notice with "Open your cases"; (3) Client A at stray addresses; (4) Configuration author at stray addresses (unchanged); (5) the Owner signs out on a case page → front door with Sign in; (6) signs in again as the same person → the same case in the firm's frame; (7) the case pages with no refused demo-status read or console error. (1)-(4) were walked in my own browser run; (5)-(7) are covered by the check's browser lines (both widths). Data underneath: `xr-actor` null after Sign out and sign-in again (check line); `/api/demo/status` 200/401/404 by caller.
| criterion | score | evidence |
|---|---|---|
| task completed | 1 | every journey reached its goal |
| next step obvious | ½ | "Go to your home" for a client opens `/cases`, which says it is not theirs (breaker S3, Minor) |
| plain words | 1 | "Page not found", "Go to your home", "Sign in" |
| feedback and state | 1 | the tab title says Page not found for the case person; Sign out shows the front door at once |
| correct data | 1 | no kept or simulated person after Sign out |
| error recovery | 1 | a mistyped address has a way home; signing in again returns to the case |
| accessibility and screen sizes | 1 | axe 0 serious or critical, 390/1024/1440 px no sideways scroll |
| speed | 1 | stray-address pages drawn in 0.7-0.9 s on my copy |
| visual quality | ½ | judged from the DOM and the check only; I did not look at screenshots in a visible browser |
| trust and sources | 1 | Sample ribbon on the front door; nothing official shown |
**Score 9/10: pass.** Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder). The journey score does not override finding 1.

Fresh reviewer: Changes de5d27bbd5371848600783d218ec23e1e6895255

### Builder's answer (after the fresh whole-head review)
* Important 1: fixed at the root. `web/src/lib/sync/forget-bus.ts` (no imports) holds the Sign out listener set; `drafts.tsx` re-exports `onForget` and calls `runForget()` in `forget()`; `api.ts` imports the bus, not `drafts.tsx`; the comment is corrected. Reproduced before (`session.ts` first and `client-money/trust/state.ts` first: `Cannot access 'memory' before initialization`), `LOADED` after. Check line L added.
* The uncommitted changes the reviewer saw were the builder's (CI parts 8 and 22: `api/src/main.ts` narrows the status a case person reads to `{ "local": true }`; `check_forms_qa53.ts` reviewed list; the check's S2 line). They are in the same new head, for the next whole-head review.
* P1 (the author's stale tab title on the Shell's own Page not found): pre-existing, not this cluster's rows; to CL-A2.
