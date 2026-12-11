# SEC-1 review, round 1 (fresh reviewer)

Branch `claude/sleepy-mendel-635tyu`, head `8f14f02d24f86777685ffdf5bd2b1e04958fee78`. Row SEC-1 (P-999): "a recorded walk on staging where firm B's staff cannot see, open or change firm A's records (each by URL and API), with the run in the PR".
Read: `git diff origin/main...8f14f02d24` (4 files), root `REVIEW.md`, `product/rules/review-judgement-rules.md`, and the routes the probes hit: `api/src/front-office/sales/routes.ts` + `leads.ts`, `api/src/front-office/activity/routes.ts`, `api/src/runtime.ts`, `api/src/case-notes/routes.ts` + `service.ts`, `api/src/features/case-firm-door.ts`, `api/src/platform/identity/guard.ts` + `service.ts`, `web/src/lib/api.ts`, `web/src/modules/platform/session.ts`, `web/src/runtime/case-notes.tsx`, and the staging job in `.github/workflows/deploy.yml`.
Risk class: the change touches a sign-in and permissions proof that runs inside the deploy pipeline's smoke step, so it is treated as risky (REVIEW.md §5): each Important has to be fixed, or resolved with a one-line reason, before Approve.
Journey score: not applicable. This is not a screen and changes nothing visible. The caller's brief says no app walk is needed, so no journey-test report was written.

**2 Important, 2 Nit, 0 Pre-existing**

## Commands run
* `npx tsx --tsconfig api/tsconfig.json tests/check_sec1_walls_smoke.ts`: **19/19, exit 0.**
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts`: **34/34, exit 0.** Checks 6 and 7 are unchanged.

## What holds
* **Bash.** It is bash 3.2 safe: no associative arrays, no `${x,,}`, no `mapfile`. It runs under `set -uo pipefail`, and every variable is set before it is read (`wall_key` is set in `signed_in` before `walls` runs, and `walls8`, `held` and `probes` are global).
* **No leaks.** The wall user's password goes in a file body (`--data-binary @…`). The key stays in a variable and never reaches a command line. Tokens go through header files (`-H @…`). Only ids, as URLs, reach curl's command line, the same as check 7 already does. The test's `leaks()` scan finds nothing.
* **Report only.** `walls` never calls `fail`, so the staging rollback path cannot fire from check 8.
* **The lead probes really reach the wall.** Firm A's lead id is a real uuid, so `idParam` and the strict zod schemas pass. `Leads.change` (`leads.ts:247-259`) looks the lead up under `firm_id = ctx.firmId` before it reads the body, so firm B's take, close and note all get the firm wall's 404 and not a malformed-request 404. The engagement read is the same (`activity/routes.ts:1-2`). The case read and questionnaire go through the case door: IJ-1 makes a valid `x-staff-session` the person, and another firm's case in the path is 404 (`case-firm-door.ts:22-29`).
* **The probe lead is reused across runs.** The receipt is keyed by firm, door and request id (`leads.ts:148`), and a replay with the same body re-reads the same lead. `confirmedNew: true` skips the KNOWN_PERSON 409. The read has no time-relative fields, so the before/after hash is stable.
* **The PR body's commands look right.** The `run-task` override matches the image (`Dockerfile:54,58`: `WORKDIR …/studio` and `./node_modules/.bin/tsx`), and `first-owner.ts` takes `--firm`, `--email` and `--name`. `sample-solo` exists in `samples/firms.json`. The secret merge uses `jq -e … select(...)`, so a bad `wall.json` writes nothing and `put-secret-value` never runs. It reads the value through `file://`, so no value reaches a command line.

## Findings

