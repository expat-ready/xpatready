# Review: STAGING-SEED part 1 (deploy-smoke check 6b `case_seed`), round 1

Branch `claude/runtime-staging-seed`, head `deceeebabba14023b5eb65f356e804a223e57eb3`, diff against `origin/main` `145bf8b43a`.
Reviewer: a fresh context that did not build this. The rules come from root `REVIEW.md`. This is not a screen: the
screen-review walk and the journey test do not apply, because nobody sees any change (staging's deploy log only). No journey score.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked, against the app code
* **The request matches the door.** The smoke user's valid `x-staff-session` on `/api/runtime/*` makes the request run as that staff member (`api/src/features/case-firm-door.ts` `sessionPerson`, `api/src/platform/identity/session/case-person.ts` `casePersonOf`). The `x-actor: user-A` header is swapped for the one-request marker, so `core.ts actorOf` returns the staff member. `createCase` (`api/src/runtime.ts:306`) parses `NewCase`: `combinationId`, `clientActor`, `principal.displayName` and `idempotencyKey` are the fields the Open a case dialog sends (`web/src/runtime/cases.tsx:282`). The script leaves out `representative` and `caseOfficers`. The server then picks the same default team the dialog would prefill (`engine/runtime/team.ts:39` `openingTeam`). `user-P` is a known runtime actor with the `answer` duty (`api/src/core.ts:60`). `openable` (`runtime.ts:483`) returns `combination_id` and `startable`, which are the fields the script reads.
* **Idempotency.** The fingerprint covers the body without the key: combination, client login and principal, all fixed for a given combination (`runtime.ts:322-333`). The replay is looked up per firm before anything is written, and again inside the transaction under the firm's advisory lock (`runtime.ts:381`). The script also opens nothing once the list holds a case. The list counts every status (`runtime.ts:1134`, no status filter), so a closed seed case still counts. A replay answers 201, as `@Post` does by default, and the script accepts both 200 and 201. The open is truly idempotent per firm and combination.
* **It cannot fail the deploy.** Every branch of `case_seed` calls `pass` or `warn`, and none touches `fails` (`tools/deploy-smoke.sh:261-287`). `get` always ends with `|| true`. The script runs under `set -u` with no `-e`, `seed6` is set before `signed_in` runs, and every local is assigned before use.
* **It cannot write on production. Three separate guards stop it:** (1) `signed_in` returns early when `EXPECT=production`, which is also the default (`deploy-smoke.sh:73,192`), and `deploy.yml:346` sets it for production. (2) The smoke secret is readable only by the staging role. (3) Even with a session, `POST /api/runtime/cases` calls `createCase` with `by = actor.id` (`runtime.ts:1171`), which never starts with `staff:`, so production answers 403 `SIMULATED_PERSON_REFUSED` before anything is read (`runtime.ts:311`).
* **Nothing secret and no id is printed.** The body goes through a file that is deleted straight after the POST, and `cid` is cleared. The lines print only counts, statuses, codes and `detail`. In this route `detail` holds combination labels and plain sentences, never ids. The test's `leaks` covers the case id, both combination ids, tokens, password, key and codes.
* **Bash 3.2.** The new code uses no associative arrays, no `${x,,}`, no `mapfile`, no `;&` and no `[[ =~ ]]`. `local`, `$( … )` inside a `case` arm, and `${n:-no}` all work in 3.2. `bash -n` passes. The bash here is 5.2, so this was read by eye, not run under 3.2.
* **Tests (live AI off, US$0):** `check_pf8cs_smoke_signin.ts` 48/48, `check_sec1_walls_smoke.ts` 31/31 and `check_r15_passkey_smoke.ts` 35/35, all exit 0. Check 7's existing checks were adjusted, not weakened: `.slice(1)` skips the seed's own list read, and the count for no case goes from 2 to 3. Both changes are explained in the file.

## Findings
1. **Nit: some refusals show no words** (bug class: dropped error detail). `tools/deploy-smoke.sh:280` reads only `detail`. Refusals made with `fail(...)` in `createCase` are Nest's default `{statusCode, message}` and carry no `detail`. Examples: `"…" has no released version yet` (409), `No such combination.` (404), and the own-cases 403 from `staffWouldNotSee`. The WARN then shows only the status, while the PR body says it shows "the refusal's code and its words". Fix: when `detail` is empty, fall back to `field message`.
2. **Nit: the leak check misses the replayed id** (bug class: test proves less than it says). `tests/check_pf8cs_smoke_signin.ts:304` checks only the first `store`'s case ids. The replay run's id `c0ffee02-…` (`:284`) is not among the needles. The script cannot print it today, so nothing is broken. Fix: add the replay store's ids to that check.
3. **Nit: the fake's refusal has a different shape from the app's** (bug class: fake does not match the app). `tests/check_pf8cs_smoke_signin.ts:100` answers `code: "FIELD_INVALID"`. The app's field error (`runtime.ts:69`) has no `code`, only `detail` and `errors[]`. Fix: copy the app's shape (no code, the real sentence) so the test's line matches what staging will print.

## Questions for the tech lead (left-out work, P-582)
* **The live Done-when depends on staging data this PR cannot see.** If the smoke firm has only the Owner made by `tools/first-owner.ts`, with no licence record, `openingTeam` answers 400 "Your firm has no licensed representative, so a case cannot open yet." (`engine/runtime/team.ts:43`). The same happens with two or more licensed people and no default. Check 6b then prints that as a WARN and the live line stays unmet. The PR already marks the live line "Not met until then", so this is not a finding. If it happens, the follow-up is staging data (a licence record for the smoke user, entered through the app), and the A2 row should name it next to "no released combination".
* Part 2 (the wall user job, a pipeline file the founder merges) is named in the PR body as its own PR.

Reviewer: Approve deceeebabba14023b5eb65f356e804a223e57eb3

## Round 2 (diff only, P-277: `git diff deceeebabba..6f88285a69`)

Head `6f88285a69c8137083e81247a83c9cb7a7c55bf2`. I read only that diff: four files, which are `tools/deploy-smoke.sh`, `tests/check_pf8cs_smoke_signin.ts`, the PR body and this review.md (the builder committed it).

**0 Important, 1 Nit, 0 Pre-existing**

### Round 1 nits, checked
* **Nit 1: fixed.** `tools/deploy-smoke.sh:281` now uses `field message` when `detail` is empty. A real `fail()` (`api/src/core.ts:156`, Nest's `{statusCode, message}`) now shows its words. The new test "no licensed representative" proves the fallback. `bash -n` passes. The code is still bash 3.2 safe: `[ ] || f=$( )` sits inside `$( )`, with nothing new.
* **Nit 2: fixed.** The leak check (`tests/check_pf8cs_smoke_signin.ts:308`) now also checks `replay.keys.values()`, which is the replayed id `c0ffee02-…` set at `:287`, and adds the `lic` run.
* **Nit 3: fixed.** The fake's `refuse` answer (`:100`) now has `fieldError`'s shape from `api/src/runtime.ts:69`: `type …/problems/validation`, `detail` and `errors[]`, with no `code`. Only the `title` text is different ("Check the form" against "Some details need fixing"), and the script never prints the title. The expected line drops the code to match.
* **Evidence file:** `git diff deceeebabba..6f88285a69 -- '*check_forms_channels.json'` and `git diff origin/main...6f88285a69 -- '*check_forms_channels.json'` are both empty. The net diff leaves `evidence/forms-channels/check_forms_channels.json` alone, as asked.
* **Tests (live AI off, US$0):** `npx tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts` gives 49/49 and exit 0.

### Finding
4. **Nit: the new test's example refusal has the wrong shape** (bug class: fake does not match the app, the same class as nit 3). `tests/check_pf8cs_smoke_signin.ts:101` sends "Your firm has no licensed representative…" as a plain `{statusCode, message}`. The test name and comment at `:298` call it "a plain fail()", and so does question 1 in the PR body. In the app, that sentence comes from `openingTeam` (`engine/runtime/team.ts:43`), and `createCase` raises it with `fieldError` (`api/src/runtime.ts:354`). It therefore arrives as `detail`, which round 1 already printed. The script handles both shapes, so behaviour and the staging risk are unchanged. Only the example is wrong. Fix: use a sentence that really comes from `fail()`, such as `No such combination.` (404), or the `"…" has no released version yet` 409. Also correct the wording "a plain fail()" in question 1 of the PR body.

No Important is open. This is not a risky PR: no money, permission, schema or CI-rule change.

Reviewer: Approve 6f88285a69c8137083e81247a83c9cb7a7c55bf2

## Round 3 (diff only, under the Lead's "Lead allows round 3" line, Lead 8, comment 7647116408)

Range `git diff cea835ae..d896eee4`: the signed6 gate in `tools/deploy-smoke.sh` and its test. Commit `56d35975` is outside that range and is covered on its own at the end. Head `56d35975fc7b688e33ca5e72b97beadaf595a9ec`.

**0 Important, 0 Nit, 0 Pre-existing**

### The gate (Copilot's Medium finding)
* **Fixes the root cause, not just the symptom.** `tools/deploy-smoke.sh:245-249`: `case_seed`, `case_read` and `walls` now run only when `signed6=yes`. Only the 200 branch of `GET /api/platform/me` sets that flag (`:242`). Before this change, a token that Home refused could still open a staging case.
* **The SKIPs still print.** Each check's flag (`seed6`, `case7`, `walls8`) is set to `no` at load time (`:259,292,315`). The closing lines (`:452-454`) print the existing SKIP naming check 6 whenever a flag is still `no`. The sign-out after the gate still runs, so the session never outlives a failed `/me`. Check 9 (passkey, `:461`) already had its own `signed6` gate.
* **The test proves it.** `tests/check_pf8cs_smoke_signin.ts:301-306` sets up the case: `me: 500` on a live token, an empty firm, and a ready combination. It asserts check 6 FAIL, no open, no case read, and exactly one SKIP each for seed, case-read and walls. Without the gate the seed would open a case here, so the test catches the regression. The PR body's mutation gives 49/50.
* `bash -n` passes. The new code is a plain `if [ ] … fi` and is safe for bash 3.2.

### Commit 56d35975 (outside the Lead's range)
**No behaviour change.** `tests/check_pf8cs_smoke_signin.ts:95-96` changes `let b = {}` to an unassigned `let b`. The `try` assigns it, and the `catch` returns. TypeScript's definite-assignment check accepts this. `as typeof b` only narrows the `any` from `JSON.parse`, so the values at run time are the same. The PR body gains one record line. `npx eslint` on the test file is clean.

### Tests (live AI off, US$0)
`check_pf8cs_smoke_signin.ts` 50/50, `check_sec1_walls_smoke.ts` 31/31, `check_r15_passkey_smoke.ts` 35/35, all exit 0.

Nit 4 from round 2 stays the follow-up the PR body names. It is not reopened here, because it is outside this range.

Reviewer: Approve 56d35975fc7b688e33ca5e72b97beadaf595a9ec
