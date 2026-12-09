# Review: PIPE-247d (branch claude/runtime-pipe247d)

Fresh, independent reviewer (no earlier round on this PR). Head reviewed: `bb1b2e2a0d4c33b26463f2457448c3d9a27425db`
against base `origin/main` 61972a74c (`git diff 61972a74c bb1b2e2a0d`, 10 files). Rules: root `REVIEW.md`. This PR is
**risky** (§5: CI workflows and merge rules).

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran (at this head, no network, no isolated copy, port 4731 not touched)
| Command | Result |
|---|---|
| `bash product/tools/check-stamp-recheck.sh` | 21 passed, 0 failed |
| `python3 -I product/screens/B119/check-queue-rules.py` | 149 passed, 0 failed |
| `bash product/tools/check-mergify-scopes.sh` | PASS, 341 checks (queue rules 149/149) |
| `bash product/tools/check-full-suites-when.sh` | 24 passed, 0 failed |
| `bash product/tools/check-pr-migration-stamp.sh` | 11 passed, 0 failed |

As instructed, I did not run the bell check. Its 20-run evidence is the builder's job (see Questions).

## Verified

**(1) migration-stamp-recheck.yml**
* **Does a re-run really use today's main?** Yes. A re-run of a `pull_request` run replays the old event and the old
  merge SHA. The stamp step does not depend on that. `pr-migration-stamp.sh` fetches
  `+refs/heads/main:refs/remotes/origin/main` and the head itself (unshallowing), then checks `origin/main...head`.
  `HEAD_SHA` comes from the event's `pull_request.head.sha`. The workflow re-runs only the run found by
  `runs?head_sha=<current head>`, so that SHA is still the PR's head. pr-rules is a required check in all five queues,
  so a red re-run blocks queueing.
* **Does it flag the same PRs pr-rules would refuse?** It flags at least those. `stamp-recheck.py` uses `old <= top`,
  the same test as `migration-slots.py:266` (`s.group(1) <= floor`). Main's newest from `ls|sort|tail` is never below
  migration-slots' `newest`, because migration-slots also drops stamps more than two days ahead. So the re-check can
  over-flag (harmless: the re-run passes again) but never under-flags, except in the in-progress case (Nit 1). A folder
  with no stamp is flagged as `0…0`.