**1. Important: a refusal that is not the firm wall counts as "held" (class: false PASS, refusal misread).**
* **Where:** `tools/deploy-smoke.sh:263`
* **What:** `403:no|404:no` counts any 403 as a held wall. In this codebase another firm's record is always a 404, never a 403 (`leads.ts:92` "404 otherwise, the same as another firm's"; `case-notes/service.ts:10` "never 403 (BR-20)"). A 403 here is the guard's `MISSING_PERMISSION` or `NOT_LICENSED` (`guard.ts:111-114`). So a wall user whose role lacks `agent/prospect:edit`, `agent/client:show` or `agent/case:edit` prints `PASS … refused (403)` and "N of N walls held" without the wall ever being reached. Nothing shows that firm B could do the same thing to its own record.
* **The reverse also happens:** a non-404 answer that proves the wall was crossed is not called a BREACH.
  * Take on A's lead, which A's smoke user owns, answers 409 ALREADY_TAKEN and names A's staff member (`leads.ts:127`).
  * Close with `reasonId:"sample"` (`:318`) answers 422 after the lead was found (`leads.ts:205-207`), and it can never land, so the before/after check cannot catch it.
  * Both print only "not a clean refusal".
* **Fix:**
  * Count only a 404 whose `problem_code` is `NOT_FOUND` as held.
  * Print a 403 as not shown, naming its code.
  * Print 409 or 422 on a firm B probe as `WARN walls: BREACH` (the lead was found).
  * Add a firm B control: `GET /api/platform/me` must list the probed keys, or firm B must read its own lead list. Without that, say the walls were not shown.
  * The fake (`tests/check_sec1_walls_smoke.ts:31-105`) never answers 403, 409 or 422. Add a mode for each, so the test fails without the fix.

**2. Important: the case-note probe sends the wrong session header, so on a real staging it answers 401 and never reaches the wall. The fake hides this (class: malformed probe, unfaithful fake).**
* **Where:** `tools/deploy-smoke.sh:329`
* **What:** The probe sends only `x-actor` and `x-staff-session`. `POST api/runtime/cases/:id/notes` declares `@PermissionKeys("agent/case:edit")` (`case-notes/routes.ts:32-33`). The case door leaves keyed routes to PF-4 (`case-firm-door.ts:14`), and PF-4's guard reads only `Authorization: Bearer` (`guard.ts:106-108`; `service.ts:129` → 401 "Sign in first"). So once firm A has a case on staging, this line is always "answered 401, not a clean refusal" and the count can never reach N of N.
* **The PR body is wrong here:** its claim "a case note (with B's own session, as the browser sends it)" does not hold. The browser sends case notes through `staffApi` with a Bearer token (`web/src/runtime/case-notes.tsx:147`; `web/src/modules/platform/session.ts:254`).
* **Why the test passes:** the test's `who()` (`tests/check_sec1_walls_smoke.ts:43`) accepts `x-staff-session` on every route, so "13 of 13" passes there and would fail on staging.
* **Fix:**
  * Send `-H @"$TMP/bearerB.h"` on the case-note probe.
  * Make the fake faithful: Bearer only on `/api/front-office/*` and on the keyed `/api/runtime/cases/:id/notes`; `x-staff-session` only on the `x-actor` runtime routes (cases, case, questionnaire). The "walls hold" case then fails before the fix.
  * Correct the PR body's sentence.

**3. Nit: the two URL lines count as walls but test nothing about walls (class: test proves nothing).**
* **Where:** `tools/deploy-smoke.sh:335-339`
* **What:** Any path under the app is served the same `index.html`, whoever asks and whatever the id (the fake does the same, `tests/check_sec1_walls_smoke.ts:51`). These two PASS lines would pass with every wall down, yet they are in "N of N walls held".
* **Fix:** Print them as information lines (for example "the address serves only the app; its record comes from the API reads above") and keep them out of `probes` and `held`, or say this in the count's wording.

**4. Nit: the loop variable leaks (class: global leak).**
* **Where:** `tools/deploy-smoke.sh:335`
* **What:** `path` is not in `walls`' `local` list, so it becomes a global. It is harmless today.
* **Fix:** Add it to the `local` line.

## Questions (left out of this PR, for the Lead's X-row or register row)
* **The row is not yet met.** SEC-1's "with the run in the PR" is still open: the PR says so itself (Done when, Live), and it waits on the outside step in Questions 1. This PR should not close the row.
* **The case wall cannot be shown yet.** Staging's firm A has no case (Questions 2), so the case wall shows as "not shown live" until a follow-up opens a Sample case. Finding 2 matters as soon as that lands.
* **No browser recording.** None is in scope (Questions 3). The row's "by URL" leg is shown only as the app shell (Finding 3) plus the API reads each page makes.

