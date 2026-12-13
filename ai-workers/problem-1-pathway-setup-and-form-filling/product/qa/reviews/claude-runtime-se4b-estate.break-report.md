# Break report — SE-4b (`WALL_KIND=estate` in `tools/staging-wall-user.sh`)

Breaker, 13 Dec 2026. Commit `15b89bd410c513c2655f2f7470781a557d5111af` (branch `claude/runtime-se4b-estate`; its head `83302cbda9` adds only the PR body). Paths: sign-in, secrets. Concept: `screens/SE-4/concept.md` §3 (a), (c), §4, §5 row SE-4b (Lead approval 9f8ebb2a48). Paths below are relative to `prototype/studio/`.

**Verdict: Changes** (0 Blocker, 2 Major, 4 Minor).

Method: the committed test passes, 58/58 (`tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts`). My harness copies the test's fake `aws` and fake doors unchanged (`fakeEstate`, `run`). It adds attack cases A1-A6 and F1-F3, and runs F1-F3 against a copy of the script beside a hostile `samples/firms.json`. The committed test was not changed. Scratch files: `/tmp/claude-0/s/490147180751/scratchpad/h/` (`base.ts`, `attacks.part.ts`, `files.part.ts`, `a5.part.ts`).

## Major

**M1. A partial or malformed `estate.<actor>` entry makes the job reset that person's password, activate a new authenticator and throw the key away. No rerun can finish it.**
* Did: the secret holds `estate: {"user-R": {"email": "<file address>", "password": "hand-typed"}}` (no `totpKey`; the same happens for `"user-R": "x"`). Real run, task exit 4 for user-R (exit 0 gives the same result).
* Expected (concept §3 (c), "otherwise the person is left for the tech lead"; the wall's own rule at `:341-343`, "the secret's field is not {email, password, totpKey}; nothing was changed"): a FAIL for user-R before any change.
* Actual: `:258` filters the entry out (`select(...totpKey|type == "string")`), so `mine` is empty and the entry counts as "not in the secret". The job then:
  * sets a new password (`:285-289`, 1 AdminSetUserPassword call);
  * completes the authenticator set-up (`:291-293`; the door's key is now active);
  * tries to merge 3 times; every merge is refused, because the select at `:297` requires `.estate[$a] == null`, which the malformed entry is not;
  * prints `FAIL estate-user-R: ... its authenticator key is lost with this run: the tech lead resets its two-step`.
  The secret still holds the malformed entry. **Rerun:** the same path again: a new password, then `our sign-in door answered 'code:nokey'`, a FAIL, run after run. So every run of a real job changes Cognito for that person and can never finish.
* Fix direction (not done): when `.estate[$a]` exists but is not `{email, password, totpKey}` strings, FAIL with "nothing changed" before `get_ready` (the wall's `:341-343` check).
* Harness: `ONLY=A1,A1s` (A1 and its rerun A1b; A1s is the string entry).

**M2. The merge loop dropped the wall's R4-I1 guard: a write that landed is reported as a lost key, and the tech lead is told to reset a working two-step.**
* Did: a real run for user-R. Right after the job's put (put number 2), another writer adds `{"hand":"later"}` on top of it (the test's `late` file). `put_checked` answers 3 (`:174`). The same answer comes when the version check read at `:173` fails briefly after a good put.
* Expected (as the wall, `:424`: "if a later write kept this run's value, it counts as written", review R4-I1): user-R counts as written; then the fresh sign-in, the terms acceptance and the roles check (BR-6) run.
* Actual: tries 2 and 3 refuse to merge, because the select at `:297` requires `.estate[$a] == null` and the entry is now there. The job prints `FAIL estate-user-R: ... its authenticator key is lost with this run: the tech lead resets its two-step`. **The secret does hold user-R's correct password and key.** The fresh sign-in, the terms acceptance and the BR-6 check are skipped. Every later rerun only lists the pending terms (a WARN), so no run of this job accepts them. Following the printed advice destroys a working sign-in.
* Control: the wall kind in the same case exits 0 and writes its field (`A3w`).
* Fix direction: port the `:424` check, `.estate[$a] == $w[0]` → written, into the estate retry.
* Harness: `ONLY=A3,A3w`.

## Minor

* **m1. Exit 4 always resets the password**, whether or not the person has signed in before (`:278-279` → `:285`).
  * Concept §3 (c) allows exit 4 only when the person "has never signed in".
  * Repro: the person's authenticator was set up earlier, and their `estate` entry was removed by hand or lost to a stopped run. The run replaces their working password and then FAILs at `code:nokey` (`ONLY=A2`).
  * SE-4a's exit 4 carries no "never signed in" signal, so the job cannot keep this rule as written. The concept's wording or SE-4a's exit codes need to state it. The wall has the same behaviour.
* **m2. Actor ids are not checked by the job** (`:254-255`). They go into `--started-by "estate-<actor>-<run id>"` (`:210`).
  * ECS allows at most 36 characters there: letters, digits, `-` and `_` only. SE-4a accepts ids up to 40 characters (`staging-member.ts:131` on `claude/runtime-se4a-attach`).
  * With an 11-digit GitHub run id, an actor id longer than 17 characters, or one with a space, makes `run-task` fail. `run_task` then `die`s (`:213`), which ends the whole job, not just that person.
  * Today's ids (`user-R`, `-O`, `-T`) fit. SE-2's id is not known yet.
  * A path-traversal id (`../../…`) wrote nothing outside `$TMP` (F1).
* **m3. File emails get no shape check in the job.**
  * The `WALL_EMAIL` regex (`:69`) never runs for estate addresses. Those addresses go raw into `printf` JSON for AdminSetUserPassword and the sign-in (`:286`, `:290`).
  * A file email with `"` (`x","Username":"<smoke email>`) passes SE-4a's `SAMPLE_ADDRESS` (`staging-member.ts:122`). It is blunted here only because `ascii_downcase` turns the injected key into `username`, which the CLI refuses (F2: the smoke password was not touched).
  * Defence in depth: build both files with `jq`.
* **m4. Cross-part label mismatch.** The proposed workflow greps `^WARN  (wall|leaver|estate):` (`screens/SE-4/staging-wall-user.yml.proposed:103`). The job prints `WARN  estate-<actor>:`, so pending-terms and "missing on staging" warnings never reach the workflow's `::warning::`. Fix in 4b's labels or 4c's grep.

## What held
* **Dry run** (`WALL_DRY_RUN=1`, and also with no setting at all): 0 password calls and 0 secret writes, including with a malformed entry and exits 0/4/7 (A4, A4d). Only the task definition copy is registered, as for the wall.
* **Firm and settings:** `WALL_FIRM` and `WALL_EMAIL` are refused with estate before any call. The stack is fixed to `xr-staging`. Only `sample-firm` users are acted on: a second entry with the same key adds its users, and SE-4a refuses those; `other-firm` is never touched (F3).
* **Other fields kept:** the smoke fields, `wall`, `leaver` and other people (a hostile `user-Z` included) stay unchanged across every real run (A6, mixed run).
* **Hostile entry under user-R:** an entry holding the smoke user's credentials is refused before any sign-in ("not the file's address") (A6).
* **Taken addresses:** a file person whose address is the smoke, wall or leaver email (case-insensitive) is never made.
* **Task exits:** `abc`, `None` and empty are each a per-person FAIL with no password set (A5b). 3 is a WARN, 2 a FAIL; a fresh exit 4 completes (A5k).
* **Write proof first:** a refused PutSecretValue stops the job before any change (B1 kept in `get_ready`).
* **Nothing printed:** no password, key, token or email appears in any output (the `clean()` check in A1, A5k, A6; the mixed run).
* **Real `me` shape:** GET me returns `roles` and `firmKey` (`api/src/platform/identity/service.ts:195`, `:278`), as the BR-6 check reads them.
* **Wall and leaver unchanged:** all wall and leaver cases still pass after the `prepare_task`/`run_task` refactor, including race, late, late-read and put refused.

## Round 2 — head `c239dcfac097c579920b740e78557ab8f5a23e3b`

**Verdict: Approve** (0 Blocker, 0 Major, 1 new Minor; m1 and m4 are open with the tech lead and the founder, as stated).

Method: the committed test passes, 62/62. I reran my harness against `tools/staging-wall-user.sh` from `c239dcfac0`, copied to `/tmp/claude-0/s/490147180751/scratchpad/r2/studio/`. The F and G cases used a copy beside a hostile `firms.json`. Harness: `/tmp/claude-0/s/490147180751/scratchpad/h/r2.mts` (`ONLY=<case>`).

**Fixed and verified**
* **M1 (`:261-264`):** A1, its rerun and A1s each give `FAIL … "estate".user-R is not {email, password, totpKey}; nothing changed`. No task runs for that person, AdminSetUserPassword is never called, no key is shown and the secret is unchanged. A dry run gives the same FAIL (A4).
* **M2 (`:304-306`):** in A3 (a later write keeps this run's entry), user-R now counts as written. The fresh sign-in, the terms acceptance and the roles check run, and the job exits 0, matching the wall control A3w.
* **m2, m3 (`:257-259`):** in F1 a path-traversal id, a spaced id and a 32-character id are each a per-person FAIL, with no task, no password and no write. In F2 a quote in the address gives "not a plain one", and nothing runs. In G3 the boundary holds: 17 characters pass, 18 fail, and an uppercase file address is lowercased and passes.
* **Reruns still holding:**
  * A2 behaves as in round 1 (m1, open).
  * The garbage exits `abc`, `None` and empty are each a per-person FAIL (A5b), and a fresh exit 4 completes (A5k).
  * The hostile map: `user-Z` is kept, and smoke credentials under `user-R` are refused before any sign-in (A6).
  * F3: a duplicate firm key's second user goes to SE-4a; `other-firm` is never touched.
  * Nothing printed: the `clean()` check passes in A1, A5k and A6.

**New Minor**
* **r2-m1. The new guards are line-based, so an embedded newline gets past both.**
  * Cause: `grep -qE '^…$'` at `:258-259` passes when any one line matches.
  * Repro (G1), from `firms.json`:
    * Actor id `"user-A\nx y"` passes the 1-17 check, is merged as `estate["user-A\nx y"]` (fake task forced to exit 0), and splits the log line.
    * Address `"b@sample-firm.example.com\n\"evil"` passes the plain-address check and reaches the hand-built `setpw.json`. That file is invalid JSON, so the CLI refuses it and the person FAILs.
  * On staging, SE-4a refuses both first: its JS regexes have no `m` flag, so `$` stops at the end of the whole string (`staging-member.ts:131`, `:122` `\s`). ECS would also refuse a newline in `--started-by`, and `run_task` would then `die`, ending the whole job.
  * A newline in an actor id also prints a free line into the GitHub log, which can carry a `::workflow-command::`.
  * Fix direction (not done): `[[ $actor =~ ^[A-Za-z0-9_-]{1,17}$ ]]` (bash ERE anchors to the whole string; bash 3.2 has it), or `jq test`.
* Noted, not a finding: an entry that is exactly `false` or `null` counts as absent (`// null`) and is replaced by a correct entry (G2). No credential is lost, because there was none.

**Still open (not re-raised):** m1, the exit-4 password reset (a question in the PR body for the tech lead); m4, the SE-4c `WARN  estate:` grep (for the founder's workflow file).
