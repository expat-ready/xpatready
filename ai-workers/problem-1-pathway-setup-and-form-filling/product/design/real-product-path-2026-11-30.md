# The path to the real product: a real login on a real address (30 Nov 2026)

**Ask A502** (founder, 30 Nov 11:3x IST): when will he see the whole product as an actual product, with a real login and the real look and feel, and not only the Local copy at :4400? He wants the strategy we agreed found, and all the development and deployment work for it put into the plan. On the same morning he agreed to four outside unblocks (A501): AWS access, Stripe test keys, a BoldSign sandbox and a Google OAuth test app.

**Basis.** Read-only research for the Lead on 30 Nov. Sources: origin/main 3782a45cc (10:23 IST); the Lead branch `lead/2026-11-30` for STATE, A501 and P-870 to P-874; open records PR #3755 at cf45d72cf; branch `aws/2026-11-22-staging-proof` at bcc9a6665; and GitHub's REST API for PR states. Anything the repository does not settle is marked **Lead to confirm**.

---

## 1. The strategy as decided

The answer to "after all 101 rows, or earlier?" is **earlier**. The front door is built alongside the Release 1 rows, and Release 1 is not called done until a production-like walk on Staging passes.

| Id | Date | Key words (quoted) | Where it stands |
|---|---|---|---|
| **P-839** | 25 Nov | "A front door to walk the product, and one look per persona: concept now, built alongside the 101" (founder A391, "Concept now, build alongside (Recommended)"). Rows PF-31 (front door), PF-32 (one shell per persona) and PF-33 (production-like staging gate). | **Only in open PR #3755**: label `records`, open since 25 Nov, last updated 28 Nov. **Not on main's DECISIONS or BACKLOG.** |
| **P-840** | 25 Nov | "it should not look like a fake app ... rather look like a working production like app ... there should be another also where you properly work" (A392). (1) The guided walk is "a helper on the same app, never a second app". (3) "the real sign-in (invites, two-step, passkeys, roles) is the same everywhere", and every persona's journey is walked on Staging "with two-step through a test mailbox". **(4) "Release 1 is not called done until PF-33 is Works."** He also said: "I want to fix all of these things upfront so that it gives a real real experience of the product". | Same: #3755 only. |
| **P-841** | 25 Nov | This row corrects P-840 (2). (1) The one-click walk is **Local only**: "Staging behaves like Production with invited test users, the real sign-in and two-step through a test mailbox". (2) The environments are "Local → Staging → Production; nothing is called 'demo'". (3) "partners see a Showcase firm (Sample) on Staging with the real sign-in (FD-11)". (4) "the Studio moves to real sign-in now, everywhere, before Release 1" (the founder's choice; IJ-4 to IJ-6). (5) The identity join is built now (IJ-1 to IJ-3). **Still open for the founder: the Staging test mailbox** ((A) Amazon SES receiving in our AWS account, recommended but "Unverified for ca-central-1"; (B) a hosted service through the STANDARDS §1 gate). | #3755 only (commit cf45d72cf). The concept itself is on main: `design/front-door-concept-2026-11-25.md` (#3758, merged 26 Nov). |
| **P-785** (4) | 22 Nov | "the staging proof uses `lab.` under the firm's domain"; the Lead makes the DNS and AWS changes in the browser after the founder signs in. | Done. Staging runs at `staging.lab.expatready.com` (see §2). |
| **P-858** (1)(2) | 28 Nov | The founder "holds the human approver seat from production (first customer) on". "Staging cloud account in Canada and its budget: approved". The Lead prepares the steps and "a measured budget". | The approver seat is provisioned before production. **The staging budget cap is not found as a row or file: Lead to confirm.** |
| **P-780** (1) | 21 Nov | The rows whose proof needs AWS (R1.13, R1.14, R1.15, R1.24's DNS and certificate, R1.5's Cognito lines) "count only when the AWS proof runs". | The reason R1.1, R1.5 and R1.15 are still Partial. |
| **P-874** | 30 Nov | Targets of 78 Works by 1 Dec 20:00 and 93 by 3 Dec 20:00 IST. "13 blocked on the founder's AWS (7), Google sign-in (3), Stripe test keys (2) and signing vendor (1)". | A501 removes those four blocks today. |
| **P-815** | 24 Nov | Release 1's committed date is 12 Dec, with an aim of 6-7 Dec. | PF-33 / FD-10 has to fit inside that date (P-840 (4)). |

The rule from P-840 and P-841, in one line: **one app, three environments.** The Local walk (persona cards) exists only on builders' machines. Staging is Production with Sample data and invited test users. A partner or the founder signs in for real on Staging's Showcase firm.

## 2. What exists today (with evidence)

**Local (:4400).** The app runs on Local with simulated people. Case pages and the Studio take the person from an "Acting as" picker and the `x-actor` header; the concept counted 357 uses in 81 files. Developer words such as "Release 1 screens", "Prototype", "Simulated" and "Firm key" are visible. Screenshots are in `design/front-door-2026-11-25/` (01-sign-in to 12b). The concept walked these screens on main b7778cb74.

**AWS, ca-central-1** (account 581508167097; report `reports/aws-staging-proof-2026-11-22.md`, Steps 1-20, on branch `aws/2026-11-22-staging-proof`):

| Part | State | Evidence |
|---|---|---|
| Stack `xr-staging` (CDK, PF-8a/8b) | **Live in domain mode**: zone `staging.lab.expatready.com` (NS records delegated from Cloudflare), wildcard ACM certificate, SES domain identity | Step 3: `UPDATE_COMPLETE 12:21:45 IST` 22 Nov |
| Service (ECS) | **Scaled to 0 tasks.** Last run on main cc349dcfe's image, 24 Nov | Step 20 end: "desired 0, running tasks 0" |
| Database | RDS PostgreSQL 18.3, db.t4g.medium, single-AZ, private, encrypted; on | Steps 1, 18 |
| Backup copy | Stack `xr-staging-copy` in ca-west-1 | Step 1; R1.14 Works |
| Secrets | 13 in Secrets Manager under `xr/staging/*` | Step 1; R1.15 Partial |
| Logs and alarm | `/xr/staging/app`, kept 90 days; the 5xx alarm reached the founder's inbox | R1.13 **Works** (P-818) |
| Sign-in pools | Three Cognito pools (staff, our own staff, clients), MFA on for both staff pools, **0 users**. **No passkey setting** (QA-643, Major) | Step 18; qa/BUGS.md QA-643 |
| Sample data | 2 Sample firms, 4 staff, front-office seed. The address catch-up was fixed later (PF-F1c, on main) | Step 17; commit 2c11a5e1e |
| Mail | SES **sandbox** (ProductionAccess False, 200 a day); verified addresses only | Step 18 |
| Image build | A CodeBuild project created for each run and deleted afterwards. Each run is a hand step in CloudShell after the founder's root sign-in | Steps 6, 14, 20 |
| Deploy from CI | **None.** No `deploy.yml` on main (PF-8c not built); OS-71 is blocked on it | `.github/workflows/` on main; os-backlog OS-71 |
| Production stack | **Never deployed.** It exists only as synthesised code (Multi-AZ, `expatready.com`) | PF-8a; `deploy/cdk/lib/service.ts` |
| Idle cost | About US$0.18 an hour (RDS, NAT, load balancer, public IPv4), about US$4.3 a day at list price | Steps 1, 18 |

**CAPABILITIES on main (as of 30 Nov):**
* **R1.1 Partial.** Left: (1) PF-8c; (2) the smoke test's signed-in step on the cloud address, which needs R1.5's sign-in chain; (3) the cloud reads committed with their sha256. The 24 Nov reads have since been committed on the aws branch (69b57dc9d).
* **R1.5 Partial.** Left: PF-4s part 2, the real-pool lines (AWS) and QA-643.
* **R1.15 Partial.** Left: firms' own keys stored encrypted.
* **R1.24 Works** on Local only, with `<address>.localhost` standing in for the real address.
* **R1.62 (client portal) Not built.**
* **What the smoke covers today:** `aws-evidence/2026-11-23/10-r11-smoke.txt` checks health 200, the first page and the bundle. **The signed-in step was SKIPPED.**

**Sign-in options today:**

| Who | Local | On staging |
|---|---|---|
| Firm staff | Local door `POST /api/platform/session/local` (firm key plus `secondStep: true`) | Refused: `LOCAL_SIGN_IN_OFF` |
| Our console | PF-4s part 1's stand-in (API only) | Not proven |
| Clients | Per-link pages only | No portal |

The Cognito side of staff sign-in is part built:
* **On main:** PF-4bc (Cognito admin adapter, #3217 and #3479) and PF-4bs part 1 (the task role's seven `cognito-idp` actions, #3429).
* **Open:** PF-4bs part 2a (#3815): the sign-in page's doors (password, then authenticator code) on the stand-in. Draft, +994 lines, reviewer "Changes" in round 2, red CodeQL. The concept (#3214) was approved by the Lead on 24 Nov (comment 7124321686).
* **Not started:** part 2b (the Cognito adapter), part 3 (the web sign-in page) and part 4 (staging's first Owner).

## 3. The stages to "the founder logs in to the real product on a real address"

### Stage 1: a real staff login on Staging (`https://www.staging.lab.expatready.com/sign-in`)

**What the founder gets:**
* An invitation (PF-4bs part 4's first Owner) and his own password and authenticator set up on the real Cognito pool.
* He lands in a Sample firm's staff app over HTTPS on a real address, with Sample data.
* Front office, platform and money screens work as that real person.

**What he does not get yet:**
* Developer words still show on some pages (FD-8 not built).
* Case pages and the Studio still rely on "Acting as" (IJ rows not built).

| Work | Ids | PRs left |
|---|---|---|
| Staff sign-in on Cognito | PF-4bs 2a (#3815), 2b, 3, 4 (R1.5) | 4 |
| Passkeys on the pools | QA-643 (R1.5) | 1 (**Lead to confirm:** a row of its own, or inside PF-4bs) |
| Deploy from CI, roll back, smoke with the signed-in step | PF-8c (R1.1) | 1 |
| Secret change redeploys staging | OS-71 (after PF-8c) | 1 |
| The deploy itself, the founder's invite and his own password and TOTP | CloudShell run (as Steps 15 and 20), then PF-8c | ops, no PR |
| **Total** | | **About 6-7 PRs** |

**What it waits on:**
* **AWS (A501, today).** The founder signs in to the console in the built-in browser so the Lead can build, deploy and run the first-Owner task.
* SES sandbox: the founder's own invite address must be a verified identity (one click in his inbox).
* For PF-8c: an OIDC role in the account, and P-858 (1)'s answer on who presses the production approval.

**Parallel with the 110?** Yes. PF-4bs and PF-8c *are* Release 1 rows (R1.5 and R1.1), so this stage is part of the 110 work, not extra work. Note: lane-plan-48h line 292 parked #3815 as "AWS sign-in pool (excluded)". With A501 it comes back in.

### Stage 2: the whole product as one real product on Staging (every persona, real look and feel)

**What the founder gets:**
* One person, one session, from enquiry to money, including case pages and the client portal.
* The Studio sits under our console, on our staff sign-in.
* No "Acting as" and no developer chrome.
* One shell per persona.

| Work | Ids | PRs left |
|---|---|---|
| Identity join (one at a time; case-side contract, release Lead's OK under P-584 (9)) | IJ-1, IJ-2, IJ-3 | 3 |
| Studio on real sign-in | IJ-4, IJ-5, IJ-6 (one fresh challenge first, P-223 (4)) | 3 |
| Shells | FD-6 (case pages in the staff app), FD-7 (client shell), FD-8 (no developer chrome) | 3 |
| The 3-5 worst persona mix-ups | PF-32 | 3-5 |
| Our console on our staff pool | PF-4s part 2 (R1.5 DW6, DW7) | 1 |
| Client portal | PF-4p (#3647 open, round 10, +1091), PF-4pw, PF-4ps (2) (R1.62; lane running since 10:19 IST) | about 4 |
| **Total** | | **About 17-19 PRs** |

**What it waits on:**
* Stage 1's sign-in chain.
* The release Lead taking IJ-1 to IJ-6.
* **#3755 merged.** Until then FD, IJ and PF-31 to PF-33 are not on main's BACKLOG, so no lane can take them.

**Parallel with the 110?**
* **Partly.** FD-7, FD-8, PF-32 and the portal rows sit in their own files.
* The IJ chain plus FD-6 and IJ-6 is serial: about 8 PRs one after another, at about 5-7 hours each (P-874). That is roughly 3-4 days from its first start.
* The chain touches case-side files that Release 1 lanes also use, so it collides in the merge queue.

### Stage 3: the production-like gate (P-840 (4): Release 1 is not done without it)

**What it proves:**
* Every persona's journey in the Showcase firm, through the real sign-in on Staging, green on one run id.
* The walk and the seeded users are refused in `test` and `production`.

| Work | Ids | PRs left |
|---|---|---|
| Walk locks; production-mode 404 | FD-1 | 1 |
| Showcase firm (Sample) on Staging | FD-11 (waits on FD-4, PF-5, PF-4b) | 1 |
| Journeys through the real sign-in on Staging | FD-10 / PF-33 | 2-3 |
| Test mailbox for two-step codes and invitations | P-841 open | 1 deploy PR (if SES receiving) plus the founder's answer |
| Firms' own keys sealed (R1.15) | R1.15 remainder | 1 |
| **Total** | | **About 6-8 PRs** |

Optional for the founder's own Local walk: FD-2, FD-3 and FD-4 (3 PRs, new files, can start now). FD-4 is needed anyway, because FD-11 reuses its story functions.

**What it waits on:**
* The founder's test-mailbox answer.
* Whether SES receiving is offered in ca-central-1 (Unverified).
* PF-8c, for a repeatable staging redeploy.
* Stage 2.

**Parallel with the 110?** FD-1 and FD-4 can start today. FD-10 and FD-11 come last.

### Stage 4 (after Release 1, for the record): Production at `<firm>.expatready.com`

Production stack deployed through PF-8c's approval step, SES production access (outside-dependencies row 5), PF-8rc's cloud drill, the founder's approver seat (P-858 (1)), and the named on-call person (P-551). None of these is needed for the founder's own real login, and none has a date: **Lead to confirm.**

## 4. Earliest realistic date for Stage 1

With AWS access given today (30 Nov) and P-874's measured 5-7 hours per PR end to end:
1. #3815 (2a) clears round 2 and merges **about 1 Dec morning IST**.
2. 2b (Cognito adapter) and 3 (web page) run in parallel and merge **about 1 Dec evening**.
3. Part 4 (first Owner) merges **about 1 Dec night**.
4. The Lead builds and deploys from CloudShell after the founder's sign-in (about 30-45 minutes, as in Step 20) and runs the first-Owner task. The founder accepts the invitation and sets his password and TOTP.

**Earliest realistic date: 2 Dec IST**, with 3 Dec as the safe date. Lead to confirm after reading #3815's round-2 findings.

The deploy can run by hand, so PF-8c is not on the critical path for the first login. It is needed before the second.

**Stage 2:** about 4-6 Dec, if the IJ chain starts today. **Stage 3:** about 6-8 Dec, inside the 12 Dec date (P-815). Both are **Lead to confirm**. They are forecasts from today's pipeline, not measured.

## 5. Gaps nobody has a row for (Lead to add)

1. **#3755 is unmerged after 5 days.** P-839, P-840, P-841 and the rows PF-31 to PF-33, FD-1 to FD-4, FD-6 to FD-8, FD-10, FD-11 and IJ-1 to IJ-6 are not on main, so no lane can take them. RULES IDX-28 also stays at P-838. *Merge or rebase it first.*
2. **No lane or PR exists for PF-8c** (deploy from CI). OS-71 waits on it. No AWS OIDC role exists.
3. **Staging test mailbox:** the founder's answer (P-841) is open, and there is no row to build SES receiving (a staging subdomain to a bucket the test runner reads) or to check that ca-central-1 offers it.
4. **SES identity for the founder's (and partners') invite addresses** in the sandbox: no row or step names it. Also SES production access (outside-dependencies row 5) has no date.
5. **QA-643 passkeys:** no row found that builds the WebAuthn setting on the pools. Break report m4 (the production relying party `expatready.com` also covers staging origins) is not ruled.
6. **The image build is a hand step each time** (a CodeBuild project created and deleted, with the founder's sign-in). PF-8c replaces it, but no interim row exists.
7. **Staging budget cap** (P-858 (2) "a measured budget"): no AWS Budgets alarm row found. Idle cost is about US$4.3 a day.
8. **Our own staff's first account on staging** (our console, the content team for IJ-4 to IJ-6): PF-4bs part 4 covers a firm's first Owner only. **Lead to confirm** PF-4s part 2 or a new row.
9. **Production first deploy and DNS cutover for `expatready.com`** (apex, `www`, Cloudflare delegation) and **a public marketing or landing page** (where firm sign-up starts): no row found.
10. **Smoke signed-in step:** PF-8c's smoke has no signed-in step. R1.1's Works line needs one, and it needs a test user plus TOTP seed for the runner. That is the same need as the test mailbox in gap 3.
11. **PF-8b-lb** (switching between no-domain and domain mode) is still open. It is moot while staging stays in domain mode; **Lead to confirm** whether to drop or defer it with a trigger (LR-173).
12. **The founder-unblocks checklist** (`design/founder-unblocks-2026-11-30.md`) lists the AWS rows (R1.1, R1.5, R1.15, R1.22, R1.66, R1.97, R1.105) but has no steps yet. It should name the Stage 1 sequence above: sign-in, build, deploy 2, first Owner, verify the address, his own password and TOTP, deploy back to 0 or keep it up.