* **Shell.** `set -euo pipefail` is correct here:
  * A failed `gh api` aborts with the job red, so it fails closed.
  * An empty `grep` in `newest=` also aborts, so it fails closed.
  * `a && b || c` around the POST does not trip `-e`.
  * `.workflow_runs[0]` on no runs gives `null null`, which is handled.
  * jq `env.R` works because R is a job-level env.
  * `or` binds looser than `!=`, so the draft/base/fork test means what it says.
  * `--slurpfile` on an empty file gives `[]`.
  * The page loops stop on a short page, with caps of 10×100 PRs and 30×100 files (GitHub's 3000-file cap).
  * `prs.json` stays valid JSON, including when it is empty.
* **Security.** It triggers on `push` to main (path-filtered) plus `workflow_dispatch` only. It checks out main's SHA
  with depth 1 and runs main's own `stamp-recheck.py`. No PR code is fetched or run. PRs are read through the API.
  Token: `contents: read`, `pull-requests: read`, `actions: write` (needed for the re-run). The checkout action is
  SHA-pinned. Mergify's merges push with its app token, so the push trigger fires.
* **Wrongly fails / never fires.** A PR already re-stamped gets a new head, which gets a new pr-rules run. A draft is
  skipped, and `ready_for_review` runs pr-rules anyway. A queued (not yet started) pr-rules run is correctly left
  alone. Only the in-progress case remains (Nit 1).

**(2) .mergify.yml**
* **Title regex.** `(^|[^A-Za-z0-9])R1\.[0-9]+([^0-9]|$)` (YAML double-quoted `\\.` → `\.`).
  * Matches: `R1.5`, `(R1.52)`, `R1.52 —`.
  * Does not match: `R10.2`, `XR1.3`, a bare `R1`.
* **Routing.** Product refuses the title at the top level. product-alone takes `or(risky, and(title, product-file
  pattern))`. The second branch is byte-identical to product's own product-file clause, so pipeline, records and
  verdicts PRs titled R1 keep their queues. verdicts still comes first.
* **Other routes are unchanged.** Nothing else moved: the risky string is unchanged, only nested. product-alone's
  other conditions are unchanged. No other queue changed.
* **The three pattern readers still find the right pattern.** They now select the one `files~=^ai-workers/` string,
  at any depth:
  * `full-suites-when.py`
  * `check-mergify-scopes.sh`
  * `check-queue-rules.py`

  `full-suites-when.py` also still reads an old flat config at a base rev. Neither product-alone's R1 product-file
  clause (`files~=^(?!(`) nor the xfa `-files` clause is picked up by mistake. `check-queue-rules.py` models nested
  `and`/`or` and Python `re.search` the way Mergify does. Its new cases and mutations cover these:
  * dropping the product `-title` line
  * dropping the R1 product-file branch
  * a title-pattern drift
* `walk`-based lint keeps the "no label in queue_conditions" check at depth.

**(3) bell.tsx: root cause verified.** This fixes the root cause, not a symptom.
* `query.js:183-193` (5.101.1, the installed version) does what the builder says. An in-flight fetch is cancelled on
  refetch only when `state.data !== undefined && cancelRefetch`. Otherwise `continueRetry()` returns the in-flight
  promise.
* In `all-page.tsx:28` the Unread key is new, so it has no data. Its list shows `placeholderData: prev`. So
  `invalidateQueries` after a mark joined the read that left before the POST, and the marked row stayed unread. This
  was a real product race.
* `useRefreshAfterMark` (`bell.tsx:31`) now cancels both key prefixes and then invalidates.
  * `cancelQueries` defaults to `revert: true`. For a query with no data, `query.js:268-272` restores the pre-fetch
    state with `fetchStatus: "idle"` and does not dispatch `error`, so no "could not load" notice flashes.
  * The observer's placeholder stays shown until the re-read answers.

**Regressions checked, none found:**
* **The bell count and Home's Needs you mid-load.** They are cancelled and then refetched at once by the invalidate
  that follows (both are active when mounted). Inactive keys are reverted, invalidated and re-read on mount, as before.
* **Row `open` (`bell.tsx:73-79`).** It calls `void refresh()` before `navigate`. The cancel acts synchronously on
  queries in flight at that moment, which are reads made before the mark resolved, so dropping them is correct. Fetches
  started by the new page's mount come after the mark.
* **Mark all read.** It awaits the refresh as before.
* **Two quick marks.** The second cancels the first's re-read and re-reads again, so the final list is always read
  after the last write.
* **Error handling.** No caller uses `fetchQuery`/`ensureQueryData` on these keys (grep), so no caller sees a
  `CancelledError`.

**Test (`check_pf18ns_bell_browser.ts:294-318`): deterministic and fails loudly.**
* The first `unread=1` request is fetched from the server at once and then held until the mark's POST finishes (15 s
  cap). That makes the "read before the write, answered after it" order certain.
* All three facts go into one `ok()`, so none is swallowed:
  * the placeholder (`ul[aria-busy='true']`) was showing
  * the row left the list
  * a second Unread read happened (`held >= 2`)
* Both `.then(() => true, () => false)` waits feed that `ok()`.
* The builder's mutation (main's hook) gives `{"placeholder":true,"leftList":false,"held":1}`, which is the exact
  join described above.
* The `unroute` keeps the later steps unaffected.

## Findings

1. **Nit: race window (in-progress run skipped).** `.github/workflows/migration-stamp-recheck.yml:74` (also the claim
   in the header comment, line 8).
   * A pr-rules run that is `in_progress` is skipped as "reads main itself". That holds only if its stamp step has not
     yet run. If the step already fetched main before this push, the run finishes green on the old main, and nothing
     re-runs it.
   * The fallback is today's behaviour (the batch catches it), so this does not block.
   * Fix: wait for such runs to complete (bounded poll inside the 10-minute timeout), then re-run them. Or at least
     word the comment and log line as a known gap.
2. **Nit: hard-coded repo name (drifts from env).** `product/tools/stamp-recheck.py:21,31` hard-codes
   `REPO = "expat-ready/xpatready"`, while the workflow already filters forks with `env.R` (line 58).
   * After a rename or transfer, the script would silently skip every PR and the re-check would never fire. Its log
     would still say "no open PR carries a migration…".
   * Fix: pass the repo in (`--repo "$R"`) or drop the duplicate filter.
