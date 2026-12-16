# Review: PR #6520 (QA-1078, runtime lane), round 1

Head reviewed: `ef445c026a03ea63bea8bc59a5adf6efc8055353` (branch `claude/jolly-brahmagupta-p9ney9`), full diff `origin/main...HEAD`.
Reviewer: independent (did not build it). Rules: root `REVIEW.md` (LR-130, LR-135). This is not a new screen, so the screen
checklist and the journey test do not apply. **Journey score: not scored.** The caller ruled out isolated copies and
browsers for this check.

**1 Important, 1 Nit, 1 Pre-existing**

Risky PR (REVIEW.md §5): it touches sign-in files (`refresh.ts`, `cognito-passkey.ts`), though only their log lines change.
Each Important must be fixed, or resolved with a one-line reason, before Approve.

## What I checked
* The cause chain in the PR body against `web/src/components/workspace.tsx`. I agree with it. While the shown owner is
  "local", the save effect (`workspace.tsx:138-142`) writes the "local" list, and that list keeps non-staff paths (`/cases`
  is not in `STAFF`, line 50). It also keeps the `active` id. On the next full load, `load()` takes `act` from that list
  (line 111) and moves it to the typed `/account`. Then the "was local → person" join (lines 264-276) filtered by address
  only, so the person's kept copy of that id (still `/cases`) joined too. The result was two `TabHost`s with one key
  (line 302).
* Does the fix change PF-31 (the workspace tabs) or Lead 13 (a typed address moves the shown tab)? No. The shown tab keeps
  its id and takes the typed address; the person's older copy of that same tab is dropped. That is the move Lead 13 asks
  for. The `same` branch (line 108) and the `act` branch (line 111) are unchanged. They work on one list, and `onceEach`
  now removes repeated ids from it.
* Other places that could still make a repeated id:
  * The other owner-change branch, `load()` at line 285: it reads one list, now with each id once. Safe.
  * `open` and `startAlone`: they use `newId()`.
  * `move`, `leave` and `close`: they keep or drop existing ids.
  * The save effect: it writes the current `tabs`, so it cannot add a repeated id once the join stops making one.
  * The join itself: it now refuses any repeated id, not only the active one.
  * I found no remaining path to two tabs with one id.
* Log lines (AGENTS.md: no values). Every reason in `refresh.ts:158-191` is a fixed phrase. `kind` comes from the sealed
  and validated cookie: `via` is `local` or `cognito` (line 145), so no free text goes into it. The guard's code is cut to
  `[A-Z_]` and 40 characters. In `cognito-passkey.ts:274`, `nameOf` cuts the error name to `[A-Za-z0-9_]` and 60
  characters. The walk prints the refresh status and a code cut the same way, and it never reads a 200 response body. No
  names, emails or tokens appear in the new checks; they use `example.com` and made-up keys.
* Staging walk (`check_r15_staging_walk.ts`): `stop()` fails the run only between the passkey sign-in and the end of step
  6. Both the success path and the `finally` set `inPasskey` back to false. A clean-up in the second context (`how` not
  empty) still only warns. The exit code is right (`hard ||` gate).
* Static checks I ran myself:
  * `npx tsc --noEmit -p web`: exit 0.
  * `npx eslint web/src/components/workspace.tsx`: exit 0.
  * `tsx tests/check_qa1078_passkey_refresh.ts --cognito fake`: 2/2 passed.
  * The same check with `--cognito username`: 1/2 passed, exit 1. This is expected (see Nit 2).
  * `npx tsc --noEmit -p api` ran out of memory here (node abort). This is not a finding; CI covers it.
* I did not re-run the browser evidence (8/8 after, 4/8 before, mutation 5/8, PF-31 76/76). The browser check does test
  the reported path: `/cases`, then a typed `/account`, with every saved list holding each id once.

## Findings

### 1. Important: on a repeated id, the join keeps the stale "local" copy of a background tab, not the person's newer one
**Where:** `prototype/studio/web/src/components/workspace.tsx:274`.
**Bug class:** stale copy wins.
**Fix type:** this fixes the symptom (the repeated React key) at the join, but for background tabs it picks the wrong
copy.

