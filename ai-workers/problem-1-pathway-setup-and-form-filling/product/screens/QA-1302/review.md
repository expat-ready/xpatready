# QA-1302 review, round 1 (whole head): the case area keeps the firm's frame

Fresh reviewer (did not build it). PR #7272, branch `claude/screens-firm-frame`, reviewed head
`785ab9a2d429d26510e0fbb7b8af2d349ce5157e` (`git diff origin/main...785ab9a2d4`). Isolated copy `rev1302` on :4444
(`AI_LIVE=off PLATFORM_IDENTITY=local`), started and stopped in one command each time; never :4400. US$0, no model call.
Fix PR: the change fixes the **root cause** (one frame, the person from the session) for staff with a Sample actor id.
Risky PR (REVIEW.md §5: who the page acts as, sign-in): every Important is fixed or resolved before Approve.
Note: during this review the branch moved to `97442ce3cd` (the builder's breaker-B1 fix). This round judges `785ab9a2d4`
only; round 2 reads `git diff 785ab9a2d4..HEAD`.

**2 Important, 2 Nit, 1 Pre-existing**

## Important
1. **An invited staff member (no Sample actor id) cannot open Cases or Clients** — bug class "identity not in allow-list".
   `web/src/App.tsx:74` (`KnownPerson`: `personChosen() && !personOf(id)`), with `web/src/lib/api.ts:49` (`personChosen`
   now true while a session holds) and `:114` (the held id is `staffId.toLowerCase()` when `actorId` is null,
   `api/src/platform/identity/service.ts:281`). PlatformFrame's `actAsSession` makes `useActorId()` a UUID that
   `personOf` does not know, so KnownPerson redirects. Proof (probe, actor_id of Daniel Osei set to NULL as an invited
   person has it): `DANIEL /cases -> /sign-in?unknown=1`, `/clients -> /sign-in?unknown=1`, `/home` fine; Elena (user-R)
   fine. On main this person reached the cases (the simulated person passed the guard; the server ran as the session).
   This is every staff member of a firm that signed up or invited anyone. Second layer: the case pages decide "staff" from
   the simulated list (`runtime/cases.tsx:60` `isOfficer = isFirmStaff`, `:618`; also eligibility/review/answer-sheet).
   Fix: treat the session person as known and as staff (KnownPerson skips the check when `sessionPersonId() === id`;
   `isOfficer` accepts it), and add an FF line for an invited Case manager and Read only person to
   `tests/check_qa1302_firm_frame_browser.ts` that fails without the fix. (Same as the breaker's B1;
   `97442ce3cd` claims it: verify in round 2.)
2. **Signed in, the case page loses its status lines, not only the hand-off button** — bug class "state hidden with
   demo chrome". `web/src/runtime/hand-off.tsx:44-45` returns null for the whole HandOff when `sessionPersonId()`, but
   HandOff also draws the product's state words (`done`, `next`, `line`). Proof on the finished story's family case,
   same copy: simulated Case officer → Client questionnaire card "Client A has answered every part and can still check
   the answers. Hand to Client A (simulated)"; signed in as Elena → the card shows only its heading "Client questionnaire"
   (`[data-client-card]` absent; call sites `runtime/cases.tsx:524,526`). Likewise Ready to file loses "Sent for review
   (round N) · Next: <representative> checks each form…" (`runtime/readiness.tsx:98`). The film's persona sees an empty
   card (EXPERIENCE "feedback and state"). Fix: when signed in, render the `<p>` with done/next/line and drop only the
   button and its tip; add a check line that the client card's words show signed in.

## Nit
1. `web/src/modules/platform/frame.tsx:188-192` packs token and id into one string and splits on the first space;
   a `useMemo` pair (or two deps) says the same without the parse — "fragile encoding".
2. `tests/check_bk4a.ts:60` still allows one `setActor` in `runtime/clients.tsx` with the removed `actAs` reason; it
   passes only because files with zero calls are not compared. Drop the line — "stale allow-list".

## Pre-existing
1. `runtime/cases.tsx:586` the release pill's `leaveCasesAsStudio` rewrites the stored simulated person to the
   Configuration author, also for a signed-in staff member, and its label says "(as Configuration author)"; main did
   the same from the old frame. Log for a later row (firm staff are refused Content anyway).

## What held (evidence)
* Row check `tests/check_qa1302_firm_frame_browser.ts 4444`: **16 passed, 0 failed** (FF1 at 1440 and 390 px, FF2
  case → Settings one click, FF3 `x-actor user-R` + session and audit lines "Elena Marchetti: Copy … generated", FF4
  stored user-P untouched, FF5 simulated picker and Sign out on a case page).
* Token-bound override (`lib/api.ts:113-126`): `live()` counts a holder only while `staffToken()` equals its token, so
  sign-out, a newer sign-in or a cleared token give the simulated person back at once; two frames hold separate entries
  and one leaving never clears the other's. Sound.
* Hooks order: the new `useState`/`useLayoutEffect` in PlatformFrame sit before any conditional return, in fixed order;
  HandOff calls `useActorId()` before its early return. Render gating `actingAs !== acting` shows "Checking who is
  signed in…" for one layout pass, before paint. Correct.
* Audit names the signed-in person (FF3). The server change is additive (`actorId`, optional in the web `Me`).
* Studio (Content): its Shell is outside PlatformFrame, so `getActor()` there stays the simulated person. The
  not-signed-in local flow keeps the picker and the case-officer default (FF5).

## Journey score (reviewer role, signed-in firm staff: Home › Cases › case › Settings): 7 / 10
task completed ½ (Owner yes; invited staff redirected, I1) · next step obvious ½ (status lines gone, I2) · plain words 1 ·
feedback and state ½ (I2) · correct data 1 (FF3) · error recovery 1 (FF5 sign-out) · accessibility and sizes ½ (390 and
1440 px only; no axe or keyboard pass by me) · speed ½ (not timed) · visual quality ½ (narrow-header question open) ·
trust and sources 1 (no simulated notice signed in; Sample band). Below 8: fix I1 and I2 first.

## D1–D20 and BIC
Fix PR on the frame and the acting person: D1 concept fit Partly (I1, I2); D5 code correctness Partly (I1); D9 states
Partly (I2); D12 roles Not met for invited staff (I1); D17 and D20 simulated only. Other D and BIC-01–BIC-20 checks are
untouched by this diff (N/A). Screenshots: not taken (the probes read the page text).

## Questions (left out, for the Lead)
* The PR's "Checks and results" still lists PL-1, IJ-4 and the audit suites as to be filled; I did not run them.
* The narrow firm header (brand mark plus name below 640 px) is the builder's design question 1 for the Lead.

## Could not check
A screen reader; an unaided walk by an intended user; whether a hidden kept workspace tab can hold the session person
while a Content page shows (no in-app path from the firm frame to Content found; not proven either way).

Reviewer: Changes 785ab9a2d429d26510e0fbb7b8af2d349ce5157e
Verdict: Block

---

# Round 2 (diff only, P-277): `git diff 785ab9a2d4..af5c3a7647`

Same reviewer. Head `af5c3a76471516a3ea5b1e76d60e703fa5819283`. Isolated copy `rev1302b` on :4444 (`AI_LIVE=off
PLATFORM_IDENTITY=local`, started and stopped in one command); never :4400. US$0, no model call. Only the diff was read;
nothing outside it is raised.

**0 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings
1. **I1 (= breaker B1), invited staff member sent to the simulated sign-in: fixed (root cause).** `web/src/lib/api.ts:47`
   `isSessionPerson(id)` (id equals the live session person, token-bound as before). `web/src/App.tsx:75` KnownPerson
   now passes `!isSessionPerson(id)`, so all three guarded routes (Studio, case area, `/clients`) accept the session
   person. The case pages' staff checks accept it too: `runtime/cases.tsx:61` `isOfficer` (also used at `:619`, which
   replaced the bare `isFirmStaff`), `runtime/review.tsx:27`, `runtime/eligibility.tsx:41-43` (`STAFF.has`),
   `runtime/answer-sheet.tsx:54`. A grep of the web source finds no other case-side staff check on the simulated list
   that a signed-in person reaches (the old `components/frame.tsx` is not drawn in the firm's frame; the hand-back in
   `questionnaire.tsx:557` is a HandOff, whose button is hidden signed in). Proof: FF6 on `rev1302b` with Daniel Osei's
   actor_id cleared — `/platform/me` actorId is his staff UUID (stand-in holds), Cases opens in the firm frame at
   `/cases` (no `/sign-in?unknown=1`), the case page's staff view, review and eligibility pages open as staff, and every
   case call that names a person sends his UUID (`["060177b3-…", null]`). Before the fix KnownPerson redirected, so FF6
   fails without it.
