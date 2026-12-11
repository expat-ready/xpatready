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

## Round 2

Head reviewed: `6f85adc08c5cba297594d85ea250cf1eae3228d4`. This round covers only the diff: `git diff 1a932e3e..6f85adc0`
(6 files). Earlier Approve: `7a76fa6b`. The PR is still risky (permissions and sign-in, REVIEW.md section 5).

**0 Important, 2 Nit, 0 Pre-existing**

### What changed and what I checked

- **The move.** `SessionRestored` moved from `App.tsx`'s routes to `web/src/runtime/session-restored.tsx:10-12`. It now sits
  inside `RuntimeApp`'s Frame (`runtime/cases.tsx:80,95`) and `ClientsApp`'s Frame (`runtime/clients.tsx:73,82`).
  `App.tsx:48` routes `/cases/*` straight to `<KnownPerson><RuntimeApp /></KnownPerson>` again. The flag and its timing
  are the same as in round 1: `restore()` sets `restoring` before the first render (`session.ts:153-158`). The children of
  the gate are still not mounted while it waits, so the fix still addresses the **root cause**.
- **Is anything inside the Frame but outside the gate sending a case call before the restore?** No.
  - `Frame` (`components/frame.tsx:94-148`), `WhereLine` and `WorkspaceStrip` make no API calls.
  - `PersonPicker` only reads the simulated person.
  - `CaseAreaNav` (`clients.tsx:54-65`) calls `useMe()`. That is `/platform/me`, not a `/runtime/*` call, and it runs
    with `enabled: !!token` (`session.ts:275`), so it does not fire before the token is there.
  - `RuntimeApp`'s two `useLayoutEffect`s now run before the restore, but they only call `setActor` and make no request.
  - The browser check confirms this: the check records every `/api/runtime/*` request from the moment of navigation,
    including any from the Frame. The result was 22/22/22 calls and none without the session.
- **The client (simulated client person) side of `RuntimeApp`.** It waits only when the browser has the "signed in here"
  mark and the tab has no token. That wait is about 1.5 s on the held refresh, and on every outcome it ends in
  `.finally`. After the wait, the client page's `api()` calls carry the staff session (`lib/api.ts:49-50`), so under IJ-1
  (the identity join) they run as the staff member. That was already true on main for every call made after the restore.
  It was also true for all calls with round 1's placement, which wrapped the whole of `RuntimeApp`. On main, a reload sent
  a mix (first calls as the client, later calls as staff). Now the calls are consistent. I see no harm. This diff does not
  change behaviour here compared with the round 1 approval.
- **NotACasePerson** (`cases.tsx:75,103-116`). It returns before `RuntimeApp`'s Frame and gate, so it is not gated. It
  renders its own Frame with `PersonPicker` only and makes no `/runtime/*` call, so the restore cannot affect it. Unchanged.
- **The "framed" check** (`tests/check_qa1075_case_session_restore_browser.ts:88-91`). It is armed before navigation,
  and its counts are taken while the waiting line is visible (the refresh is held for 1.5 s). It requires the waiting line
  inside a `<main>`. With round 1's placement (a bare `<p>` in place of the Frame) there is no `<main>`, so the check would
  fail. The check is sound for its purpose. See Nit 1 for one weak point.
- **CI points.** `check_bk3_frame.ts:69` regex matches `App.tsx:48` again: **156/156** here. The usage line
  (`:20`) is in run-suites' form `isolated.sh <name> <port> start KEY=V && tsx studio/tests/<file>`. Web `tsc` shows no
  errors in the changed files.
- **Round 1 findings.**
  - Nit 2 is fixed: the last assertion now only claims that the wait ends, and the comment says the request headers
    are the proof.
  - Nit 1 (remount on a sign-in in another tab) still applies, now in a narrower form: only the gate's children remount,
    and the Frame stays. It is still safe to leave, so it is not raised again.
  - Pre-existing 1 (no timeout on the refresh) is unchanged.

### What I ran (isolated copy `rev1075r2` on :4578, `PLATFORM_IDENTITY=local`; stopped afterwards, worktree clean)

| Run | Result |
|---|---|
| `check_qa1075_case_session_restore_browser.ts 4578 xr_studio_rev1075r2` at head | **11/11** (22 case calls per load, list 11, Clients 3, none without the session; framed `[true,true,true]`) |
| Mutation: `SessionRestored` removed from `cases.tsx` only (copy restarted, web rebuilt) | **5/11**. Typed, reload, new tab and list FAIL (`/questionnaire`, `/firm`, `/reviews`, … without the session). Frame kept FAIL, refused refresh FAIL. The Clients check still PASSes, because its gate is separate |
| `tests/check_bk3_frame.ts` | **156/156** |

j_3 and j_5 were not re-run; pr-suites runs them. For the case pages this diff changes only where the waiting line is
shown, not when the calls start.

### Findings

1. **Nit: "framed" counts any header on the page** (bug class: weak assertion). At
   `tests/check_qa1075_case_session_restore_browser.ts:90`, `p.locator("header")` is page-wide. Any `<header>` anywhere on
   the page would satisfy it. Fix: scope both counts to the Frame, for example
   `p.locator("[data-frame] > header")` and `p.locator("[data-frame] main [data-restoring]")`.
2. **Nit: the Clients claim is wider than the proof** (bug class: misleading claim). On main, `StaffOnly`
   (`runtime/clients.tsx:92`) already held every `/clients` call until the token was there. It showed the sign-in card
   meanwhile. So the "every call it makes carries the staff session" half of check `:150-152` also passes without the gate.
   The builder's 10/11 mutation fails only on `waited`/`framed`.
   - For `/clients` the gate replaces a brief flash of the sign-in card with the waiting line inside the Frame. It does not
     fix calls sent without the session.
   - `web/src/MODULE.rows/QA-1075.md:1` ("so a reload … sends `x-staff-session` on its first case calls") is accurate
     for `/cases/*` and overstated for `/clients/*`.
   - Fix: say this in the row and in the check's comment, for example: "/clients: StaffOnly already waited for the
     token; the gate shows the waiting line in place of the sign-in card".

Neither Nit blocks. No Important is open, so the risky-PR rule (LR-133) has nothing left to resolve.

### Journey test

The caller limited this round to this one file and to the diff, so there is no journey-test session and no journey score
here, the same as round 1.

Fresh reviewer: Approve 6f85adc08c5cba297594d85ea250cf1eae3228d4

Verdict: Approve
