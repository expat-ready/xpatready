# Review round 1: claude/gallant-bohr-qas9b2 at d8c08afeb3

R1.3 "Walls between firms", row CS-W3 part 4: the "clients" and "access" groups. Runtime only, no screen, so the screen-review and journey-test skills do not apply (no journey score). Reviewed `git diff origin/main..d8c08afeb3` (base df0d513ef5) and every caller of the six files. Not a risky PR under REVIEW.md §5: no schema or migration change (the walls are a scratch fixture), no money, permissions, CI or merge rules.

**1 Important, 1 Nit, 0 Pre-existing**

## Evidence I ran
* `check_csw3_firm_scope.ts` on my own isolated copy (`rvq9`, port 4517, `PLATFORM_IDENTITY=local`, stopped afterwards): **114/114**, exit 0.
* Callers, checked one by one:
  * `case-access.ts`: request code (case-queue, case-notes, case-document-reads, party-search, client-money visibility and metrics, person-export at :120, case-tasks-host, case-reports). Two background callers, both inside their own firm: keep-period `remind` (`documents/keep-period.ts:158`) and person-export's jobs (`platform/person-export/service.ts:331-332`, `withFirm(j.firmId)`). Keep-period runs as a PlatformJobs job that has a firm, and `platform-jobs.ts:69` wraps that in `withFirm`. **True.**
  * `case-reports.ts`: `caseMetrics` closures are called only by `platform/reports/routes.ts`. No report job exists in `platform/reports/`. **True.**
  * `case-tasks-host.ts`: the hosts are reached only through `TaskHosts` from `platform/tasks/{service,queries,bulk,notice-labels}.ts`. All of them are request code; notice-labels is used only by `notifications/routes.ts:41`. `platform/tasks/` has no job, timer or `asJob`. **True.**
  * `case-clients/client-link.ts`: `linkFirmClients` is called only by the `LINK_JOB` handler (`live.ts:73`). PlatformJobs runs that handler in `withFirm(job.firmId)`. **True.**
  * `case-clients/prospect-won.ts`: request callers are `clients.ts:144` (offerOf) and `runtime.ts:279` (openCaseFromOffer). The poll calls `catchUpProspectsWon` under `asBypass` with `touchedEach`, which applies `withFirm` to each prospect. **Not entirely true**: the file has its own command-line entry. See finding 1.
* The pass lines read back walled values, not just statuses. Reports and the badge compare to the owner's own counts and require more than zero. Task labels are compared to the walled `case_client` and `runtime_case` rows. My Tasks shows the after-filing ids from the newly walled `case_task`. The catch-up's clients are read back by firm. The link-job lines read back `fo_link_pending` and `fo_person_id`. Running with no firm reads nothing, so every one of these lines would fail, and the builder's mutation result (111/114) agrees.

## Findings

1. **Important. Census misses a start-up path (bug class: entry point not on the list; a claim the tests do not prove).** `api/src/case-clients/prospect-won.ts:223-240`, run as `tsx api/src/case-clients/prospect-won.ts` (documented at :13), is a non-request entry. It calls `catchUpProspectsWon(db, …)` with the default `each = fn()`: no `withFirm`, no `asBypass(CATCH_UP_USE)`, no platform.bypass line. Yet `tests/check_csw3_firm_scope.ts:781` puts the file on PROVEN as "each prospect made a client in its own firm, withFirm, the list on the poll's bypass use". `NO_ENTRY` (`:785`) does not match a `process.argv[1]` / `import.meta.url ===` main block, so the census passes anyway. On my copy the command connects as `xr_studio`, which has `rolbypassrls = t`. So it reads `module_event` and `case_client` across every firm and writes clients without a declared bypass use or a per-firm audit line. This is the exact class of path CS-W3 is meant to sort out before CS-W4.
   **Fix:** pick one.
   * (a) Make the command run what the poll runs: `asBypass(CATCH_UP_USE, () => catchUpProspectsWon(db, deps, touchedEach(db)))`, using the app's walled pool. Then move `prospect-won.ts` to SETS_FIRM (or keep the command in a separate tool file that goes on SETS_FIRM).
   * (b) Remove the command if nothing uses it. I found no script or doc that calls it outside the file's own comment.

   In either case, add `process\.argv\[1\]|import\.meta\.url ===` to `NO_ENTRY` so a PROVEN file with a main block fails the census. Add a fail line for it next to the existing "census fail" line.

