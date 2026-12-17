Title: qa: explore staging-demo — 6 staging faults written up as QA-1369 to QA-1374 (3 Critical, 3 Major), rows ready for BUGS.md after #7471

**qa explore staging-demo, 17 Dec** (founder's go to Founder desk 3, 08:43 IST). Main 43eeac77e8. Records only: one report, `qa/reports/2026-12-17-explore-staging-demo.md`, and this body. **This PR does not edit `qa/BUGS.md`**, which open qa round #7471 holds; the six rows are in the report, ready to paste once #7471 merges.

**Observation:** Founder desk 3's notes, signed in read-only as the staging Owner (https://app.staging.lab.expatready.com, 08:35 IST). qa signed in nowhere; each fault is confirmed on the code at 43eeac77e8 by reading only.

| Proposed | Desk | Severity | Verdict | Closes with |
|---|---|---|---|---|
| QA-1369 | B1 empty firm | Critical | staging data | STAGING-FIRM-DEMO-DATA (after #7521) |
| QA-1370 | B2 /content refuses the simulated person | Critical | product fault (same root as QA-1341) | #7491 STRAY-SIGNIN-GATE |
| QA-1371 | NAV logo and "Work" | Critical | product fault (related QA-1130) | NAV-HOME-FIX |
| QA-1372 | B3 /trust zeros | Major | staging data | #7521 |
| QA-1373 | PEOPLE test people, Sample set-up | Major | staging data and set-up | #7522 STAGING-PRODUCTION-READY |
| QA-1374 | SIGNUP 503 | Major | product gap (no Cognito sign-up adapter) | SIGNUP-SOON, PF-5cog later |

Numbers: highest QA-1368 on main, QA-1365 on #7471, none higher in the open PRs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoaNL7yzzQHdUAgYP7