The "local" list is written only while the shown owner is "local", so it holds the tabs as they were at the last full
load. The person's list is kept up to date after that. Here is a background tab that moved after the last load:
1. Tab B is in the "app" area but is not a staff page (a Studio page), and it was at `/x` at the last full load.
2. In-app navigation then moves tab B to `/y`.
3. The person reloads, or types an address.
4. `load()` rebuilds B at `/x` from the "local" list.
5. The person's kept B at `/y` is now refused by `!ids.has(t.id)`.

So the tab silently comes back at its older address, and the next save writes that older address into the person's list.
Before this PR the same case gave two B tabs (the bug class this row fixes). After it, there is one B tab at the wrong
address. The new browser check does not cover this, because it uses only one tab.

**Fix:** only the shown tab, the one `load()` just placed at the typed address, should beat the kept copy. For any other
repeated id, take the person's kept copy (path and title, with `nav` bumped). Those tabs are not mounted after a load
(`mounted` is `new Set([active])`). For example: build `kept = keptTabsOf(owner)`, and map
`now.current.tabs` with `t.id !== now.current.active && !mounted-by-user ? kept.find(k => k.id === t.id) ?? t : t`. Join
the rest as now.

**Test:** add one case to `check_qa1078_typed_address_tabs_browser.ts`:
1. Open two tabs.
2. Move the background tab to a second address.
3. Reload.
4. Check that the background tab keeps its last address, and that each id appears once.

### 2. Nit: the header of `check_qa1078_passkey_refresh.ts` still reads as an open question
**Where:** `prototype/studio/tests/check_qa1078_passkey_refresh.ts:14`.
**Bug class:** stale comment.

The header says "Which answer staging gives is CloudTrail's (the question on #6520); the fix is chosen from it". The PR
body says CloudTrail ruled that cause out, and `--cognito username` fails by design (1/2, exit 1). A later reader would
take that failure for a regression.

**Fix:** state in the header that the `username` mode is expected to fail. It records the AWS secret-hash rule for a cause
that CloudTrail ruled out on 12 Dec.

### 3. Pre-existing: the "local" list stands in for the person's list on a full load (stale active tab; closed tabs come back)
**Where:** `prototype/studio/web/src/components/workspace.tsx:101-111` and `:264-276`.
**Bug class:** stale snapshot read as current state.

`keptActive` comes from the "local" list, which is the active tab as it was at the last full load. If the person switched
tabs after that, a typed address moves the wrong tab, not the one shown before the reload (Lead 13). Also, a tab the
person closed after the last load comes back from the "local" list, because it is not in their list but it still joins
the page. The diff did not cause either. Both have the same root cause as finding 1: the page waits for the session
before it knows whose list to read. The root-cause fix is to rebuild from the person's list once the session scope is
known, and to use the "local" list only for the signed-out areas. That belongs to a later row.

## Questions (left-out work, P-582)
* `.github/workflows/staging-walk.yml:102` and `:138` still call the walk "report only". With this PR, a stop during the
  passkey session makes it exit 1, as Lead 4 asked on #6509. That file is a pipeline file (the founder merges it), so the
  label update needs its own row.
* Running the `SetUserMFAPreference` refusals as a separate row, as the PR body suggests: the Lead's call.
* The Done-when staging proof (`tests/qa/check_qa1078_staging_passkey_session.sh` on the next walk after deploy) can only
  run after merge. The Lead should confirm the run link is added.

## Verdict
Open Important: 1 (finding 1). On a risky-path PR it must be fixed, or resolved with a one-line reason, before Approve.

Verdict: Request changes ef445c026a
1. Important, `prototype/studio/web/src/components/workspace.tsx:274`: on a repeated id, take the person's kept copy for
   every tab except the shown one (the one `load()` placed at the typed address). Add a browser case where a background
   tab moves and then the page reloads.
2. Nit, `prototype/studio/tests/check_qa1078_passkey_refresh.ts:14`: say that `--cognito username` is expected to fail,
   because CloudTrail ruled that cause out.
3. Pre-existing, `prototype/studio/web/src/components/workspace.tsx:101-111` and `:264-276`: a full load trusts the stale
   "local" list for the active tab and for closed tabs. This goes to a later row; it is not fixed in this PR.

---

