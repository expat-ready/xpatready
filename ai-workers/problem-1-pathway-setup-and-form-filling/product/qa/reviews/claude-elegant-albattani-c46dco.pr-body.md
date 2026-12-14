Title: screens: R1.35, R1.29 ADOPT-28 — one shared step frame for the import flow and the merge dialog

**ADOPT-28 (screens lane; Lead 7's full-power plan, 13 Dec).** One shared step frame for the import flow (R1.35) and the duplicate merge dialog (R1.29). No money, permission, schema or migration path; no shared contract change; no new screen part (same look).

## Explainer
What changed: a new `StepFrame` in `web/src/components/ui/step-frame.tsx` with four slots: `List` (the `<ol aria-label="Steps">`, current step `aria-current="step"`, two looks: the import page's rounded "pills" and the dialog's plain "1 · name"), `Heading` ("Step n of N: name", takes focus on each move, never on first view, plus the polite live line with the same words), `Focus` (for a flow whose heading is its own, the import page's h1), and `Actions` (Cancel, Back, then Next or the flow's own Finish). The import flow and the merge dialog now draw their steps only through it.
Why: CR-893. Each flow drew its own steps, so focus and announcement rules could drift apart.
What could break: the step list's look on New import and an import's Columns/Programs/Preview; focus after a step change in both flows; the merge dialog's footer buttons. All three named checks pass unchanged.

## What and why
* `components/ui/step-frame.tsx` (new): the frame. It is a set of slots, not one wrapper element, because the merge dialog puts its list in the dialog's description and its buttons in the dialog's footer, and the import page puts its list under its h1.
* `duplicates/merge-dialog.tsx`: the list, heading, live line and footer now come from `StepFrame.List`, `.Heading` and `.Actions`. Its own focus effect and heading ref are gone.
* `import/import-flow.tsx`: `Steps` is now `StepFrame.List look="pills"`, and `FocusOnChange` is `StepFrame.Focus`. The steps inside the page keep their own buttons ("Preview", "Import N people"). They are not Back/Next, so `Actions` is not used there.
* `components/MODULE.rows/ADOPT-28.md`: the entry point and the test (P-712).
* `tests/check_adopt28_step_frame_browser.ts` (new).

## Plan
1. Duplicate check. 2. The frame. 3. Move the merge dialog, then the import flow. 4. A new keyboard check on the merge dialog (with axe and the three widths). 5. The two existing checks, unchanged. 6. Mutation. 7. Reviewer.

## Done when; stop after 3 tries on any failing step
From the row: "both flows render through the one component (a grep finds no other `aria-label="Steps"` list in those two files); `tests/check_pf10s_import_browser.ts` and `tests/check_fo9s_merge_browser.ts` pass unchanged; a new small browser check walks the merge dialog with the keyboard and hears "Step 2 of 3" in the live line; plus the common ADOPT conditions".
* `grep -n 'aria-label="Steps"' import-flow.tsx merge-dialog.tsx` finds nothing. PASS.
* The pack on a fresh isolated copy built from 1b72d67ea8 (screens_sf2, :4575, PLATFORM_IDENTITY=local, live AI off, started and stopped in the same command): `check_pf10s_import_browser.ts` **exit 0 (21/21)**, `check_fo9s_merge_browser.ts` **exit 0 (25/25)**, both unchanged; `check_adopt28_step_frame_browser.ts` **exit 0 (19/19), 3 runs in a row**. The new check covers these steps:
  * S1-S4, the merge dialog, keyboard only: Tab to Next and press Enter. The live line says "Step 2 of 3: What moves" and focus is on that heading. Enter on the heading stays on step 2. Back is heard as "Step 1 of 3: Choose what to keep". Escape merges nothing.
  * S5, the common ADOPT conditions: axe on the dialog finds 0 serious or critical on steps 1 to 3 at 375, 1024 and 1440 px, and the step list fits with no sideways scroll at each width.
  * S6, the import page's step list: "1. File" is current on New import, then "2. Columns" after an upload.
* Flaky runs and how they were fixed:
  * axe once failed at 1024 px with `color-contrast` on Next while the button was still fading from its disabled colour. The check now waits until no animation runs, with a timeout that fails loudly.
  * `check_pf10s_import_browser.ts` passes on its first run in a fresh database. A second run in the same database stops at `[data-declare]`, because the first run saved a column mapping for that source (found by round 1's breaker; not this diff).
Mutation: step-frame.tsx `{moved ? stepWords(steps, at) : ""}` → `{""}` (the live line silenced) made two lines fail: "ADOPT-28 S2 pass: the polite live line says "Step 2 of 3: What moves" — """ and "ADOPT-28 S4 pass: Back by keyboard …" (15/17, exit 1, on a fresh copy rebuilt from the mutated code). The line was restored; 17/17 again.

## Checks and results
* `run-suites.sh --changed origin/main..HEAD` selected ALL (372 suites; "every browser suite: src/components/ui/step-frame.tsx: no route found"), so I stopped it. Per the skill, I ran only the touched files' suites (the three above). The PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0. `count-any` 413 = 413 (base 413). `npm run typecheck`: PASS, no new type errors (web 0). eslint on the 4 touched files: exit 0. `module-cards.py pr` (BASE=origin/main): exit 0.
* Reviews: round 1 on 764bef3b9f: reviewer **Approve** (0 Important, 1 Nit: the import step list was untested), breaker **Approve** (0 Blocker or Major, 4 Minor). Answered in 1b72d67ea8:
  * break m1 fixed: the heading takes focus only when the step changes, never when first drawn.
  * m4 fixed: step keys by place.
  * the Nit fixed: S6 now checks the import step list.
  * m2 and m3 kept as Minor: no page has both headings today, and Programs is covered by `check_ag18_closeda_browser.ts`.

  Round 2 on 1b72d67ea8 (the diff since round 1): reviewer **Approve**, 0 findings. A keyboard probe passed 10/10: held Enter, Back, Reload after a stale refusal, and reopening for another pair. Journey score 9/10. Reports: `product/screens/adopt-28-step-frame/` (`review.md`, `break-report.md`, `journey-test-reviewer-2026-12-13.md`).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (only ADOPT-28; no other step-frame row), open PRs (none touch import-flow.tsx, merge-dialog.tsx or components/ui/step*; checked #6661, #6801, #6762, #6758, #6103 files), main's code (`aria-label="Steps"` also in sign-page.tsx, privacy request-page.tsx and runtime/review.tsx: outside this row's two flows, left as they are), qa/BUGS.md (no step-frame bug); none.
Docs read: none (no new library API; React hooks and Playwright/axe calls as already used in check_fo9s_merge_browser.ts)
Card: web-components card gains a row fragment, `MODULE.rows/ADOPT-28.md` (entry point StepFrame, test); the card itself is unchanged.

On the demo: People to merge › Merge… on a pair, then Next and Back with the keyboard: same look, focus on "Step n of 3: …" and announced. Imports › New import: same rounded steps.
Cost: US$0 (live AI off, no paid call).

## Questions for the tech lead
1. Three other flows draw an `aria-label="Steps"` list of their own (public sign page, privacy request page, runtime review). Recommendation: a later small row to move them onto StepFrame.List; they were outside this row's touch list.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovafb6kuM6yzZDqX6o
