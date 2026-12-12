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
