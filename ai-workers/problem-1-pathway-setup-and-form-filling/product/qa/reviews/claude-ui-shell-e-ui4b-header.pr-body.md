Title: screens: R1.80 UI-SHELL-POLISH UI-4b — the header: full firm name, monogram in the firm's colour, blue unread dot, phone menu drawer with Close menu

## Explainer
What changed (so far): three new parts, **not wired yet**: the firm's mark (`firm-mark.tsx`: its logo at 32 px, or a monogram tile with its initials in the firm's brand colour), its pure rules (`header-monogram.ts`: initials, tile and letter colours with a 4.5:1 check), and the phone menu drawer (`menu-drawer.tsx`: a 44 px menu button that reads "Close menu" with an × while the 300 px drawer is open; Escape, the scrim and the button close it, focus goes back to the button). Nothing on screen changes until the wiring commit.
Why: UI-SHELL-POLISH concept §2.1 "Phone", §2.2, §7, §8 row UI-4, §13 G7 and G10 (P-1078, P-1079, P-1107: every shell part before Film 1).
What could break: nothing yet (new files only). After wiring: the header's firm block, the bell's badge, and the phone menu (the rows above the page become the drawer).

## What and why
Row **UI-4b** (lane E, UI-SHELL-POLISH UI-4 part b; brief `product/night/briefs/2026-12-18-20.md` on the Lead's branch, and `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-4.md` PR 2). Item: R1.80.

**Start conditions (brief):** UI-4b waits for UI-1b (branch `claude/ui-shell-d-ui1b-crumbs`), UI-2 (https://github.com/expat-ready/xpatready/pull/7677) and UI-4a (https://github.com/expat-ready/xpatready/pull/7730). Until they merge this branch holds the new files and their tests and wires nothing. Status 18 Dec 20:1x IST: #7677 open, #7730 open, UI-1b not yet on GitHub.

Duplicate check: searched open PRs and branches (`branding/header`, `header-firm.ts`, "UI-4", "monogram", "menu drawer", "Close menu"), `BACKLOG*.md`, main's code (`modules/platform/`, `components/frame.tsx`) and `qa/BUGS.md`, 18 Dec 20:1x IST on origin/main 05a5c7bc13ea; none (UI-4a #7730 is this lane's part a, and adds the read this part draws).

## Plan
1. New files with their tests, unwired (this commit): `header-monogram.ts`, `firm-mark.tsx`, `menu-drawer.tsx`, `tests/check_ui4b_header_rules.ts`.
2. When UI-1b, UI-2 and UI-4a have merged: wire the header in `components/frame.tsx` (header part only: firm mark slot, full firm name 16 px / 600 heading font, never cut at 1440, up to 2 lines below 1280 and at 390 with no "…", the area line in 12 px, menu button slot) and `modules/platform/frame.tsx` (FirmMark with the read's colour; the phone drawer with the firm and Search on top replacing the rows above the page; the unread dot in brand blue, its count in the bell's label).
3. Browser check `tests/check_ui4b_header_browser.ts` at 1440 and 390 (fails on origin/main), axe journey, shots beside `home-1440` and `menu-open-390`; fresh reviewer on the head.

## Done when; stop after 3 tries on any one check
* `tsx tests/check_ui4b_header_rules.ts` exit 0 (T1 initials, T2 tile and letter colours with 4.5:1, T3 brand primary equals tokens.css and the read's fallback).
* A browser check at 1440 and 390 px passes twice on a fresh isolated copy (exit 0) and fails on origin/main: full firm name with no "…" at 1440 and on at most 2 lines at 390; logo or monogram in the firm's colour; unread dot in brand blue with its count in the label; the menu button reads "Close menu" while the drawer is open, Escape and the scrim close it, focus returns to the button.
* The axe journey (`check_pl11_a11y.ts`) shows 0 problems; the shots match `design/mockups/home-1440.png` and `menu-open-390.png`; CI green; a fresh reviewer's `Reviewer: Approve <full head sha>`.

Mutation: initialsOf without the company-suffix filter -> T1 "Acme Ltd." and the "Acme Inc." fail case fail (21/23, exit 1)
Mutation: monogramColours always white letters (>= 0) -> T2 light-colour fail case fails (22/23, exit 1)

## Checks
* `tsx tests/check_ui4b_header_rules.ts`: exit 0, 23/23.

## On the demo
Nothing yet (unwired). After wiring: http://localhost:4400/home signed in as the Sample firm's Owner, at 1440 and at 390 (open the menu).

Cost: US$0 (live AI off).

## Questions
None yet.

Docs read: none (no new library API; lucide-react icons already used, `inert` is the DOM's own property)

Breaker: yes after wiring (keyboard, focus return, drawer at 390).
