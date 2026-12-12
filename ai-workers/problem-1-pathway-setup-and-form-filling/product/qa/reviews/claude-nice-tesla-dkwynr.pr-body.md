Title: pipeline: ENF-C13-AUTHOR — C13 counts a LEAD_LOGINS author's read; queue-blocked.py reads the organization variable

Pipeline row ENF-C13-AUTHOR (tooling, no Release 1 item). Pipeline files (`tools/after-read-owed.sh`, `tools/queue-blocked.py`, `.github/workflows/ci.yml`): **the founder merges**; Claude Approvals blocks it by design.

## Explainer
What changed: the Enforcer's after-read check (C13) now counts a "Lead read the diff: <head>" line from a login named in LEAD_LOGINS even when that login is the PR's author. Today every PR and every Lead comment come from the founder's one account, so the rule "never the author" meant C13 could never clear (#3888 has 8 read lines, #4537 has 5). With LEAD_LOGINS empty nothing changes: any writer counts, never the author. When the shell does not set LEAD_LOGINS, after-read-owed.sh now reads it from GitHub the way queue-blocked.py does. queue-blocked.py's "LEAD_LOGINS unreadable" is fixed: after a 404 on the repository variable it asked `orgs/<org>/actions/variables/LEAD_LOGINS`, which needs the `admin:org` scope. It now reads the repository's own list of organization variables, which needs only `repo`, and pages through it (at most 30 a page).
Why: Lead 11, 12 Dec 17:4x IST: C13 broken (autonomy plan stall list, A628); row ENF-C13-AUTHOR (records PR #6628, Lead 12).
What could break: (1) **every lane posts from the same founder account**, so once LEAD_LOGINS names that account, any session (a builder too) can post the read line that clears a money after-read; the check can no longer tell a Lead read from a builder's. This is the trade the row makes, and it changes founder decision **P-962 (b)** ("C13 is known-red until a separate reader identity exists") and row **PIPE-READER-ID**'s test ("a read from the PR author still does not count"); `reviewer-gate.py`'s header still says the author exclusion is kept. No founder decision has changed P-962 yet: see Questions. With LEAD_LOGINS empty, P-962's rule holds unchanged. (2) If the Enforcer's token cannot read the variables (any answer but 200 or 404), C13 says "unreadable (HTTP n)" (exit 2) instead of quietly using the strict rule. (3) If LEAD_LOGINS is unset on GitHub, C13 keeps today's rule and stays red. See the question below.

## What and why
Done when (the row): check-after-read-owed passes and fails as listed below; a mutation line in the PR. Stop after 2 tries.
Item: none (tooling).
Duplicate check: searched open PRs (titles, bodies, branches), remote branches, `BACKLOG*.md` and code on origin/main for ENF-C13 / C13 author; found only the row itself in records PR #6628 (not merged; commit d9f1426cb4); no other PR or branch. Brief read at origin/main 1bac7b091b; built on origin/main 767d3bee7.

## Plan
1. after-read-owed.sh: the read rule. LEAD_LOGINS non-empty means a listed login counts, the author included. LEAD_LOGINS empty means any writer counts, never the author. Writer association and the never-edited rule stay as they are.
2. after-read-owed.sh: LEAD_LOGINS unset in the shell means: read the repository variable; on a 404, read the repository's organization variables (paged); absent from both means empty; any other answer exits 2.
3. queue-blocked.py: the read moves into `lead_logins(repo)` and reads the repository's organization variables (paged) instead of `orgs/`. 404 on both means "" (unset); any other failure means None and the warn line, so no merge is offered (fails safe, as before).
4. New test `tools/check-after-read-owed.sh` (its usage line named it, but the file did not exist on main), run by ci.yml beside check-main-smoke.

Docs read: GitHub REST API description (github/rest-api-description, descriptions/api.github.com/api.github.com.json on raw.githubusercontent.com, main, read 12 Dec 13:32 UTC): "List repository organization variables" (`GET /repos/{owner}/{repo}/actions/organization-variables`: "Lists all organization variables shared with a repository … personal access tokens (classic) need the `repo` scope"; per_page "max 30"; response `total_count`, `variables[]` of `name`, `value`); "Get an organization variable" ("need the `admin:org` scope"). docs.github.com is not reachable from this session.

## Checks
* `bash product/tools/check-after-read-owed.sh`: 27 passed, 0 failed (exit 0) at the round-1 fix (21 of 21 at ea0c55219c):
  * pass: a read by the LEAD_LOGINS login who is the PR's author clears it; the author listed among several (comma list, case) clears it
  * fail: the same line by an author not listed stays owed; a listed login that is only part of the author's login ("found" against "founder") does not count; a writer not listed stays owed; an edited read by a listed author stays owed
  * fail: LEAD_LOGINS empty, the author's own read stays owed (today's rule); pass: LEAD_LOGINS empty, another writer's read clears it
  * pass: LEAD_LOGINS unset, read from the repository variable; repository 404, the organization variable is read; found on the second page (30 a page)
  * fail: absent from both, empty, so the author's read stays owed, and a short first page ends the read (page 2 never asked for); a full first page and GitHub's empty second page (200, not 404): empty, page 3 never asked for; 404 on both reads: empty; organization variables 403 → exit 2 "unreadable"; repository variable 403 → exit 2
  * queue-blocked.py lead_logins(): pass: repository variable; repository 404 → organization variable, no "unreadable"; second page; absent → "" with no page 2 asked for; a full first page then an empty 200 page → "", no warn; 404 on both → ""; QB_LEAD_LOGINS stand-in wins with no GitHub call. fail: organization 403 → None + warn line; repository 403 → None
