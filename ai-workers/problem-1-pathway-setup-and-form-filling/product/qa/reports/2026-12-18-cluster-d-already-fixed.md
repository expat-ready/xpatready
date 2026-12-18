# Cluster D (primary button height): already fixed on main, handed to QA-RETEST-1218, 18 Dec

Brief CL-D (Lead 19). Lead 19's ruling, 16:1x IST: a row already fixed on main goes to the qa retest lane (QA-RETEST-1218), naming the main commit that fixed it, with no builder PR. Only rows that still fail on main are built.

**Result: neither row still fails on main. No app code is changed and no builder PR is opened.**

| Row | Fixed on main by | Main commit | Measured on main (fresh isolated copy, configured checkpoint, 18 Dec) |
|---|---|---|---|
| QA-1111 | #7485 (bulk Minor group H), merged 17 Dec 05:47 UTC | `ba41766aab8786a5bd5521bbfd2811953481774a` (merge); branch commit `410b06ef0a` "QA-1111, QA-1122 — below 640 px a filled (primary) button is at least 44 px tall" | 390 px: Programs "Add combination" 44 and card "Open" 44; Configuration › Documents "Add a document" 44 and "Confirm who can apply" 44; case page "Ready to file" 44 and "Next" 44 |
| QA-1122 | the same: #7485 | `ba41766aab8786a5bd5521bbfd2811953481774a` | 390 px: case page "Ready to file" 44 and "Next" 44; library field "Save placement as draft" 44 |

* **The fix:** `web/src/components/ui/controls.tsx`, `buttonVariants` default (filled) variant `max-sm:min-h-11`. Below 640 px every filled shared Button is at least 44 px tall, whatever its size. At 1440 px the sizes are unchanged: 32 px (sm), 36 px (default) and 40 px (lg).
* **Check on main:** `studio/tests/check_minor_batch_h_browser.cjs` (from #7485), 35/35 on an isolated copy of main `cb4c510b` (:4441). Its QA-1111 lines cover 375 px on `/`, Configuration › Documents and the case page, plus the 1440 px fail side.
* **Probe at 390 and 1440 px:** every visible `[data-slot=button]` with `bg-primary` on `/`, Configuration › Documents, the case page (SAMPLE-VV-FAMILY-1), `/platform/team`, `/library/fields/<key>` and `/cases`. At 390 px all of them measured 44; at 1440 px they measured 32 or 36. The probe was a one-off scratch script; this note keeps its output (the table above).
* **Not measured directly:**
  * the sign page's "Send me a code", "Continue to sign" and "Pay CAD 250.00", because the sign page needs a signing link;
  * "Invite people", which did not appear on `/platform/team` for user-O.

  All of these are the same shared `Button` (`sign-page.tsx:221` uses size lg; `team-page.tsx:45` uses the default size), so the same rule covers them. The retest lane should measure them.
* **For QA-RETEST-1218:** retest QA-1111 and QA-1122 at 375 and 390 px, including the sign page and "Invite people", and close them in `qa/BUGS.md` naming #7485 / `ba41766aab`. This note does not edit `qa/BUGS.md`, which is the qa lane's file.
* **Duplicate check (18 Dec):** no open PR or branch names QA-1111 or QA-1122. Open PR #7679 (UI-8) touches `controls.tsx`, but only `Field`, not `Button`.
* Live AI off, US$0, never :4400.
