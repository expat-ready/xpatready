# ADOPT-19 review, round 1 (PR #6812; reviewed head c65935f4f6d8f44ba16cf84ca85204caba645fba)

Round 1 started on e8780e1. The head moved to c65935f4f6 during the review, and the coordinator asked for
`e8780e1..c65935f4f6` to be read in the same round. That diff is 4 files, I1's fix only.

Reviewer: a fresh context that did not build this row. Diff against origin/main 1624c66b8. My own isolated copy
`adopt19r` on :4448 (db xr_studio_adopt19r, AI_LIVE=off, PLATFORM_IDENTITY=local), stopped afterwards; never :4400.

**1 Important (I1, fixed in c65935f4f6), 3 Nit, 2 Pre-existing.** Not a risky PR under REVIEW.md §5 (no server permission, schema or CI change:
the pages' key checks and the API's 403s are as on main). Journey score **9 / 10** (`journey-test-reviewer-2026-12-13.md`).

**Round 1 verdict: Approve c65935f4f6.** **Round 2: Block e32c8b0a6** (I2). **Round 3 (below): Approve 43926cb73.**

## Findings

**I1 (Important). The trust-off banner breaks the "no trust word while trust is off" rule and gives a false reason.**
Bug class: broken business rule (and an unproven Done-when claim).
`web/src/components/ui/feature-off.tsx:14-15`, used at `client-money/trust/home.tsx:48`, `to-move/page.tsx:130`,
`monthly-check/page.tsx:183` with `feature="Trust"`. FO-7s concept BR-1 (`product/screens/fo-7s-money/concept.md:23`,
AG-6-59 r5-r6): trust words appear only while trust shows, "never while Unanswered". With trust Unanswered, the three
pages now say "Trust is turned off for your firm". The body says "Your firm's plan or settings do not include it. Ask your
firm's Owner or Admin", which is also wrong. The cause is the Owner's unanswered trust question, not a plan, and the
Owner who opens the page is told to ask the Owner. This changes a page's rule, which the row forbids.
Evidence: (a) `check_fo7s3b_tomove_browser.ts` on e8780e1 exits 1: `FAIL R1.58 FO-7s3b-2 T8 fail: … no trust word on the page`
shows `"Trust is turned off for your firm\n\nYour firm's plan or settings do not include it. Ask your firm's Owner or Admin…"`.
(b) My walk J3: sample-solo's Owner (user-S, trust Unanswered) sees that text on /money/trust, /money/to-move and
/money/monthly-check. (c) `check_fo7s3b_ledger_browser.ts:118,137` (DW8, `/\btrust\b/`) would fail the same way. It is
not among the seven updated suites, and the PR's "Checks and results" says only "To be filled", so the Done-when line
"the existing browser checks of the 12 pages pass" is not proved.
Fix: with trust off, the three pages show a FeatureOff with no module name and no trust word. Give it a reason that is
true and an ask that suits the Owner too (for example "Ask your firm's Owner" only when the person is not the Owner, or
no ask at all). Keep T8 and DW8 unchanged and make them pass. Add a FeatureOff pass and fail line to
`check_adopt19_no_access_browser.ts` (the Done when has no line for FeatureOff today). Fill in "Checks and results" with
exit codes, ledger and monthly-check suites included.
**I1 status: fixed in c65935f4f6 (root cause).** `FeatureOff`'s `feature` is now optional, and the three trust pages pass
no name. The banner's title is "This page is not available for your firm.", main's own words. On c65935f code:
to-move 32/32 (T8 passes), ledger 40/40 (DW8: "no trust word" holds), monthly check 16/16 (B6), new check 19/19. T8 failed
on e8780e1, so these existing lines prove the rule; a FeatureOff line in the new check is no longer needed.
One-line resolution for what is left: the body "Your firm's plan or settings do not include it. Ask your firm's Owner
or Admin" has no trust word. "Ask the Owner" is an allowed BR-1 exception (concept Q3), and an unanswered trust question
is a firm setting. For the Owner it is a small wording point (journey ½), not a broken rule.
For the builder: put the exit codes from "What was run" below into the PR's "Checks and results", which still says
"To be filled".