* `check-main-smoke.sh` (queue-blocked.py's other test): 16 passed, 0 failed. `check-reviewer-gate.sh`: PASS.

Mutation: after-read-owed.sh the old author rule back (author never counts) -> 5 checks fail (exit 1)
Mutation: after-read-owed.sh empty LEAD_LOGINS lets the author in -> 2 checks fail (exit 1)
Mutation: after-read-owed.sh organization variables 403 read as empty -> 4 checks fail (exit 1)
Mutation: after-read-owed.sh no second page -> 1 check fails (exit 1)
Mutation: queue-blocked.py back to the orgs/ path -> 3 checks fail (exit 1)
Mutation: queue-blocked.py organization 403 read as empty -> 1 check fails (exit 1)
Mutation: queue-blocked.py no second page -> 1 check fails (exit 1)
Mutation: after-read-owed.sh the short-page stop removed -> 1 check fails (exit 1) (reviewer's M1, survived at ea0c55219c)
Mutation: queue-blocked.py the short-page stop removed -> 3 checks fail (exit 1) (reviewer's M2, survived at ea0c55219c)
Mutation: after-read-owed.sh a substring login match -> 3 checks fail (exit 1) (reviewer's M3, survived at ea0c55219c)
Mutation: after-read-owed.sh an organization 404 sets a login -> 2 checks fail (exit 1) (reviewer's M5, survived at ea0c55219c)
Each run, caught and reverted.

## Review findings, each answered once
Round 1, reviewer on ea0c55219c9294e6018cdb15cb64ecccdcf027eb: Changes, 2 Important (review: product/screens/ENF-C13-AUTHOR/review.md).
* **Important 1** (the fakes answered 404 past the last page, so the short-page stop and the bash 404-on-both read were never tested; M1, M2, M5 survived): fixed. The fakes now answer GitHub's 200 with an empty list past the last page and log every URL; new checks: a short first page asks for no page 2, a full first page then an empty 200 page stops at page 2, and 404 on both reads (bash). Four mutation lines above.
* **Important 2** (the author's own read now counts, which reverses P-962 (b) and PIPE-READER-ID's test without naming them): answered in words, no code change. The row asks for exactly this rule, so the code keeps it. "What could break" (1) and the Questions now name P-962 (b), PIPE-READER-ID and the shared-account consequence, so the founder's merge is an informed choice.
* Nit, substring login: test added ("found" against "founder"). Nit, the docstring named lead-read-gate.sh (not on main): now names lead_read().
* Round 2, reviewer on 0bcba9c62283ae2dd7f66d05825bd2bc75484d28 (diff since ea0c55219c): **Approve**, 0 Important. Nit left open, by choice: the substring test covers a listed "found" against the author "founder", not the reverse (commenter "found", LEAD_LOGINS "founder"); the code matches whole logins (jq `index` on the list). Adding it would need another review round, so it is left for a later tooling PR. The commits after 0bcba9c622 change only this PR body and the review record, no code or test.
* Pre-existing, not in this row: queue-blocked.py `lead_read()` keeps the opposite author rule, so a read that clears C13 does not count for queue-blocked.py's merge offer on the same PR. Recommendation: its own row, after the founder rules on P-962.

Not run to the end: `run-suites.sh --changed origin/main..HEAD` selected the app suites as well and was stopped by my 500 s limit (exit 124, "Terminated"); as /next §4 says for a wide selection, I ran the touched files' own suites (above), and the PR's GitHub checks run the rest.
Not run: the live read of LEAD_LOGINS (this cloud copy's proxy refuses the Actions variables paths: "Access to this GitHub Actions path is not permitted through this proxy. (HTTP 403)"); no isolated app copy and no 1440 px walk (no app code, no screen).

## Not changed (named, not touched)
* queue-blocked.py `lead_read()` still drops the author when LEAD_LOGINS is set. It mirrors lead-read-gate.sh, which is no longer on main. The row names only the variable read in queue-blocked.py.
* enforcer.sh is unchanged: C13 now reads LEAD_LOGINS through after-read-owed.sh itself.

## On the demo
Nothing: pipeline tools only; the demo copy is not touched.

Cost: US$0 (no model call, live AI off).

## Questions
Question for the tech lead (founder decision): this row changes P-962 (b). Once LEAD_LOGINS names the founder's account, C13 clears on a read posted from that account by any session, a builder included, instead of waiting for PIPE-READER-ID's separate reader identity. Recommendation: accept it for Release 1 (a red C13 that can never clear gets ignored, which hides real overdue reads), record it as a decision amending P-962 (b), and keep PIPE-READER-ID open, so a separate identity brings back the stronger rule later.

Question for the tech lead: is LEAD_LOGINS set on GitHub (repository or organization variable) to the founder's login? If it is unset, C13 keeps the strict rule and stays red after this merges. Recommendation: the founder sets the repository variable LEAD_LOGINS to the one account's login (Settings → Secrets and variables → Actions → Variables). After that, the existing read lines on #3888 and #4537 clear C13 with no reposting.

Question for the tech lead, for the founder before the merge (safety-check refusal, AGENTS.md rule 1 / P-892: refusals go to the founder; quoted, not routed around): this lane's Stop hook (`tools/stop-check.sh`, check (1)) refuses the files this row names:
> Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead: .github/workflows/ci.yml, product/tools/after-read-owed.sh, product/tools/check-after-read-owed.sh, product/tools/queue-blocked.py

The brief assigned exactly these pipeline files to `/next runtime` for the founder to merge, so I did not revert the pushed commit and did not unbind the lane to get past the check. This PR is the proposal the hook asks for. Recommendation: the founder merges it as a pipeline PR. Pipeline rows go to a lane the Stop hook allows `tools/` for (or the hook gets a pipeline-row exception), so the next pipeline brief does not hit this.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS7wnnHc5Ju1EbtyHC
