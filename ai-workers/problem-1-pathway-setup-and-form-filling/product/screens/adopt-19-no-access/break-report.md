# ADOPT-19 break report (PR #6812, branch claude/screens-no-access)

This report covers e8780e1c1c (the commit I was asked to test) and c65935f4f6 (the new head, pushed while I was testing).
Breaker: a fresh context that did not build this row. My own isolated copy was `adopt19b` on :4449 (db xr_studio_adopt19b,
AI_LIVE=off, PLATFORM_IDENTITY=local). I restarted it on c65935f, which rebuilt web/dist, and stopped it afterwards. :4400 was never used.
I tested in the Sample firm only. For each role (Read only, Billing and finance, Case Officer, Case Manager, Admin, Owner)
I created a new Sample person. Scripts: scratchpad `roles.mts`, `actions.mts`, `off.mts` (Playwright + axe-core).
Scope: the 12 pages, NoAccess, noAccessLine and FeatureOff. The rule each page uses to refuse must stay the same.

**Verdict: Changes.** No Blocker on c65935f. One Major (B1: the trust-off reason is false and its ask is wrong for the
Owner and Admin) and four Minor. Without c65935f, e8780e1 would be **Block**: B0.

## What broke

| # | Attempt | Expected | Actual | Sev. | Where |
|---|---|---|---|---|---|
| B0 | Opened Trust, To move and Monthly check with trust Unanswered (Sample firm on a fresh copy; the API answers 404) | No trust word while trust is off (AG-6-59 r5-r6, FO-7s BR-1); `check_fo7s3b_tomove_browser.ts` T8 | **On e8780e1:** "Trust is turned off for your firm" on all three pages, for every role that holds the page's key. T8 fails. **Fixed in c65935f:** the title is now "This page is not available for your firm." and the trust word is gone (re-walked as all six roles) | Blocker on e8780e1; fixed | `feature-off.tsx:15` (e8780e1); `trust/home.tsx:48`, `to-move/page.tsx:130`, `monthly-check/page.tsx:183` |
| B1 | Same pages on c65935f, as Owner and as Admin | A true reason and an ask that fits the person reading it | The body still says "Your firm's plan or settings do not include it. Ask your firm's Owner or Admin if you need it." That is false: the cause is the Owner's unanswered trust question, not the plan. The **Owner** and the **Admin** are told to ask the Owner or Admin, i.e. themselves, and get no way forward. The old text ("This page is not available for your firm.") made no such claim, so this is new wording that changes what the page tells people | Major | `feature-off.tsx:16` (c65935f) |
| B2 | New booking dialog as Case Officer (holds `agent/booking-event-type:list`) with GET /front-office/booking-types answering **500** (route mocked) | An error message ("could not load"), not a refusal | Inline NoAccess: "You don't have access to this. It needs the "Booking event type: list" permission." The person holds that permission. On main the dialog also wrongly said "permission" (pre-existing). Now it names a specific permission the person already has, which is more misleading | Minor | `new-booking.tsx:127` (`types.isError`, no status check) |
| B3 | 403 after an action: attendance "Attended" with POST …/attendance mocked to 403 | Say what is missing, as the page state does | "You don't have permission to do this. Ask your firm's Owner or Admin." without the permission's name. `noAccessLine(key)` exists, but all three call sites pass no key | Minor | `detail-panel.tsx:27`, `new-booking.tsx:45`, `consult-record.tsx:49` |
| B4 | Screen reader semantics of the resting refusal | A static notice | `<section role="status">` (a live region) is drawn with the page and wraps the home link. On a refused page there are 3 status regions | Minor | `no-access.tsx:31`, `feature-off.tsx:13` |
| B5 | Layering: what the shared component imports | `components/ui` does not depend on feature modules | `no-access.tsx` imports `modules/platform/staff/contract`, `modules/front-door/target` and `modules/front-door/root`. No other `components/ui` file imports from `modules/` (import-cycle risk) | Minor | `no-access.tsx:8-10` |

## Each page as each role (c65935f, 1440 px; the copy started on e8780e1 gave the same results apart from B0)
Keys held: Read only has only `booking:list` and `booking-event-type:list`. Billing and finance lacks the booking keys.
Case Officer and Case Manager lack `payment:record` and `billing:export`. Admin and Owner hold all of them.
- Read only: NoAccess on Trust ("Invoice: show"), To move and Monthly check ("Payment: record"), Exports ("Billing: export"),
  Invoices ("Invoice: list") and Payments ("Invoice: show"). Calendar, Booking types and Timings open normally.
- Billing and finance: Calendar ("Booking: list", plus "Your own bookings open from their links."), Booking types and
  Timings ("Booking event type: list"). The money pages open; the trust three show FeatureOff.
- Case Officer and Case Manager: To move, Monthly check and Exports refused. Trust shows FeatureOff. The rest open.
- Admin and Owner: no NoAccess anywhere; the trust three show FeatureOff (see B1).
Each refusal uses the same key as the page's `allowed`/`views` check, unchanged from main (e.g. `to-move/page.tsx:107`,
`timings-page.tsx:28`, `calendar-page.tsx:48`). With a key, the page opens; without it, NoAccess. FeatureOff appears only
after the key check passes and the API answers 404, so the order (no access before feature off) is the same as on main.

