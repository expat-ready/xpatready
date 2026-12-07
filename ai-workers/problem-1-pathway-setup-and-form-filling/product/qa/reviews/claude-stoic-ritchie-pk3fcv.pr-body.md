Title: screens: IR-15 — the app's own confirm dialog in place of the browser's confirm (work in progress)

**IR-15 (Lead 44, `design/second-track-IR-rows-2026-12-07.md`; second track), screens lane.** Taken at Lead 52's option 1 on #5718 while L-11u waits on L-11a PR 2. Live AI off, US$0, no priced button pressed, no migration, no schema, no API change. It stays unlabelled until its own qa walk passes and the Lead labels it.

## Explainer
What changed: every "Discard …?" and "Remove …?" question the browser asked with `window.confirm` (a grey box the page cannot style, with OK and Cancel) is now asked in the app's own dialog: the question as its title, a plain second line where there is one, and buttons that say what they do ("Keep editing" / "Discard", "Keep it" / "Remove link", "Stay" / "Close anyway"). One host is mounted once in `main.tsx`; code asks with `askConfirm(...)`, which answers yes or no. Focus starts on the safe button, so Enter never throws work away; Escape or a click outside means no; focus goes back where it was.
Why: the investor-ready audit (#5503) found the browser's box breaks the app's look in a demo; the brief asks for one accessible dialog.
What could break: a close that asked synchronously now waits for the answer, so a panel stays open until the person answers (same result, one tick later). Browser checks that answered the native box with `page.on("dialog")` now click the dialog's buttons.

## Plan
1. `web/src/components/ui/confirm-dialog.tsx`: `askConfirm`, `sureOr`, `whenSure`, `onceSure`, `ConfirmHost` (Radix dialog already in use, role alertdialog).
2. `controls.tsx`: `Panel`'s `confirmClose` may answer later (`boolean | Promise<boolean>`); `Dialog`'s guard asks through the host.
3. Each `window.confirm` site converted (30 files).
4. Browser checks that answered the native box: click the dialog's buttons instead.
5. `tests/check_ir15_confirm_dialog_browser.ts`: one browser check per area.

Skipped, for a follow-up (listed as the brief asks):
* `web/src/components/workspace.tsx` (closing a workspace tab with unsaved changes): open PR #5631 (IR-8) touches it.
* `web/src/modules/system/template-page.tsx` ("← Templates" with unsaved changes): its check is `tests/check_pf120_templates_browser.ts`, on the 13's touch list (`tests/check_pf120_*`).
* The five #5518 files the brief names hold no `confirm(` on main today.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("IR-15", "confirm dialog"), open PRs (titles and the file lists of all open PRs, 7 Dec 11:3x UTC: only #5631 touches a file with a confirm), main's `web/src` (no shared confirm dialog; `session-watch.tsx`'s alert dialogs are its own) and qa/BUGS.md; none.

## Done when
* A scan finds `window.confirm(` only in the two skipped files; `tests/check_ir15_confirm_dialog_browser.ts` (one browser check per area) passes. Results: pending.
Mutation: pending.
Stop after 3 tries on any failing step and report the exact error on the PR.

## Checks
* `tsc --noEmit` (web): exit 0. eslint on the 33 changed files: 45 problems before, 45 after (all on main already, none new).
* Pending: run-suites, graph, count-any, walk.

Docs read: none (no new library API; `@radix-ui/react-dialog` as already used in `controls.tsx` and `session-watch.tsx`)
Card: web-components gets its row fragment `components/MODULE.rows/IR-15.md` (the dialog, its hooks and its test).
Card unchanged: web-shell, web-pages and web-runtime: each file only swaps `window.confirm` for the shared dialog (one mount line in `main.tsx`); no entry point, invariant, table or test of theirs changes. `api/src/MODULE.cases.md` is 41 lines on main already, not touched here.
Branch: `claude/stoic-ritchie-pk3fcv` (this cloud session's assigned branch).
Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox1we7rKCZMpNoJv32