2. **Nit. One claimed outcome has no assertion (bug class: assertion missing).** `tests/check_csw3_firm_scope.ts:596` proves that firm B is skipped and firm A is still queued. Nothing asserts the third part of the claim, "then the run fails" (`live.ts:101` throws, and `:103` logs `won_prospect_poll_failed`). Add a check on a captured `logPort` error, or on `poll2`'s outcome, beside the existing one. Not blocking: the part that matters for safety (no job for a firm without its bypass line) is proven.

## Judgements asked for
* **Bypass use** (`case-clients/client-link.bypass.ts`): correct under P-785 (2) ("a module declares its own bypass use"). It is declared in its own `.bypass.ts` beside the module, named `case_clients.link_waiting` rather than `job:<queue>` (so `asJob` never puts the link job on the bypass), with `outside: true`, `routes: []` and `audit: "per-firm"`. The poll calls `touchEachFirm` inside the use, filters out failed firms by the lowercased id (which matches `firmScope` normalisation), queues outside the bypass and outside any firm, then throws. The tests show both lines and the skip. Good.
* **Throttle** (`live.ts:30`, `:89-90`, `CASE_CLIENT_LINK_CHECK_MS`, default 10 min, Sample): acceptable.
  * Only the two database triggers set `fo_link_pending` (restores and the backfill). A new client is linked during its opening. So a delay of up to 10 minutes before a link job is queued has no user-facing cost.
  * It caps audit volume at one line per firm with a waiting client per 10 minutes, the same as the deadline sweeps.
  * Two side effects worth knowing, not findings. `linkChecked` is set before the listing, so a listing that fails also waits 10 minutes before it is tried again. The one-time `case_client_validate_link_check` is now reached at most once per interval.
  * State the behaviour change in the PR body and in `MODULE.cases.md`'s CS-K1 part 2 line (the row fragment `CS-W3-4ca.md` already covers it).
* **Feature files holding the registrations** (`features/case-reports.ts`, `features/case-tasks.ts`): on no census list. That is correct, because they register closures and run no query at start-up, and it follows the precedent of `features/case-at-risk-jobs.ts`. The move does not change runtime behaviour. Its only effect is that the PROVEN files pass `NO_ENTRY`, which is the agreed pattern.

## Questions (left-out work, P-582 "name what the PR leaves out")
* `live.ts:86` says "The outbox is walled (PF-12)", but `tests/check_pf12_walls.ts:42` lists `module_event` as not walled yet ("its wall has no owner row yet"). The comment is older than this PR. Worth an X-row so the comment and the wall agree when CS-W4 lands.

## Process note
During this review I mistakenly ran `git checkout d8c08afeb3` in the shared working copy. That detached HEAD, and the builder's records commit `b2279f5c9b` (PR body draft) was then made on the detached HEAD. I restored the working copy with `git switch claude/gallant-bohr-qas9b2 && git merge --ff-only b2279f5c9b`. The branch now ends at b2279f5c9b, 1 ahead of origin, with a clean tree. No other ref or file was changed, and the code reviewed here is unchanged by that commit.

Verdict: Changes d8c08afeb3

## Round 2 (diff since d8c08afeb3, head 85dec7e69e)

Read only `git diff d8c08afeb3..85dec7e69e`: `live.ts`, `prospect-won.ts`, `check_csw3_firm_scope.ts`, plus the records files. Callers were read only to judge the new lines: `firm-scope.ts` asBypass, withFirm, touchFirms and WalledPool, and `live.ts` touchedEach and the poll. I did not run the check this round. This round's verdict is on the code and the test as written; the builder's own run was 116/116 twice, and 113/116 with the mutation.

