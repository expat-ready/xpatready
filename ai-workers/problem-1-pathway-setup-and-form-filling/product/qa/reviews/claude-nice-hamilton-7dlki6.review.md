# PF-117 part 3 (R1.117, our staff administration: the Staff page, the accept-invite page, Firms' account manager): review round 1

Branch `claude/nice-hamilton-7dlki6` at `d340171b55` (full SHA below). Only `git diff origin/claude/loving-turing-h8b6gp..d340171b55`
is reviewed (part 2, #5260, is reviewed separately). Root `REVIEW.md` governs. I treat this as a **risky PR** (§5): it puts
the screens on staff permissions and on a no-session sign-in door (accept-invite), so each Important must be fixed or
resolved with a one-line reason before Approve.

**2 Important, 3 Nit, 1 Pre-existing**

**Verdict: Changes** (Ship after fixes). The screens do what the PF-117 "Part 3" row asks, and they behave correctly in a
browser. Both Important findings are cheap to fix: a stray test file in the last commit, and permission checks that pass
whatever happens.

## What I ran (isolated copy `rev117` on :4791, never :4400; AI_LIVE=off; US$0; stopped after, database removed)
* `tests/check_pf117_staff_browser.ts 4791 xr_studio_rev117`: **52/52** on my own copy.
* `tests/check_console_routes_browser.ts`: **11/11** (the new Staff marker; Support still reads the no-key words).
* `graph.mjs --check`: exit 0. G3 lists the staff, handover, account-manager and invite routes as reached by no test.
  That is a limit of the tool, which cannot read `systemApi(`/staff/${id}/${path}`)` template paths: the browser check
  reaches all of them except cancel-invite (Questions).
* My own browser walk (scripted Playwright, headless, through the screens only):
  * **Admin** (seeded `platform-admin`): no Invite button. Rows offer only End sessions and Deactivate. Deactivating the
    Owner is refused in the server's words ("Only a Platform Owner can do this to a Platform Owner.") and the Owner stays
    ACTIVE. Firms shows Change.
  * **Owner** at 1440, 1024, 400 and 720 css px (200 % of 1440): no page-level sideways scroll. axe finds 0 on Firms.
  * A long non-Latin name wraps.
  * Double-clicking Send invite creates one person and one invite.
  * A junk token shows "This invite link is not one we know…".
  * The Account manager dialog, when the manager is unchanged, shows the server's 409 words.

## Findings

**1. Important: a stray test file is committed.** Bug class: stray test artifact (judgement rule 12: every file in the diff
belongs to the row).
* **Where:** `web/src/modules/_pf1_app/routes.tsx:1-3` (added in d340171b55).
* **What it is:** PF-1's temporary "Clash" module from `tests/check_pf1_module_routes.ts:114`
  (`tempModule("app", …"Clash")`). That check run left it on disk, and the commit staged it. My checkout already shows it
  deleted by a later run of that check.
* **Effect:** the demo build skips `_*` folders (`modules.tsx:28`), so the demo is unaffected. But every fixture build
  (`VITE_MODULE_FIXTURES=1`) now loads a module that claims `/sign-in`, `/inbox`, `/c/new` and others, so `modules.tsx:87`
  throws. In `check_pf1_module_routes.ts` the fixture page and the "modules open beside it" assertions (lines 88-96) then
  fail on a blank app.
* **Fix:** `git rm -r web/src/modules/_pf1_app`, and stage paths by name.

**2. Important: the SA7-D5 ("Manage staff" is the Platform Owner's alone) permission checks pass whatever happens.** Bug
class: test proves nothing.
* **Where:**
  * `tests/check_pf117_staff_browser.ts:315-317`: Support holds no `system/platform-user:list`, so `hasStaff` is always 0.
    The check always takes `ok("…no Staff link", true)`, and the claimed "Support sees the list with no Invite button and
    no row actions" never runs.
  * `:319`: counts Change buttons after a 1.5 s wait, whatever the page shows.
* **What stays unproved:** the PR claims "actions by status and key (manage …; remove …; SA7-D5)". That split is
  `actionsFor`, `staff-contract.ts:319-328`, and no test covers it: with the key check removed the 52 checks would still pass (by reading the test; not run). The behaviour is
  right today (my Admin walk), but nothing would catch a regression.
* **Fix:** replace the trivial branch with an Admin pass:
  * The Admin sees Deactivate and End sessions, and no Invite, Resend, Cancel, Reset or Reactivate.
  * The Admin's Deactivate on the Owner row shows the server's refusal.
  * Assert Support's no-key words on `/system/staff`.
  * Wait for the Firms table (or its no-key words) before counting Change.

**3. Nit: the Invite form takes one country only.** Bug class: requirement narrowed.
* **Where:** `staff-page.tsx:41` and `:63`.
* **Requirement:** SA-7-5 and SA7-D15 say "countries (pre-set to Canada)", and the server's `InviteBody.countries` is an
  array (`staff.ts:50`). A Content publisher for two countries cannot be invited as one, and no screen changes countries
  later.
* **Fix:** accept a comma-separated list (or chips) and send them all.

**4. Nit: the Firms page header comment is now wrong.** Bug class: stale comment. `firms-page.tsx:6` still says "Read
only: no row action", but the PR adds Change. Fix: reword the comment.

**5. Nit: at 1024 px the new Account manager column, with its Change button, is past the table's edge.** Bug class:
responsive layout.
* **Measured at 1024:** the table's scroll region is 947 px of content in 782 px. The table already overflowed by about
  37 px before this column (128 px) was added.
* **Access:** the region is focusable, so Tab still reaches Change, and axe finds 0.
* **Fix:** keep the column visible at 1024, for example by narrowing the Cases column or folding the column under the firm
  name.

**6. Pre-existing: times are shown in UTC.** The console shows every time in UTC (`contract.ts:68` `momentWords`; the
"Times in UTC." lead on Firms, Support and now Staff). SA7-D15 says "Times on screen use each viewer's own browser
timezone". For a later row; not this PR.

## Requirement fit (BACKLOG PF-117 "Part 3", SA-07 v2.17)
* **Met:**
  * The list, its filters and Show deactivated (SA-7-15).
  * The Invite form with each role's one-line job and Country pre-set to CA only for Content publisher (SA7-D15), apart
    from Nit 3.
  * The six row actions, each gated by keys (SA7-D5).
  * Step-up through "Confirm it's you" whenever the server asks; the server holds `@SystemStepUp` on every change (SA-7-10).
  * Deactivate and Reset each need a reason, and Reset also needs the identity tick.
  * The handover prompt "Move all N firms", with Later (R9-23, SA-7-30).
  * "account manager inactive" on Firms, shown to staff only.
  * Change to reassign a firm's account manager (SA-2-26).
  * The accept-invite page under the console frame, with no console token sent and the token in the fragment and body
    only (QA-875). Reloading after step 1 resumes at step 2 (the server's `next`).
* The firm-page field is a column on the Firms list (builder's Question 2). I agree, since there is no firm panel
  (Lead 26 Q3).

## Scorecard
* D1 requirement fit 4: met as listed; Nit 3.
* D2 data integrity 4: a double-click makes one invite, and the server refuses a repeat (409).
* D5 stability and recovery 4: reloading accept-invite resumes; every refusal is in words; Clear filters works.
* D8 orientation 5: breadcrumbs and the console frame on both pages.
* D9 flow 4: each status shows only its own actions; the handover follows deactivation at once.
* D10 language 4: plain words. "Reset two-step" and "second step" are both used, but read clearly.
* D11 feedback 5: a done line after every change; errors on the field.
* D12 visual 4: screenshots at 1024 and 1440 are clean; Nit 5.
* D13 accessibility 4: axe 0 at 1024 and 1440; the invite can be sent by keyboard alone; 200 % zoom has no sideways scroll.
* D14 team look 5: the console's own controls.
* D15 speed 4: no request per row; the account-manager dialog makes 2 list reads on opening. Not timed.
* D16 testability 3: Important 2, and cancel-invite is untested.
* D18 provenance 4: reasons are kept on the audit trail.
* D3, D4, D6, D7, D19: N/A (staff console, no content and no AI).
* D17 and D20: simulated only.
* BIC-01 to BIC-20 (`EXPERIENCE.md` §6): N/A. This is our staff console, not a case-side screen (§6 scope).
* Journey score (reviewer, the one score for this check): **9/10, pass**. Report:
  `product/screens/PF-117/journey-test-reviewer-2026-12-05.md`.

## Questions (left-out work, P-582)
1. **SA-7-47 ("Must for launch"):** a per-firm override in the handover prompt is not built; the prompt offers only
   "Move all", while part 2's `HandoverBody.firms` already takes a list. Single firms move later through Firms → Change.
   The Part 3 row does not cite SA-7-47 (SA7-X26 Pending). An X-row, or accept?
2. **Changing an existing person's roles or countries** (SA-7-12, `PUT /staff/:id/roles` on main) has no screen. It is
   not in Part 3's list.
3. **Cancel invite** is reached by no test (neither the browser check nor j_117).
4. **The builder's Questions 1 and 2:** I agree with both recommendations.

## What I could not check
* A visible, unaided walk by an intended user (D17, D20).
* A real screen reader.
* LCP and CLS budgets (I did not run `JOURNEY_STRICT=1`).
* `j_117.ts` and `qa_r117_qa875.ts` on my copy (read, not run).
* The Cognito path (R1.5, held).

Reviewer: Changes d340171b5553dec5531ee2cf5bad62894ab709d4
