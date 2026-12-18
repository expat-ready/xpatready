Title: screens: R1.80 UI-SHELL-POLISH UI-A2 — the Tasks pill takes the shell's info tint (UI-1a tokens, P-1059)

No migration; no shared contract changed. App code: one line in `web/src/modules/platform/tasks/badge.tsx` (the pill's classes). New test: `tests/check_ui_a2_tasks_pill_browser.ts`.

**Depends on #7631 (UI-1a, the shell tokens).** `bg-tint-info` reads `--color-tint-info`, which only UI-1a's `styles/shell.css` defines. On this head alone (main at f850a0fe14 + this change) the pill has no fill and the check fails T1/T2 (link blue on no fill, 2.58:1). With #7631 merged in (a local scratch merge, never pushed) the check is 7/7. So this PR must merge after #7631, and its head needs main merged in once #7631 is on main (Question for the tech lead below: that merge is not a conflict, P-270).

Duplicate check: `badge.tsx` is touched by no other open branch of this lane's brief; settled by the brief (W2-3, Lead 20): the crumb G8 is UI-1b's, group labels G14 are UI-3's.

## Explainer
What changed: the small count beside "Tasks" in the side menu (how many tasks nobody has picked up) is now a quiet light-blue pill with blue numbers, like the mockup, instead of a filled dark-blue alarm.
Why: R1.80 UI-SHELL-POLISH, row UI-SHELL-A2 (concept §2.1, §11.2; P-1059 colour levels; founder look-OK P-1078). Film 1 path (P-1107).
What could break: nothing beyond the pill's look; its words (title and screen-reader text) and when it shows are unchanged. Without UI-1a's tokens the pill loses its fill (see Depends on).

## What and why
* The pill: `bg-tint-info` (primary-50) with `text-text-link` (primary-700): 7.28:1 (WCAG 1.4.3). 20 px high, at least 22 px wide, 12 px / 600, tabular figures, the number centred (`inline-grid place-items-center`), `shrink-0` so a long label never squeezes it.
* Unchanged: the read (`/platform/tasks/badge`), when it shows, `title` and the `sr-only` words ("3 unassigned tasks", BR-12).

## Checks and results
`tests/check_ui_a2_tasks_pill_browser.ts` (isolated copy `screens_a2` on 4452, Owner, recording on, the badge read answered 3 in the browser, no task written):

| Where | Result |
| --- | --- |
| main (origin/main 05cf50c94) | 5/7, exit 1: T1, T2 fail (old filled pill: primary fill, white text, 19.6 px wide). The screenshot test fails on main. |
| this head 71d72d5bfc (no UI-1a) | 5/7, exit 1: T1, T2 fail (`--color-tint-info` undefined: no fill, 2.58:1) |
| this head + #7631 at 7984455df2 (scratch merge, not pushed) | **7/7, exit 0**: T1 1440 and T2 390 (tint rgb(230,244,255), link rgb(5,78,156), 7.28:1, 20 × 22, centred); T3 words at both widths; T4 axe 0 serious or critical on Home at 1440 and 390; T1 fail (the old filled pill is caught) |

US$0, live AI off, no model call. Sample firm and Sample staff only.

## Before and after (1440 and 390, Sample firm's Owner, recording on)
`product/screens/UI-SHELL-POLISH/design/build/ui-a2/{before,after}-tasks-pill-{1440,390}.png`. Before: main. After: this head with #7631 merged in (scratch), i.e. what main shows once both merge. What changes: only the pill beside Tasks.

## Question for the tech lead
This head passes its check only with #7631 on main. Once #7631 merges, may this branch merge `origin/main` (not a conflict, so outside P-270) so the check passes on its own head, with a new Approve on that head?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ65NXhUUUPkuTtv3A