# r2: diff only, `ef445c026a..ee33cd2df7` (REVIEW.md §6 round 2)

Head reviewed: `ee33cd2df7617839c6cd1ffb1e3927bb1a20286d`. I read only the diff. I raise nothing outside it.

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; round 1's Pre-existing 3 is unchanged and goes to a later row)

## Round-1 findings
1. **Important 1 (stale copy wins): fixed. This fixes the root cause of that finding.** See
   `web/src/components/workspace.tsx:270-284`.
   * The shown tab (`on`) keeps the address `load()` gave it.
   * Every other tab whose id is in the person's list takes the person's copy (path and title, `nav + 1`). It does not
     when that address is already held by another shown tab, so no item ends up in two tabs.
   * The join then filters by address and id over the updated tabs.
   * Can it make a repeated item? The person's own list holds each item once. The guard checks each new path against the
     other tabs' original paths. So two updated tabs cannot meet on one item, and an updated tab cannot meet an
     unchanged one. In the worst case a tab stays at its older address, which is safe.
   * Ids: the update keeps ids as they are, and the join still refuses a shown id. So there is still no second `TabHost`
     with the same key.
   * Unmounted tabs (`mounted` is `new Set([active])` after a load) change off screen. If a person opened one before the
     session came back, `nav + 1` simply moves it, as a Back would.
   * The `setWs` condition now also fires when only paths changed. That is right.
   * The new browser case kills the round-1 rule as a mutant (8/9, `bAt ["/account/licence"]`). I took this from the
     builder's evidence; I did not re-run it, as you asked.
2. **Nit 2 (stale comment): fixed.** `tests/check_qa1078_passkey_refresh.ts:13-14` now says `--cognito username` is
   expected to fail, and that `fake` must pass.
3. **Pre-existing 3, and the "report only" label in `staging-walk.yml`:** suggested as their own rows. Accepted; they are
   not this PR's work.

## New in this diff
4. **Nit: the new browser case plants addresses the "local" list can never hold.**
   * Where: `tests/check_qa1078_typed_address_tabs_browser.ts:120-124`.
   * Bug class: test setup not reachable in real use.
   * The case writes `/account` and `/account/licence` into `xr.workspace.v1:local`. The save effect never puts a staff
     page there (`workspace.tsx:140`, the `STAFF` filter). So the planted "local" list is not a state the app can make.
   * The rule under test is the same for any address, and the mutant is still killed, so this does not block.
   * Fix (optional): plant a Studio address that is not a staff page for tab B's old address. That mirrors a real
     background tab.

## Checks this round
* I linted the new `workspace.tsx` through stdin (`npx eslint --stdin`): 7 errors. The round-1 file gives the same 7 in the
  same mode, all on lines this diff did not touch, so stdin picks up another config. The diff adds no lint finding. On the
  real file the builder reports exit 0 for eslint, and I got exit 0 for it in round 1.
* No personal names, secrets or values in the diff.
* PR body: the round-1 evidence is updated (9/9 on runtime_qa1078e, mutant 8/9, PF-31 76/76, QA-1075 11/11).

Risky PR (§5): round 1's one Important is fixed. Nothing is left open.

Verdict: Approve ee33cd2df7
1. Round-1 Important 1 (`web/src/components/workspace.tsx:270-284`): fixed. Only the shown tab beats its kept copy; other
   tabs with a kept id take the person's copy.
2. Round-1 Nit 2 (`tests/check_qa1078_passkey_refresh.ts:13-14`): fixed.
3. Round-1 Pre-existing 3 and the `staging-walk.yml` label: left for their own rows (Lead to add).
4. Nit, new (`tests/check_qa1078_typed_address_tabs_browser.ts:120-124`): the case plants staff addresses in the "local"
   list, which the app never writes there. Optional: use a Studio address. Does not block.

---

# r3: diff only, `545e0ef449..43b2d427fe` (a push after Approve, REVIEW.md §6, P-293)

Head reviewed: `43b2d427fe`. I read only the diff (`refresh.ts`, plus one Checks line in the PR body). I raise nothing
outside it.

