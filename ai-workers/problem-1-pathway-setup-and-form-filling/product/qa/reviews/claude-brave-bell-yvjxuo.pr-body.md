Title: qa: DEMO-READY — the six tours as the firm Owner, broken links and screens, Critical first (founder ask, 17 Dec)

**qa DEMO-READY (founder ask via desk 3, 17 Dec 07:4x IST): the six guided tours walked, every broken link or screen listed, Critical first.** Report: `product/qa/reports/demo-ready-2026-12-17.md`. A check that reproduces the founder's "Work and the logo do not go home": `studio/tests/check_demo_ready_nav.ts`. No app code.

Item: none (qa).

## Explainer
What changed: a qa report and one Playwright check; nothing in the app.
Why: the founder shows staging to an important viewer today and asked for the tours' breaks, Critical first, so they are fixed before other bulk work.
What could break: nothing; the check runs only when started by hand on an isolated copy (never :4400).

## Findings
Critical 2 · Major 3 · Minor 3.
1. Critical: Pipeline and Leads (Sales frame): the logo opens `/front-office/leads` and the page has no link to `/home`, Clients or Cases: a presenter cannot leave tour 2 for Home or tour 3 by clicking.
2. Critical (founder-named; Major strictly): Studio `/content`: the logo opens `/content`, not `/home`.
3. Major: the side menu's "Work" heading is plain words, not a link, on every staff page.
Fix files are named in the report (`sales-frame.tsx:81`, `App.tsx:155`, `platform/frame.tsx:106`, `runtime/clients.tsx:90`, `runtime/cases.tsx`).

**Not walked:** tours 2–6 signed in on staging. The only staging staff sign-in a machine can use is in `staging-walk.yml`, which runs from main only with main's script (staging's role trusts main alone); a lane cannot run its own walk there, and no password was asked for (brief step 1). Signed-out staging and the Owner on main (isolated copy) were walked instead.

## Checks and results
* `tsx studio/tests/check_demo_ready_nav.ts 4461` on an isolated copy of main 48fb92ade1 (`isolated.sh demoready 4461 start AI_LIVE=off PLATFORM_IDENTITY=local`): **exit 1, 9 misses** (the bug is real); it exits 0 when the fixes land.
* Staging public walk: `/`, `/pricing`, `/trust` and 13 same-site links: all 200, no "Page not found".

Duplicate check: searched BACKLOG.md, qa/BUGS.md, open PR titles and qa/reports for DEMO-READY, logo/home and Work crumb; none (bulk K #7494 touches the booking frame and link-clicks only; QA-1130 is the /trust logo only, named in the report).

Done when: `product/qa/reports/demo-ready-2026-12-17.md` holds one table, Critical first, each row with address and screenshot path; `studio/tests/check_demo_ready_nav.ts` exits 1 on today's main. Stop after 3 tries a step.

Docs read: none (no new library API; Playwright as the other checks use it).

Question for the tech lead: the "case first-screen gap" has no row or open PR I could find: which row holds it?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrPT66iQnr6Kn1X83R
