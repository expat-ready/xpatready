# FO-5sd review, round 1: the retainer page and the prospect card read Declined with the client's reason and date

PR #4389 · head `310012d0bff0496cd708f1db2aab5dcd75da9a16` · branch `claude/screens-fo5sd-declined` · reviewer (fresh context, did not build it) · 30 Nov 2026.
Journey report: `journey-test-reviewer-2026-11-30.md` (same folder). **Journey score 8.5/10.**

**1 Important, 1 Nit, 0 Pre-existing**

## How it was checked
* Row (`task-spec.py FO-5sd`), PR body, full diff (5 files, +198), the API it reads on main (`signing/routes.ts`, `service.ts` `retainerState`, `decline.ts`), the role grants (`20261114015002_pf3_platform_tables` lines 1050-1075).
* My own isolated copy built from a **detached worktree at 310012d0**, port 4579. That copy built its own `web/dist` at 05:04 from 310012d0, so the shared checkout's 05:05-05:12 branch switch did not touch it. `check_fo5sd_declined_browser.ts`: **18/18, exit 0** (matches the builder).
* My own walk (a scratch Playwright script, not committed): owner at 1024 px and 512 px (1024 at 200 %), keyboard path to Edit, READ_ONLY and BILLING_FINANCE staff added to my own copy, a slowed signing answer, edit → version 2 → resend → a second decline, a 480-character Arabic/English reason, back + reload, axe, 400 px card, database read.

## Done when (row), each against its test
| Line | Proved? |
|---|---|
| After a decline the page and card read Declined with reason and date | Yes: the decline goes through FO-6's real public door; the pass lines check the exact reason, the date and the status. Without the change, the new `data-declined-*` selectors are absent and the check fails. |
| A retainer that is not declined never shows the panel | Yes: Sent retainer, page and card (fail lines). |
| Firm B sees nothing | Yes: API 404 without the reason, and page body without the reason or the name. |
| j_55 34/34 on the branch's isolated copy | **Not measured.** The tech lead agreed it waits for FO-6cs (#4369) and the qa lane's j_55 fix (Lead 3 on #4369). See Questions. |

## Findings
**1. Important. Role-blind next step (bug class: action offered without permission).** `web/src/modules/front-office/retainers/declined.tsx:34`.
The panel always says "Edit and resend makes version {n+1}; the declined version stays as it was." READ_ONLY and BILLING_FINANCE hold `agent/retainer:show` but not `agent/retainer:draft`. On my copy both saw that sentence and **0 Edit buttons** (screenshot `READ_ONLY-page.png`, on my scratch copy). The same happens when `r.mayChange` is false. The Sent notice beside it already gates its edit sentence on `mayEdit` (`retainer-page.tsx:149`); this panel does not.
Fix: pass `mayEdit` from `retainer-page.tsx:151` into `DeclinedNotice`. Show the sentence only when it is true; otherwise drop it, or say who can edit it (as the page does elsewhere: "Ask your firm's Owner or Admin…"). Add a pass line and a fail line to the check: a staff member without `agent/retainer:draft` sees the reason but not the edit sentence.

**2. Nit. Panel text changes while loading (bug class: layout shift on load).** `declined.tsx:28-33`. While the signing state loads, the panel reads "Amira Sample declined version 1." with no date and no reason. It then grows to the dated sentence and the reason (J3, with a slow answer; on a normal copy the reason appears 175 ms after navigation). Within one session, the 2 s cache (`lib/api.ts:46`) can also show the previous version's decline for a moment under the new version number, until the refetch lands. Fix: show nothing, or a one-line placeholder, until `useDecline` settles. Match the signing state's `version` to `r.version.n` before showing its date and reason.

## What held
Data is correct across versions: version 2's decline shows version 2's reason and date on both the page and the card, and the database has one decline per version. The API reads only the newest request (`retainerState`, `orderBy sentAt desc`). No per-row requests: the query runs only when the status is Declined, once per page. Server authorisation is the existing `agent/retainer:show` key with the own-or-all rule; firm B gets the one 404. The client's words are kept as typed: `<q dir="auto">`, wrapping, `whitespace-pre-wrap`, no sideways scroll at 400, 512, 1024 or 1440 px. axe finds nothing at any impact. "No reason given." works. No double full stop after "a.m.". No page or console error. Changes stay inside the row's Touch line (FO-5s's retainer files, the check, MODULE.rows).

## BIC-01-20 (`EXPERIENCE.md` §6 scorecard)
N/A. This is a front-office sales screen (retainer and prospect), not a case-side screen (§6 scope).

## D1-D20 (short)
The bar is met except D-role correctness (Finding 1) and D-state stability (Finding 2). D17 and D20: simulated only; no intended user has walked this.

## Questions (left-out work, REVIEW.md §1 / P-582)
* j_55 34/34 (Done-when line 4) still needs a measured run after #4369 and the qa j_55 fix merge. This PR should not be approved for merge until that line is recorded, or the Lead records the carve-out on the row.
* A Declined retainer whose decline came from the firm's signer through the provider event (`decline.ts`, a non-client signer) falls back to "<client> declined version n.", which names the wrong person. This is reachable only if the provider lets the firm decline before the client signs. Not settled here; the Lead decides if it needs a row.
* The row's sources do not resolve: "map row 55" is not a team id, and P-473 is not a DECLINED row (task-spec warnings). This is a records gap for the Lead, not a code finding.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); j_55 (see above).

**Verdict: Block** (one open Important: Finding 1; Changes in REVIEW.md §4 words: a clear, small fix).

Reviewer: Changes 310012d0bff0496cd708f1db2aab5dcd75da9a16

## Round 2 (diff only: `git diff 310012d0..e8db9dab`, P-277)
**0 Important, 1 Nit, 0 Pre-existing** (Nit 2 from round 1 is still open and does not block; no new findings).
* **Finding 1 (Important): fixed, root cause.** `declined.tsx:35` now shows the next-step line only when `mayEdit`, and `retainer-page.tsx:151` passes the same `mayEdit` the Sent notice uses. The check gains a READ_ONLY reader with a pass line (sees the reason) and a fail line (no `[data-next-step]`, no Edit button). The fail line would catch the gate being removed again.
* Rerun on my own isolated copy from a detached worktree at e8db9dab (port 4579): **20/20, exit 0**, both "review I1" lines pass.
* Note, not a finding: the check's `finally` deletes `platform.everyone_sees_all` instead of restoring an earlier value. That is harmless on a fresh isolated copy, and the check refuses the demo database.
* j_55 34/34 is still unmeasured, as agreed with the tech lead (round 1 Questions).

**Verdict: Approve** (no open Important).

Reviewer: Approve e8db9dab6fdf89bd1e9b560e7abe9bd58e49ab5c
