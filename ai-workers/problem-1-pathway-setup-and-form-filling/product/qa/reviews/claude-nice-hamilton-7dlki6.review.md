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

---

# Round 2 (diff only, P-277): `d340171b55..12aceed534`

Head reviewed: `12aceed534adb7c32c01066f9abce82002993c62`. I read only `git diff d340171b5553dec5531ee2cf5bad62894ab709d4..12aceed534`
(5 commits, 10 files) and raise nothing outside it. Still a risky PR (§5, staff permissions and a no-session door): each
round-1 Important is checked fixed below.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

## What I ran (isolated copy `rev117b` on :4831, never :4400; AI_LIVE=off; US$0; stopped after, database removed)
* `tests/check_pf117_staff_browser.ts 4831 xr_studio_rev117b` at `12aceed534`: **61/61, exit 0**, including the new Admin,
  Support, Cancel invite, Owner-reason, token-cleared and focus-return checks.
* Not re-run: j_117, qa_r117_qa875, check_pf1_module_routes (builder's runs, 15/15 twice, 2/2, 28/28; the diff does not
  touch their code paths beyond what the browser check above covers).

## Round-1 Important findings
1. **Stray `web/src/modules/_pf1_app/routes.tsx` (stray test artifact): closed.** Deleted in 7142e8eaea; nothing under
   `_pf1_app/` is tracked at the head. Root cause fixed (the file is gone), not a symptom.