**This is a third round.** The rounds so far: r1 (Request changes, `ef445c026a`), then r2 (Approve, `ee33cd2df7`), then a
re-confirm on a records-only head (`8b02b34731`). A push after Approve counts as a round, and two rounds are used.
REVIEW.md §6 says a third round needs the tech lead's `Lead allows round 3:` line on #6520. I found no such line in the
PR body file, and I could not read the PR's comments here (`gh` was refused). So the verdict below stands only if that
line exists. If it does not, the Lead should have a fresh reviewer post `Fresh reviewer: <verdict> 43b2d427fe`, and this
section is input to that reviewer.

**0 Important, 0 Nit, 0 Pre-existing**

## What changed, and what I checked
* Why it changed: CI `fast` failed `check_pf23m_log_calls.ts` (PF-23m: no log line interpolates a `why` text). The
  reasons are now keys of a fixed table, `ENDS` (`refresh.ts:81-95`). `again(end, code = "")` prints `ENDS[end]`, then an
  optional `: <code>`, then the session kind (`refresh.ts:177`).
* Every call site maps to the same phrase as before. I compared all 12 call sites line by line:
  * `emptyCookie` and `noCookie`
  * `idle`
  * `inactive`
  * `ended`
  * `noPasskeys` and `notCognito`
  * `providerRefused`
  * `unverified`
  * `otherPerson`
  * `otherSignIn`
  * `guardRefused`
  * Each phrase in `ENDS` matches the old literal word for word, and no call site is left using free text.
* One tiny difference: for `guardRefused`, if a string code cuts down to "" (no A-Z or _ in it), the old line ended in
  `token: ` and the new line drops the `: `. This is cosmetic, log only, so it is not a finding.
* The guard code is still cut to `[A-Z_]` and 40 characters, or `no code`. No value goes into the line. `kind` is
  unchanged, and it comes from the validated `via` (`local` or `cognito`).
* Status codes and behaviour are unchanged:
  * `again` still clears the cookie and answers 401 "Sign in again" with code `SIGN_IN_AGAIN`.
  * `busy()` (503) and the `REFRESH_COOKIE_DUPLICATE` and `missingHeader` branches are untouched.
  * Every condition and its order are the same.
* Types: `end` is `keyof typeof ENDS`, so a mistyped reason does not compile.
* Not re-run by me (as asked): `check_pf4br_refresh.ts` and `check_pf4bp_passkey_manage.ts` need the database, and CI's
  suites run them on this head. Neither tests the log wording beyond "fixed phrases", and the 401, 503 and cookie
  behaviour they test is unchanged in this diff.

Risky PR (§5, sign-in path): no Important is open.

