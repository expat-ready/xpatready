# ROUTE-ERROR-RESIDUALS: break report (PR 7031)

Commit tested: 68a6bc696c6250cda78ff3f170af37929542b796 (branch claude/screens-route-errors). While I was testing, the branch moved to
6b326b701e (review r1 Nit 1: the rAF loop now stops after 3 s, plus the review files). I read that change; it does not alter anything below.
Copy: isolated :4471, database xr_studio_screens_rer, PLATFORM_IDENTITY=local; staff = user-R on sample-firm. Never :4400.
Tools: Playwright chromium (acceptance/lib/launch-options.cjs), throwaway probe scripts (deleted afterwards), and the PR's own harness run twice.
This row has no concept.md. Its scope comes from the PR: (1) guess() reads an undecodable address part as "Page"; (2) focus after a
successful Try again. Duplicates, hierarchy, rename/delete, concurrent saves, roles on endpoints, rules, uploads, long text and the
100/400 budgets do not apply: the row has no data, endpoint or form surface. Already in review.md (not repeated as new findings):
Nit 1 (endless rAF, now fixed), Pre-existing 3 (focus on BODY after a failed retry), Pre-existing 4 (raw server text, no h1 on /c/<bad>).

**0 Blocker, 0 Major, 2 Minor, 1 Nit**

## Findings

1. **Minor: a page with no h1 leaves focus on BODY for 3 s after Try again, and a Tab in that window reaches no page control.**
   Steps: staff, switch `xr-test-throw` = `/c/nothing-here` (also `/c/%E0%A4%A`), load, clear the switch, focus Try again, press Enter.
   I sampled document.activeElement: 50, 300, 1000 and 2000 ms gave `BODY`; 3500, 5000 and 8000 ms gave `MAIN` (in main).
   I pressed Tab at 0.6 s: activeElement was still BODY, with no control in the header or main reached. The page then said "Loading combination".
   Expected: m1 says "never left on BODY". A page that has no h1 *yet* (still loading) and a page that will *never* have one look the
   same, so the person waits the full 3 s. Actual: 3 s on BODY. route-boundary.tsx:38-46 (`until`, then the `main` fallback only after it).
   The root cause is the combination page having no h1 (review.md Pre-existing 4). This is the user-visible cost of the 3 s wait on that page.
   A suggestion only: move focus to `main` at once and then on to the h1 when it appears, so there is no BODY window.

2. **Minor (test robustness): the PR harness crashed on its first run instead of recording a FAIL.**
   Steps: `tsx tests/check_route_error_residuals_browser.ts 4471 xr_studio_screens_rer`, first run of the session.
   Actual: `FAIL m1 setup (1024 px): /tasks (staff) fails inside its frame on the switch`, then `FAIL ... the keyboard reaches Try again`.
   After that came an uncaught `locator.click: Timeout 30000ms exceeded` at tests/check_route_error_residuals_browser.ts:101, so no
   summary was printed and the remaining m1/m2 lines never ran. A second run gave 41/41 PASS. My own probe drew the same failure
   within 6 s. Cause: the 15 s `shown()` wait (line 57) is timing-dependent on a cold copy. The fallback `.click()` on line 101 has
   no guard, so a slow copy aborts the whole check rather than reporting it. Expected: a FAIL line and a summary, never a crash.
   This matches the builder's own note (review.md Nit 2) that the /tasks line depends on timing.

3. **Nit: the code says one thing while the harness accepts another on a failed retry.** In the harness, line 11 says a retry that fails
   again "leaves the error state (its own Try again)". The check on line 121 passes with `"BODY"` (seen in both my runs).
   My keyboard probe matched: Enter on Try again with the switch still on gave activeElement BODY, and Try again was not focused.
   The comment at route-boundary.tsx:59 is now honest ("a later row"). The header comment of the test still describes the old belief.

## Attempts that held