2. **SA7-D5 ("Manage staff" is the Platform Owner's alone) checks that could not fail (test proves nothing): closed.**
   `tests/check_pf117_staff_browser.ts:128-148`:
   * The `if (hasStaff)` branch is gone. Support must have no Staff link (count === 0), and typing `/system/staff` must show
     the no-key words with no list, Invite or row action.
   * Firms now waits for a row or the error before counting Change (`:135`), not a fixed 1.5 s.
   * A seeded Admin pass. The check asserts the exact action list on an active Support row (`["end","deactivate"]`, `:144`).
     Removing the `manage` gate in `actionsFor` (`staff-contract.ts:56`, which would add `reset`) or the `remove` gate
     would now fail it. It also asserts nothing is offered on the Owner's row (`:145`) and that the server refuses the
     Admin's deactivation of the Owner (403, Owner stays ACTIVE, `:146-147`).

## Round-1 Nits and Questions (for the record)
* Nit 3 (one country only): fixed. `staff-page.tsx:37-38, 44` takes a comma or space separated list, checks
  each code and sends them all.
* Nit 4 (stale Firms header comment): fixed, `firms-page.tsx:6`.
* Nit 5 (the account-manager column past the table edge at 1024): not touched. Still a Nit, does not block.
* Question 3 (Cancel invite untested): now tested (`check_pf117_staff_browser.ts:113-118`: row reads Setup incomplete, the
  link answers 410).

## Breaker round 1
* **M1 (stray fixture): closed** (same as Important 1).
* **M2 (inviting a Platform Owner needs a reason the form lacked): closed.** `staff-page.tsx:37, 44, 68` shows a Reason field when
  Platform Owner is ticked. It refuses an empty reason before sending, and sends `reason` only with that role. That
  matches the server rule at `staff.ts:117` (the role, given or removed, needs a reason). The server's `fields.reason`
  would also land on the field. Tested both ways: refused with nothing created, then sent with a reason
  (`check_pf117_staff_browser.ts:95-104`).
* **m1 (token left in the address bar and history): closed.** `accept-invite-page.tsx` removes the fragment with
  `history.replaceState` on mount and on each new link, the same way the sibling pages do. Asserted at
  `check_pf117_staff_browser.ts:51`.
* **m2 (a newer link opened in the same tab is ignored): closed.** A `hashchange` listener reads the new token. A counter in
  the query key and on `Steps` makes the same link opened again read afresh. Since the fragment is always cleared, any
  link click changes the hash and fires the listener. Exercised by `:52` (`goto(fresher)` in the same page, the used link's
  410 words).
* **m3 (focus lost after the Staff dialogs close): closed.** All three dialogs pass `returnFocus` (the shared `Dialog`'s
  `onCloseAutoFocus`, `controls.tsx:89`). Focus returns to the opener's button, found again by a selector after the list
  is read again, or to the heading when that row's button is gone. Asserted after an invite through step-up (`:105`).
  The row-action and handover return paths are by reading only.
* **m4 (list stale after a refusal): closed.** `ActionDialog` now calls `refresh()` on a refusal (`staff-page.tsx:92`).
  Not covered by a test (a two-tab race); acceptable for a minor.
* **m5 (Admin offered doomed actions on the Owner's row): closed.** `actionsFor(status, keys, privileged)` drops `end` and
  `deactivate` on a Platform Owner target unless the actor holds Manage staff. That is the server's own rule
  (`staff.ts:106-107`, `PRIVILEGED_TARGET`). Asserted at `:145`.

## Scorecard change
* D16 testability 3 → 4: Important 2 is closed and Cancel invite is covered. m4 and two of the focus-return paths are still
  untested.
* D1 → 4 stays (Nit 3 closed; SA-7-47 per-firm override is still the open Question 1 for the tech lead).
* Journey score unchanged at **9/10, pass**: the diff changes no journey step's outcome. Report:
  `product/screens/PF-117/journey-test-reviewer-2026-12-05.md`.

## Open
* No open Important. Nit 5 and Questions 1, 2 and 4 from round 1 remain for the builder and tech lead; none blocks.

**Verdict: Approve**

Reviewer: Approve 12aceed534adb7c32c01066f9abce82002993c62

---

# Round 3 (Lead 37's request): head `0553ec47b7`

Lead 37 asked for a verdict on the current head. That request is the round-3 permission (REVIEW.md §6). Head reviewed:
`0553ec47b7965cb85234c9b08ed41c8e2fa9d65b`.

**0 Important, 1 Nit, 0 Pre-existing**

## 1. Diff since round 2 (`12aceed534..0553ec47b7`, P-277)
* Three commits (8c3b2c0dcc, 017561dcde, 0553ec47b7) and four files, all under `product/qa/reviews/`: `.review.md`,
  `.break-report.md`, `.pr-body.md` and `.pr-comments.md` (new). No app, test or tool file changed.
* The claims match the reports:
  * Reviewer r2: Approve 12aceed534, 0 Important.
  * Breaker r2: Approve 12aceed534. M1, M2 and m1 to m5 are closed. n1 (a reload during step 2 shows "Link not working") is a Minor kept for a follow-up.
  * The fix commits named in the PR body and comments are right: 7142e8eaea for I1, I2 and M1; 6ffde558fd for M2, m1, m3, m4 and m5; 1b92b8990d for m2.
  * The Nit outcomes match round 2's list.
  * The new Question 3 (no per-firm choice in the handover prompt, and roles cannot be changed on screen) repeats round 1's open question. It asks for no new scope here.

## 2. Whole change against main (`git diff origin/main...0553ec47b7`)
* **Base.** The merge base is `68d3f27975`. Main reaches it through #5260's merge (115e88aedc).
  * Part 2 is on main. #5260's last commits only re-stamped its migration, and part 3 names no migration.
  * The diff has 16 files, all part 3's:
    * the Staff, accept-invite and Firms pages, `staff-contract.ts`, the client `accountManager` field and the route;
    * the browser check, j_117 and the one BUILT entry in `check_console_routes_browser.ts`;
    * `MODULE.rows/PF-117.md`, `qa/built/R1.117.md`, the review records and the reviewer's journey report.
  * Nothing is outside R1.117's scope.
* **It applies cleanly.** `git merge-tree --write-tree origin/main 0553ec47b7` gives no conflict. No file main changed
  since the base touches the system module or staff code.
* **On the merged tree.** I built a throwaway worktree of that merge (scratch merge commit 33f424acd3, never pushed) and ran
  an isolated copy `rev117c` on :4841. Settings: AI_LIVE=off, local identity, US$0. Never :4400. Each copy was stopped
  after and its database dropped.
  * `check_pf117_staff_browser.ts`: **61/61, exit 0**.
  * `check_console_routes_browser.ts`: **11/11, exit 0**.
  * `journeys/j_117.ts` on a fresh copy: **15/15, exit 0**.
  * The copied node_modules had react-router-dom 7.18.2; main pins 7.18.7. That is a patch bump, so it does not affect this result.

## Findings
* **Nit 1 (stale test count in a record, symptom).**
  * Where: `product/qa/built/R1.117.md:1` says `check_pf117_staff_browser.ts (52/52)`. The check has had 61 steps since round 1. This line lands on main.
  * Also stale: `qa/reviews/claude-nice-hamilton-7dlki6.pr-body.md:38-39` (the neighbour suites' "check_pf117_staff_browser 52/52" and the mutations' "50/52") reads as current. Those runs were from before round 1.
  * Fix: put 61/61 in R1.117.md, and label the pr-body's 52-step runs "before round 1". This does not block.

## Open
* No open Important. Still open from earlier rounds, none blocking: breaker n1 and its header-comment Nit
  (`accept-invite-page.tsx:4`), round-1 Nit 5, and Questions 1 to 3 for the tech lead.
* Journey score unchanged at 9/10, pass. There is no app change since round 2, and j_117 passes on the merged tree.

**Verdict: Approve**

Reviewer: Approve 0553ec47b7965cb85234c9b08ed41c8e2fa9d65b
