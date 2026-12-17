Title: pipeline: STAGING-WALL-USER-ONE-LINE — staging-wall-user refuses a line break in firm_key / owner_email and matches each as a whole string

**What and why.**
Lead 11's read of #7614 after it merged (row STAGING-WALL-USER-ONE-LINE) found an Important. The first step of `staging-wall-user.yml` checked `firm_key` and `owner_email` with `printf '%s' "$v" | grep -qE '^…$'`. grep checks line by line, so a multi-line value passed when any one of its lines was valid. `printf 'FILM_FIRM=%s\nFILM_EMAIL=%s\n' … >> "$GITHUB_ENV"` then wrote the extra lines as environment variables for the later steps, and those steps hold the staging AWS credentials. Reproduced here on main as merged: firm_key `film-firm<LF>BASH_ENV=/tmp/x` exits 0 and `$GITHUB_ENV` gets `FILM_FIRM=film-firm`, `BASH_ENV=/tmp/x`, `FILM_EMAIL=…`. `::add-mask::` also masked only the first line, so the second line was printed unmasked. The step comment "no newline can pass them" was wrong.

* `.github/workflows/staging-wall-user.yml`, first step: before the two `::add-mask::` lines, `case "$firm$email" in *$'\n'*|*$'\r'*)` refuses any CR or LF in either value (exit 1, `::error::firm_key and owner_email must be one line`, printing neither value). The firm and email checks are now `[[ "$firm" =~ ^[a-z0-9-]{1,40}$ ]]` and `[[ "$email" =~ … ]]` (the same patterns as before), which match the whole string. The comment is corrected.
* `studio/tools/staging-wall-user.sh`: the same two changes on `WALL_FIRM` / `WALL_EMAIL` (exit 2, `WALL_FIRM and WALL_EMAIL must be one line`), as a second line of defence. The patterns are unchanged.
* `studio/tests/check_staging_wall_user_job.ts`: 5 new checks. Section 7 adds four guard runs (firm_key with LF, firm_key with CR, owner_email with LF, owner_email with CR). Each must exit 1 with "must be one line", keep nothing in `$GITHUB_ENV`, and print neither value (nor the injected `BASH_ENV=/tmp/x`) outside a mask line. Section 6 adds one script check: a `WALL_FIRM` with an LF and a `WALL_EMAIL` with a CR each exit 2 before any `aws` call and print neither value.

Nothing else changes: no new input, no new step, the same patterns.

**Plan.** (1) This PR: a fresh diff-only reviewer, then the Lead's read, then the founder's merge (pipeline file). (2) Until it merges, the desk dispatches kind film1 only with the two values it types itself.

**Checks and results** (each command and its exit code; cloud lane, Node 22, `npm ci` + `prisma generate`):
* `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts` on this head: exit 0, **70/70 passed** (the 65 existing checks all still pass).
* The same test with main's workflow and main's `tools/staging-wall-user.sh` (origin/main as merged, ecf84702): exit 1, **65/70 passed**. Exactly the 5 new checks fail; all 65 existing checks pass.
* actionlint 1.7.9 (the workflow-lint job's pinned binary, sha256 checked, `-shellcheck=`) over `.github/workflows`: exit 0, no findings.
* `node product/tools/ci-and-lists.mjs .github/workflows/staging-wall-user.yml`: exit 0.
* `bash -n tools/staging-wall-user.sh`: exit 0.

Before (main as merged), tail:
```
FAIL  ONE-LINE script: a WALL_FIRM with an LF or a WALL_EMAIL with a CR is refused (exit 2) before any call, printing neither value — "0 INFO  film1: xr/staging/SMOKE_STAFF_TOTP holds no film1 user yet\nINFO  film1: task definition copy xr-staging-wall-owner…
FAIL  ONE-LINE workflow guard: a firm_key with a LF is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":0,"out":"::add-mask::film-firm\nBASH_ENV=/tmp/x\n::add-mask::owner@film-firm.example.com\n","kept":"FILM_FIRM=film-firm\nBASH_ENV=/tmp/x\nFILM_EMAIL=owner@film-firm.example.com\n"}
FAIL  ONE-LINE workflow guard: a firm_key with a CR is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::add-mask::film-firm\rBASH_ENV=/tmp/x\n::add-mask::owner@film-firm.example.com\n::error::firm_key must b…
FAIL  ONE-LINE workflow guard: a owner_email with a LF is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":0,"out":"::add-mask::film-firm\n::add-mask::owner@film-firm.example.com\nBASH_ENV=/tmp/x\n",…
FAIL  ONE-LINE workflow guard: a owner_email with a CR is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::add-mask::film-firm\n::add-mask::owner@film-firm.example.com\rBASH_ENV=/tmp/x\n::error::owner_email…

65/70 passed
```
(On main the script's LF case ran the whole film1 dry run, exit 0: the script's own check let the value through too.)

After (this head), tail:
```
PASS  ONE-LINE workflow guard: a firm_key with a LF is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::error::firm_key and owner_email must be one line\n","kept":""}
PASS  ONE-LINE workflow guard: a firm_key with a CR is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::error::firm_key and owner_email must be one line\n","kept":""}
PASS  ONE-LINE workflow guard: a owner_email with a LF is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::error::firm_key and owner_email must be one line\n","kept":""}
PASS  ONE-LINE workflow guard: a owner_email with a CR is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line — {"code":1,"out":"::error::firm_key and owner_email must be one line\n","kept":""}

70/70 passed
```
and `PASS  ONE-LINE script: … — "2 WALL_FIRM and WALL_EMAIL must be one line\n | 2 WALL_FIRM and WALL_EMAIL must be one line\n"`.

Mutation: removed the workflow's one-line `case` -> tests/check_staging_wall_user_job.ts fails (exit 1, 66/70: the four workflow ONE-LINE checks; the `[[ =~ ]]` alone still refuses, but the first line is echoed unmasked)
Mutation: put the workflow's email check back to `grep` and the one-line `case` on firm only -> tests/check_staging_wall_user_job.ts fails (exit 1, 68/70: the two owner_email checks)
Mutation: removed the script's one-line `case` -> tests/check_staging_wall_user_job.ts fails (exit 1, 69/70: the script check)

**Before and after:** nothing visible (a pipeline job).

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. Only values with a CR or LF are newly refused; one-line values meet the same patterns as before (the existing 65 checks, including the valid film1 run, still pass). Pipeline file: the founder merges after a fresh reviewer's Approve and the Lead's read.

**Duplicate check:** no open PR touched `.github/workflows/staging-wall-user.yml` when this lane started (17 Dec 17:46 UTC; all 41 open PRs' files checked).

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrhjg15kMpwnKEBKfx
