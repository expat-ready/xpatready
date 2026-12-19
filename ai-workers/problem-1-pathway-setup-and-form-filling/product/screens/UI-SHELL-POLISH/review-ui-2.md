# UI-2 review: the side menu's look (UI-SHELL-POLISH, R1.80 the shell polish row; PR #7677)

Fresh whole-head reviewer (REVIEW.md §6), head `9fb6f161e006219c3f401b75777574a853214389`, 18 Dec 2026. The reviewer did not build this screen.
Read: concept §2.1, §3, §8 (UI-2 Done-when), §13 (G13, G14), F2; `design/mockups/home-1440.png`; `design/build/ui-2/*`; the PR body; `git diff origin/main...HEAD`.
Ran on its own isolated copy `rev_ui2` on :4455 (never :4400), stopped after use. Live AI off, US$0.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

**Verdict: Ship → Approve.** No open Important. This is not a risky PR: no money, permissions, schema or CI change.

## What I ran (fresh copy `rev_ui2` 4455)
| Check | Result |
|---|---|
| `tests/check_ui2_menu_look_browser.ts 4455`, run twice | **40/40, exit 0**, both runs |
| `tests/check_adopt05_nav_shell_browser.ts` (§8's named Done-when suite) | **43/43, exit 0** |
| `tests/check_adopt13_settings_hub_browser.ts` | **45/45, exit 0** |
| `tests/check_pl11_a11y.ts 4455 xr_studio_rev_ui2` (the axe journey, both themes) | **250/250, exit 0** |
| My own probe: keyboard Tab through the menu on Team | 21 menu stops; every one shows the 3 px focus ring (shot: Cases focused) |
| Probe: dark theme, axe scoped to `[data-staff-menu]` | 0 violations; the current entry and the blue group are legible |
| Probe: 1024 × 768 on Home, Team, Cases | the wide column is drawn; scrollWidth 1024 |
| Probe: 200 % zoom (1440 → 720 CSS px) | the narrow rows are drawn; scrollWidth 720; no sideways scroll |
| Probe: Case Manager (`second.representative`) on Cases | every entry has an icon; only "Clients and cases" is current; 0 console errors |
| Probe: recording off, Team scrolled 800 px | the menu sticks at 56 px |
| `eslint` on the 3 changed files, compared with main's `frame.tsx` | 1 new error: `head` is unused (Nit 1) |
| `graph.mjs` | exit 0; no new route or capability (a style-only change) |

## Concept fit (§8 UI-2 Done-when)
* **14/600 group headers; the current group blue with a dot.** Met: `frame.tsx:170`, `:181-182`; M1 checks this on 5 pages.
* **16 px icons, muted; the current one in primary.** Met: `nav-config.ts:250-260`, `frame.tsx:137-139`; M2.
* **3 px active bar, the primary-50 tint, 600.** Met: `frame.tsx:181-183` (`--color-selected` from UI-1a); M3 includes a 2 px fail case.
* **No Leads pill and no note under the menu.** Met: M4.
* **Hub group labels 14/600 (G14).** Met: `settings-menu.tsx:22-23`; M6.
* **axe: 0 serious.** Met: M8 and the axe journey (250/250).
* **`check_adopt05` passes.** Met: 43/43.
* **Sticky menu (F2).** Met at the top edge (M5). Its foot is Nit 2; the test gap is Nit 3.
* **The shot against `home-1440.png`'s menu.** Matches: the headers, the icons, the blue dotted group and the tint (`after-home-1440.png`). Three differences, each reasoned in the PR body and none a finding:
  * Home is still the Work heading (the tint, no bar), as NAV-HOME-FIX (Home as the Work heading's link) has it. Moving entries is UI-3's work.
  * Entries sit 4 px apart, not 2 px, on the 4 px scale (G13).
  * There are no chevrons or collapsing groups yet: UI-3's work.
* **The concept's own conflict:** §3's table says a 10 px gap between icon and label, but §2.1 and G13 say 12 px. The build follows G13 (12 px, `gap-3`), the later and binding line.

## D1–D20 (only where this style PR bears; 1–5)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 5 | Every §8 Done-when line is met, as above |
| D2 Data integrity, D3 Reuse, D4 Rule integrity, D6 Freshness, D7 AI trust, D18 Provenance | N/A | No data, rule or AI change |
| D5 Stability and recovery | 4 | Holds across reload and the 404 page under settings (Firm stays current, no entry is falsely current). Not stressed further |
| D8 Orientation | 5 | Only the current group is blue with a dot; the current entry has a bar (M1, M3) |
| D9 Flow | 4 | Unchanged paths. The Owner's menu still runs past 900 px (UI-3's job) |
| D10 Language | 5 | No words changed |
| D11 Feedback and state | 5 | Hover, current and focus are all drawn (probe) |
| D12 Visual quality | 5 | Matches the mockup's menu (`after-home-1440.png`) |
| D13 Accessibility and screen sizes | 5 | The axe journey passes 250/250; keyboard ring on all 21 stops; 1024 px and 200 % zoom pass |
| D14 Team look | 5 | Tokens only (`bg-selected`, `--side-w`, `font-heading`); lucide was already a dependency |
| D15 Speed | 4 | No request added. LCP was not measured |
| D16 Testability | 4 | M1–M8 plus 4 fail cases. M5 only half-proves F2 (Nit 3) |
| D17 First-use, D20 User pain solved | simulated only | No intended user walked it |
| D19 End-to-end closure | N/A | A style PR |

## BIC scorecard (EXPERIENCE §6)
BIC-01 to BIC-10 and BIC-12 to BIC-17 are **N/A**: this is shell chrome, with no case-side form, document or filing.

| BIC | Score | Evidence |
|---|---|---|
| BIC-11 One primary action | N/A | The menu has no buttons |
| BIC-14 Help in place | Met | The icons sit beside their words and are `aria-hidden`; no icon stands alone |
| BIC-18 States drawn | N/A | — |
| BIC-19 Low cognitive load | Met | Bolder group headers and one blue group: `after-team-1440.png`, my 1024 probe |
| BIC-20 Keyboard-complete | Met | 21 stops, each with a visible ring; screenshot of Cases focused on the review copy |

## Findings
1. **Nit · dead code that slips past the lint gate.** `web/src/modules/platform/frame.tsx:166`: `const head = …` is no longer used, since `groupHead` replaced it.
   * eslint reports `@typescript-eslint/no-unused-vars` there. CI does not fail only because `eslint-suppressions.json:6316` already allows one such finding in this file, which main does not use.
   * The PR body's "eslint on the changed files clean" is therefore not quite true.
   * Fix: delete the line.
2. **Nit · the sticky column's height ignores the Sample band.** `frame.tsx:197` sets the height to `calc(100dvh - var(--ws-top, 3.5rem))`.
   * With recording off, the band puts the column's top at y = 81 at the top of the page. Its foot then sits at 925 on a 900 px window, so the last 25 px of the menu, and its own scroll, are below the fold until the page scrolls.
   * On a short page, the column alone adds 25 px of page scroll.
   * The film view (recording on) is not affected.
   * Fix: also subtract `--sample-ribbon-h` while the band shows, or use `max-h` with the same calc.
3. **Nit · the test proves only part of F2.** `tests/check_ui2_menu_look_browser.ts:105`: M5 checks only the column's top after scrolling.
   * F2's "as tall as the window, scrolling itself" is not checked.
   * Fix: also check `bottom ≤ innerHeight + 1` and `overflow-y: auto` on `[data-staff-menu]`.

## Questions (left-out work, P-582)
* None new. The collapsing groups, Home as a listed entry, the user menu and the menu fitting 900 px are UI-3's. The Tasks pill's look is UI-SHELL-A2 (Lead 15).

## What I could not check
* **CI on this head:** the check-runs API lists `ci`, `gates`, `pr-suites` and `fast` as skipped at 9fb6f161e0, and `reviewer-gate` as failed (it waits for this verdict).
* A real screen reader.
* An intended user's unaided walk (D17, D20).
* LCP and CLS under `JOURNEY_STRICT=1`.
* The Film 1 recorder run (the builder reports 12/12 scenes; I did not rerun it).

Journey test: `journey-test-reviewer-ui-2-2026-12-18.md`. **Score 9/10, a pass.**

Reviewer: Approve 9fb6f161e006219c3f401b75777574a853214389

## Round 2 (diff only: `git diff 9fb6f161e0..8e2a0b650f`, REVIEW.md §6)
**1 Important, 0 Nit, 0 Pre-existing.** Ran on fresh isolated copy `rev_ui2r2` :4456 (stopped after). Probe at 1440 × 900 and 1440 × 1400, Owner / Case Officer / Admin, recording on and off.
* Nit 1 **fixed** (`frame.tsx` `head` removed; the now-unused suppression pruned in `eslint-suppressions.json`, a tighter gate).
* Nit 2 **fixed at 900 px**: `--sample-ribbon-h` falls to 0 once the band scrolls away, so the column measures 819 px at the top (top 81, foot 900) and 844 px scrolled (top 56, foot 900); the last entry is reachable by the column's own scroll (foot 871-876) for every role, on and off.
* Nit 3 **fixed** (M5 now checks the foot in the window and `overflow-y: auto`).

R2-1. **Important · layout regression (root cause of Nit 2 fixed, new symptom added)** · `web/src/modules/platform/frame.tsx:197`: `md:h-[…]` became `md:max-h-[…]`. With `self-start`, a menu shorter than the window now ends at its last entry: at 1440 × 1400 the Owner's white column and its 1 px border stop at y = 1104 and the page's grey runs under it to 1400 (Case Officer, recording off: 1215). Concept §2.1 and `home-1440.png` draw a full-height column; 9fb6f161e0 had one. Today this shows on windows taller than about 1100 px; after UI-3 (the Owner's menu "fits 900 px with no scroll", §8) it shows at 1440 × 900 itself. M5 checks only `bottom ≤ innerHeight + 1`, so the test does not catch it. Fix: keep the new calc but as `md:h-[calc(100dvh-var(--ws-top,3.5rem)-var(--sample-ribbon-h,0px))]` (the ribbon var already tracks the scroll, so `h` gives foot = window at the top and scrolled), and make M5 assert `Math.abs(bottom - innerHeight) <= 1`, ideally also at a 1400 px-high window.

The two review files committed by the builder are mine as written in round 1; the PR body line is consistent.

Round 2 ends with an open Important: per REVIEW.md §6 this is a **Block** and the tech lead decides (a one-line fix; a diff-only check of it needs the tech lead's `Lead allows round 3:` line or a fresh reviewer).

Reviewer: Block 8e2a0b650f0151ebdc680fc2ade509365eb1cb05
