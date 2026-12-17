Title: screens: UI-SHELL-POLISH (R1.80) addenda — dialog pattern, colour and elevation, case tabs and sections, records-only tab row, faults, look-OK list (design only)

No app code; no migration; no shared contract changed. Records only: `product/screens/UI-SHELL-POLISH/`.

## Explainer
What changed: the DESIGN stage of UI-SHELL-POLISH, the founder's 17 Dec ask on staging `/settings/billing` ("headers are not proper … Work should be header and then it should be highlighted … so dull … no branding") and his 08:56 IST approval ("word by word audit … best in class … less number of click … same tab or new tab"). One concept with before shots (the local demo copy of the same build, `79ec80a4`, not staging) and after mockups at 1440 and 390 px for the side menu, the header, the page pattern (billing, Home, Leads, case page) and the type and spacing tokens; a word-by-word copy audit (112 findings with file:line, current and proposed words, rule, fast-lane mark); clicks for the Owner's top 10 tasks (20 → 19, honest: the saving is small) and every new-tab use checked against P-993; benchmarks (Linear, Stripe Dashboard, Clio, the last Unverified); the fast-lane split and a 7 + 6 PR plan; the fresh challenger's verdict (build after changes; 0 Blockers, 7 Majors, all taken).
Why: Item R1.80 (production look, P-993, P-994, P-997); the founder shows staging to an investor.
What could break: nothing (records only). The founder's look per screen comes next, through the desk.

## Files
* `screens/UI-SHELL-POLISH/concept.md` — the concept (start here)
* `screens/UI-SHELL-POLISH/copy-audit.md` — item 5's table
* `screens/UI-SHELL-POLISH/challenge.md` — the fresh challenger's verdict
* `screens/UI-SHELL-POLISH/design/before/*.png`, `design/mockups/*.png` (1440, 390, 375), `design/mockups/shell.html` (under `design/` so the shots are tracked: `.gitignore` keeps only design boards) — shots and mockup source

## Questions for the tech lead
Q1 and Q3 in concept §9 (Home counts as a follow-up row; crumbs in the page header and TEAM-PATTERNS amended). Q2 and Q4 are for the founder at the look.

## Checks
`product/tools/check-docs.sh` exit 0. Live AI off; US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrx78HdtguCrq7fV1C

## Addenda (PR 2, after #7537)
Concept §11 holds the founder-bar addenda from the tech lead's comment on #7537 of 17 Dec: the dialog pattern, colour and elevation (P-1059), tabs that never switch on scroll (P-1060), the records-only tab row (P-1063), ten faults (P-1061) and the look-OK list (P-1052). It comes with new before shots and mockups at 1440, 390 and 375. The hand-over before the account switch is in `screens/UI-SHELL-POLISH/HANDOVER.md`. Next step: the founder's look-OK per screen, through the desk.
