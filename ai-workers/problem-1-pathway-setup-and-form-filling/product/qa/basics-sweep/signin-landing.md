# Basics sweep — lane signin-landing (R1.80 SIGNIN-LANDING, P-1073; 17 Dec 2026)

Scope: where firm staff land after Sign out and after sign-in, and Home's first section, per role. Walked on an isolated
copy (`isolated.sh`, PLATFORM_IDENTITY=local, its own database), the Sample firm's finished story loaded by the Demo
menu's own action (`tools/demo-golden.sh`), at 1440 and 390 px, on origin/main b2b78f4d (before) and on the branch (after).
No paid or live outside call (US$0).

Roles walked (the Sample firm): Owner (user-R, Owner + Case manager), Sales (user-F, the front office: Admin + Billing /
Finance; there is no "Sales" role among the six starter roles), case officer (user-O, Case officer).
Pages walked in each role: `/` (front door) › Sign in › `/home` (sign-in card, then Home); `/front-office/leads` and
`/front-office/pipeline` (the Sales frame, Sign out there); `/account` (Sign out on My account); `/cases/<id>` (off a local
copy: the gate's card); `/platform/team` (a page with a key); two tabs of one browser.

| # | Page | Role | What is wrong (on main) | Severity | PR or "not fixed: why" |
|---|---|---|---|---|---|
| 1 | `/front-office/leads` (any staff page) | Sales → Owner | Sign out leaves the page with the sign-in card in place; the Owner signing in there stays on Sales's Leads (the founder's report). | Major | claude/signin-landing (this PR) |
| 2 | any staff page | any → another person | A sign-in on a card left on screen (the session ended, or another tab signed out) keeps the last person's page for the next person. | Major | this PR |
| 3 | second tab of the same browser | Sales → Owner | Sign out in one tab leaves the other tab on Pipeline with the card in place; the Owner signing in there stays on Pipeline. | Major | this PR |
| 4 | `/home` | Owner, Sales, case officer | Home's first section is "Get your firm ready" for every role; nothing of the role's own work comes first. | Major (Film 1) | this PR (new role-first section) |
| 5 | `/platform/team` (deep link) | case officer | A deep link the role may not open signs in to that page's own refusal instead of Home. | Minor | this PR (/home with a plain note) |
| 6 | `/cases/<id>` (deep link) | Sales | Lead 9's case (c) "Sales → a case is refused" cannot happen on main as seeded: every seeded role holds `agent/case:view.all` and `agent/case:show`, so Sales may open every case of the firm. | Minor | this PR, pre-wired: a case or client record page needs `agent/case:show` / `agent/client:show` to stay open after sign-in; test step F takes `agent/case:show` from Sales's two roles on its own copy and lands on /home with the note; #7540's Sales / Intake role (lists only) makes it real (question to the tech lead in the PR) |
| 7 | `/home` | case officer | "Get your firm ready" (0 of 1: Set your hours) still sits second, above Needs you. | Minor | not fixed: IR-4's design (shown while anything is left); the role's section now comes first |
| 8 | any page, browser Back after Sign out | any | Sign out replaces the page's own history entry with `/`; Back still reaches the entry before it (e.g. Leads before Team), which a newly signed-in person may open if their role may (it counts as their own ask). | Minor | not fixed: Back is the person's own step; noted for the reviewer |
| 9 | `/` after Sign out | any | When the browser still holds another session's sign-in mark (a second person signed in in another tab), `/` hands on to /home's card (IR-12 BR-1), not the landing page. | Minor | not fixed: as designed (IR-12); the card is still "sign-in", no page kept |
| 10 | Sales frame (`/front-office/*`) | Sales | The Sales frame has no `data-staff-name` hook (its name is a subtitle), unlike the platform frame. | Minor | not fixed: out of scope (test hook only) |

Every Major has this PR. Evidence: `tests/check_signin_landing_browser.ts` (on main 9 of 21 pass: the 12 checks of the fix fail; 21 of 21 pass on the
branch), screenshots `product/screens/SIGNIN-LANDING/screenshots/main-*.png` and `head-*.png`.
