Title: screens: B170d-1 — View form: the filled form drawn as pages, read-only (viewForm on)

**B170d-1 (AG-7-109, P-955 "View form first"; P-466 approved; P-464..P-476 engine switches, fail closed, say why; P-319/P-425 forms are data).** Source: B170d in `product/design/xfa-reuse-analysis-2026-11-11.md` §4.1 row d, §4.2. Brief: Lead 67, 8 Dec. The row is not yet in `BACKLOG.md` on main (`task-spec.py B170d-1`: "no Release 1 row"), so the brief's Done when is used word for word.

Branch note: the first branch, `claude/screens-view-form`, was opened as [expat-ready/xpatready#5993](https://github.com/expat-ready/xpatready/pull/5993) with only this body file, and merged as a records-only PR (no app code). The work continues here; the copy of this file under the old name is removed in this PR.

## What and why
A case officer can look at a filled form copy in the app, page by page, read-only, without downloading it and opening Acrobat. The pages are drawn by our XFA engine (`packages/xfa-engine`, B170a) through the one adapter `engine/xfa/index.ts` (§4.2 (2): only that folder reaches the engine). A form the engine cannot open shows the engine's reason, never a blank panel. The `viewForm` switch turns on in this PR; with it off the app is as before.

## Touch list (written before code, P-526)
* `studio/engine/xfa/index.ts`: the `viewForm` switch line (off → on), and one new function `viewXfaPage` (the child process's page answer in our words; same time limit and fail-closed rules as `askXfaEngine`).
* `studio/engine/xfa/run-engine.mjs`: a `view` request: lay the form out and write one page with the engine's own static HTML writer (`packages/xfa-engine/scripts/lib/render-html.mjs`, already in the repo: **no new library, no new renderer**), its debugging chrome (page links, field outlines, field-name tooltips) taken out by our adapter, never by a patch to the engine (`PATCHES.md` stays empty).
* One API route: `GET /api/runtime/form-copies/:id/view?page=N` in a new `studio/api/src/form-view.ts`, registered in `studio/api/src/features/form-view.ts` (P-214: never in `main.ts`). It reads the copy through the existing `CaseForms.file` (same access check and same file as Download); `api/src/fill-case.ts` and `api/src/case-prepare.ts` (held by #5893, P-438b) are not touched.
* The view component under the Prepare application screen: `studio/web/src/runtime/form-view.tsx` (new), and one "View form" button on a copy's line in `studio/web/src/runtime/forms.tsx`.
* `studio/tests/check_b170d1_view_form_browser.ts` (new), and `studio/tests/check_b170c_xfa_adapter.ts` updated: its "every switch is off and no app file uses the adapter" rule now reads "only viewForm is on and only `api/src/form-view.ts` uses the adapter" (B170c's own comment: "The row that turns a switch on and calls the adapter changes this check in its own PR").

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (B170, B170d, AG7109, AG-7-109, "View form"), open PRs (#5902 the AG7109-0 in-browser editing spike: records only, under `product/design/ag7109-spike-2026-12-08/`, editing not viewing; no app code), main's `web/src` and `api/src` ("view form", viewForm, xfa: only `web/src/runtime/document-preview.tsx`, pdf.js preview of uploaded documents with XFA off) and `qa/BUGS.md` (no B170d, xfa or view-form bug); none.

## Plan
1. Child process: `view: { page }` → layout → `renderTreeSchema` → the engine's `renderPageHtml` → our clean-up → one JSON line `{ kind: "page", page, pages, html }`; a page out of range is `no_page`; a refusal stays a refusal (strict run, same as B170c).
2. Adapter: `viewXfaPage(file, page)` → `{ status: "page", page, pages, html }` or `not_available` with code and reason; never throws.
3. Route: off → 404 "View form is off"; bad page → 400; access and file through `CaseForms.file`; the HTML returned as JSON text, so the browser never navigates to it.
4. Screen: "View form" on a generated copy's line opens a panel under it: "Page 1 of N", Previous and Next, the page in a frame with `sandbox=""` (no script, no navigation) and the page's own `default-src 'none'` policy; a refused form shows "This form cannot be shown here: <the engine's reason>" and keeps Download.
5. Browser check, keyboard only, axe at 1024 and 1440; breaker; reviewer.

## Done when (row, word for word)
* browser check: a filled IMM 5257 shows its pages read-only — `tests/check_b170d1_view_form_browser.ts`
* an engine-refused form says why (never blank) — same check
* switch off → today's behaviour (mutation) — same check's off run, plus the mutation below
* keyboard-only and axe-core clean at 1024 and 1440 — same check
* breaker: yes (new screen part); ci green; a fresh Opus reviewer's `Reviewer: Approve <full head sha>` on the PR

Stop after 3 tries on any failing step.

Mutation: `engine/xfa/index.ts` `viewForm: false`, copy restarted (`isolated.sh screens_view 4471 restart`): the check as committed → **exit 1** (6 FAIL: `/form-view` 404 "View form is off", the view route 404, no "View form" on the IMM 5257 line, then a time-out on the missing button); the same check with `B170D1_SWITCH=off` → **11 passed, 0 failed, exit 0** (both routes 404, no copy line offers View form, Download still there, no page error). Switch put back to `true`; restarted: `/api/runtime/form-view` → `{"on":true}`.

## Checks
* `tests/check_b170d1_view_form_browser.ts` on an isolated copy (`isolated.sh screens_view 4471 start`, configured checkpoint loaded): after the round-1 fixes **45 passed, 0 failed, exit 0, twice in a row** (round 1's head: 36 passed). Page 1 drawn and shown in 1.9 s (2.4 s on the first run; B170d's aim under 3 s, logged, not asserted).
* `tests/check_b170c_xfa_adapter.ts`: **44 passed, 0 failed** (switch rule updated, above).
* ESLint on every changed file: exit 0. `tsc --noEmit` (api, web): no error in the changed files.
* `node product/tools/graph.mjs --check`: exit 0 (G1 0 · G2 0 · G4 0 · G5 0).
* `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed origin/main..HEAD --list`: selects ALL (978 units; `web/src/runtime/forms.tsx` is shared), so only the suites of the files touched were run here (the two above); the PR's check runs the rest.
* `module-cards.py pr`: fails on `api/src/MODULE.cases.md` at 41 lines, already 41 on main (not touched here); this PR adds `web/src/runtime/MODULE.rows/B170d-1.md` and `api/src/features/MODULE.rows/B170d-1.md`.
* Walk at 1440 px (P-352), as the case officer: case › Forms › IMM 5257 copy line › View form → page 1 (the case's family name VIEWCHECKFAMILY, date of birth 1986 12 08 in the form's boxes) › Next to page 2 › IMM 5476 › View form → "This form cannot be shown here: Our form engine cannot open it: … picture text pattern … "A9A 9A9" …", Download still on the line. Pictures (git-ignored): `product/screens/B170d-1/screenshots/1-copy-line-1440.png` … `4-refused-1440.png`. Not done here: the side-by-side with Acrobat (no Acrobat in a cloud lane; B170d's own Done when, not B170d-1's).

## Review round 1 (on f26d762f1d): reviewer Changes, breaker not ready; each finding answered
Files: `product/screens/B170d-1/review.md`, `journey-test-reviewer-2026-12-08.md`, `break-report.md`. Fixed in the next commit (named in the round-2 line):
* **Reviewer Important 1 = breaker Major 3, focus lost on Next/Previous:** fixed. The page shown stays while the next draws (`keepPreviousData`), Previous and Next stay on screen and are never `disabled`: at an end they carry `aria-disabled` and say "this is the first/last page". Test: Next focused once, Enter pressed four times, the focus checked on Next after each page; Enter on the last page does nothing and keeps the focus; Previous the same.
* **Reviewer Important 2, the page not reachable or scrollable by keyboard:** fixed. The page sits in a scroll box (`role="region"`, a label, `tabIndex=0`, the design system's focus ring), the frame is the page's own size (816 x 1056 px for Letter) so nothing scrolls inside the frame. Test: Tab after Close reaches the box; Page Down and End scroll it to its foot; the frame's size.
* **Breaker Blocker 1, IMM 5645 and IRM 0002 drawn near-blank with no warning:** fixed. The engine leaves a part it cannot lay out as a placeholder item (`layout="lr-tb"` on both; IMM 5257 and IMM 1295 have none); a form with a placeholder on any page is now refused as a whole (`NOT_DRAWN`, "it cannot draw part of this form yet (layout="lr-tb"), so no page is shown rather than a page with parts missing"). Test: the IMM 5645 copy answers `not_available` NOT_DRAWN with no HTML.
* **Breaker Major 2, no limit on engine processes; a closed request keeps its process:** fixed. At most 2 pages draw at once across the server and 6 wait; more are refused 503 "View form is busy: 2 pages are being drawn and 6 wait their turn. Try again in a moment."; a slot passes straight to the next one waiting. A request that goes away leaves the line, or its engine process is stopped (an abort signal into the adapter). Test: 12 at once → 8 drawn, 4 busy in words, and a page draws again after.
* **Reviewer nit 3 = breaker minor 5, refusal wording:** fixed. "Our form engine cannot open this form yet, so it is not drawn here. Download the copy to read it in Adobe." then, smaller, "Why, in the engine's own words: …" (the engine's reason kept, its lead-in said once).
* **Reviewer nit 4, page numbers on buttons at an end:** fixed (above).
* **Reviewer nit 5, read-only note above a refusal:** fixed: the note shows only with a drawn page. Test.
* **Breaker minor 4, the form's own Validate / Clear Form / Print drawn as solid buttons:** fixed: washed out (white at 80 % over the form's button field) in our clean-up. Test: the rule is on the page.
* **Breaker minor 6, a full engine run per page:** not changed: about 2 s a page, within B170d's aim of 3 s; a cache would hold 0.3 to 1.7 MB per page per copy in the server's memory. Question for the tech lead below.
* Reviewer's questions: (a) view runs strict with no known defects, so a form whose record names one (IMM 1295's BK-25 defect is reached only after a complete Validate, which view never runs) is refused rather than drawn past skipped script: fail closed, as intended; (b) process limit: now in this PR; (c) the Acrobat side-by-side stays with B170d.

## Review round 2 (on 7c9169eb4b): reviewer Block (3 Important, 2 Nit), breaker not ready (1 Major, 4 Minor); each answered
Fixed in the next commit (named in the fresh reviewer's line):
* **Reviewer Important 6, a slot lost if the temporary folder cannot be made:** fixed. The slots are their own small file, `api/src/form-view-slots.ts`; `withViewSlot(signal, work)` gives the slot back however the work ends, and the folder is made inside the work. Test (pure): work that throws three times leaves 0 slots in use.
* **Reviewer Important 7, the abort claim untested:** fixed. Pure test: a request that goes away while it waits leaves the line, the others draw, every slot comes back. Server test: 6 requests (2 drawing, 4 waiting) go away at 0.6 s; the next page draws in under 4 s (without the abort it waits about 6 s behind them). Engine processes are logged as a note (2 while open, 0 after; a CI runner may run other copies' engines, so it is not asserted).
* **Reviewer Important 8 = breaker R2-1 Major, busy or failed page while paging is a dead end:** fixed. The page on screen and the bar stay; "Page N could not be drawn" with the reason and "Try again" shows above it; Next or Previous to that page asks again; the focus stays on the button pressed. Browser test: every slot and the line taken, Next → the failure with Try again, page 1 and the bar still there, focus on Next; Try again by keyboard → page 2 drawn.
* **Review question, a shown barcode is a placeholder:** fixed. The child reports every undrawn part; `pageOf` (pure) draws a page whose only undrawn parts are barcodes (grey, "Adobe draws the barcodes") and refuses a form with any other undrawn part. Tests (pure). A real Adobe-validated copy is not in this lane (Mac, B170d).
* **Reviewer nit 9, an end button looks live:** fixed: the secondary buttons take the default button's aria-disabled grey.
* **Reviewer nit 10 = breaker R2-2, a request gone during the copy lookup still drew:** fixed: the close listener is added before the first wait; a request gone by then returns without a slot.
* **Breaker R2-3, Close mid-draw does not cancel:** fixed: the page request carries React Query's abort signal (cancelled when the panel goes), and the server stops the engine process.
* **Breaker R2-4 = reviewer 6:** fixed (above).
* **Breaker R2-5, the next page opens where the last was scrolled:** fixed: each page opens at its top. Browser test.
* Check after the fixes: **55 passed, 0 failed, twice in a row**; B170c 44/0; tsc (web, api) clean; ESLint clean. Page 1 was shown in 3.0 and 3.5 s on these two runs, measured right after the burst and abort tests on the same copy (1.9 to 2.4 s before them): B170d's aim of 3 s is logged, not asserted.
* Mutation (switch off): run on f26d762f1d (above); the switch-off path (`xfaOn` first in both routes, `useViewFormOn`) is unchanged since.

## Fresh review (on d6a1af3882): fresh reviewer Changes (1 Important, 1 Nit, 1 Pre-existing); each answered
* **Important 1 (switch on, engine not built on the demo or image): fixed in a0ccd25538.** `xfaEngineReady()` (`engine/xfa/index.ts`) checks that the engine's build exists. Without it, `GET /api/runtime/form-view` and the page route answer 404 "View form is off: the form engine is not built on this server.", so View form is offered nowhere, as when the switch is off. No server path or npm command reaches a case officer. Pure tests: a folder with no build is not ready, and the engine built here is ready.
* **Nit 2 (a brief failure read as permanent): fixed in a0ccd25538.** TIME_LIMIT, NO_PROCESS, NO_ANSWER and ABORTED are short-lived. They are not cached (staleTime 0), and they show "Page N could not be drawn this time" with Try again.
* **Pre-existing 3 (Chrome OTS rejects the engine's CFF fonts, so fallback fonts are used):** this comes from the vendored engine's output (`packages/xfa-engine`, PATCHES.md empty). It is left for B170d's Acrobat side-by-side; the text stays right and readable.
* **Question for the tech lead:** should the engine be built in `start.sh` and the Dockerfile, so the demo shows View form? Those are pipeline files, which the founder merges, so this PR does not touch them. Until then, the demo offers no View form (fail closed, P-466).

## Breaker round 3 (on d6a1af3882): not ready (2 Major, 2 Minor); each answered
* **R3-1 Major (Try again by keyboard dropped the focus to the body): fixed in 6662ab98f9.** Before asking again, Try again moves the focus to what stays on screen: the drawn page's box, or else the panel's heading. Tested: Try again by keyboard while paging leaves the focus on the drawn page; Try again on a first page that timed out leaves the focus inside the panel.
* **R3-2 Major (a timed-out first page read as permanent and was kept): fixed in a0ccd25538**, the same as the fresh review's nit 2. The answer is "Page 1 could not be drawn this time" with Try again, and it is not cached. Tested with a faked TIME_LIMIT on IMM 5645 page 1: the wording is checked, and Try again asks the server again (the real answer then is the engine's refusal).
* **R3-3 Minor (a timed-out later page not asked again when the person comes back): fixed by the same no-caching change.** Tested with a faked TIME_LIMIT on page 3: Next to it, Previous, then Next back makes 2 requests, and Try again then draws it.
* **R3-4 Minor (one line for the whole server, with no share per person or per firm):** not changed here. The line protects the server (2 drawing and 6 waiting), and a busy answer says so in words. A share per firm belongs with the multi-firm limits work. Question for the tech lead: should it be a row?
* All round 2 items hold, by the breaker's re-test.
* **Checks on the new head (isolated copy :4519, rebuilt):** `check_b170d1_view_form_browser.ts` gave 61 passed, 0 failed on two runs in a row. `check_b170c_xfa_adapter.ts` gave 44/0, after a comment that named the engine's folder was reworded. eslint exit 0. `typecheck.mjs`: web 0 errors; api has no error in this PR's files (the 2 new ones are `tests/check_pipe9_two_step.ts`, whose `otplib` is not installed in this copy; that file is not touched here). The switch-off mutation is unchanged since f26d762f1d (the switch line has not moved).

## Fresh review 2 (on 85b8ae775e): fresh reviewer Approve (0 Important, 3 Nit, 1 Pre-existing); each answered
* **Nit 1 (View form, Close and the page region do not name the form): not changed here.** They take the copy's label, as Download already does (Pre-existing 4). Naming the form in all four belongs together, in a row on the copy line's labels, so this PR does not make Download and View form differ.
* **Nit 2 (a fixed "under 4 s" in the abort check): fixed.** The check first times one draw on the same machine, then allows that time plus 2 s.
* **Nit 3 (the "On the demo" line contradicts the body): fixed.** It now says the demo offers no View form until the engine is built there.
* **Pre-existing 4 (Download's label has no form name):** left, with Nit 1.
* **Questions for the tech lead, from this review:** (a) build the engine in `start.sh` and the image (above); (b) once CI builds the engine, later suites on the same runner see View form on copy lines. No test depends on those buttons today, but the suite order is a hidden input; (c) a per-firm share of the drawing line, and caching drawn pages.

## CI on 7b469ab91a: `fast` red, BK-2 fold-out sweep; fixed
* `check_bk2_fold_outs.ts` failed: the View form button carries aria-expanded, since it opens the panel below, but showed no FoldArrow. It is a fold-out, so it now shows the app's one fold-out arrow (`FoldArrow`, right when closed and down when open) in place of the eye icon. The sweep was 15/16 before and is 16/16 after. eslint and web tsc are clean. The browser check on a rebuilt copy gave 61 passed, 0 failed.

## CI on 43e459579e: part 2 red, `check_runtime_r1c.cjs` "no page errors"; fixed
* Cause (this PR): the runner has no form engine built, so `GET /api/runtime/form-view` answered 404 "off". Every case page asks it, and the browser logged the 404 as a failed load, which r1c counts as a page error. My check filtered out 4xx console lines, which hid it.
* Fix: that question now answers 200 `{ on: false, reason }` when the switch is off or the engine is not built. The page route still answers 404 when off. Its off mode now fails on any failed load on the case page.
* Evidence: the CI log of part 2 shows the failure. The mutation (switch off, copy rebuilt) passes the off mode 22/0, including the two new assertions. The on mode passes 61/0. B170c is 44/0, and eslint and web tsc are clean. Before the mutation, the demo database had stopped (the container restarted) and was started again with `pg_ctl`, as `start.sh` does.

## CI on 43e459579e: part 3 red, `check_csv1_inputs.ts` (CS-V1: every case-side input through zod); fixed. Fresh reviewer round 4: Changes on 29a6712f90 for the same cause
* Cause (this PR): the view route read its `page` query by hand (`pageNumber`), not through a zod schema (STANDARDS §6).
* Fix: `ViewPageQuery`, a `z.strictObject` with only `page`, a whole number from 1 to 999, given once. It is parsed in `view()`, and a 400 comes from `problemFromZod`, the repository's pattern (`contracts/runtime.ts` `CopyFileQuery`). The words are unchanged: `"page" must be a whole number from 1 to 999.` and `Unknown query field: … Only "page" is read.`
* Evidence: CI's part 3 log shows the failure. Locally, the static parts of `check_csv1_inputs.ts` passed after the fix (3, DW2 and DW5; only DW3 needs a copy). Against the rebuilt copy :4519 it gives 100 passed, 0 failed, and the browser check 61/0. eslint is clean. `Docs read: none (no new library API; zod 4.6.7's strictObject and safeParse, as used in contracts/runtime.ts)`.

## Merge batch #6053 (on 6be6c5c594): shard 6 red, `check_c92_out_of_date_browser.ts` axe label-content-name-mismatch; fixed
* Cause (this PR): the View form toggle shows "View form" or "Close view", but its name was "View the copy of …" or "Close the view of …", so it does not contain the words shown (WCAG 2.5.3, label in name). C9.2 turns that axe rule on. My check's axe left it off (axe's default) and checked only the panel, while the toggle sits on the copy line.
* Fix: the name is "View form, the copy of …" or "Close view, the copy of …". My check now turns the rule on and also runs axe on the IMM 5257 copy line, closed and open. It now waits for the toggle before counting it, because "is View form on?" is asked once per page load and the count raced that answer.
* Evidence: CI's shard 6 log shows the failure. Locally, C9.2's step "axe: the forms panel before a change" passes on the new name, the step that failed in CI. C9.2's own set-up ("IMM 5257 validated and read back") fails in this container, so its later steps do not run here; it passed that step in CI. The browser check gives 64 passed, 0 failed on the rebuilt copy, and eslint is clean.

## Follow-up rows (ready row text for the Lead to adopt, P-949; not in this PR)
**B170d-build: build the form engine on the demo and the staging image** (pipeline; the founder merges; after B170d-1 merges; Lead 69, 8 Dec)
* What: `start.sh` and `Dockerfile` (studio) build `packages/xfa-engine` (its own `npm run build`, `tsc -p tsconfig.build.json`, which writes `dist/index.js`) before the API starts, so `xfaEngineReady()` is true and View form is offered there. No new package or tool is expected: tsc is already in the engine's devDependencies. If the image needs one, it names its STANDARDS §1 line.
* Touch list: `prototype/studio/start.sh`, `prototype/studio/Dockerfile`, `Dockerfile.dockerignore` if `packages/` is not in the build context, and one check (`tests/check_b170d_build.ts` or a step in an existing pipeline check). Not `engine/xfa/`, and no app code.
* Done when: (pass) the demo on :4400 and the staging image both show View form on a filled IMM 5257 and draw page 1; (fail) a build without the engine (its `dist/` missing, or the build step skipped) still starts, and `GET /api/runtime/form-view` answers 404 "View form is off: the form engine is not built on this server.", with no View form on the copy line. Stop after 3 tries.

**B170d-share: a fair share of the page-drawing line per firm** (screens + api; from breaker round 3, R3-4; Lead 69, 8 Dec)
* What a second firm can be starved of: the line is one for the whole server (`api/src/form-view-slots.ts`: 2 drawing, 6 waiting). One firm, or one script, keeping 8 requests open fills it, so every other firm's View form answers "busy" (503) or waits 12 to 14 s (breaker R3-4).
* Proposed share: keep 2 drawing and 6 waiting in total, but a firm may hold at most 1 drawing and 3 waiting. A firm's request beyond its share is refused as busy, in words that say it is this firm's own limit ("Your firm has 4 pages being drawn or waiting; try again in a moment"), while another firm's request still enters the line. Waiters are served first come, first served across firms. The numbers are Sample, for the Lead to confirm.
* Touch list: `api/src/form-view-slots.ts` (a firm key on `withViewSlot`), `api/src/form-view.ts` (passes the actor's firm), and `tests/check_b170d1_view_form_browser.ts` or a new `tests/check_b170d_share.ts`. No web change beyond the busy words.
* Done when: (pass) firm A keeps 8 requests open while firm B asks for page 1, and B's page draws (200, a page) within one draw's time plus 2 s; (fail) firm A's 5th open request is refused as busy (503) in words naming its firm's share, and the totals never exceed 2 drawing and 6 waiting (pure test, `viewSlots()`). Stop after 3 tries.

## Notes for the reviewer
* Two routes, not one: `GET /api/runtime/form-view` only says whether the switch is on (asked once per page load, as the Demo menu asks `/api/demo/status`), so with the switch off the screen shows nothing new without running the engine.
* axe runs in legacy mode on the panel: axe's default mode opens a second tab to collect frame results and the sandboxed frame (no script) cannot take axe's script; the frame element itself (its title) is checked. The frame's document is the government form as drawn, not our UI.
* The engine's page writer is a debugging dump; its page links, dashed field outlines and field-name tooltips are removed in our child process (`run-engine.mjs`, `forViewing`), never by an edit to the engine (`PATCHES.md` unchanged).
* No cache: each page asks the engine again (about 2 s); a validated copy is shown when it is the current one, as Download gives it.

Questions for the tech lead: (1) a page cache for View form (memory against about 2 s a page) is a later row if you want one; my recommendation: not now, 2 s is within the aim. (2) The Acrobat side-by-side (B170d's own Done when) needs the Mac.

Docs read: @tanstack/react-query@5.101.1 `placeholderData: keepPreviousData`, `isPlaceholderData`, the queryFn's `signal` and `getQueryData` (used as in `web/src/modules/platform/audit/activity-log-page.tsx`; @tanstack/query-core type definitions in node_modules, `build/modern/_tsup-dts-rollup.d.ts`). Docs read: none for the engine (no new library API; the engine's `render-html.mjs`, `renderTreeSchema` and `createFormRuntime` are read from the repo's own source, `packages/xfa-engine` at a0119727).
Breaker: yes (new screen part).
Cost: US$0 (no model call; live AI off; no priced button).
On the demo: not yet. The demo does not build the form engine, so it offers no View form (fail closed; see the Question for the tech lead under "Fresh review"). On a copy with the engine built (`isolated.sh`, CI): a case › Prepare application › a generated IMM 5257 copy › View form.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxWfJ8rG7zxsFXQAf6
