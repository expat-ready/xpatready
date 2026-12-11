# QA-1075-FIX: fresh review (PR #6440)

Head reviewed: `7a76fa6b8f4993570167b4e27a9f3c57445e393a` (branch `claude/qa1075-fix-1796969911`), round 1, full diff
against `origin/main` (3 files). Risky PR (permissions and sign-in, REVIEW.md section 5).

**0 Important, 2 Nit, 1 Pre-existing**

## What I checked

- **Cause and fix.** `restore()` (`web/src/modules/platform/session.ts:153-158`) runs when the module loads, before React
  renders. It sets `restoring = true` synchronously whenever the browser has the "signed in here" mark and no token in the
  tab. `SessionRestored` (`web/src/App.tsx:57-59`) wraps `/cases/*` and `/clients/*` (`App.tsx:49`) and renders nothing but
  the waiting line while `restoring` is true. So no case or client query is mounted, and none fires, until the refresh has
  answered and `staffToken()` is set. `api()` (`web/src/lib/api.ts:50-51`) then adds `x-staff-session` to every
  `/runtime/*` call. This fixes the **root cause**: the first calls ran before the restore. It is not a retry over the
  symptom. It uses the same flag the platform frame uses (`frame.tsx:117,146`).
- **Can it hang or loop?** It does not loop. `restore()` clears `restoring` in `.finally` on every outcome: token, 401,
  other status, or network error (`session.ts:157`). The `failedAt` short-cut resolves at once. Only a refresh `fetch` that
  never settles could hold the page, and the frame already has that limit (see Pre-existing 1).
- **Never signed in here** (no mark): `restore()` returns early, `restoring` stays false, the pages render at once and
  behave as before. The check shows this (`waited:false`, 17 calls with no session).
- **Client link** (`/link`), `/inbox`, `/sign-in`, module routes and the Shell are not wrapped, so they are unchanged.
  `/clients/*` is staff-side (the `ClientsApp` reads go through `staffApi` `/runtime/clients/*`), so wrapping it is right.
- **j_3 / j_5:** I did not re-run them. j_5 never signs in on the sign-in page, so it has no mark and no restore: the code
  path is unchanged. j_3's signed-in case pages now wait for the restore and then render as before. I rely on the
  builder's results in the PR body (39/0 and 41/41).
- **The test's "carries the session" rule** (`tests/check_qa1075_case_session_restore_browser.ts:82`): calls that carry
  `x-actor` (every `api()` call) count only with `x-staff-session`. Calls with no `x-actor` (`staffApi`) count with
  `Authorization: Bearer`. I think this is right. Those `/runtime/*` routes (at-risk, milestones, notes, decisions,
  timeline, clients, document reads) declare permission keys. `CaseFirmDoor` returns before `passDoor` for them
  (`api/src/features/case-firm-door.ts:215-216`), and PF-4's guard reads the Bearer. `staffSessionRequired` never sees them.
  No `api()` call can pass on a Bearer alone, because `x-actor` is always present on those calls.
- **Tokens and secrets:** the check prints cookie names, not values. It never prints the owner token, the TOTP secret or
  the code. The only email is `qa1075-<run>@example.com`. No personal names in the three files.
- **Flakiness:** holding the refresh for 1.5 s (`:95-99`) makes the race show on every run. The wait for the waiting line
  is armed before navigation (`:88`). The waits for networkidle and for the line to go are bounded. I see no flake risk
  beyond ordinary browser-test timing.

## What I ran (isolated copy `rev1075` on :4577, `PLATFORM_IDENTITY=local`)

| Run | Result |
|---|---|
| `tests/check_qa1075_case_session_restore_browser.ts 4577 xr_studio_rev1075` at head | **9/9 passed** (22 case calls per load, none without the session; list 23) |
| The same check with `origin/main`'s `App.tsx` (web rebuilt on restart) | **4/9**. Typed address, reload, new tab and case list FAIL: `/questionnaire`, `/firm`, `/reviews`, `/prepare`, `/stages`, `/release-update`, … sent with no session. The refused-refresh case FAILs (no wait) |

After that I restored `App.tsx` with `git checkout HEAD --`. The worktree is clean at the head.

## Findings

1. **Nit: remount on a sign-in in another tab** (bug class: unwanted remount). `App.tsx:57-59` together with
   `session.ts:164`: when a tab with no session (local copy, simulated person) has a case page open and someone signs in in
   another tab, the `storage` listener calls `restore()` again. `SessionRestored` then unmounts `RuntimeApp`/`ClientsApp`
   and mounts it again, so a half-typed field is lost. The frame cannot do this, because its children exist only when a
   token exists. Fix, if wanted: wait only for the first restore. For example, a ref in `SessionRestored` that is set once
   the children have rendered keeps them mounted afterwards. Safe to leave: the remount does make the page re-read with the
   new session.
2. **Nit: one assertion proves nothing** (bug class: test proves nothing). Check `:144-145` ("not a sign-in refusal") also
   passes on main, because the local copy's door does not need the session. Lines 132-143 carry the real proof, and the
   header comment says so. Either drop the "Sign in first" part or say in the PASS text that staging check 7 proves it.
3. **Pre-existing: no timeout on the restore** (bug class: unbounded wait). `session.ts:131` `fetch` has no timeout. A
   refresh that never answers keeps "Checking who is signed in…" on screen until the browser gives up. The platform frame
   already had this, and this PR only extends it to the case pages. Log it for a later row (for example an
   `AbortSignal.timeout` on the refresh). Not for this PR.

## Questions (left-out work, P-582)

- None in scope. Staging check 7 (#6433) still needs to PASS after deploy, as the row's Done-when says. That can only be
  proved after merge.

## Journey test

The caller limited this review to this one file, so I did not run a journey-test session and give no journey score here.

Fresh reviewer: Approve 7a76fa6b8f4993570167b4e27a9f3c57445e393a

Verdict: Approve
