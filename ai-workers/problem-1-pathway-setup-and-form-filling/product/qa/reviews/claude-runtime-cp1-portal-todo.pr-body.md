Title: records: CP1-PORTAL-TODO (R1.62, GJ10) — not ready: two questions for the tech lead before the build

**What and why.** The runtime lane took CP1-PORTAL-TODO (R1.62, client portal: to-dos; brief from Lead 11, night 12-13 Dec, read on origin/main 009bc09c23) and stopped before building, under `/next` §2 "Not ready (an open question) → write the question with your recommendation for the tech lead and stop". This PR holds no code: only this body, so the two questions and their evidence are on GitHub (P-557). The Lead is not reachable from this cloud lane (no Lead session in its agent list), so the questions go here.

Duplicate check: searched open and closed PRs (GitHub search "CP1-PORTAL-TODO": #6567, #6419, #6434, #6623, all closed, none builds this row), remote branches (none names portal-todo), BACKLOG.md (row at the CP-1 batch 5 table; S5's ADOPT-02 "To do" tab already named in the row), main's code (no portal to-do read, no `ClientWorkItem`), qa/BUGS.md; none.

Done when: the row's Done when (`tests/check_cp1_portal_todo.ts`, `tests/check_cp1_portal_todo_browser.ts`, `tests/check_pf4ps_portal_home_browser.ts` unchanged), screenshots at 375/1440, axe-core clean on Home: **not attempted**, because both questions below change what the row builds. Stop after 3 tries (none spent: no test run).

## Questions

**Question for the tech lead 1: "same tokens as the email doors" cannot be met on main.** The row says the questionnaire, agreement and pay to-dos open the family link, the signing page and the pay page "with the same tokens as the email doors". Main keeps only each token's SHA-256, never the token:
* family/own link: `prisma/schema/links.prisma:20` `tokenHash … @unique @map("token_hash")`;
* signing: `prisma/schema/front-office-signing.prisma:96` "link_token_sha256 is the sha256 of the signer's link token";
* pay link: `prisma/schema/client-money.prisma:289-291` "The no-login pay link's SHA-256 in hex, never the token (AG-6-14 rule 3; FO-7ts part 1)".
So the portal has no way to rebuild the link the email carried. Options: (a) store the raw token (undoes AG-6-14 rule 3 and the links' own rule: not recommended); (b) **recommended:** the portal door asks the owning module to issue a fresh link for the same record (the signer's recipient, the invoice, the family link) to the signed-in client, through each module's own send/resend port, which already exists for "Resend", and redirects to it. Same pages, same records, a new token: the test then checks the same record and page, not the same token string. This touches the signing, money and links modules' ports (three other owners), so it needs your OK and probably a split: one row per door.

**Question for the tech lead 2: "the file's portal switch" is not on main.** CP-1-30 and CP-1-35 (CP-01 v0.16:506, :511) gate every to-do on the file's portal switch; AG15-D9 (CP-01 v0.16:88; SA-06 v3.20:138, :1401) makes it one of three switches per case (portal, messaging, firm-produced documents) with a firm default, edited under `agent/portal:configure-visibility`. Main has only `employer_items_on` (`prisma/schema/platform-client-identity.prisma:160-171`, CP9-1), which no API code reads; there is no portal switch column, no staff route and no permission key in use. The row's touch list names no migration and no staff route, yet its test needs "appears after the switch is on and a refresh". Recommended: a separate row first (a migration adding `portal_on` to `platform_client_case_visibility`, additive, plus the staff toggle under `agent/portal:configure-visibility`, with the breaker as it is schema and permissions); CP1-PORTAL-TODO then waits on it. Fallback if you prefer one PR: this row adds the column and the toggle, widening its touch list and size (M → L).

**Also (no answer needed now):** there is no concept addendum for a to-do list on Home (`screens/R1.62/concept.md` has none, §6b lists no to-dos); CP1-PASSWORD went ahead on its walk and review (#6567). Recommended: the same here.

## Plan once answered
1. A portal to-do read under `api/src/platform/client-identity/` (`GET /api/portal/todos`): the client's in-scope cases (`ClientIdentity`), the switch, then the items from what main already holds: the questionnaire (CP1-STILLNEEDED's read, `api/src/still-needed.ts`, open once its link is sent), agreements (the signer's request), invoices with a pay link; due first, undated last; another client's id is the one 404.
2. Doors per question 1's answer, each returning to Home with the item shown done.
3. Home (`web/src/modules/portal/home-page.tsx`) lists them above "Your cases"; PF-4ps's browser check unchanged.

Checks: none run (no code). Mutation: not applicable (no code). Explainer: not applicable (records only).
On the demo: nothing changes. Cost: US$0, no live AI. Context share: about 15 %.
Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSFvWBiamddeWY1vuu