3. **Nit: test name claims more than it checks.** `prototype/studio/tests/check_pf18ns_bell_browser.ts:316`. The line
   says "the answer read before the mark is never shown", but it asserts only that the row eventually leaves the list
   and that a second read happened. A brief flash of the stale answer would still pass.
   * Fix: shorten the wording, or record whether the marked row was ever rendered as unread after the POST (for
     example a `MutationObserver` flag).

## Questions (left-out work and preconditions; not findings)
* **Done when, part 2 ("the bell check passes 20 runs in a row") is not yet evidenced.** At the time of this review the
  PR body's `## Checks` is still `CHECKS_PLACEHOLDER`. This Approve covers the code at this head. The merger (the
  founder, as pipeline paths are touched) should see 20/20 at this exact head in Checks before merging. If the loop
  shows any failure, the root-cause claim needs another look.
* **Whether `GITHUB_TOKEN` with `actions: write` may call `POST /actions/runs/{id}/rerun` is not checked here.** The
  builder already raised this and has a fallback. My understanding is that re-running a run via the API with
  `actions: write` is allowed (a re-run is not a new token-triggered event). The first main push with a migration will
  show it.
* **Journey test (`.claude/skills/journey-test`): not run.** This is a pipeline and runtime PR. The lead's brief
  forbade starting copies, and the builder's port 4731 is in use by the bell loop. Journey score: n/a.

## Verdict
No open Important on a risky PR. The three Nits may be left. **Verdict: Approve.**

Reviewer: Approve bb1b2e2a0d4c33b26463f2457448c3d9a27425db

## Round 2 (diff only, P-277)
Round 1 reviewed `bb1b2e2a0d4c33b26463f2457448c3d9a27425db`. This round reads only
`git diff bb1b2e2a0d feaccec228` (4 files, +21/−14). Head reviewed: `feaccec22826722ff635317c0ecc2c877d2ae351`.

**0 Important, 0 Nit (new), 0 Pre-existing.** Round 1 raised no Important. Each of its three Nits is answered in this
diff.

### Round 1's Nits
* **N1 (`migration-stamp-recheck.yml`, the in-progress pr-rules run): documented as a known gap (`yml:8-10`).** The
  header now says when such a run still fails by itself (its stamp step runs after this push), and when it ends green
  with the merge batch still refusing the stamp (no worse than before this workflow). That is an accepted answer for a
  Nit. The behaviour is unchanged.
* **N2 (`stamp-recheck.py`, the hard-coded repository): fixed.**
  * The constant is gone. `stale()` takes `repo`, and `main()` requires `--newest <folder> --repo <owner/name>`,
    checked against `[\w.-]+/[\w.-]+`. Anything else is a usage error, exit 2: the workflow fails and re-runs
    nothing.
  * The workflow passes `--repo "$R"` (`yml:70`, `R` = `github.repository`). That is the same value its jq fork filter
    reads, so the two filters can no longer drift.
  * The stub run of the workflow's own step still re-runs run 111, so the new argument is exercised end to end.
  * Two new cases cover it: a missing `--repo` is refused, and another `--repo` lists only that repository's PRs.
  * No other caller of `stamp-recheck.py` exists (grep).
  * `bash product/tools/check-stamp-recheck.sh` at this head: **23 passed, 0 failed**.
* **N3 (`check_pf18ns_bell_browser.ts:316`, the line claimed more than it checked): fixed.** The line now claims "removes
  the row, and the list is read again after the mark". That matches its assertion
  (`placeholder && leftList && held >= 2`). Only the wording changed; the assertion did not.

### Still open, as in round 1 (not a finding)
* **Done when, "the bell check passes 20 runs in a row".** A fresh 20-run loop is running at this head. Merge only once
  the PR body's Checks section shows 20/20 at `feaccec228`.
* **The `GITHUB_TOKEN` re-run permission.** It shows on the first main push with a migration.

**Verdict (round 2): Approve.** No open Important; nothing new in the diff.

Reviewer: Approve feaccec22826722ff635317c0ecc2c877d2ae351

## Round 3 (diff-only, 5308f8af8d): CI flaky-guard fix
Reads only `git show 5308f8af8d` (1 file, `prototype/studio/tests/check_pf18ns_bell_browser.ts`, +4/−4), against the
component code in `web/src/modules/platform/notifications/bell.tsx` and `all-page.tsx`. Tests-only change: no `/verify`
needed. `flaky-guard.sh $(git merge-base origin/main 5308f8af8d)..5308f8af8d` with an empty PR body prints "flaky guard:
no wait, retry or skip added to a test". The 20-run loop is the builder's evidence; it was not re-run here.