| What I did | Expected | Actual |
|---|---|---|
| 21 malformed shapes, staff, 1440 px: `/c/%`, `/c/%ZZ`, `/c/%E0%A4%A/x` (bad middle part), `/c/x?q=%E0%A4%A`, `/c/x#%E0%A4%A`, `/cases/%E0%A4%A`, `/cases/%`, `/tasks/%E0%A4%A`, `/%E0%A4%A`, `/%`, `/platform/offices/%E0%A4%A`, `/money/invoices/%E0%A4%A`, `/portal/sample-firm/cases/%E0%A4%A`, `/portal/%E0%A4%A/sign-in`, `/book/%E0%A4%A`, `/sign/%E0%A4%A`, `/system/templates/%E0%A4%A`, `/platform/templates/%E0%A4%A/` (trailing slash), `/c/%C0%AF` (overlong), `/c/%ED%A0%80` (surrogate), `/front-office/leads/%25E0` | No tab-wide error page, words drawn, no uncaught error | All drew a page (163 to 1124 chars), `[data-error-page]` 0, 0 page errors |
| The first 7 of those, signed out | Same | Same (the run then hit my own 15-minute cap, so the last 14 were not repeated signed out; the PR harness covers its 5 addresses signed out) |
| In-app navigation (pushState + popstate) to `/c/%E0%A4%A`, `/cases/%`, `/platform/offices/%ZZ`, then a reload | No blank tab | Drawn each time, 0 errors |
| Workspace tabs opened to malformed addresses (a link in the menu's open area): `/c/%E0%A4%A`, `/platform/offices/%ZZ`, `/front-office/leads/%E0%A4%A`; Ctrl-click `/cases/%`; then a reload | Tabs open, titled, kept on reload | Strip "Tasks / Combination / Offices / Lead" (pages name themselves over "Page"); the Ctrl-click opened a browser tab that drew `/cases/%`; the reload kept all 4; 0 errors |
| Focus after keyboard Try again on 16 staff pages (/tasks, /home, /account, /cases, /platform/templates, /platform/offices, /platform/settings, /front-office/leads, /money/invoices, /help, /platform/firm-profile, /front-office/settings/timings, /account/notifications, /platform/team, /money/trust, /platform/templates/sales.lead.acknowledgement) and 6 signed-out pages (/pricing, /portal/sample-firm/sign-in, /status, /accessibility, /sign-up, /help) | The page's own h1, in main | The h1 at 50 ms, still there at 5 s, on every page. Both nested boundaries were exercised: the inner staff one (col = DIV) and the shared Frame / portal one (col = MAIN). The search never picked an h1 outside the boundary |
| Tab pressed right after Enter on Try again | The person's focus is kept | It stayed on the control the person reached (BUTTON in main), and nothing moved it at 4 s |
| A click on blank space right after Try again (/cases) | Not stolen back | Stayed BODY at 4 s, and the h1 did not take it |
| Try again by mouse | Focus on the h1 with no focus ring drawn | H1, `:focus-visible` false |
| API answers delayed by 2 s and 4.5 s (/tasks, /platform/offices) | h1 focused | h1 focused at once (both headings are static) |
| 375, 640 (about 200 % zoom of 1280), 1024 and 1440 px | Focus on the h1, no scroll jump | H1 focused, scrollY 0 at every width (preventScroll) |
| The PR harness, second run | All pass | 41/41 PASS |

## Not reachable / not checked
- /system, /terms, /book/sample-firm and /money/pay/abc showed no route error under the switch. Those frames have no RouteBoundary
  (ADOPT-03 scope), so Try again focus cannot be tested there. Not a finding for this row.
- I found no real case (`/c/<id>`) or lead/office detail link in the sample firm, so a "loading h1 replaced by the real h1" swap was not seen.
- A real screen reader, real browser zoom (I used viewport widths instead), and the outer staff boundary failing (the switch always fails the inner one, probe=false).
