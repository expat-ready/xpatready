Title: screens: R1.80 UI-SHELL-POLISH UI-A2 — the Tasks pill takes the shell's info tint (UI-1a tokens, P-1059)

No migration; no shared contract changed. App code: one line in `web/src/modules/platform/tasks/badge.tsx` (the pill's classes). New test: `tests/check_ui_a2_tasks_pill_browser.ts`.

**Depends on #7631 (UI-1a, the shell tokens).** `bg-tint-info` reads `--color-tint-info`, which only UI-1a's `styles/shell.css` defines. On this head alone (based on main at f850a0fe14) the token is undefined, so the pill has no fill and the check fails T1/T2 (a transparent fill never passes). With #7631 merged in (a local scratch merge, never pushed) the check is 7/7. So this PR must merge after #7631, and its head needs main merged in once #7631 is on main (Question for the tech lead below: that merge is not a conflict, P-270).

Duplicate check: `badge.tsx` is touched by no other open branch of this lane's brief; settled by the brief (W2-3, Lead 20): the crumb G8 is UI-1b's, group labels G14 are UI-3's.

## Explainer
What changed: the small count beside "Tasks" in the side menu (how many tasks nobody has picked up) is now a quiet light-blue pill with blue numbers, like the mockup, instead of a filled dark-blue alarm.
Why: R1.80 UI-SHELL-POLISH, row UI-SHELL-A2 (concept §2.1, §11.2; P-1059 colour levels; founder look-OK P-1078). Film 1 path (P-1107).
What could break: nothing beyond the pill's look; its words (title and screen-reader text) and when it shows are unchanged. Without UI-1a's tokens the pill loses its fill (see Depends on).

## What and why
* The pill: `bg-tint-info` (primary-50) with `text-text-link` (primary-700): 7.28:1 (WCAG 1.4.3). 20 px high, at least 22 px wide, 12 px / 600, tabular figures, the number centred (`inline-grid place-items-center`), `shrink-0` so a long label never squeezes it.
* Unchanged: the read (`/platform/tasks/badge`), when it shows, `title` and the `sr-only` words ("3 unassigned tasks", BR-12).

## After #7631 merged (Lead 21: merge main once, although no conflict)
Head 35ca533116 merges origin/main at d0aa6e7a1e (it holds #7631, b63db5fccb).
* `tests/check_ui_a2_tasks_pill_browser.ts` on isolated copy `screens_a2` 4452: **7/7, exit 0**.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD --direct`: 8 chosen, **7 PASS**, 1 quarantined (`check_screen01_api.ts`, P-205), exit 0.
* The after shots are retaken on this head.

## Checks and results (before the merge)
`tests/check_ui_a2_tasks_pill_browser.ts` (isolated copy `screens_a2` on 4452, Owner, recording on, the badge read answered 3 in the browser, no task written):

| Where | Result |
| --- | --- |
| main (origin/main 05cf50c94, where the before shots were taken) | 5/7, exit 1: T1, T2 fail (old filled pill: primary fill, white text, 19.6 px wide). The screenshot test fails on main. |
| this head 71d72d5bfc (no UI-1a) | 5/7, exit 1: T1, T2 fail (`--color-tint-info` undefined: no fill) |
| this head + #7631 at 7984455df2 (scratch merge, not pushed) | **7/7, exit 0**: T1 1440 and T2 390 (tint rgb(230,244,255), link rgb(5,78,156), 7.28:1, 20 × 22, centred); T3 words at both widths; T4 axe 0 serious or critical on Home at 1440 and 390; T1 fail (the old filled pill is caught) |

US$0, live AI off, no model call. Sample firm and Sample staff only.

## Review
Round 1 (fresh reviewer, 57ecd89f5b): Approve, 0 Important, 3 Nit; all three fixed in the next commit (transparent fill rejected; one main sha per row; the known red named). Record: `product/qa/reviews/ui-shell-g-ui-a2-review-r1.md`.

## Before and after (1440 and 390, Sample firm's Owner, recording on)
`product/screens/UI-SHELL-POLISH/design/build/ui-a2/{before,after}-tasks-pill-{1440,390}.png`. Before: main. After: head 35ca533116 (main with #7631 merged in). What changes: only the pill beside Tasks.

## Known red until #7631 merges
`pr-suites` runs this changed test (`select-suites.mjs`), so it stays red on this head until #7631 is on main: cause, `--color-tint-info` is undefined without UI-1a. That red also keeps this PR from merging before #7631.

## Question for the tech lead
Once #7631 merges, may this branch merge `origin/main` (not a conflict, so outside P-270) so the check passes on its own head? REVIEW.md §6: a pure merge of main that touches none of this PR's files keeps the Approve.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ65NXhUUUPkuTtv3A