**0 Important, 2 Nit, 1 Pre-existing.**

### (1) The held Unread answer (`check_pf18ns_bell_browser.ts:299-307`)
* **Ordering holds in practice.** `waitForEvent` is registered on the handler's first line, before any `await`. Playwright's
  client calls the first matching route handler with no `await` before it. Protocol events reach Node in order. The mark
  POST is sent only after Node has seen `ul[aria-busy='true']` (line 311) and sent the key press, and the GET is already
  paused at the route by then. So the mark's `requestfinished` cannot be handled before the listener exists. The old
  `p3.on(...)` listener was also safe, and it leaked for the rest of the page. The new form does not leak.
* **On timeout** the handler fulfils with the pre-mark answer after 15 s (the same as the old `Promise.race`). With no mark
  at all, the row never leaves, `leftList` (20 s) is false, and the line is red. The comment on line 301 says this, and
  it is correct.
* **N1 (Nit, bug class "test proves nothing" on one path).** `await marked.then(() => true, () => false)` (line 304)
  throws its result away. If the mark ever finished *outside* the hold (for example the GET sent after the mark), the
  hold just runs 15 s and the line still passes, because 15 s < `leftList`'s 20 s. The race is then not proved, and
  nothing says so. The old code had the same blind spot, so this diff did not add it. Fix: keep the boolean
  (`const markedInHold = await marked.then(...)`), and add it to the assertion on line 317 and to its detail object.
* **N2 (Nit, bug class "unhandled rejection").** `marked` gets its handlers only after `await r.fetch()` (line 303). If
  the fetch ever took more than 15 s, the timeout rejection would be unhandled for a moment, and Node's default
  `--unhandled-rejections=throw` would end the process. That gives a loud red, not a hidden one, so it is a Nit. Fix:
  attach the handler where the promise is made: `const marked = p3.waitForEvent(...).then(() => true, () => false);`.

### (2) The focus wait (`:315`)
* **It cannot pass on stale focus.** Before the mark, focus is on row 1's Mark read button, which is inside
  `li[data-notification=ids3[0]]`, so this predicate *would* match it. But the wait runs only after `leftList` has seen
  that row leave the DOM, and when a focused element is removed, `activeElement` becomes `body`. After that, the only
  thing that puts focus inside a row is `useListFocus` (`bell.tsx:39-58`, via `onMarked` → `focus.row(id, n)`,
  `all-page.tsx:50`). It acts only once `settled` is true (`!q.isFetching && !q.isPlaceholderData`, `all-page.tsx:30`),
  so it chooses from the fresh list and focuses once (`want.current = null`).
* If `leftList` is false, the row and its focus may still be there, and the wait can pass at once. But then the line-317
  assertion is already red, so the wrong read changes nothing.
* **A failure is not swallowed.** The wait's result is dropped (`.then(() => true, () => false)`), but the next assertion
  (`afterOne === ids3[1]`, line 320) checks the exact row id. Focus on the `ul` fallback, on `body` or on the wrong row
  is still red, with the value shown. The wait is bounded by the focus *event* it waits for (polling `activeElement`),
  not by a fixed time.

### (3) Disguised fixed waits, or a swallowed red
None added. Both bounds (15 s, 5 s) end on an event, and each timeout path ends in an asserted red. The one exception
is N1, where a mark outside the hold does not fail the line. That gap predates this diff.

### (4) REVIEW.md rules for a tests-only change
* §1 (does the test still prove the claim?): yes. Without the fix, the builder reports the bell check failing twice (28/29
  and 27/29) with main's `bell.tsx`.
* §2: the flaky guard is a CI check, so it is not judged again here.
* The other rules (§5 risky paths, and the house rules on names, sources and immigration values) are not touched by a
  test-only edit.

### Pre-existing
* **P1 (Pre-existing, bug class "fixed wait").** `check_pf18ns_bell_browser.ts:324` and `:330` still end in
  `p3.waitForTimeout(300)` before reading focus (the failed-mark and Mark-all paths). They are unchanged from main (main
  lines 305 and 311), so the guard does not see them. The same `waitForFunction` on `activeElement` (the mark button,
  and `[data-notifications-empty]`) would replace them. Log for a later row; not for this PR.

**Verdict (round 3): Approve.** No open Important. N1 and N2 are safe to leave.

Reviewer: Approve 5308f8af8d32271e2955c7d231fd7d7827da8329
