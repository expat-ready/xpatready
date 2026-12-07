Title: screens: FO-98c concept addendum — a case for the won company: contacts on the client page, program and a person as principal, employer on the case (R1.98, QA-905) — for the Lead's approval

**FO-98c (Lead 43's brief, screens lane; R1.98 clause 2 as narrowed by P-916, "employer and contacts carry onto the case"; QA-905).** This PR is the **concept addendum only**, for the tech lead's approval after an independent challenger (P-223 (4), no board). No app code. The build waits for the desk's "go" (WIP 15 of 14, P-745) and comes as its own PR.

## Explainer
What changed: `screens/fo-4-sales/addendum-fo-98c.md` (r2: S1 contacts on a company client's page, S2 "Open a case?" for a won company: a program select and a principal applicant chosen from the company's contacts, S3 the case header's Client line names the company as employer with its contacts; BR-1 to BR-5, tests, three questions) and the fresh challenger's `screens/fo-4-sales/challenge-fo98c.md`.
Why: QA-905. After j_98 W1-W5 pass, the won company's client page shows no contact, its "Open a case?" card cannot open (a Corporate prospect names no program), and it pre-fills the company's name as principal applicant; the case page names no employer.
What could break: nothing yet (records only). The build will touch the client page, the open-case offer route and the case header.

## Plan
1. Addendum (done). 2. Fresh challenge by an agent that did not draft it (done, verdict below). 3. Lead approves or changes it (Questions 1-3). 4. On "go": build on a branch from main, j_98 W6 and `check_fo98c_company_case_browser.ts`, reviewer and breaker, its own PR.

## Done when; stop after 3 tries on any check
* This PR: the tech lead's approval line on the addendum, with Questions 1-3 answered (pass); a Blocker or Major of the challenge left without a fix or a recorded reason (fail).
* The build (next PR): j_98 W6 (win → open case → employer and contacts on the case page) passes twice on fresh isolated copies; `check_fo98c_company_case_browser.ts` C1-C6 each a pass and a fail; reviewer Approve line on the head.

Mutation: none (records only; no code to mutate)

## Checks and results
* Records only: `screens/fo-4-sales/addendum-fo-98c.md`, `screens/fo-4-sales/challenge-fo98c.md`, this body file.
* Fresh challenge (Opus, a context that did not draft it; `challenge-fo98c.md`): **Build after these changes**, 0 Blocker, 5 Major, 9 Minor. r2 of the addendum takes all five Majors: M1 j_98's copy loads the configured Sample so a program is released, W6 names its program and worker; M2 the startable check shared by the case dialog and the staff offer read (the dialog's route refuses a staff token); M3 a direct firm-scoped read of the contacts, with the real gates named (the r1 boundary rule was misquoted); M4 the case header's Client line names the company as employer, so the client never has two names; M5 no default principal (the primary contact is the employer's own person, not the worker). Minors m1-m4 and m6 taken; m5, m8, m9 noted as Not built or cheap only; m7 (the row's touch list) is a line for the Lead. The challenge's Lead response and Agreement sections are left for the Lead.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (FO-98c, "Open a case" company, principal contact), open PRs (#5513 qa R1.98 holds QA-905 and its check, no build; #5521 merged, the row), main's code (`principalNameOf`, `/clients/:id` offer card: no COMPANY path) and qa/BUGS.md (QA-905); none.
Docs read: none (no new library API; records only)
Card unchanged: records only, no module touched.

On the demo: nothing changes yet.
Cost: US$0 (live AI off, no paid call). Context share: about 25%.

## Questions for the tech lead (also as 'Question for the tech lead' PR comments)
1. **Programs for a corporate win:** (a, recommended) only programs whose principal applicant is a person (Individual pathways, e.g. the employer-specific work permit); the Sample Corporate LMIA program, whose principal is "Employer (applicant)", waits for CS-98b. (b) every startable program, LMIA included. (c) only Corporate programs (none would open today).
2. **Where the hired worker lives before the case opens:** (a, recommended) as a company contact with role Other, added on the prospect page, as the row says ("one of its contacts"); typing a new person on the card is a follow-up row. (b) allow a typed name on the card now.
3. **What "Client:" says on a company's case:** (a, recommended) the company, marked "(employer)", with its contacts; the principal stays in People and filings. (b) keep "Client:" as the principal person and add an Employer line (two names for one client).
4. **The row's touches (challenge m7):** the build touches `api/src/clients.ts`, `api/src/runtime.ts`, `api/src/case-clients/prospect-won.ts`, `contracts/runtime.ts`, `web/src/runtime/clients.tsx`, `web/src/runtime/cases.tsx`, `tests/journeys/j_98.ts`, not `front-office/**`; please correct the row.
5. **Branch for the build:** this session may push only to `claude/amazing-knuth-w8s1f4`. Recommended: the build goes on the same branch, restarted from main after this PR merges, as its own PR. Otherwise, allow a second branch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov8Fbdv9LbUbxV5V9E
