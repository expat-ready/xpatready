# Release 1 plan — the master (P-999)

**Master since 11 Dec 2026, Lead 98, on the founder's decisions P-995 to P-999.** This is the one plan with dates. Two claude.ai pages are views of it and carry no dates of their own: the founder's tracker, built by the Founder desk from this file plus the requirements register (P-998) and the golden-journey scorecard, and the Release 1 Flow Check page. These earlier plans keep their history but no longer set dates: `design/compressed-plan.md`, `design/post-110-plan.md`, `design/rolling-flow-plan.md`. Rows live in `BACKLOG.md` and `design/completion-register.csv`; requirement status lives in the register (P-998). All dates are IST and estimates (est.) unless marked done.

## Scopes

| Scope | What it holds | Done means |
|---|---|---|
| **1. Production-ready Release 1** | the 110 Release 1 capabilities; the investor demo; the 9 golden journeys (Program Charter V2, Appendix C); all UI work, PL-1 to PL-22 and the small ADOPT polish rows (P-997); the production foundation (security and scale proof, deploy, restore) | every golden journey passes on main and on staging; all UI rows merged and qa-scored; the security and scale proof pack is published; production can go live within 5–7 days of the founder's approval |
| **2. Rest of scope** | the remaining Must requirements (register Gap lines), partner-build adoption rows, additional requirements | register Gap lines at 0 for Must by 15 Jan 2027 |
| **3. AI workers** | guardrailed automation (set-up co-pilot first); out of the launch build (P-989) | design from Thu 17 Dec; own track |
| **The lab (the machine)** | the build pipeline: lanes, checks, merge queue, Enforcer; clean-up stage A then B | stage A Tue 15 Dec, stage B Sat 19 Dec |

## Dates (scope 1), founder-agreed 11 Dec ("agrees with all suggestions and dates")

| # | Milestone | Date (IST) | Evidence that it is met | Owner |
|---|---|---|---|---|
| 1 | 110 of 110 Works (last: R1.5 passkey sign-in on staging) | Fri 11 Dec | qa/CAPABILITIES.md R1.5 Works on a named main sha and the staging walk S1–S8 | runtime lane, qa |
| 2 | Security and scale proof pack: wall test live (R1.3/R1.4), OWASP ZAP baseline on staging, k6 at 10x (CR-714), timed restore drill (R1.14), one-page architecture and security brief | Tue 15 Dec | five SEC rows Done, each with its report file | Lead shapes; lanes; founder installs ZAP and k6 (STANDARDS §1) |
| 3 | All UI rows merged (PL-1..22, ADOPT polish) | Thu 17 Dec | each row merged and qa-scored ≥ 8/10 | screens lanes |
| 4 | Golden journeys recorded, one by one as each passes (not one shoot) | from Fri 11 Dec, all 9 by Fri 18 Dec | the scorecard shows pass with a recording link per journey | qa lane; founder records |
| 5 | Sign-off: "ready for production; go-live is 5–7 days of effort on approval" | Mon 21–Tue 22 Dec | milestones 1–4 met; the pitch states this line, not "live" | founder |
| 6 | Production live (PROD-0 to PROD-11), only after approval | ~Wed 23 Dec | production smoke test green; restore drill repeated on production | founder steps, deploy lane |

Production live is **not** needed for the pitch (founder, 11 Dec). Waves stay only as dates.

## How it is tracked
- Each check, the Lead reports progress against this table in the founder's words: milestone, done or not, the gap, the next date at risk.
- A date moves only with a reason recorded in `DECISIONS.md` (time, cost and quality impact first, P-254).
- Founder-only steps (installs, keys, gate-file merges, AWS deploys) are listed by the Founder desk one at a time, each with a recommendation.
