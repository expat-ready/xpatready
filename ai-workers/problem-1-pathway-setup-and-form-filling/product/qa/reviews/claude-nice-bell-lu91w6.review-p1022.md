# SE-4 concept, PR #6901: round 2 (diff only)

Head reviewed: `20700544551bbc6af46acf577d6e1f57096086ff` (branch `claude/nice-bell-lu91w6`). Diff read: `git diff 0c4ac7540f..20700544551bbc6af46acf577d6e1f57096086ff` (4 files, +32 -11). Main compared: `origin/main` `b98370b0e5`. Nothing was checked out; files were read with `git show`.

**1 Important, 0 Nit, 0 Pre-existing**

## Checks asked for
| Check | Result | Evidence |
|---|---|---|
| `workflows.diff` is exactly `diff <main's workflow> <proposed>` | Yes | `diff main.yml prop.yml` output compared byte for byte with `workflows.diff` at the head: identical |
| `wall` and `leaver` unchanged | Yes | The only changes from main: header comments (:25-30), the kind description and options (:41, :43), the kind guard adding `estate` (:74), the step name (:96), and two new lines (:104-105). The wall/leaver grep `^WARN  (wall|leaver):` (:103) is main's line word for word |
| New grep matches SE-4b's real WARN lines and nothing else | Yes | SE-4b (`origin/claude/runtime-se4b-estate` `7aada40067`) prints `WARN  estate-$actor:` only at `staging-wall-user.sh:277` (pending terms) and `:289` (missing on staging). Both come after the `ID_RE` check (`^[A-Za-z0-9_-]{1,17}$`, `:252`, `:260`), so the actor always fits `[A-Za-z0-9_-]+`. The estate block exits at `:326-327` before the shared `WARN  $FIELD:` line (`:365`), so a bare `WARN  estate:` is never printed. On a test log, the new pattern matched exactly the 2 real-form lines. It did not match `WARN  wall:`, `WARN  leaver:`, `WARN  estate:`, `FAIL  estate-…`, an indented or nested WARN, a single-space `WARN estate-`, or an empty id. `grep -c` gave 2. A PASS-only log gave no match |
| The proposed file prints no secret | Yes | The new line prints only a count and fixed words. Everything else is main's own (OIDC values masked, :88-94). The script masks the generated password and key (`se4b.sh` `mask "$password"`, `mask "$key32"`) |
| No person reads or types a Sample password | **No**: see I-1 | `concept.md:21` |
| PR body tells the truth | Mostly. One omission, part of I-1 | Its statements check out: the 24/24 result, YAML parsing, that main already has #6788's leaver kind, that SE-4b masks, and that the runbook was changed on SE-4b's branch (`RUNBOOK-deploy.md:60` at `7aada40067`: "Nobody reads or types these passwords or keys"). Its "Checked against P-1022" list leaves out concept §3 (c), which still contradicts the decision |
| `check-workflow-security.sh` on the proposed file | Ran, 24 passed, 0 failed (rc 0) | The script takes a directory as `$1` (`[workflow-dir]`). It ran on a scratch directory holding only the proposed file, saved as `staging-wall-user.yml`. Main's file gave the same result. `yaml.safe_load` parses it |

## Findings

**I-1 (Important; bug class: decision only half applied, so the spec contradicts itself; root cause): concept §3 (c) still has the founder read the Sample password and authenticator key.**
* `concept.md:21` still says: "To sign in, the founder reads `estate.<actor>` in the AWS console and adds its `totpKey` to an authenticator app. The runbook gets one paragraph on this…". It also says "…which ends the founder's open session as that person."
* This diff makes §1 (`concept.md:6`) and §7 (`concept.md:55`) say "nobody types one". This breaks P-1022, and P-1003 (standing rule: no founder clicks for proofs; "the secret is read only inside a job, never typed by hand by an agent or the founder").
* It is raised in round 2 because the diff's own claim (§1 and §7: P-1022 applied) is what the untouched line now contradicts. The concept is the spec SE-4b's runbook paragraph came from. SE-4b already had to correct the same sentence (`7aada40067`, `RUNBOOK-deploy.md:60`).
* *Fix:* in §3 (c), replace the sentence with SE-4b's runbook wording. The job generates each password and key, keeps them only in `xr/staging/SMOKE_STAFF_TOTP` and reads them only inside itself; its rerun check, and SE-4d's proof, is each person's real sign-in. Change "ends the founder's open session as that person" to "ends an open session as that person". Add concept §3 (c) to the PR body's "Checked against P-1022" list.

## Questions (left-out work, P-582)
* P-1022 is not yet a row in `DECISIONS.md` (`grep` finds only P-1003 on the branch and on main). The concept cites "the full answer on #6901". The Lead may want the row added so later readers can find it by number.

## Journey test
Not applicable (score not given): SE-4 is a pipeline and identity slice with no screen or board (concept.md:3), so `journey-test` and `screen-review` have nothing to walk.

## Verdict
This is round 2. The one Important is a one-paragraph text fix in `concept.md:21` (and one line in the PR body). Under REVIEW.md §6, an Important still open after round 2 goes to the tech lead. Checking the fix is a diff-only review of that push.

Reviewer: Changes 20700544551bbc6af46acf577d6e1f57096086ff

---

# Round 3 (diff only): `20700544551bbc6af46acf577d6e1f57096086ff..4c300db29e5baa7b226ccc110d8605b52c9f40ca`

**0 Important, 0 Nit, 0 Pre-existing**

Read: `git diff 20700544551bbc6af46acf577d6e1f57096086ff..4c300db29e5baa7b226ccc110d8605b52c9f40ca`. It is one commit, `4c300db29e`, and changes two files, +2 -1.

**I-1: fixed (root cause).**
* `concept.md:21` (§3 (c)) drops the sentence "To sign in, the founder reads `estate.<actor>` in the AWS console and adds its `totpKey` to an authenticator app." In its place is: "Nobody reads or types these passwords or keys (P-1022, P-1003): the job generates each one, keeps it only in `xr/staging/SMOKE_STAFF_TOTP` and reads it only inside itself; its rerun check (and SE-4d's proof) is each person's real sign-in." This matches §1 (`:6`), §7 (`:55`) and SE-4b's runbook (`RUNBOOK-deploy.md:60` at `7aada40067`).
* "ends the founder's open session" now reads "ends an open session". The rest of the paragraph (the m2 and m5 points, and "Unconfirmed: no counsel") is unchanged.
* The PR body (`qa/reviews/claude-nice-bell-lu91w6.pr-body.md:48`) adds the §3 (c) line, and that line is accurate.
* A grep of every file under `screens/SE-4/` at `4c300db29e` finds nothing for "founder reads", "AWS console", "founder's open session", "authenticator app" or "type[sd] … password".

Nothing else changed: the proposed workflow, `workflows.diff` and `challenge.md` are untouched, so the round-2 results above still hold.

**Rounds (REVIEW.md §6):** this is a third round. It counts only with the tech lead's `Lead allows round 3:` line on #6901. Without that line, the tech lead chooses a fresh reviewer, and its verdict goes on a `Fresh reviewer: <verdict> <sha>` line. Do not use this Approve to label the PR until the Lead's line is there.

Reviewer: Approve 4c300db29e5baa7b226ccc110d8605b52c9f40ca
