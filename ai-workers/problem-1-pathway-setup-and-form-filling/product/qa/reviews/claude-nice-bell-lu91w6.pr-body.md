Title: runtime: SE-4 concept — staging sign-ins for the Sample estate's people (R1.80, R1.5; concept only, no code)

**What and why.** Backlog row SE-4 (runtime + pipeline; founder A629; design page `design/sample-estate-2026-12.md` §2a, §4 SE-4). The row says CONCEPT FIRST and size L, split by the concept. This PR holds only the concept page and its challenge. It adds no app code, test, tool or workflow.

**Concept:** `product/screens/SE-4/concept.md`. The challenge is `challenge.md`. The proposed workflow change is `staging-wall-user.yml.proposed` (its diff is in `workflows.diff`; the founder merges any workflow file).

The answers in short:
* **(a)** No second job: a third kind, `estate`, of `tools/staging-wall-user.sh` and its workflow. The firm is fixed to `sample-firm`.
* **(b)** The row suggested an accept-in-task in `first-owner.ts`. That cannot work: `accept` refuses an email already on the firm's staff (`identity/session/service.ts:147`), and it is the only place that sets `identitySubject`, which staff sign-in needs. So the plan is a new `--attach-in-task` mode in `tools/staging-member.ts`. It binds a staff-pool sign-in to each seeded row of `samples/firms.json`, and changes no person, role or seat.
* **(c)** One `estate` map, keyed by actor id, in the existing secret `xr/staging/SMOKE_STAFF_TOTP`. The grants already name that secret, so no CDK change is needed.
* **(d)** A Platform Owner on staging is a stated gap. Our own staff have no sign-in on AWS (`service.ts:301-304`, `settings.ts:102`). Question 1 below.
* **(e)** A client on staging is a stated gap, owned by PF-4pcog.

The build parts, each one PR with its own Done when:
* **SE-4a** (runtime, S-M): the attach mode.
* **SE-4b** (tooling, M): the job's `estate` kind and a runbook paragraph.
* **SE-4c** (the workflow; the founder merges).
* **SE-4d** (the proof on staging, with run ids quoted).

**Plan.** Concept, then a fresh challenger (`challenge.md`), then the tech lead's approval (P-223 (4): there is no board), then SE-4a to SE-4d in order.

Duplicate check: searched BACKLOG.md (SE-4 and its links; PF-4pcog, PF-4s rows), history/BACKLOG-done-*.md, the 63 open PRs (staging, sign-in, estate, wall, SE-), remote branches, qa/BUGS.md and main's tools (`staging-wall-user.sh`, `first-owner.ts`, `staging-member.ts`). Found: STAGING-SEED part 2/2b and R15-C4 (#6782, #6788, merged). Both are reused as the job and the task family, not duplicated. PF-4pcog owns client sign-in on AWS. IJ-4 (#6888, open) is the Studio's routes on our staff session on Local, not a staging sign-in. Otherwise none.
Waits on: none for the concept. #6788 and #6782, which the row waited on, are merged. SE-2's person joins on the first run after SE-2 seeds them on staging.

**Done when**
* concept: `screens/SE-4/concept.md` answers (a)-(e) with file:line evidence on main and names SE-4a..d, each with its Done when. It carries the challenger's verdict (`challenge.md`) and the Lead's approval line (pass). A part left with an open question is named as a question for the tech lead, not built.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: none (concept only; no app code in this PR)
Explainer: none (concept records only)

**Checks.** Concept only: no suites selected. `pr-body-check.py` exit 0.
**On the demo:** nothing (concept only).
**Cost:** US$0. Live AI off.
Docs read: none (no new library API)

**Fresh challenge** (`screens/SE-4/challenge.md`, a fresh agent that did not draft the concept): verdict "Build after these changes", with 0 Blockers, 2 Majors and 6 Minors. Both Majors are fixed in 1e58ef7657:
* **M1:** the "email signs in nowhere else" guard (`platform_staff_email_taken`) is true for the seeded row itself, so it would refuse every person. The attach now checks that the Cognito `sub` is bound to no staff row.
* **M2:** one task for the whole firm cannot tell the job whom it attached, and the job's merge handles only one person. Now there is `--actor` with one task per person, the leaver's exit codes, and a nested `estate.<actor>` merge with a per-person rerun check.
* m1 to m6 are taken into the concept: firm status refused, terms said plainly, extra guards, the CloudWatch-only seat line, reruns ending the founder's session, and more SE-4a cases.

The challenge's question for the founder (Sample staging passwords in the secret the staging deploy role reads; recommended: yes, the smoke user is already there) is left for the Lead.

**After approval: P-1022 (the founder, 14 Dec: yes).** Agents generate and keep every Sample staging password in `xr/staging/SMOKE_STAFF_TOTP`. Nobody types one, and none appears in chat, logs, PR text or files (P-1003).
* concept.md §1: it no longer has the founder typing a password. The job is what signs in.
* concept.md §7: records "P-1022: yes" beside the founder question.
* concept.md §3 (c): no longer has the founder read `estate.<actor>` in the AWS console (review round 2, I-1). It uses SE-4b's runbook wording: the job generates, keeps and reads each password and key only inside itself. "the founder's open session" now reads "an open session".
* Checked against P-1022:
  * SE-4a: no password, Cognito's message suppressed. Matches, unchanged.
  * SE-4b's job: generates, masks and writes the password only to the secret. Matches.
  * SE-4b's runbook paragraph told a person to read the entry in the AWS console. It is changed on #6939.
  * The proposed workflow: prints none. Matches.

**After approval: SE-4c's proposed file updated (for the Lead's workflow PR).** `screens/SE-4/staging-wall-user.yml.proposed` and `workflows.diff` now match main's workflow, which already has #6788's leaver kind, plus SE-4's lines. The update has one fix:
* The job's estate WARN lines read `WARN  estate-<actor id>:` (SE-4b), which the earlier grep `^WARN  (wall|leaver|estate):` never matched (break m4 on SE-4b).
* A separate line now matches `^WARN  estate-[A-Za-z0-9_-]+:` and prints one `::warning::` with the count.
* I tried it on two sample logs: with two estate WARNs it warns once and names 2 people; with none, nothing. The earlier grep matched neither log.
* `check-workflow-security.sh` passed 24/24 on it, and it parses as YAML.

The runtime copy does not change workflow files (P-314), so the Lead's PR copies this file to `.github/workflows/staging-wall-user.yml` after SE-4a and SE-4b merge, and the founder merges it.

**Questions for the tech lead** (concept §6, recommendation first)
1. **Platform Owner on staging (d).** Recommend a new row, PF-4s-STG (runtime + deploy; Lead reads; breaker). It would wire our own staff's Cognito settings, prove the two-step and add an in-task first Platform Owner. The Platform Owner then leaves SE-4's Done when.
2. **Seats on `sample-firm` on staging.** Likely 5 of 5 already: the smoke user, R15-C4's leaver, and the 3 seeded rows if they are there. SE-2's person would be a sixth. Recommend: read the number from SE-4a's dry run, then put design-page Question 2 to the founder again.
3. **PF-4pcog appears twice** in BACKLOG (lines 1224 and 1778). Keep one.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox9xLowtcvVSQHmVKp
