Title: screens: R1.80 UI-SHELL-POLISH UI-1a — shell tokens (P-1059 colour and elevation) and the page scaffold's look

No migration; no shared contract changed. App code: `web/src/styles/shell.css` (new), `styles/index.css` (one import, the focus ring and scroll padding read the new tokens), `components/frame.tsx` (`PageScaffold`, new `PageSection`/`PageSections`, the main column's gutter), `components/workspace.tsx` (one line: where a panel's backdrop starts; see below).

Duplicate check: searched BACKLOG rows (UI-SHELL-POLISH, PF-127, UI-BAR-ENFORCE), open PRs ("UI-1a", "UI-SHELL": #7623, #7616, #7617, #7572, #7546, #7595), `main`'s code (`shell.css`, `PageSection`, `--focus-ring`, `--color-border-input`), `qa/BUGS.md`; none. #7572 (SETTINGS-NO-TAB) changes the line next to this PR's `<main>` line in `frame.tsx`: whichever merges second takes both (a one-line merge).

## What and why
Lane UI-SHELL-A, PR 1 of 5 (UI-1a → UI-2 → UI-4 → UI-1b → UI-3; concept §12, P-1078). The founder's look-OK covers all 8 screens (P-1078); this PR lays the tokens and the page header under them. Built to concept §3, §8 (UI-1a's Done-when), §11.2 (P-1059) and the gap round's fixes (#7623, §13: G1 Blocker, G3, G4, G13, G-Q4).

* **`styles/shell.css`**, the studio's own sheet after the team's `tokens.css` (never `tokens.css`, §11.2). Every value names a team token (`var(--erv2-*)`, `var(--er-*)`) or a `color-mix` of them: no hex, no raw radius, no new type size (`check_pl22_tokens_guard.ts`, `type-scale.mjs` unchanged and green).
  * Layout: `--header-h` 56, `--side-w` 248 (UI-2 uses it), `--gutter` 16/24/32 px, `--page-max` 1200, `--card-pad` and `--gap` 24 (16 on a phone), `--scroll-pad` = header + 56 px.
  * `--font-heading` = Inter (P-1081: headings stay Inter, no font files; row UI-FONT changes this one line).
  * P-1059 levels and tints: `--color-selected` (primary-50), `--color-tint-info|warn|ok|danger|ai`, `--shadow-raised`, `--shadow-overlay`; dark values for each.
  * **F9** (WCAG 1.4.11): `--color-border-input` = neutral-500 (3.4:1 on white); `--color-border-strong`, the token the form controls already use, takes it, so every input, select, textarea and outline button gets a 3:1 edge without touching a component.
  * **G4** focus: `--focus-ring` 2 px solid ring colour, `--focus-offset` 2 px, now what `index.css`'s `:focus-visible` draws (same look as before, named). **G3**: the scroller pads by `--scroll-pad` (112 px) where the case page's `--case-jump` is not set (was 72 px).
* **`PageScaffold`** (§2.3): title 24 px / 600, line 32, −0.01 em, heading font; the intro is the one purpose line (14 px, muted); actions on the right. **G1:** below 768 px each action is its own full-width row of at least 44 px, primary first (the row is reversed: pages put the primary last).
* **`PageSection` / `PageSections`**: the §2.3 card (white, 1 px border, 12 px corners, 24 px inside, 16 on a phone; 18/600 heading, optional muted line, its own action top right, wrapping under the heading on a phone), 24 px apart. No page uses them yet: lane B (UI-5, UI-7) starts on them after this merges.
* **Gutter:** the main column is 16 / 24 / 32 px (was 16 / 24); the where-line keeps its full-bleed band at each width.