**N1 (Nit). A `components/ui` part depends on feature modules.** Bug class: layering or import-cycle risk.
`no-access.tsx:8-10` imports `@/modules/platform/staff/contract`, `@/modules/front-door/target` and `…/root`. No other
`components/ui` file imports from `modules/`. Fix: move `keyWords` to `lib/`, or pass the home address in.

**N2 (Nit). The page's resting state is a live region.** Bug class: ARIA misuse. `no-access.tsx:31` and
`feature-off.tsx:13` use `role="status"` on content that is drawn with the page. Fix: drop the role, or use a labelled
region. Keep live regions for after-action lines.

**N3 (Nit). Refusals after an action do not name the permission, though they could.** Bug class: incomplete wording.
`detail-panel.tsx:27`, `new-booking.tsx` (`useBookAnyway`), `consult-record.tsx` (`WORDS.refused`) call `noAccessLine()`
with no key. Fix: pass the known key (for example `CREATE_KEY`) where the action has one.

**P1 (Pre-existing). A booking-types load that fails for any reason is shown as a permission refusal.** `new-booking.tsx:127`:
`types.isError` covers a 500 or a network failure too. On main it also said "permission". Fix later: check `status === 403`.
**P2 (Pre-existing).** On the three trust-off pages, the probe's expected 404 logs a console error. A `JOURNEY_STRICT=1` run
would count it.

## The Question (Case Officer vs per-page roles)
I agree with the builder's reading. On :4448 the roles' keys are: CASE_OFFICER and CASE_MANAGER hold `agent/invoice:show` and
`agent/booking-event-type:list` and lack `billing:export`; BILLING_FINANCE lacks only `booking-event-type:list`;
READ_ONLY holds only `booking-event-type:list`. No starter role lacks all three keys. Changing a role's keys to fit the
row's words would change a rule, which the row forbids. Read only, Billing and finance, and Case Officer is the faithful
test. The Lead should correct the row's Done when.

## What was run
`check_adopt19_no_access_browser.ts 4448`: 19/19, exit 0. calendar (fo3st1), timings and types (fo3st3), invoices (fo7s1):
exit 0. to-move (fo7s3b): 31/32, exit 1 (I1). statements (fo7s5) and `j_39`: exit 0. These two ran while c65935f was
reloading, but its 4 files are not on their paths. ledger (fo7s3b) and monthly check (fo7m) ran only on c65935f's code,
so they are not evidence for e8780e1. On c65935f code (`studio/` identical to c65935f): the new check 19/19, to-move 32/32, ledger 40/40,
monthly check 16/16, all exit 0. c65935f does not touch the calendar, booking, invoice or statements files, so their e8780e1
runs stand. graph.mjs: no gap names the new files.

