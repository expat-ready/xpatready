# PR 7779 (UI-10) review round 12, fresh reviewer, diff only 829808a074..245fdec1b8

**Verdict: Approve**
Head: 245fdec1b8767f76d1a017a84bc3c7ccd313edbb (same as origin/claude/ui-shell-c-ui10-tab-row)

0 Important, 1 Nit, 0 Pre-existing

## Scope checked
- Commit 7ffcb800e1 only adds `product/qa/reviews/claude-ui-shell-c-ui10-tab-row.review-r11.md` (new, 23 lines) and one line in the PR body. Confirmed: no code.
- Commit 245fdec1b8 changes `prototype/studio/tests/check_basics_nav_page_crumb_browser.ts:99-100` (1 line out, 2 in) and adds the PR body section "CI `parts (8)` on 7ffcb800".

## The R3 step (check_basics_nav_page_crumb_browser.ts:100)
- Root cause, not symptom. `place()` (lines 70-77) reads `readCrumbs` (`tests/lib/shell.cjs:100-116`). Since UI-1b, `crumbs` lists parents only and never a menu group (shell.cjs:12-13), and `place` is `main[data-place-name]`. For /cases the trail is now always `[]`, so `trail.at(-1) === "Cases"` could never pass. The CI value `{trail: [], place: "Cases", h1: "Cases"}` is the correct UI-1b output.
- Intent kept. The step says Cases' place line names "Cases" and never "Clients and cases" (the old N1 bug: both pages read "Clients and cases"). `place === "Cases"` fails if the page names itself "Clients and cases" or anything else. `!trail.includes("Clients and cases")` fails if the group comes back as a crumb. That covers both halves of the label. Not weakened: the old check passed only on the trail's last item, and the new one is just as strict about the page's own name.
- It agrees with the same file's R2 (line 84), which already expects `trail.length === 0 && place === h1` for /cases on a direct load. R3 tests the same page reached from the side menu.

## PR body section "CI `parts (8)` on 7ffcb800"
- It matches the diff and the CI failure. It says the R3 line is this branch's own edit and that UI-1b moved the page name to `place`. It quotes `{trail: [], place: "Cases"}` (CI also showed `h1: "Cases"`, which can be left out).
- The file list is complete. The branch changes 11 test files against its merge base with main: adopt13, basics_nav_page_crumb, basics_nav_record_name, basics_nav_tab_title, bk2_fold_outs, ir12, pf31, qa1078, qa860, tab_row and ui1b_crumbs. The section lists 8 of them with counts. The other 3 (tab_row 68/68, pf31 78/78, ui1b_crumbs 47/47) are "above", at lines 199 and 202. Note: those 3 counts come from 5da72170 merged with main and from the ui1b run, not literally from 245fdec1. Nothing in 829808a0..245fdec1 touches them or the app. I did not re-run any suite, as the brief said.

## Findings
1. **Nit**: `check_basics_nav_page_crumb_browser.ts:100`, a test-strictness gap. R3 could use R2's exact form (`onCases.trail.length === 0 && onCases.place === onCases.h1 && onCases.place === "Cases"`). That would also catch a stray non-group crumb or a title that differs from the place. Not needed for the step's stated intent, so it does not block.

Reviewer: Approve 245fdec1b8767f76d1a017a84bc3c7ccd313edbb