Not in this PR (by the concept's split): the side menu look (UI-2), the header (UI-4), crumbs into the page header (UI-1b), menu behaviour (UI-3); the pages' own headers (Home, Leads, billing, case: lanes B and C).

## After the first Approve (head a365d7f5c2): CI's pr-suites failed, and the fix
CI's `pr-suites` failed two suites on a365d7f5c2.

* **`check_pf31_multitab_browser.ts`: caused by this PR. Fixed.**
  * Main passes it 76/76; a365d7f5c2 failed it locally too.
  * At the page's top the Sample ribbon (25 px) sits above the workspace strip, so the strip is at 81 px.
  * A panel's backdrop starts at `--ws-top`, which `workspace.tsx` set to 56 + the strip's height, 99 px. That covers the tabs' lower part.
  * On main, Playwright's scroll-into-view (72 px scroll padding) scrolls the ribbon away before the click, so the strip sticks at 56 and the tab is clear.
  * With this PR's 112 px padding (G3) the page stays at 0, and the click lands on the backdrop.
  * The gap was there before this PR: a person at the page's top could not click a tab's lower half while a panel was open.
  * Fix: `--ws-top` is the strip's real foot. It is updated on resize and scroll, and is never less than before.
* **`check_pf5t_terms_browser.ts`: not this PR.** Main's nightly red, fixed by #7689 ("nightly-red-1218-pf5t-front-door"). It passes 35/35 locally on this head.

The head now merges main (a merge commit, not a rebase: no force-push). On the new head:

| Check | Result |
| --- | --- |
| pf31 | **76/76** |
| pf5t | 35/35 |
| `check_ui1a_page_scaffold_browser.ts` | 46/46 |
| `check_ui1a_shell_tokens.ts` | 18/18 |
| Axe journey | 250/250 |
| `run-suites --changed --direct` | 29 chosen, **28 PASS**, 1 quarantined (`check_screen01_api.ts`), exit 0. The suites that name `workspace.tsx` are among them: pf31, `check_ir15_confirm_dialog_browser.ts`, both `check_qa1078_*`, `check_route_error_residuals_browser.ts`, `check_basics_nav_empty_next_browser.ts` |

These commits clear the earlier Approve: the reviewer reads this head again.

## After the second Approve (head c97cb9561d): the conflict with #7572, cleared
#7572 (SETTINGS-NO-TAB) merged at 09:55 UTC and changed the line next to this PR's `<main>` in `frame.tsx`, so the PR left the queue ("conflict with base branch"). As expected above, the head now merges origin/main (05cf50c940; a merge commit, no rebase, no force-push) and takes both sides: main's `data-workspace-open="menu"` on the menu wrapper (`workspace.tsx` reads it to tell a menu link from a record link) and this PR's gutter comment and `xl:px-8` on `<main>`. No other file conflicted; `git merge-tree origin/main <head>` is clean.

On the merge head, each browser check on a fresh isolated copy (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`), web rebuilt first:

| Check | Result |
| --- | --- |
| `check_ui1a_shell_tokens.ts` | 18/18, exit 0 |
| `check_ui1a_page_scaffold_browser.ts` | 46/46, exit 0 |
| `check_pf31_multitab_browser.ts` | 76/76, exit 0 |
| `check_tab_row.ts` (#7572's own) | 25/25, exit 0 |
| `run-suites --changed 05cf50c940..HEAD --direct` | 29 chosen, **28 PASS**, 1 quarantined (`check_screen01_api.ts`, P-205), exit 0 |

Batch failures: the only batch that held this PR, #7720, is already covered (comment of 08:41 UTC: `check_launch_options.ts`, main's own, fixed by #7725). The later dequeue was the conflict, not a batch failure, so no new "Batch failures covered:" line is owed.

## Checks and results
* `tests/check_ui1a_shell_tokens.ts` (new, no server): **18/18**. T1 sheet loaded after tokens.css and holds every token §3/§11.2 name; T2 no raw colour or corner (fail: a planted hex is caught); T3 every status text on its tint ≥ 4.5:1, light and dark (light: info 7.28, done 7.27, needs you 9.47, error 7.21, AI 6.31; dark: info 4.74 … ; fail: a 60% tint is caught); T4 control edge and focus ring ≥ 3:1 both sheets (input on white 3.36, on the page grey 3.14; fail: the old neutral-300 edge, 1.84, is caught); T5 heading font Inter; T6 focus ring and scroll padding. The check found one real gap while building: the dark selected tint at 22% put link text at 4.04:1; it is now 12% (4.74:1).
* `tests/check_ui1a_page_scaffold_browser.ts` (new, isolated copy, Owner, recording on): **46/46**. S1 title/purpose/actions-right on Settings, Team, Firm profile, Offices at 1440 (fail: a planted 20 px title); S2 at 390 each action full width, 44 px, primary first (fails: a 120 px action, a secondary above the primary); S3 **scrollWidth = 320 at 320** on the 4 scaffold pages and Film 1's Home, Leads, Plan and billing, Cases, Clients, Tasks, Profile (fail: a planted 400 px box); S4 focus ring 2 px solid at 2 px offset in the ring colour, scroll-padding-top 112 px; S5 axe 0 serious or critical on the scaffold pages at 1440 and 390.
* **Axe journey** `tests/check_pl11_a11y.ts` on a fresh copy (`screens_pl11` 4447): **250/250 passed**, exit 0.
* `check_pl10_tokens.ts` 81/81, `check_pl22_tokens_guard.ts` 28/28, `type-scale.mjs` and `--space` (613, at most 613) green; `tsc -p web` and eslint on the changed files clean.
* `run-suites.sh --changed origin/main..HEAD --direct`: 21 chosen, **20 PASS**, 1 quarantined (`check_screen01_api.ts`, P-205), exit 0. Because `frame.tsx` is shell code, the full set runs every browser suite; the shell's own were run by hand with `--only` and pass: `check_adopt05_nav_shell_browser.ts` 43/43, `check_adopt13_settings_hub_browser.ts` 45/45, `check_pf6a_frame_browser.ts` 52/52, `check_qa1302_firm_frame_browser.ts` 32/32, `check_pf18h_home_browser.ts` 25/25.
* **Film 1 walk:** `tests/demo/capture-demo.ts` (the recorder, golden copy reset by `demo-golden.sh`, recording on, 1440 × 900): **all 12 scenes PASS**. The run's last line is FAIL only because the video file could not be saved: this cloud image carries Playwright's ffmpeg-1011, not the 1013 this Playwright asks for (an environment gap, not a scene). Scenes 7 and 10's own checks are part of those 12.

## Before and after (1440 and 390, the Sample firm's Owner, recording on, same seeded copy)
`product/screens/UI-SHELL-POLISH/design/build/ui-1a/{before,after}-<page>-<1440|390>.png` for Team, Offices, Settings, Plan and billing, Home. What changes on screen: the scaffold pages' titles (−0.01 em), the purpose line, the 32 px gutter at 1440, darker input edges (F9), and Team's "Invite people" as a full-width 44 px row at 390. Home, Leads and billing change only by the gutter and the input edge: their own headers are lane B's.

On the demo: http://localhost:4400/platform/team as the Owner at 1440 and at 390 (Invite people full width); any form's input edges.

Cost: US$0 (no model call, live AI off). Context share: about a third.

## Questions for the tech lead
1. **The Film 1 walk's video in a cloud session:** every scene passes, but the cloud image has ffmpeg-1011 where Playwright wants 1013, so no video is written. Recommended: count the 12 scene verdicts as the walk for lane PRs, and record the video on the Mac (or after the image updates). Also: a fresh cloud session must run `product/tools/cloud-setup.sh` first; without it the golden story fails ("IMM 0008 is not in the library", F8's symptom), which this lane hit before running it.
2. `module-cards.py tree` fails on main with **39 findings in 37 files** (the first report here named two; that was wrong). On the tech lead's ask (Lead 11 via Desk 5), they are logged as **QA-1400** in `qa/BUGS.md` on this branch, numbered clear of #7620's QA-1369 to QA-1396; the Lead may renumber it. This PR's own fragment `web/src/components/MODULE.rows/UI-1a.md` had the same path fault, and it is fixed here: with this branch, `tree` prints exactly main's 40 FAIL lines (39 findings and the summary), none of them new.

Records: `qa/BUGS.md` gains QA-1400 (the tech lead's ask; a lane does not write BUGS.md otherwise).
Card unchanged: the frozen lines of `web/src/MODULE.md` and `components/MODULE.md` are untouched; this PR's items are in `MODULE.rows/UI-1a.md` beside each.
Docs read: none (no library lookup; Tailwind 4.3.1 behaviour read from the built CSS).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnq9JeCgrLCXoT3ULS