Verdict: Approve 43b2d427fe
(This holds only with the tech lead's `Lead allows round 3:` line on #6520, REVIEW.md §6. Without it, use a fresh
reviewer's `Fresh reviewer:` line.)
1. No new findings. All 12 reasons map to the same phrases as before. Status codes, cookie clearing and branch order are
   unchanged (`refresh.ts:81-95`, `:177-209`).

---

# Fresh reviewer (r4): the whole head `4327cf7a29` (REVIEW.md §6, P-293)

A new reviewer with no earlier round on #6520. I read the whole diff against the merge base and formed my view before I
read r1 to r3. Rules: root `REVIEW.md` §3 to §6. This is a risky PR (sign-in path, §5). This is not a screen, so the
screen-review steps do not apply. The journey test did not run: the brief forbids browsers and isolated copies, and the
database is down in this container. So there is **no journey score**.

**0 Important, 3 Nit, 0 Pre-existing** (round 1's Pre-existing 3 still stands; I do not raise it again)

## What I checked
* **1. `joinKept` and `onceEach` (`web/src/components/workspace.tsx:89-90, 124-143, 289-290`).** This fixes the root
  cause of the walk's failure: two tabs had the same id. It does not just hide the symptom.
  * The shown tab keeps the typed address, and its kept copy never joins. This matches Lead 13's rule.
  * Any other tab whose id is in the kept list takes the person's copy, unless the shown tab already holds that address.
  * Addresses are settled in a fixed order: the shown tab first, then the kept copies, then the rest. No id and no
    address (`itemOf`) appears twice, and `joining` skips the ids already in use.
  * I probed it with my own cases:
    * a dropped tab;
    * a tab moving into another tab's old address;
    * the same address with a query string or a trailing slash;
    * an active id that is not in the list.
    Every result matched the header comment.
  * PF-31 (workspace tabs) "the same record never opens twice" holds. `onceEach` in `load()` and in `keptTabsOf` keeps
    the first copy of a repeated id.
  * One condition is not stated: the "dropped tabs are safe because they are not mounted" argument. See Nit 1.
* **2. Logs (`refresh.ts:81-96, 172-210`; `cognito-passkey.ts:272-276`).**
  * Every log line uses only fixed phrases: the `ENDS` keys, a guard code cut to `[A-Z_]{0,40}`, and a kind built from
    the validated `via`. The Cognito error is logged by `nameOf` (only `[A-Za-z0-9_]`). It never logs a token, an email
    or a username.
  * `call()` throws `Said` without a log line, so the new line does not repeat one.
  * Behaviour is unchanged. The one split condition (other person / other sign-in time) still answers through `again`
    both ways.
  * `restore()` asks for a refresh only when the mark is set, so the `noCookie` line does not fire on every signed-out
    load.
  * `check_pf23m_log_calls.ts` (PF-23m: no log line interpolates a value): 15 passed, 0 failed (run here).
* **3. The walk (`tests/check_r15_staging_walk.ts`).**
  * Step 4b (reload) records only the refresh's status and code. It never reads a 200 body.
  * `stop()` fails the run only from the passkey sign-in until step 6's own Remove. `finally` turns that mode off
    before clean-up.
  * A step that stops on an error prints the page state and takes a screenshot. A stop the walk calls itself already
    prints its own reason.
  * Copilot asked that step 5's two warnings also fail the run. I accept the builder's decline for "no case to open":
    that is a data state of the smoke firm, and failing on it would fail every run. The "case read refused" warning is
    mostly QA-1075's own check, which reports through its own gate. One part of it is the passkey session ending ("Sign
    in first"), which Lead 4 asked to fail. That is Nit 3; it does not block, because the branch cannot run on staging
    today (the firm has no cases).
* **4. The new checks.**
  * `check_qa1078_join_kept.ts`: 8/8 here, exit 0. Its typed-address case fails under main's rule (main's address-only
    filter lets the kept copy join, so the result is not null). I reasoned this and agree with the builder's "2 of 8".
  * `check_qa1078_passkey_refresh.ts` (default `fake`): 2 passed, 0 failed. It covers the adapter path only and does
    not test the new lines. It is labelled that way.
  * `check_qa1078_typed_address_tabs_browser.ts`: read only, not run (no database). The swapped-tabs case has not run
    anywhere. The PR body says so. `select-suites.mjs` runs a changed `check_*` file by itself, so pr-suites runs it.
  * The fixture change is additive: `username` is optional, and the finish handler also accepts it.
* eslint on the 8 touched files: exit 0. `tsc --noEmit -p web`: exit 0.
* No personal names, secrets or values in the diff.

## Findings
1. **Nit, `web/src/components/workspace.tsx:131` (and `:136-142`).**
   * Bug class: unchecked assumption in a comment.
   * The comment says "None but the shown tab is mounted yet". That holds on a full load when the refresh answers
     before the person switches tabs. It does not hold on Lead 22's in-page sign-in card, which runs the same branch
     (`:280-290`) on a page already in use. There, a mounted background tab can be moved to its kept address or dropped,
     and PF-31's "asks before it closes" prompt does not show.
   * Main was already broken here: it gave two tabs the same id. So this is not a regression, and it does not block.
   * Fix: pass the `mounted` set (through a ref) and let a mounted tab keep the page's copy, as the shown tab does. Add
     a join_kept case for a dropped tab. At minimum, qualify the comment.
2. **Nit, `tests/fixtures/pf4bp-passkey/fake-cognito-passkey.ts:190`.**
   * Bug class: misplaced doc comment.
   * `poolUsername` was inserted between `signOut`'s JSDoc ("AdminUserGlobalSignOut's effect…") and `signOut`. That
     JSDoc now sits above `poolUsername`.
   * Fix: move line 190 down to sit directly above `signOut`.
3. **Nit, `tests/check_r15_staging_walk.ts:249`.**
   * Bug class: gate narrower than the rule.
   * In the passkey session, a case page that says "Sign in first" means the session stopped. Lead 4 asked that this
     fail the run. Today it only warns.
   * Fix: call `stop()` when `refused` is non-zero, and leave the plain 403 and no-case warnings as `warn()` (QA-1075's
     own gate).

## Questions (left-out work, P-582)
* Round 1's questions still stand:
  * the "report only" label in `staging-walk.yml`;
  * the `SetUserMFAPreference` row;
  * the staging run link for Done-when.

Risky PR (§5, sign-in path): no Important is open. The three Nits do not block.


Note: at about 05:53 UTC, while I was reviewing, uncommitted changes appeared in this clone. I did not make them.
They are in `workspace.tsx` and `check_qa1078_join_kept.ts`, plus a new `workspace-tabs.ts`, which moves `joinKept`
out of `workspace.tsx`. This verdict covers only the committed head `4327cf7a29`. A push of those changes needs its own
diff-only review.

Fresh reviewer: Approve 4327cf7a29

---

# Fresh reviewer (r5, diff-only): `4327cf7a29..6723ba0e86` (REVIEW.md §6, P-293)

I read only this diff and raise nothing outside it. The uncommitted changes noted in r4 were the builder's work in
progress. They are now commits 06e6330c19 and 6723ba0e86.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

## The move (06e6330c19)
* `Tab`, `itemOf`, `TAB_CAP`, `onceEach` and `joinKept` now live in `web/src/components/workspace-tabs.ts`, which has no
  React. `workspace.tsx` imports them and re-exports `itemOf`, `joinKept`, `TAB_CAP` and `Tab` as before.
* `onceEach` was private before, and it is still not re-exported. This is a pure move: apart from the `held`
  parameter (below), the logic is the same line for line. It fixes the root cause of CI `types` TS6142: the api project
  typechecked a test that imported a `.tsx` file.

## r4 findings
1. **Nit 1 (mounted tabs): fixed, at the root.**
   * `joinKept` now takes `held`, the shown tab plus every mounted tab (`workspace-tabs.ts:22-31`). The call passes
     `new Set([...mountedNow.current, now.current.active])` (`workspace.tsx:267`).
   * `mountedNow` is a ref, and an effect updates it whenever `mounted` changes (`:125-126`). The staff-change listener
     runs later, outside render, so it reads the current set.
   * Held tabs keep their address, and their addresses are claimed first. So no kept copy and no other tab can take a
     mounted tab's address, and a held tab is never dropped. Only unmounted tabs move or go. The comment now says so.
   * Two new cases in `check_qa1078_join_kept.ts`:
     * a mounted B keeps `/platform/staff`, and a kept P at that address does not join (null);
     * an unmounted C is dropped when B's newer copy takes its address.
   * Under r4's rule (only the shown tab held), the mounted case moves B to `/home` and fails. So it is a real pass and
     fail.
2. **Nit 2 (fixture doc comment): fixed.** `fake-cognito-passkey.ts:194`: the comment is back above `signOut`.
3. **Nit 3 (walk "Sign in first"): fixed.** `check_r15_staging_walk.ts:249-251`: `(refused ? stop : warn)`.
   * `stop()` falls back to `warn()` outside the passkey session.
   * A refused read with no "Sign in first", or a page elsewhere, stays QA-1075's own warning.

## Also in this diff
* `web/src/components/MODULE.rows/QA-1078.md`: the card row for the new file. It is accurate.
* PR body: the "Card unchanged: api-platform" line and the updated join_kept counts (10 of 10). Both are accurate.

## Checks this round (head 6723ba0e86, clean tree)
* `npx tsx tests/check_qa1078_join_kept.ts`, with no tsconfig flag: 10 of 10 passed, exit 0.
* eslint on the 5 touched code files: exit 0.
* `tsc --noEmit -p web`: exit 0.
* I did not re-run `typecheck.mjs` or the module-cards check; I rely on the builder's report for those. No browser,
  copy or database was used.
* No personal names, secrets or values in the diff.

Risky PR (§5, sign-in path): no Important is open. r4's three Nits are fixed.

Fresh reviewer: Approve 6723ba0e86
