# PR #7677 (UI-2): lines for the Lead to post (P-911)

Reviewer: Approve 9fb6f161e006219c3f401b75777574a853214389
(Already on the PR: this lane posted it at 20:5x IST 18 Dec before the hook named P-911; the Lead may leave or hide it.)

Reviewer: Block 8e2a0b650f0151ebdc680fc2ade509365eb1cb05

Fresh reviewer: Approve 155202f337eca8540595460d01c2c932cd8f4738

## For the Lead: state at 155202f337 (this lane, 18 Dec ~22:4x IST)
* Round 2 R2-1 (Important, the column stopped short with max-h) fixed in 5b47533448; M5 checks the foot at 900 and 1400 px (fails on the max-h version: exit 1, bottom 1104/1400; passes on the fix: 43/43 twice on a fresh copy).
* A fresh whole-head reviewer (REVIEW.md §6) approves 155202f337: 0 Important, 2 Nits, left as follow-ups so the reviewed head stays put: (1) with the open-items strip and the Sample ribbon both on screen (recording off), `--ws-top` already holds the ribbon and the height subtracts it again, so the column can stop up to 25 px short (read from the code, not reproduced; the film hides the ribbon); (2) on Home the Work heading has the tint but not the 3 px bar (UI-3 makes Home an ordinary entry).
* Suites on 155202f337 (`run-suites.sh --only`, the 22 studio suites `--changed --direct` picks for the code files; `--changed` alone picks 793 because eslint-suppressions.json is a shared file): **22/22 PASS, exit 0**. Among them check_ui2_menu_look_browser 43/43, adopt05 43/43, adopt13 45/45, pf6a 52/52, corp_nav 44/44, pf4br 40/40, w1_structure 81/81. Axe journey check_pl11_a11y 250/250 (fresh copy, after the R2-1 fix's parent 8e2a0b650f; the fix changes one class).
* This head commit adds only this file and the staged `.approve` (reviewer-gate.py path 2). The PR body file stays as at 8e2a0b650f; these lines bring it up to date.
* Lane cannot mark the draft ready or label it (P-911 hook): the ready opener does it on the staged Approve, else the Lead.

## The fresh reviewer's notes (were screens/UI-SHELL-POLISH/review-ui-2-fresh.md and journey-test-reviewer-ui-2-fresh-2026-12-18.md; kept here so the head commit touches only the review files)
### review-ui-2-fresh.md
# UI-2 (UI-SHELL-POLISH, R1.80): the side menu's look. Fresh reviewer, whole head
**0 Important, 2 Nit, 0 Pre-existing.** PR #7677 · head `155202f337eca8540595460d01c2c932cd8f4738` · REVIEW.md §6 fresh reviewer after round 2's Block (R2-1). I had no earlier round on this PR. I read the whole diff `origin/main...HEAD` and judged it on my own.

**Verdict: Ship** (Approve). The Done-when (concept §8, UI-2) is met and proved. Round 2's R2-1 (full-height column) is fixed at its root: `frame.tsx:198` is back to `md:h-[calc(100dvh - --ws-top - --sample-ribbon-h)]`, and M5 now asserts foot = window at 900 and at 1400 px.

## What I ran (my own isolated copy `rev_ui2f` :4459, AI_LIVE=off, US$0; stopped after)
* `tests/check_ui2_menu_look_browser.ts 4459`: **43/43, exit 0**.
* `tests/check_adopt05_nav_shell_browser.ts 4459`: **43/43** (named in the Done-when).
* `eslint` on the 3 app files and the test: exit 0, with the suppression pruned. `tsc -p web --noEmit`: exit 0.
* My probe (scratch script, not committed), Owner at 1440 × 900, recording off:
  * Column top / foot: at the top 81/900; at y=10 71/900; scrolled 56/900. No page error.
  * Other roles: second representative, `user-o`, front office (recording on): column 56/900, and every entry has an icon.
  * Keyboard: 23 menu stops on /cases, each with the 3 px focus ring.
  * 1024 px and 720 px (200 % zoom): scrollWidth equals the width.
  * Dark sheet (/cases): the tint, the link colour and the bar are drawn.

## Concept fit (§2.1, §3, §8 UI-2, §13 G14, F2)
| Done-when / rule | Met? | Evidence |
|---|---|---|
| 14/600 group headers, heading font, text colour; the current group primary-700 with a dot | Met | `frame.tsx:169`, `:180`; M1 on 5 pages, plus 2 fail cases |
| 16 px lucide icons, muted, blue on the active entry | Met | `nav-config.ts` `NAV_ICONS` and the `ICONS` map; M2 on 5 pages, plus 1 fail case; every role I probed had no entry without an icon |
| Active: primary-50 tint, 3 px primary bar at the left edge, primary-700 at 600 | Met | `menuItemClass`; M3, plus 1 fail case; `bg-selected` is UI-1a's `--color-selected` |
| 248 px white column, 1 px border, 12 px padding, 36 px rows, 12 px between groups, 12 px icon gap | Met | `w-[var(--side-w)]`, `px-3`, `h-9`, `mt-3`, `gap-3`. Entries are 4 px apart, not 2, on purpose (the PR body: spacing ratchet) |
| No Leads pill, no note under the menu | Met | M4 |
| G14: hub labels 14/600 in the text colour | Met | `settings-menu.tsx:22`; M6 |
| F2: the menu is sticky | Met | M5 (top, foot at 900 and 1400, `overflow-y: auto`) |
| axe 0 serious | Met | M8 at 1440 and 390. The builder's `check_pl11_a11y.ts` 250/250 (I did not rerun it) |
| Below 768 px unchanged (UI-4's drawer) | Met | M7 |

Collapsible groups, Home listed as an entry, the user menu and "fits 900 px" are UI-3's (§8). They are not findings here (P-26, check only what the concept lists).

## D1–D20 (only those this style PR touches)
| D | Score | Evidence |
|---|---|---|
| D1 Concept fit | 5 | Table above |
| D3 Words | 5 | No label changed |
| D12 Visual quality | 4 | `after-home-1440.png` matches the mockup's menu. On Home the Work heading has the tint but no bar (Nit 2) |
| D13 Accessibility and screen sizes | 5 | axe 0 serious; 23 keyboard stops with the ring; 1024 and 720 px give no sideways scroll |
| D14 Team look | 5 | Tokens only; lucide was already a dependency |
| D15 Speed | 4 | No request added. LCP was not measured |
| D16 Testability | 5 | M1–M8 plus 4 fail cases. M5 covers 900 and 1400 px |
| D17 First use, D20 User pain solved | simulated only | No intended user walked it |
| Others | N/A | A style PR: no data, roles or flows changed |

## BIC (EXPERIENCE §6)
Shell chrome only. BIC-01 to BIC-10, BIC-12, BIC-13, BIC-15 to BIC-18 are **N/A**.

| BIC | Score | Evidence |
|---|---|---|
| BIC-11 One primary action | N/A | No buttons in the menu |
| BIC-14 Help in place | Met | Icons are `aria-hidden` beside their words |
| BIC-19 Low cognitive load | Met | Bolder headers and one blue group (`after-team-1440.png`) |
| BIC-20 Keyboard-complete | Met | 23 stops, each with a visible ring |

## Findings
1. **Nit · double-counted offset (the ribbon subtracted twice)** · `web/src/modules/platform/frame.tsx:198`.
   * **When:** the open-items strip is drawn (2 or more records open) and the Sample ribbon still shows (recording off, page at or near the top).
   * **Why:** `--ws-top` already includes the ribbon. `workspace.tsx:402` sets it to the strip's real bottom, which sits below the ribbon. The calc then subtracts `--sample-ribbon-h` a second time.
   * **Effect:** the column's foot ends up to 25 px above the window's foot. The 25 px is my calculation from the layout: my copy had no records, so I could not draw the strip.
   * **Not affected:** the film (recording on), and any page scrolled past the ribbon.
   * **Fix:** `md:h-[calc(100dvh-max(var(--ws-top,3.5rem),3.5rem+var(--sample-ribbon-h,0px)))]`.
2. **Nit · selection rule half applied** · `frame.tsx:180`.
   * On Home, the Work heading (the current page, NAV-HOME-FIX) takes the selected tint but not the 3 px bar.
   * W1 VS-6 and §11.2 level 4 say selected = tint + bar, and the mockup draws the bar on Home.
   * **Fix:** add the same `before:` bar classes when `isActive`, or leave it for UI-3, which lists Home as an entry.

## Questions (left-out work, P-582)
* None new. The Tasks pill's look is UI-SHELL-A2 (Lead 15). Collapsing, the user menu and the 900 px fit are UI-3's.

## What I could not check
* **The strip with the ribbon, live.** The isolated copy had no records, and two "Add a lead" saves did not create any. Nit 1 is reasoned from `workspace.tsx:402` and the layout.
* `graph.mjs`: I did not run it, because it rewrites `qa/GRAPH.md` and this review may write only its own files.
* `check_pl11_a11y.ts` and the Film 1 recorder (the builder reports 250/250 and 12/12 scenes).
* A real screen reader; LCP and CLS under `JOURNEY_STRICT=1`; CI on this head.

Journey test: `journey-test-reviewer-ui-2-fresh-2026-12-18.md`. **Score 9/10, pass.**

Fresh reviewer: Approve 155202f337eca8540595460d01c2c932cd8f4738
### journey-test-reviewer-ui-2-fresh-2026-12-18.md
# Journey test: UI-2, the side menu's look (fresh reviewer, 18 Dec)
Head `155202f337`. Isolated copy `rev_ui2f` :4459 (AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after). US$0. The browser was headless Playwright: no visible pane in this cloud session.

## Journeys
1. **Owner finds where they are (main).** Goal: "Which part of the app am I in?" Steps: open Home, Team, Settings, Cases and Profile at 1440. Expected: one blue group header with a dot; the current entry tinted, with a bar.
   * Held on all 5 pages (`check_ui2_menu_look_browser.ts` 43/43).
2. **Owner scrolls a long page (F2).** Goal: "the menu should not vanish." Steps: scroll Home and Team.
   * Recording off: the column stays put (top 81 → 71 → 56) and its foot stays at the window's foot (900).
   * At 1440 × 1400: the column still reaches the foot (M5).
3. **Owner in settings (G14).** Steps: open Team. Expected: hub labels 14/600, and Team current in the tint.
   * Held (M6). The main menu shows Firm blue, and Settings carries the bar.
4. **Keyboard only.** Steps: Tab from the top of /cases.
   * 23 menu stops, each with a 3 px ring; order follows the menu.
5. **Other roles.** Steps: second representative, `user-o` and front office, each on /cases.
   * Every entry has an icon; the column fits the window. No page or console error.
6. **Small and zoomed.** Steps: 1024 px, 720 px (200 % zoom) and 390 px.
   * No sideways scroll.
   * At 390 the rows keep their old look, with no icons (M7: UI-4's drawer comes later).
7. **Dark sheet.** /cases at 1440, dark.
   * Tint, link colour and bar are drawn.
   * The primary-coloured dot and icon are faint on dark. They are decorative (`aria-hidden`), so no WCAG failure.
8. **Break it.** Reload mid-scroll (the column re-sticks). Back and forward across groups (the blue group follows). A long-running page (Home, scrollHeight 1299).
   * Not walked: the strip and the ribbon together. Two "Add a lead" saves made no records, so I could not open two record tabs. The calc's likely 25 px short foot there is review Nit 1.

## Data underneath
None: a style PR, no write path changed. The server's role filtering of entries (`navSections`) is unchanged.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3 |
| Next step obvious | 1 | One blue group and one barred entry |
| Plain words | 1 | Labels unchanged |
| Feedback and state | 1 | Current group and entry are always marked |
| Correct data | 1 | N/A for writes; the right entries per role |
| Error recovery | ½ | Reload and back are fine; strip + ribbon not walked (Nit 1) |
| Accessibility and screen sizes | 1 | axe 0 serious; keyboard ring; 390, 720, 1024, 1440 |
| Speed | ½ | No request added; LCP and CLS not measured under JOURNEY_STRICT |
| Visual quality | 1 | Matches `home-1440.png`'s menu; Nit 2 (no bar on the Home heading) is small |
| Trust and sources | 1 | The Sample ribbon is kept with recording off |

**9/10, no 0: pass.** To raise it:
* Fix Nit 1's calc.
* Measure LCP and CLS with `JOURNEY_STRICT=1`.

**Not tested:** a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
