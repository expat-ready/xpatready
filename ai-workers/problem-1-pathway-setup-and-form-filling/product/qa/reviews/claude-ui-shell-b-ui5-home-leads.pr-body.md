Title: screens: R1.80 UI-SHELL-POLISH UI-5 — Home and Leads on the page pattern (header actions, cards, list surface, empty state, Filters)

No migration; no shared contract changed. App code: `web/src/modules/platform/home/home-page.tsx`, `web/src/modules/front-office/sales/leads-page.tsx` (lane UI-SHELL-B's files only, P-1078). Never the frame, `nav-config.ts`, `runtime/cases.tsx` or `billing-page.tsx`.

Item: R1.80

Duplicate check: searched open PRs (UI-5, UI-SHELL, `home-page.tsx`, `leads-page.tsx`: #7789, #7786, #7785, #7779, #7764, #7763, #7732, #7730, #7679, #7677 — none touch these two pages), branches `claude/ui-shell-b-ui5*` (only the held `claude/ui-shell-b-ui5-hold`, last commit 06:29 UTC = 11:59 IST, which this branch continues), `main`'s code, `qa/BUGS.md`; none.

## What and why
Brief `night/briefs/2026-12-18-22.md` (Lead 21) and `design/briefs/switch-2026-12-18/lead17-brief-ui-shell-b.md` PR 1. Concept `screens/UI-SHELL-POLISH/concept.md` §2.3 Home and Leads, §8 row UI-5, §12 Q1 (no counts), §13 G2/G8/G12/G18. Cut from `claude/ui-shell-b-ui5-hold` (221515416e), origin/main merged once (UI-1a, #7631, is in).

* **Home:** the page header (title, one purpose line) with "Add a lead" (opens Leads' own panel here) and the one primary "Open a case"; the work (Needs you, Today, My tasks) on the left (2/3), "Get your firm ready" on the right (1/3); each card 24 px inside with an 18/600 title; one column on a phone, primary first. No counts (row UI-COUNTS).
* **Leads:** header with "Message many" and the one primary "Add a lead"; one white surface holds the joined view switch, search and one "Filters" button (Source, Owner, Arrived collapse into it, `aria-expanded`), then the 44 px rows or the empty state (40 px tinted icon, 16/600 line, a sentence naming Add a lead, one secondary action "Set up your web form").

## Plan
1. Merge origin/main (done, clean). 2. Align the remaining gaps to the mockups. 3. `check_ui5_home_leads_browser.ts` at 1440 and 390 twice on a fresh isolated copy (exit 0) and once against origin/main (must fail). 4. Axe journey, shots vs mockups, Film 1 walk, run-suites. 5. Fresh reviewer.

## Done when
`tests/check_ui5_home_leads_browser.ts` passes twice at 1440 and 390 on a fresh isolated copy (exit 0) and fails on origin/main; the axe journey (`check_pl11_a11y.ts`) shows 0 problems; the shots match `design/mockups/home-*`, `leads-*`, `leads-empty-*`; the Film 1 walk is unchanged; CI green; a reviewer Approve on the head. Stop after 3 tries on any step.

Mutation: each judge in the check is also run on a planted fault (the `fail` lines).

## Checks and results
(filled as they run)

Cost: US$0 (no model call, live AI off).
Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRtNTVxefSWgGuruVW
