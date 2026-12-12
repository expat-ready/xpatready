# Review: ENF-C13-AUTHOR (pipeline tooling), round 1

PR branch `claude/nice-tesla-dkwynr`, head `ea0c55219c9294e6018cdb15cb64ecccdcf027eb` (diff `origin/main...ea0c55219c`).
Reviewed against root `REVIEW.md` (tooling, not a screen). This is a **risky PR** (§5: it touches `.github/workflows/ci.yml`
and a merge gate, `queue-blocked.py`), so before Approve each Important must be fixed, or resolved with a one-line reason.
Journey test: not applicable (no screen, no app code), so there is no journey score.

**Summary: 2 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `bash product/tools/check-after-read-owed.sh`: 21 passed, 0 failed, exit 0.
* `bash product/tools/check-main-smoke.sh`: 16 passed, 0 failed, exit 0.
* `jq -n '["lead-bot","founder"] | index("founder"), index("found"), index("")'` on jq 1.7 gives `1, null, null`.
  On an array, `index` matches whole elements, so a login that is only part of a listed login does not match.
* My own mutations, each run on a copy of `tools/` in the scratchpad (the repository was not edited):

| # | Mutation | Result |
|---|---|---|
| M1 | after-read-owed.sh:39: drop the `[ "$n" -lt 30 ]` stop (paging ends only when the login is found) | **survives** (21/21) |
| M2 | queue-blocked.py:141: `int(n) < 30` becomes `int(n) < 0` (no stop on a short page) | **survives** (21/21) |
| M3 | after-read-owed.sh:55: `index($l)` becomes a substring match (`join(" ") \| contains($l)`) | **survives** (21/21) |
| M4 | after-read-owed.sh:55: drop `ascii_downcase` on the author in the empty-list branch | caught (2 fail) |
| M5 | after-read-owed.sh:35: a 404 on organization-variables sets `LEAD_LOGINS=founder` instead of leaving it empty | **survives** (21/21) |

## Read for correctness (no finding)
* **curl -w:** `code=$(curl -sS -o "$V" -w '%{http_code}' …) || code=000` is right. Without `--fail`, an HTTP error still
  exits 0 and prints the status. A network failure prints `000` and exits non-zero, so the `||` keeps `000`. Any answer
  other than 200 or 404 then exits 2 with "unreadable (HTTP n)".
* **Paging ends:** the loop stops on a 404, on finding the login, on a short page, or after page 10 (then exit 2). If
  `n` is not a number, the test is false, so paging goes on to the 10-page cap and then exits 2. That is safe.
* **set -u:** `${LEAD_LOGINS+x}` tells unset apart from empty. `n` and `V` are set before they are used. Reusing `n`
  later as the loop variable on line 47 does no harm.
* **Trap override (line 27):** the new trap is `rm -f "$H" "$V"`, so the token file is still removed. The trap changes
  only when `V` exists.
* **jq rule (line 55):** a non-empty list means a listed login, the author included. An empty list means any writer
  but the author, compared in lower case. An empty `user.login` never matches.
* **enforcer.sh C13 (`.claude/skills/enforcer/enforcer.sh:777-781`):** unchanged and still right. The output lines
  (`OWED money #n … min overdue`) and the exit codes 0/1/2 keep their meaning. On exit 2 it shows the new
  "LEAD_LOGINS unreadable (HTTP n)" line as `tail -1`. The Enforcer does not set LEAD_LOGINS, so the script reads the
  variable from GitHub.
* **queue-blocked.py `lead_logins()`:** the multi-output `-q` expression and `partition("\n")` are right. gh's 404 text
  matches `NOTFOUND`, and gh.sh retries a refused App read on the user token. Every failure other than a 404 returns
  None plus the warn line, so no merge is offered (fails safe).

## Findings

1. **Important** · test proves nothing (unrealistic fake) ·
   `product/tools/check-after-read-owed.sh:26` (fake curl) and `:69` (fake gh), affecting `after-read-owed.sh:35,39` and
   `queue-blocked.py:131-141`.
   * **Problem:** both fakes answer **404** for any page that has no fixture file. GitHub answers a page past the end
     with **200 and an empty `variables` list**. So the case "absent from both, empty" ends on the fake 404 and never
     reaches the short-page stop. Under real GitHub, that stop is the path for an organization repository without
     LEAD_LOGINS.
   * **Proof:** M1 and M2 remove the stop and all 21 checks still pass. With either mutation live, C13 would always
     say "unreadable" and queue-blocked.py would offer no merge at all.
   * **Second gap:** the bash side has no test for "404 on both" (M5 survives); only the Python side has one.
   * **Fix:**
     * Make a missing org page answer `200 {"total_count":N,"variables":[]}` in both fakes.
     * Add a check that a short page 1 does not ask for page 2 (for example, log the URLs the fake receives).
     * Add a bash "repository 404 + organization 404 → empty, the author's read stays owed" case.
     * Re-run M1, M2 and M5 and put them on the PR's mutation lines.

2. **Important** · decision conflict not named (AGENTS.md rule 2) · `product/tools/after-read-owed.sh:6-9,55`.
   * **Problem:** this reverses the founder's decision **P-962** (8 Dec, recorded in `DECISIONS.md`) without naming
     it. P-962 (b) says C13 stays known-red "until a separate reader identity exists". Its row PIPE-READER-ID
     (`BACKLOG.md:1596`) has the Done-when line "a read from the PR author still does not count (test)". P-964 (3)
     relies on PIPE-READER-ID for the same independence.
   * **What changes:** every PR and every lane's comments come from the one founder account. Once LEAD_LOGINS names that
     account, any lane can clear its own money after-read by posting the line. The PR body's "What could break (1)"
     says only "a builder whose login is listed", which reads as unlikely. Here it is every builder.
   * **Missing records:** the row comes from Lead 11/12, and no founder decision changes P-962. The PR body does not
     mention P-962, P-964 or PIPE-READER-ID. `product/tools/reviewer-gate.py:19` still says "the PR-author exclusion
     for after-reads (after-read-owed.sh)" is kept.
   * **Fix (a body and docstring change, no code change needed):**
     * Name P-962 and PIPE-READER-ID in the PR body's "What could break", and say plainly that, with one account,
       listing it lets any lane clear its own read.
     * Ask the founder, as a Question, to choose: accept this as a dated change to P-962, or keep C13 red.
     * Update `reviewer-gate.py:19` (or name it as a follow-up).
   * The founder merges this PR, so it is enough that the merge is an informed choice (AGENTS.md rule 2: a conflict
     goes to the founder and is not settled silently).

3. **Nit** · missing negative case · `check-after-read-owed.sh:38-41`. No check uses a commenter whose login is part
   of a listed login (for example, `found` against `founder`), so M3 (a substring match) survives. The code is right
   today (see the jq note above). Add one line so it stays right.

4. **Nit** · stale wording · PR body, "Not changed": "It mirrors lead-read-gate.sh, which is no longer on main". True
   (`git ls-files` finds no lead-read gate, and only ci.yml mentions LEAD_LOGINS). But queue-blocked.py's
   `lead_logins()` docstring (line 113) still calls it "the variable lead-read-gate.sh reads". Say "the variable
   queue-blocked.py's Lead-read rule reads".

5. **Pre-existing** · rule mismatch between tools · `product/tools/queue-blocked.py:164`.
   * `lead_read()` uses the opposite author rule from after-read-owed.sh in both cases. With LEAD_LOGINS empty, it lets
     anyone count, the author included (`if leads and (…)`). With LEAD_LOGINS set, it drops the author even when the
     author is listed.
   * After this PR, a Lead read that clears C13 still does not satisfy queue-blocked.py's rule 3 for the same PR, and
     the reverse is also true.
   * The PR names the second half under "Not changed". It is outside the row, so log a row for it.

## Questions (left-out work, P-582)
* Founder choice on P-962 (see finding 2): does a read posted from the one shared account count as the Lead's
  after-read until PIPE-READER-ID lands?
* A row to align `queue-blocked.py lead_read()` with after-read-owed.sh's rule (finding 5).
* The PR's own question still stands: is LEAD_LOGINS set on GitHub? If not, C13 stays red after the merge. The live
  read was not run (the proxy refuses the Actions variables paths).

Reviewer: Changes ea0c55219c9294e6018cdb15cb64ecccdcf027eb
