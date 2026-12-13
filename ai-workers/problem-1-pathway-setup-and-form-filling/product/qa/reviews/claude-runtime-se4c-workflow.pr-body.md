Title: pipeline: SE-4c — staging-wall-user workflow gets kind estate (the founder merges; R1.80, R1.5)

**What and why.** This is backlog row SE-4, part c. The concept is `product/screens/SE-4/concept.md` (#6901), approved by the Lead at 9f8ebb2a48. §5 names SE-4c: the workflow's `estate` kind, from `screens/SE-4/staging-wall-user.yml.proposed`. Lead 7 sent it on ("Then go on with SE-4c"). This is a workflow file, so **the founder merges it**.

The change to `.github/workflows/staging-wall-user.yml`, taken from the proposed file:
* A header paragraph for SE-4c. The cost line says the estate runs one Fargate task per person.
* The `kind` input: the choice adds `estate`, and its description names it.
* The kind check accepts `wall|leaver|estate`.
* The job step's name names the estate.
* **One change from the proposed file (break m4 on SE-4b):**
  * The proposed grep `^WARN  (wall|leaver|estate):` never matches the job's estate lines, which read `WARN  estate-<actor id>:`.
  * A separate line now matches `^WARN  estate-[A-Za-z0-9_-]+:` and prints one `::warning::` with the number of estate people missing on staging or with pending terms. The wall and leaver line is unchanged.

Nothing else changes:
* No new secret, grant, role or task family. The job's `estate` kind is in SE-4b, and the task it runs is in SE-4a.
* The workflow sets neither `WALL_FIRM` nor `WALL_EMAIL`, which the estate kind refuses.

**Plan.** Done in this order: read concept §5, diff main's workflow against the proposed file (only the expected lines differed: #6788's leaver kind is already on main), apply it, fix the grep, run the workflow security check, and try the new grep on sample logs.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (SE-4, estate, staging-wall-user), the open PRs and branches. Found SE-4's concept (#6901), SE-4a (#6934) and SE-4b (#6939), the parts this runs. Otherwise none.
Waits on: SE-4a and SE-4b merged first. Until SE-4b is on main, kind `estate` stops at the job's own kind check (`tools/staging-wall-user.sh:46` on main: "WALL_KIND must be wall or leaver", exit 2) before any call, so nothing is written. SE-4d (the staging runs) comes after all three are merged and deployed.

**Done when**
* `check-workflow-security.sh`: 24 passed, 0 failed (every outside action SHA-pinned; no Mac runner).
* The workflow file parses as YAML. It is mode 644, as on main.
* The new estate warning line, tried on two sample logs:
  * a log with two `WARN  estate-user-O:` / `WARN  estate-user-T:` lines prints one warning naming 2 people (pass);
  * a log with none prints nothing (fail case).
  * The proposed `^WARN  (wall|leaver|estate):` matches neither log, which is the m4 finding.
* The kinds `wall` and `leaver` behave exactly as before (the diff touches only the choice list, the kind check's set, two names and one added line).

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: none useful (a workflow file with no test harness; the grep was tried on sample logs as above).
Explainer: none (a pipeline file; nothing a person sees in the app)

**Checks.** `check-workflow-security.sh` 24/24. YAML parse ok. No app code changed, so there are no `gates`, graph or count-any changes.
**On the demo:** nothing.
**Cost:** US$0. On staging, when run: one Fargate task per estate person, plus GitHub minutes.
**Breaker:** no (the change to the sign-in and secrets path is SE-4b's, which had one). The reviewer reads it.
**Size:** 11 lines added, 4 changed.
Docs read: none (no new action or API)

**Questions for the tech lead:** none open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox9xLowtcvVSQHmVKp
