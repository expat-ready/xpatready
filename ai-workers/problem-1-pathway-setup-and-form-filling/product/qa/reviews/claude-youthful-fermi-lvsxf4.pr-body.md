Title: screens: ADOPT-05 (R1.80) — navigation shell concept: one nav config, grouped sidebar, page scaffold (question for the tech lead)

No migration; no shared contract changed (concept and challenge only so far).

## Explainer
What changed: the concept for ADOPT-05 (the staff menu in four named groups — Work, Clients and cases, Firm settings, My account — read from one nav config, plus a page scaffold with one h1 and an actions slot), and a fresh challenger's review of it. No app code yet.
Why: ADOPT-05 adds a new screen part, so P-223 (4) needs a concept, an independent challenge and the tech lead's approval before the build. Building surfaced a conflict between the row and existing checks (Q1).
What could break: nothing; records only.

## What and why
BACKLOG row ADOPT-05 (CR-870), under the R1.80 anchor. Files: `product/screens/adopt-05-nav-shell/concept.md`, `product/screens/adopt-05-nav-shell/challenge.md`, this body file.
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (ADOPT-05, grouped sidebar, nav config, page scaffold), open PRs and remote branches (GitHub search "ADOPT-05", "nav shell": 0 open), main's web code at 880cefae76 (`modules/platform/frame.tsx`, `account-sections.ts`, `home/release-one-menu.ts`, `components/frame.tsx`), qa/BUGS.md; none. IR-12 (#5855), the row's old dependency in the shaping file, is merged.
PL-10's files (`tokens.css`, `email-layout.ts`, the token file and script, the raw-hex count check): not touched, and the build will add no raw hex.

## Plan
1. Concept (done) → fresh challenger (done, `challenge.md`) → the tech lead's approval and answer to Q1.
2. Build per the answer: `nav-config.ts`, a `group` field in `account-sections.ts` and `release-one-menu.ts`, `AccountMenu` in `frame.tsx` drawing the groups in both menus, `PageScaffold` in `components/frame.tsx`, and `tests/check_adopt05_nav_shell_browser.ts`.
3. Isolated copy: the new check, `check_bk3_frame_browser.cjs`, `check_bk3_frame.ts` and the affected menu checks; screenshots at 375/1024/1440; keyboard walk; axe.

## Done when; stop after 3 tries on the same failing step
Done when: `tests/check_adopt05_nav_shell_browser.ts` exits 0 on a fresh isolated copy: every entry of today's two lists appears exactly once, in its group, in both menus; a person without an entry's key does not see it (`visibleSections` unchanged); three staff pages show the crumb trail ending at their h1; `check_bk3_frame_browser.cjs` and `check_bk3_frame.ts` pass unchanged; keyboard-only walk; axe-core 0 serious or critical; widths 375, 1024 and 1440; US$0, no live AI.

Mutation: none yet (records only; the build adds one per business rule).

## Questions
Question for the tech lead (Q1, blocks the build; details in `concept.md` §7): the row's four groups contradict four existing checks' assertions (`check_bk384_names_browser.ts` N3, `check_pf6a_frame_browser.ts` DW6, `check_pf18h_home_browser.ts`, `check_demo_link.ts`), and 22 more checks and journeys find entries under `nav[aria-label="My account"]`. Recommendation: (A) four landmarks as the row says, and in the same PR change those 26 files' selector prefix to `[data-staff-menu]` and the four assertions to read the nav config. Alternatives: (B) headed sub-groups inside the two current landmarks; (C) nav config and scaffold only, regrouping in a later row.
Question for the tech lead (Q2, challenge M4): every staff page's trail starts "My account"; recommendation: the first crumb names the entry's group ("Firm settings › Team").
Question for the tech lead (Q3, challenge M5): one PR (recommended, one row = one PR) or the 26-file selector change first as its own PR.
Challenger verdict: Build after these changes, 0 Blockers, 6 Majors; M1, M2, M3 and M6 folded into `concept.md` §4 and §6, M4 and M5 are Q2 and Q3.
Approval asked: P-223 (4), the concept after `challenge.md`.

Docs read: none (no new library API).
Cost: US$0. Context share: about 25%.

On the demo: nothing changes yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiUEBtMXe4SWV6ugvxS
