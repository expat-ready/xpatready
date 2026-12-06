Title: screens: R1.117 — PF-117 part 3: the Staff page, the accept-invite page and the firm's account manager (QA-875)

Replaces #5281 (re-cut, Lead 37, 6 Dec): #5281's merge base was part 2's pre-re-stamp commit, so Claude Approvals could not evaluate it ("diff moved"). This branch starts from origin/main c94cd8adc and holds one commit, c022c7b99, whose tree is exactly `git merge-tree --write-tree origin/main fc21a83a80` (#5281's head): the same 16 files, no prisma change. No force-push. #5281 is closed with a pointer here.

Replaces: #5281

PF-117 part 3 (R1.117, our staff administration): screens only, on part 2's routes. PF-117 part 2 (#5260) is on main. No migration, no shared contract changed.

Completes: R1.117
Fixes: QA-875

## Explainer
What changed: our console's Staff page is built (it was "Coming soon"). An Owner sees every staff member with their roles, status, last sign-in and countries, filters by status, role and country, and shows deactivated people on demand. "Invite new staff member" asks for the full name, work email and roles (each with a one-line job), and a country (pre-set to Canada) only for Content publisher; an email outside the approved company domains is refused in the server's words. Each row offers what its status allows: Resend invite, Cancel invite, Deactivate (with a reason), Reactivate, Reset two-step (identity checked, a reason) and End sessions, each through "Confirm it's you" when the server asks for a fresh sign-in. Deactivating an account manager opens the handover prompt: "Move all N firms to ___". The invite email's link now opens the console's "Set up your staff account" page (password, then the second step) instead of the firm Studio (QA-875). The Firms list shows each firm's account manager, "account manager inactive" under a deactivated one, and a Change button to reassign (the way to hand a firm over later).
Why: R1.117 (map row 117; SA-7-4, -5, -6, -10, -15, -22, -23, -30, -31; SA-2-26; SA7-D15, R9-23). qa scored R1.117 Partial (#5233): part 3 missing; QA-875.
What could break: (1) `check_console_routes_browser.ts` now counts Staff as a built page (its marker added there); (2) the Firms table has one more column (Account manager); (3) the Support member typing /system/staff still reads the no-key words, now from the Staff page itself.

## What and why
* **Staff page** (`web/src/modules/system/staff-page.tsx`, words and shapes in `staff-contract.ts`): `GET /api/system/staff` exactly as answered (part 1); filters in the address (`?status=`, `?role=`, `?country=`, `?showDeactivated=true`); the server's refusal words with Clear filters; no row actions on one's own row; actions by status and key (manage: invite, resend, cancel, reactivate, reset; remove: deactivate, end sessions; SA7-D5). Deactivate and Reset two-step say "Give a reason" before sending (both routes are `@SystemReason`); Reset also needs the identity tick (`verified: true`, SA-7-31). Without `system/platform-user:list` the page reads the no-key words and asks the server nothing (BR-1).
* **Step-up** (SA-7-10): every change goes through PF-115's `useStepUp` ("Confirm it's you" with the person's own email), so a change refused for an old sign-in is sent again after it; Cancel sends nothing.
* **Handover prompt** (SA-7-30, R9-23): from the deactivation's `handover { firms, eligible }`; "Move all N firms" to the chosen active Owner or Admin (`POST /api/system/staff/:id/handover`, `system/firm:edit`); "Later" leaves the firms on "account manager inactive".
* **Accept-invite page** (`accept-invite-page.tsx`, route `/system/accept-invite`): under the console's frame without a session; the token is read from the fragment and sent only in the body of `POST /api/system/invites/look` and `accept`, never with a console token; step 1 password (12+ characters and typed twice, checked here; the server's own rules after), step 2 the stand-in's second step; a used, replaced, cancelled or expired link shows the server's words; no token says so.
* **Firms** (`firms-page.tsx`): the Account manager column (part 2's `accountManager`), "account manager inactive", and Change (`PUT /api/system/firms/:id/account-manager`) offering the active Platform Owners and Admins from the staff list; shown only to holders of `system/firm:edit` and the list key.

## Plan
1. Staff page, contract, accept-invite page, route (done). 2. Firms column and Change (done). 3. `tests/check_pf117_staff_browser.ts` (done). 4. `tests/journeys/j_117.ts` (done). 5. Neighbour suites, reviewer and breaker (screens, permissions).

## Done when; stop after 3 tries on any step
* `tests/journeys/j_117.ts` walks all four clauses of R1.117 by screens, twice on fresh isolated copies: (1) an invite outside the company domains is refused; (2) deactivation destroys the sign-in factors and the firm is handed to another account manager; (3) reset two-step ends the person's sessions and asks for a new sign-in with its second step; (4) every step has its audit line.
* QA-875 fixed: `tests/qa/qa_r117_qa875.ts` 2/2 (the link opens our console's page about the invite).
* `tests/check_pf117_staff_browser.ts` passes: each Part 3 bullet with a pass and a fail (invite, resend after a step-up, deactivate with the handover prompt, accept-invite completes; keyboard only; axe-core 0 at 1024 and 1440).
* `pr-suites` and `ci` green.

## Mutation
Mutation: the client-side reason check in the row dialog removed -> tests/check_pf117_staff_browser.ts fails (exit 1)
Mutation: the handover prompt (setHandover after a deactivation) removed -> tests/check_pf117_staff_browser.ts fails (exit 1)
Mutation: the accept-invite route removed from routes.tsx -> tests/qa/qa_r117_qa875.ts fails (exit 1)

## Checks
* `tests/check_pf117_staff_browser.ts`: 61/61 twice on fresh isolated copies built from the branch (after review round 1).
* `tests/journeys/j_117.ts`: 15/15 twice on fresh isolated copies built from the branch at 12aceed534 (`j117r1`, `j117r2`): exit 0, exit 0 (also twice before round 1).
* `tests/qa/qa_r117_qa875.ts`: 2/2 (exit 0); it was 0/2 on main.
* Neighbour suites by `run-suites.sh --only` (each its own isolated copy): check_console_routes_browser 11/11, check_pf17_console_browser 32/32, check_pf1_module_routes 28/28, check_bk384_names_browser 33/33, check_pf117_staff_browser 52/52; all exit 0. `--changed` selects every suite (web/ is shared): the PR's own check runs the rest.
* Mutations: each run on its own copy in a separate worktree, all three caught (exit 1: 50/52, 28/29, 0/2).
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413 (no new `any`); `tsc` and `eslint` on the changed files clean.

## On the demo
http://localhost:4400/system: sign in as `ops.sample@expatready.example.com` → Staff → Invite new staff member; try a gmail address, then an `@expatready.com` one; open the link from the demo inbox; deactivate an Admin who manages a firm (set one first on Firms → Change).

Cost: US$0 (no model call; live AI off). Context share: about a third of this session.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-117 part 3 only in its own row), open PRs (#5260 is part 2, this branch's base; #5271 PF-116 part 2 touches none of these files), main's code (`staff-page.tsx` was the Coming soon placeholder; no accept-invite route), qa/BUGS.md (QA-875, fixed here); none.
Docs read: none (no new library API: react-router, react-query and Radix dialog uses copy the console's other pages).
Card unchanged: web-shell's frozen lines; this part's items are in `web/src/MODULE.rows/PF-117.md`.

## Review and break
* Round 1 on d340171b55: reviewer Changes, breaker Changes (`claude-nice-hamilton-7dlki6.review.md`, `.break-report.md`). Reviewer I1 / breaker M1 (the PF-1 check's temporary `_pf1_app` module staged by a broad `git add`): removed in 7142e8eaea, check_pf1_module_routes 28/28 and the tree stays clean. Reviewer I2 (Support and Firms checks that could not fail): rewritten in 7142e8eaea: Support's no-key words, an Admin's actions (End sessions and Deactivate on Support, nothing on the Owner's row), the server's refusal of an Admin deactivating the Owner, a Firms count after the table loads; Cancel invite now tested. Breaker M2 (Platform Owner invite needs a reason): a Reason field appears with that role, said before sending, fixed in 6ffde558fd with a pass and a fail. Minors m1, m3, m4, m5 fixed in 6ffde558fd, m2 in 1b92b8990d. Round 2 (diff since d340171b55): reviewer Approve 12aceed534, breaker Approve 12aceed534; breaker n1 (Minor, kept for a follow-up): a reload during the accept page's step 2 shows "Link not working" because the token now leaves the address bar; opening the email's link again resumes at step 2. Nits: several countries (fixed), the Firms header comment (fixed), the 1024 px column overflow (the table already scrolled inside its box before this column; kept). Pre-existing: times in UTC across the console (kept, as main).

## Questions for the tech lead
1. On the stand-in, "reset two-step forces a new set-up" is shown as: the sessions end at once and the next sign-in asks for the second step again; a fresh enrolment (a new authenticator) is the pool's, R1.5. Recommendation: accept for R1.117 and keep the enrolment on R1.5's row.
2. There is no firm detail page (Lead 26 Q3), so the account manager "field on our firm page" is a column with Change on the Firms list. Recommendation: keep; it moves into the firm panel when one is built.
3. Not built here (reviewer r1): SA-7-47's per-firm choice in the handover prompt (only "Move all"; the server accepts a list), and changing an existing person's roles or countries on screen. Recommendation: one small follow-up row for both.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTYuEiM8TLBjmZkm6c