**1 Important, 2 Nit, 0 Pre-existing**

### Round 1 findings
* **I1 (census misses a start-up path): the code is fixed; the proof is not (see R2-1).**
  * `prospect-won.ts:236-244` now does what the poll does, except for the poll's backoff, which a one-shot command does not need:
    * `asBypass("cases.prospect-won.catch-up", …)`. The use is on BYPASS_USES (`firm-scope.ts:149`) with `outside: true`, so it is allowed when there is no scope.
    * Each firm's platform.bypass line is written once by `touchFirms` before that firm's first prospect.
    * Each prospect runs in `withFirm`, and withFirm drops the bypass.
    * The audit port is the same one the poll uses (`auditEvent`).
  * The file moved from PROVEN to SETS_FIRM. The counts are 43 and 7.
  * NO_ENTRY now matches `process\.argv\[1\]|import\.meta\.url ===`. The new census fail line (`:823`) tests both main-block shapes. It also asserts that runtime.ts itself does not match, so the line cannot pass on a regex that matches everything.
* **N1 (one claimed outcome had no assertion): fixed.** `:601-606` wraps `logPort.warn`/`error`, restores them in a `finally`, and asserts `case_clients_link_firm_skipped` and `won_prospect_poll_failed`. live.ts calls `logPort.warn`/`error` as property lookups, so the wrap does catch them.