## What held
- **No raw key** on any of 54 page×role views: the body text never contains "agent/". `keyWords` gives "Invoice: show",
  "Payment: record", "Billing: export", "Invoice: list", "Booking: list" and "Booking event type: list", the same words the Roles page shows.
- **Data marks passed through:** `data-no-access` sits next to each page's own mark (`data-trust-refused`, `-tomove-refused`,
  `-monthly-refused`, `-exports-refused`, `-invoices-refused`, `-payments-refused`, `-trust-off`, `-tomove-off`,
  `-monthly-off`). `className="mt-3"` still applies on the booking pages. The calendar's child line ("Your own bookings…")
  still shows.
- **Home link:** for every staff role, "Go to your home" points to `/home` (BR-1 `rootTarget`, staff token). I signed in as
  Billing and finance on Booking types, pressed Tab 8 times to reach the link, and Enter opened `/home` (h1 "Home"). Browser
  Back returned to the refused page, which still showed the state. The inline NoAccess in the dialog has no home link, as intended.
- **375 px and 640 px (≈200 % zoom at 1280):** no sideways scroll on any of the 9 routes. The state is 343 px and 608 px
  wide. axe-core reports 0 serious or critical issues (WCAG 2.2 A/AA) in `main` on every refused and feature-off state.
- **403 after an action:** the attendance error shows the shared sentence and never the server's raw message (the mock's
  message carried "agent/booking:attend"; it did not show).
- **Signed out:** /money/trust shows the sign-in, not NoAccess (unchanged).
- **No page errors** in the 54 views. Imports: every page that still draws other notices still imports `Notice`, and none was left unused.
- **API:** unchanged by the diff (web only). With trust Unanswered the shortfall read is 404, as main.

## Not tested
- POST /front-office/bookings answering 403 from the full New booking flow: the copy had no leads or booking types, so
  "Book" could not be enabled. It uses the same `useBookAnyway` branch as B3 (`new-booking.tsx:45`), read in code only.
- The consult record's 403 (same `noAccessLine()`, read in code only).

## Re-check (head e32c8b0a6f; ecd5ef4e28 read in code)
I restarted my copy `adopt19b` on :4449 from e32c8b0 (a fresh database and rebuilt web/dist; never :4400 or :4447), with
new Sample people (Owner, Admin, Billing and finance, Case Officer, Read only). I stopped it afterwards. Script: scratchpad `recheck.mts`.

| # | Re-check | Result | Sev. |
|---|---|---|---|
| B1 | Trust, To move, Monthly check with trust Unanswered, as Owner, Admin, and Billing and finance, at 1440 and 375 px | **Held.** The banner is exactly "This page is not available for your firm.": no reason, no ask, no trust word, no sideways scroll | closed |
| B4 | `role` on NoAccess and FeatureOff | **Held.** Neither has a `role` attribute. axe-core: 0 serious or critical on 4 NoAccess states at 375 px | closed |
| B2 | New booking (Case Officer); booking-types load mocked as 403, 500 and a malformed answer | **Held for the rule.** 403 shows the inline NoAccess ("Booking event type: list"). 500 and malformed show "Could not load the booking types." with no NoAccess | closed |
| R2 | Same dialog: the body text under "Could not load the booking types." | It shows `types.error.message` word for word. A 500 shows only "500". A malformed answer shows the raw zod JSON (`[ { "expected": "string", "code": "invalid_type", "path": [ "types", 0, "id" ] …`). This is developer text on a staff screen, not plain words. It is new in this PR (main showed a fixed sentence) | Minor (`new-booking.tsx:127`) |
| B3/R1 | On e32c8b0: a 403 on **Reschedule** (Case Officer; booking panel → More → Reschedule → slot → Move, with POST …/reschedule mocked to 403) | **Broke on e32c8b0:** "Not moved. You need the "Booking: create" permission." The route needs `agent/booking:edit` (`staff.controller.ts:23`), because `useBookAnyway` (`new-booking.tsx:31`) serves both New booking and Reschedule (`detail-panel.tsx:104`). **Fixed in ecd5ef4 (code read, not re-walked):** the hook is back to the generic `noAccessLine()`, a one-line change. New booking's 403 is therefore generic again; attendance and consult stay generic as stated | Major on e32c8b0; fixed in ecd5ef4 |
| B5 | `components/ui` importing from `modules/` | Kept, with the stated reason (one source for the Roles page's words). I accept it; no new finding | accepted |

Also held on e32c8b0: no "agent/" in any page or dialog text (including the mocked 403 messages that carried keys). Each
refusal is still the same key check, and the home link and its text are unchanged.

**Re-check verdict: Approve with one Minor (R2)** at ecd5ef4. That head was read in code only: the only app change from
e32c8b0 is the line in `new-booking.tsx:45`. At e32c8b0 alone the verdict would be Changes (R1).