Reviewer: Changes 8f14f02d24f86777685ffdf5bd2b1e04958fee78

# Round 2 (diff only)

Diff read: `git diff 8f14f02d24f86777685ffdf5bd2b1e04958fee78 fbd7716b0cc43d93223715809b4fcc4a777d9d59` only (REVIEW.md §6.2). The new finding below sits in that diff.
Ran at `fbd7716b` (in a separate worktree):
* `bash -n tools/deploy-smoke.sh`: ok.
* `check_sec1_walls_smoke.ts`: **31/31, exit 0.**
* `check_pf8cs_smoke_signin.ts`: **34/34, exit 0.**

**0 Important, 1 Nit, 0 Pre-existing**

## The round 1 findings
* **Important 1: fixed.**
  * `wall_probe` (`tools/deploy-smoke.sh:263-280` at fbd7716b) now counts only a 404 as held, and Nest's own "Cannot GET/POST" 404 is "not shown".
  * A 403, a 401 or any other answer is "not shown", with its code.
  * A 2xx, 409, 422 or a marker hit is a BREACH.
  * The close probe now sends a uuid-shaped reason no firm has. A real lead lookup only reaches the reason check after the firm-scoped lock (`leads.ts:247-259`, `:205-207`), so a 422 there really means firm B found the lead.
  * Firm B's `/api/platform/me` keys are checked before any probe. `me` does return `keys` and `staffId` (`platform/identity/service.ts:245`).
  * New fake modes `noKeys`, `forbidden`, `conflict`, `reason` and `marker` each fail without the fix.
* **Important 2: resolved by removing the probe, and the reason is accepted.**
  * The case write is gone. A note on a real firm A case would be a real write to a real record (breaker F2), and the "change" leg of the row is still shown on the probe lead: take, close and note, plus the before/after check of the lead and its timeline.
  * The fake is now faithful about headers. It accepts a Bearer token only on the keyed routes and `x-staff-session` only on the case reads (`tests/check_sec1_walls_smoke.ts:43-47,73-74`), which matches `guard.ts:106` and `case-firm-door.ts:14,18-29`.
  * The PR body's "as the browser sends it" sentence is now true: line 11 names Bearer for the lead routes and the staff session for the case reads.
* **Nit 3: fixed.** The address lines are `INFO` lines and are not counted. A record found on the page still counts as a BREACH.
* **Nit 4: fixed.** `path` is in the `local` list.

## New in this diff
**5. Nit: the wall user is not signed out when firm A's `/me` fails (class: misread state).**
* **Where:** `tools/deploy-smoke.sh:319` and `:384` at fbd7716b.
* **What:** `if [ -z "$sA" ] || [ "$sA" = "$sB" ]; then same_staff=yes` also fires when firm A's `/me` did not answer. In that case `walls_out` skips firm B's sign-out, so the wall user's session stays live until it expires. It also prints the wrong reason ("signed in as the smoke user's own staff member").
* **Fix:** set `same_staff=yes` only when both ids are present and equal. The email check before sign-in already catches the realistic case.

## Also checked in the diff (no finding)
* **The before/after hash.** It now covers firm A's lead and its timeline. The timeline (`sales/timeline.ts:25-56`) has no relative or "now" fields, so a run with nothing landed hashes the same.
* **The markers file.** It holds the lead's name and email, the lead id, the person id and the case id, and is read with `grep -F -f`, so no id reaches grep's command line. The app's 404 problem body carries no path or id (`identity/keys.ts:62-63`), so a marker hit is not a false BREACH.
* **The smoke user as the wall user.** The emails are compared case-insensitively before any sign-in (`:193-195`), and the runbook's merge command refuses the same email. This cannot sign check 6 out.
* **Report only.** `walls` still never calls `fail`.
* **Leaks.** No new secret, token or key is printed or placed on a command line.

Reviewer: Approve fbd7716b0cc43d93223715809b4fcc4a777d9d59
