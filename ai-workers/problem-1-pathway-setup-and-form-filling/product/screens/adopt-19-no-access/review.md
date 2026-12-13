# ADOPT-19 review, round 1 (PR #6812, commit e8780e1c1cf6a8f8463f253df3ee6d698d5efff3)

Reviewer: a fresh context that did not build this row. Diff against origin/main 1624c66b8. My own isolated copy
`adopt19r` on :4448 (db xr_studio_adopt19r, AI_LIVE=off, PLATFORM_IDENTITY=local), stopped afterwards; never :4400.

**1 Important, 3 Nit, 2 Pre-existing.** Not a risky PR under REVIEW.md §5 (no server permission, schema or CI change:
the pages' key checks and the API's 403s are as on main). Journey score **8.5 / 10** (`journey-test-reviewer-2026-12-13.md`).

**Verdict: Changes (Ship after fixes).** Open Important: I1.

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
Note: c65935f ("FeatureOff without a name keeps AG-6-59's words") was pushed during this review and is not reviewed here.
It drops the name, but on that code the body line "Your firm's plan or settings… Ask your firm's Owner or Admin" is still
there. Round 2 judges the fix on the diff.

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

## What was run (e8780e1 unless stated)
`check_adopt19_no_access_browser.ts 4448`: 19/19, exit 0. calendar (fo3st1), timings and types (fo3st3), invoices (fo7s1):
exit 0. to-move (fo7s3b): 31/32, exit 1 (I1). statements (fo7s5) and `j_39`: exit 0. These two ran while c65935f was
reloading, but its 4 files are not on their paths. ledger (fo7s3b) and monthly check (fo7m) ran only on c65935f's code,
so they are not evidence for e8780e1. graph.mjs: no gap names the new files.

## D1–D20 (one line each)
D1 requirement fit: Partly (I1; NoAccess part met). D2 data integrity: N/A (no writes). D3 reuse: Met (one component,
12 pages). D4 rule integrity: Not met (BR-1, I1). D5 stability: Met (reload re-renders the same state). D6 freshness: N/A.
D7 AI trust: N/A. D8 orientation: Met (breadcrumb and h1 kept). D9 next step: Partly (Owner told to ask the Owner, I1).
D10 language: Partly ("Booking event type: list" is the Roles page's label, as the row asks, but not business words).
D11 feedback and state: Met. D12 visual: Met (screenshots j1, j2). D13 accessibility: Met (axe 0 serious; 375/1024/1440
and 200% no sideways scroll; Tab to "Go to your home", Enter goes to /home). D14 team look: Met (Notice-like card,
outline button). D15 speed: Met (604 ms to state). D16 testability: Partly (no FeatureOff line; I1).
D17 and D20: simulated only. D18 provenance: N/A. D19 closure: Met (home link closes the dead end).

## BIC-01–BIC-20
N/A: EXPERIENCE.md §6 covers case-side screens, and these are Money and Bookings staff pages.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the NoAccess inside the New
booking dialog (needs a failed types load: code read only); concept.md/design for this row (none exists; the row and the
PR plan were the spec).

Reviewer: Changes e8780e1c1cf6a8f8463f253df3ee6d698d5efff3