2. **I2, signed in HandOff hid its status words: fixed.** `runtime/hand-off.tsx:46-69` keeps the `<p>` with
   done/next/line and drops only the button and its tip when `sessionPersonId()`; `data-handoff-words-only` marks it.
   Proof: FF7 pass signed in — `["Client A has answered every part and can still check the answers."]`, 0
   `[data-handoff-button]`; FF7 fail with no one signed in — the button is there.

Nits: N1 fixed (`modules/platform/frame.tsx:158-166`, token and id kept as an object pair, effect deps `[token, actingId]`,
gate `acting` compares both; hooks order unchanged, before any conditional return). N2 fixed (`tests/check_bk4a.ts:60`
clients.tsx allowance removed; the BR-6 pin updated to the new KnownPerson line). Pre-existing 1 left for the Lead, as
the builder's comment says.

## Runs
* `tests/check_qa1302_firm_frame_browser.ts 4444 xr_studio_rev1302b`: **24 passed, 0 failed** (FF1–FF5 as round 1,
  plus FF6 ×6 and FF7 ×2).
* `tests/check_bk4a.ts`: 22/22. `web` `tsc --noEmit`: clean.

## Journey score (reviewer role, signed-in firm staff, Owner and invited staff: Home › Cases › case › review/eligibility › Settings): 8.5 / 10
task completed 1 (FF6 invited, FF1 Owner) · next step obvious 1 (FF7 status words back) · plain words 1 · feedback and
state 1 (FF7) · correct data 1 (FF3, FF6 own id) · error recovery 1 (FF5) · accessibility and sizes ½ (390 and 1440 px
only; no axe or keyboard pass by me) · speed ½ (not timed) · visual quality ½ (narrow-header question still the Lead's) ·
trust and sources 1.

## Could not check
A screen reader; an unaided walk by an intended user; the invited person at 390 px (FF6 runs at 1440 only).

Reviewer: Approve af5c3a76471516a3ea5b1e76d60e703fa5819283
Verdict: Approve