### Findings
R2-1. **Important. The command's pass line does not prove the command's own per-firm line or its withFirm (bug class: a claim the tests do not prove; the assertion can pass on another writer's output).** At `tests/check_csw3_firm_scope.ts:616-618`:
* `lines(CU, fA) >= cA1 + 1` can be met by the copy's own API poll. It runs every 10 s against the same database, and it tries the new prospect `pC` too. `:617` says as much, and the builder's note says the race was seen once.
* The `failed` entry's `firmId: fA` comes from the outbox event, not from `currentFirm()`. `FoPersonNotFound` happens whether or not the command uses `withFirm`, because no fo_prospect row exists at all.
* Two mutations would therefore still pass whenever the API poll tries `pC` during the few seconds tsx takes to start:
  * remove `touchFirms` from `each` at `prospect-won.ts:239-243`, or
  * make `each` just `fn()` while keeping the asBypass.
* Only the asBypass is proven for sure, by the `platform_bypass` log line.
* This matters more because the command uses the owner connection, not the WalledPool. There, `withFirm` sets only the in-process firm. The audit firm gate and the port read it, but the database does not. So currentFirm is the only place the firm can be seen.

**Fix (root cause):** move the command's `each` into an exported function in `prospect-won.ts`, for example `commandEach(db)`, and use it in the main block. Then add an in-process pass line, as the link_waiting lines do:
* run `asBypass(CATCH_UP_USE, () => catchUpProspectsWon(db, {…foStub}, commandEach(db)))` with the `onBypassAudit` recorder;
* assert that this process recorded exactly one catch-up line per firm;
* assert that `foStub` saw `ranAs === firmId`.

Keep the subprocess line for the asBypass log line and the exit code. A mutation that drops `touchFirms` or `withFirm` from `commandEach` should then fail every time.

R2-2. **Nit. The use name is copied as a literal (bug class: two copies of one constant).** At `prospect-won.ts:244`, `"cases.prospect-won.catch-up"` duplicates `CATCH_UP_USE` (`live.ts:24`). A rename of one would fail at run time (BypassRefused), not at compile time. **Fix:** declare `CATCH_UP_USE` in `prospect-won.ts`, which loads no core, and re-export it from live.ts.

R2-3. **Nit. Indentation (bug class: formatting).** `tests/check_csw3_firm_scope.ts:802` lost its two leading spaces when the prospect-won entry was removed.

### Judgements asked for
* **Breaker m3 (floor of 60 000 ms):** fine. It keeps the line volume down even when the environment variable is set badly.
* **Breaker m2 (time stamped before the listing), kept: the reasoning holds.**
  * In the failure that matters (firm B's line cannot be written), `touchEachFirm` has already written the lines for the other firms. Retrying on every poll would write those lines again every 10 s, which is the volume the throttle exists to stop.
  * If `findMany` itself fails, no line is written, so retrying each poll would be cheap. The comment overstates that case slightly ("a listing … that fails"), but the conclusion is the same. As round 1 found, a link delay of up to 10 minutes has no user-facing cost, and the default interval bounds it. No change needed.
* **The onBypassAudit recorder for the link_waiting lines (`:577-580`, `:588`, `:594`):** correct. `mineOf` counts this process's lines exactly. The trail checks are loosened to `>=` only where the API poll can also write.
* **Breaker m1 (144 lines a day per stuck firm):** left for the tech lead, as stated. Not raised here.

### Question (not a finding; outside the diff)
* The command still connects as the owner (`prospect-won.ts:228`), as the other commands do. Under CS-W4, with FORCE ROW LEVEL SECURITY on case_client and an RDS owner without BYPASSRLS, its case_client reads and writes would need `firmInTransaction`, as firm-created's `asEachFirm` does. Worth adding to the CS-W4 brief.

Reviewer: Block 85dec7e69ed24292dd3d69d42081863d44f6c48d (R2-1 is open after round 2, REVIEW.md §6 step 3; the tech lead decides. The fix is small, a test-only change plus one exported helper.)

Verdict: Block 85dec7e69e

## Fresh reviewer (whole head d6b1027d5e)

REVIEW.md §6 step 3: a fresh reviewer with no earlier round on this PR, reviewing the whole of `git diff origin/main...d6b1027d5e` (merge base df0d513ef5). I read the earlier rounds for context only and judged the code myself. Runtime only, no screen, so the screen-review and journey-test skills do not apply (no journey score). Not risky under §5: no schema or migration (the new walls are a scratch fixture), no money, permissions, CI or merge rules.

**0 Important, 2 Nit, 0 Pre-existing**

### Evidence I ran
* `check_csw3_firm_scope.ts` on my own fresh isolated copy (`frv5313`, port 4531, `PLATFORM_IDENTITY=local`, run with `--tsconfig api/tsconfig.json`): **118/118, exit 0**.
* My own mutation, in a scratch worktree at d6b1027d5e on a second fresh copy: I removed the failed-firm filter in `live.ts:101`, so the poll still queues the link job of a firm whose platform.bypass line failed. Result: **117/118**. The failing line was "when firm B's platform.bypass line cannot be written, firm B's link job is not queued". The safety part of the waiting-list change is therefore proven by a line that fails without it.
* CI on d6b1027d5e (REST check-runs): guard, safety, walk, pr-rules, lint and CodeQL are green. `types` was skipped on this event. A local `tsc` ran out of memory in this sandbox, so I checked the one new type join by reading the code instead: `commandEach`'s `<T>(firmId, fn) => Promise<T>` fits `catchUpProspectsWon`'s `each` parameter (`prospect-won.ts:136`, `Promise<T | null>`; an extra parameter may be left off).
* Copy stopped and worktree removed. The working tree is unchanged apart from this section.

### Read and judged
* **Registrations moved (`features/case-reports.ts`, `features/case-tasks.ts`):**
  * `CaseReports` moved word for word.
  * `CaseTaskHostsStart` calls the same four registrations through the injected `CaseTaskHosts`. The four methods are public (`case-tasks-host.ts:29,48,57,71`), and both classes are providers of the same feature.
  * `check_csr1_reports.ts` imports `CaseReports` from its new home.
  * Runtime behaviour is the same. The only effect is that the PROVEN files no longer hold a start-up entry.
* **Waiting list (`live.ts:89-104`, `client-link.bypass.ts`):**
  * The list runs on a declared use with `audit: "per-firm"`, `outside: true` and `routes: []`.
  * `touchEachFirm` runs inside the use. Failed firms are filtered out by the lowercased id, which matches `firmScope`'s lowercasing (`firm-scope.ts:19`).
  * Jobs are queued outside the bypass and outside any firm. The test asserts this through `currentBypass()` and `currentFirm()`.
  * After queueing, the run throws, and the poll logs the error.
  * `waiting.all` keeps the old `!waiting.length` meaning for the validation call.
  * The 10-minute wait has no user-facing cost: new clients are linked when they are opened, and only restores or the backfill leave a client waiting. I agree with round 1 on this.
* **Command (`prospect-won.ts:117-127`, `:248-253`):**
  * `asBypass(CATCH_UP_USE)` is allowed with no scope (the use is `outside` on the frozen list).
  * `commandEach` writes each firm's line once, then runs `withFirm`. A firm whose line fails keeps its rejected promise, so all of that firm's prospects fail. That matches the poll's `touchedEach`.
  * The in-process lines at `check_csw3_firm_scope.ts:182-195` close round 2's R2-1 at its root cause. They count exactly one catch-up line per firm through this process's own `onBypassAudit` recorder, so the copy's API poll cannot satisfy them. They also assert that `foStub` saw `ranAs === firmId` for all three prospects.
  * R2-2 (`CATCH_UP_USE` in one place) and R2-3 (indentation) are fixed.
* **Census (`check_csw3_firm_scope.ts:819-857`):** ALLOW 19, PROVEN 43, SETS_FIRM 7, and no file is on two lists. NO_ENTRY now also matches a command-line main block. Its fail line checks that both main-block shapes are caught and that runtime.ts itself does not match, so the regex cannot pass by matching everything.
* **Walls fixture (`csw3-part4-access-walls.sql`):** the same policy shape as the earlier part 4 fixture. The setup line asserts both tables are forced and that each reads nothing as `xr_app` with no firm set.
* **Pass lines and their fail partners:** the pass lines compare against the owner's own counts of walled rows and require more than zero. The fail lines check that firm B's rows never appear for firm A (reports, badge, task hosts, My Tasks, link job).

### Findings
F1. **Nit. Stale comment (bug class: doc drift).** `api/src/case-clients/prospect-won.ts:134-135` still says the `each` default is used when "a suite or the tool runs it as is". The tool now passes `commandEach(db)` (`:253`). **Fix:** "a suite runs it as is; the command passes commandEach".

F2. **Nit. Redundant dynamic import (bug class: two ways to load one module).** `prospect-won.ts:252` loads `asBypass` with `await import("../platform/firm-scope.ts")`, but `:19` already imports that module statically for `touchFirms`/`withFirm`. **Fix:** add `asBypass` to the static import at `:19` and drop `:252`.

### Questions (left-out work, P-582)
* Round 1's question on `live.ts:86` ("The outbox is walled") and round 2's question on the command's owner connection under CS-W4 still stand. I do not repeat them here.

Fresh reviewer: Approve d6b1027d5e5418dfcf00f4ece852557a6e2e79f9

Verdict: Approve d6b1027d5e5418dfcf00f4ece852557a6e2e79f9

## Merge of main, diff only (REVIEW.md §6), 077919ba70cd608f2e1da73bbd179810349858af
Approve, 0 Important. Checked: ALLOW is main's 15 minus the six (9), PROVEN 47+4 (51), SETS_FIRM 7+2 (9), census label
and counts match, no file on two lists; the extended NO_ENTRY hits none of the 12 PROVEN files of money, documents and
clients and access; main() order money → documents → clientsAndAccess → background → journeyW1 → reset; nothing lost
against either parent. Nit: `tests/check_csw3_firm_scope.ts:17` ends a list item with "." where "," reads better (main's
wording, unchanged). Results: exit 0, 141/141, twice on fresh isolated copies.

Verdict: Approve 077919ba70cd608f2e1da73bbd179810349858af