## D1–D20 (one line each)
D1 requirement fit: Met (NoAccess on 12 pages; FeatureOff keeps BR-1 after I1). D2 data integrity: N/A (no writes). D3 reuse: Met (one component,
12 pages). D4 rule integrity: Met (BR-1 kept at c65935f; T8/DW8 pass). D5 stability: Met (reload re-renders the same state). D6 freshness: N/A.
D7 AI trust: N/A. D8 orientation: Met (breadcrumb and h1 kept). D9 next step: Partly (the trust-off Owner is told to ask the Owner or Admin).
D10 language: Partly ("Booking event type: list" is the Roles page's label, as the row asks, but not business words).
D11 feedback and state: Met. D12 visual: Met (screenshots j1, j2). D13 accessibility: Met (axe 0 serious; 375/1024/1440
and 200% no sideways scroll; Tab to "Go to your home", Enter goes to /home). D14 team look: Met (Notice-like card,
outline button). D15 speed: Met (604 ms to state). D16 testability: Met (T8/DW8 fail without I1's fix, shown on e8780e1; G grep has a planted-fail line).
D17 and D20: simulated only. D18 provenance: N/A. D19 closure: Met (home link closes the dead end).

## BIC-01–BIC-20
N/A: EXPERIENCE.md §6 covers case-side screens, and these are Money and Bookings staff pages.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the NoAccess inside the New
booking dialog (needs a failed types load: code read only); concept.md/design for this row (none exists; the row and the
PR plan were the spec).

## Round 2: diff `c65935f4f6..e32c8b0a6f04a10f73db1b6413a3dcc4a1dd398e` only
**1 Important, 0 Nit, 0 Pre-existing** (new in this diff). The round-1 items are checked, not repeated:
* **I1's rest: fixed (root cause).** At `feature-off.tsx:16-19`, an unnamed FeatureOff shows only "This page is not available
  for your firm." The F lines in the check show this: 3 pass lines and 1 planted fail line, 23/23 by my own run on e32c8b0a, exit 0.
* **N2: fixed** (`no-access.tsx:31`, `feature-off.tsx:16`: no `role="status"`). **N1: kept.** The builder's reason
  (keyWords stays the one source of the words) is accepted. **N3: partly done; see I2.** Keeping attendance and consult refusals generic is accepted.
* **P1: fixed.** At `new-booking.tsx:127`, NoAccess shows only on a 403; any other failure shows "Could not load the booking types." with the server's words.

**I2 (Important, new in this diff). A refused reschedule names the wrong permission.** Bug class: wrong key shared through a common hook.
`new-booking.tsx:45` now sets `noAccessLine(CREATE_KEY)` inside `useBookAnyway`. `detail-panel.tsx:104` uses the same hook
for Reschedule, which the server guards with `agent/booking:edit` (`api/src/front-office/booking/service.ts:448`).
Reschedule shows only on `canEdit`. If a person's edit permission is removed while the panel is open, the 403 tells them
`You need the "Booking: create" permission`. That is wrong, and they may already hold it. Before this diff the line was generic and correct.
Fix: `useBookAnyway(send, done, need)`. Pass `CREATE_KEY` from `NewBookingDialog` and `"agent/booking:edit"` (as a named
contract constant) from the reschedule dialog. Add a check line where a routed 403 on reschedule shows "Booking: edit" and
not "Booking: create". This is a symptom fix of N3 that brought in a new error.

Run on e32c8b0a (my copy :4448, stopped afterwards): `check_adopt19_no_access_browser.ts` 23/23, exit 0. I did not rerun
the other suites; the builder reports 11 suites exit 0 on c2da2241, and the calendar suite fo3st1 32/32 on e32c8b0a.

Reviewer: Block e32c8b0a6f04a10f73db1b6413a3dcc4a1dd398e

## Round 3: diff `e32c8b0a6..43926cb7357bfb69aa82a25ee5f0db872b0ef838` only (tech lead's `Lead allows round 3:` comment on #6812, 13 Dec 10:25Z)
**0 Important, 0 Nit, 0 Pre-existing** (new). App code: `new-booking.tsx` only; the rest is records.
* **I2: fixed (root cause).** `useBookAnyway` (`new-booking.tsx:45`) serves both New booking and Reschedule, so it cannot know
  which key was refused. It now uses the generic `noAccessLine()`, which is true for both. The unused `CREATE_KEY` import is gone.
  With this, N3 ends as the builder's accepted reason: the generic line where no single key fits.
* **Breaker R2:** a booking-types load failure other than a 403 now reads "Could not load the booking types. Close this and try
  again in a moment.", a plain next step instead of the error's own text. The 403 path (NoAccess naming the types key) is unchanged.
I did not rerun the suites for this 2-line change. The builder reports adopt19 23/23 and fo3st1 32/32 on dfdd1f1e82, which
has the same app code as the head.

Reviewer: Approve 43926cb7357bfb69aa82a25ee5f0db872b0ef838
