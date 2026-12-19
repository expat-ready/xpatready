# CORP-HIDE-RETAIL: fresh reviewer, whole head (REVIEW.md §6)

PR #7871, branch `claude/runtime-corp-hide-retail`, head `f3fd8cd99eef759779d3fb956fa19e1063849507`, read as
`git diff origin/main...f3fd8cd99e`. A fresh context: I read no earlier review, break report or journey file before
writing this. Spec: brief `night/briefs/2026-12-19-4.md` (on `lead/2026-12-18-l21b`) as amended by Lead 21; PR body
`qa/reviews/claude-runtime-corp-hide-retail.pr-body.md`.

**1 Important, 3 Nit, 1 Pre-existing.** Journey score (reviewer role) **9/10**, pass.

## Done-when test, run by me
`zsh studio/tools/isolated.sh fresh_corphide 4465 start --ttl 60 PLATFORM_IDENTITY=local && trap … stop EXIT && npx --prefix studio tsx studio/tests/check_corp_hide_retail.ts 4465 xr_studio_fresh_corphide`
gave **39/39 passed, exit 0** on three fresh copies (port 4465, never :4400; each copy stopped and removed at the end).
Live AI off, US$0. Each Done-when line has a pass and a fail: on = all five places at 1440 and 390 (H1); off = none
(H2), with the API answers and one audit line; off refused with a company client, a corporate prospect, a lost
prospect (named as lost) and a closed corporate case (H3, H3b); Case Officer 403 with nothing changed (H4); other firm
compared before and after (H5, audit count); records added after off bring the items back, employer routes 200 (H6);
Sales / Intake (H7); old addresses (H8); failed read in words (H9). I did not rerun CORP-NAV and CORP-FILTERS (the PR
reports 44/44 and 46/46 at 8b2defb34f; round 3 touched only the Settings row); CI's `pr-suites` is the proof there.

## Spec check (Lead 21's amended rule)
* **One place on the server:** `corporateShown` (`api/src/case-delivery/corporate/employers.ts:52`) holds "switch on OR
  any corporate record"; `corporateOffered` (`api/src/case-kind.ts:24`) and `module()` (`employers.ts:110`) both AND
  it with the plan. Records counted: company clients, corporate prospects open and lost, corporate cases in any state
  (LMIA file, position link, worker link, or a company client's case). Met.
* **Off refused with records, Lost named as lost:** `features/corporate-work.ts:43-62`, under the firm's advisory
  lock, inside the transaction that writes. Met. A record made in a race just brings the items back (the OR rule), so
  no lock is needed on the record side. Met.
* **Employer routes never read the switch:** `CorporateEmployers.on` is the plan only (`employers.ts:82`). Met (H6).
* **Old address ignored; failed read in words:** Pipeline drops `?type=`, Reports drops `clientType` once the answer
  is `false`; Settings shows "Could not load We also work for employers". Met (but see Nit 1).
* **Not a permission; no migration; `frame.tsx` untouched:** confirmed in the diff.
* **Server authorisation:** PUT is `@PermissionKeys(agent/firm-capability:manage)` and checked again in the service;
  GET is any staff member (it says only on/offered/canChange). Same value again writes no line (`changed: false`).

## Findings
1. **Important: files outside the row (rule 12, "every file in the diff belongs to the row"), bug class "stray
   generated files".** `product/screens/pf-r3-reports/screenshots/{billing-finance-1440,case-officer-1440,owner-1440,owner-375}.png`
   are changed in commit f3fd8cd99e. They are PF-R3 Reports' evidence screenshots, rewritten by running
   `tests/check_pfr3_reports_browser.ts` as a neighbouring suite, and are not part of CORP-HIDE-RETAIL. Failing
   scenario: merging this PR replaces another screen's reviewed evidence with pictures from this branch's test data.
   Fix: `git checkout origin/main -- ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/pf-r3-reports/screenshots/`
   and push; check `git diff --stat origin/main...HEAD` after suites. Root cause, not symptom: the file list.
2. **Nit: the old address can be sent once while the answer is still loading, bug class "loading-state race".**
   `web/src/modules/platform/reports/reports-page.tsx:102` drops `clientType` only when `corporate === false`; while it
   is `null`, the query (enabled by the dashboard and filter reads, line 111) can go out with `clientType=CORPORATE`
   and its numbers show for a moment under a page with no Client type control. H8 passes because `/runtime/corporate`
   usually answers first, so "never sent" is not guaranteed. Fix: `f = corporate === true ? read : { ...read, clientType: undefined }`.
3. **Nit: header words are now untrue for the page's own third switch (rule 99, wording).**
   `web/src/modules/platform/settings/advanced-page.tsx:67` says "each is on unless an Owner or Admin turns it off",
   but "Client portal for new cases", on the same page, is off by default (`portal-switch.ts:4`; seen Off on a fresh
   copy). Fix: name the three switches that start on, e.g. "Escalation, At-risk marks and We also work for employers
   are on unless an Owner or Admin turns one off."
4. **Nit: stale file pointers, bug class "doc drift".** `api/src/features/corporate-work.ts:2` and
   `api/src/features/MODULE.rows/CORP-HIDE-RETAIL.md:1` say the setting is in `case-kind.ts` (it is registered in
   `employers.ts:42`); `corporate-work.ts:5` points to `corporate-work.tsx` (the file is `web/.../corporate-choices.ts`).
5. **Pre-existing: two plan reads with different clocks, bug class "split source of truth".** `module()` reads the plan
   with the platform clock (`employers.ts:83`), `corporateOffered` with `Date.now` (`case-kind.ts:26`); on main already.
   With a simulated clock across a plan change, the menu and the list filter could disagree. Later row: `module()` calls
   `corporateOffered(this.db, ctx.firmId)` (or both take the clock).

## Journey test (reviewer role), score 9/10
Report: `screens/CORP-HIDE-RETAIL/journey-test-reviewer-fresh-2026-12-19.md`. Owner, keyboard only, Tab to the switch
and Space: Off in 86 ms, toast "We also work for employers: turned off", the menu and the Cases filter are gone, and it
stays Off after reload; no sideways scroll at 1024 or 390; with a corporate prospect on file the row says why in plain
words and stays On; a Case Officer sees "Only an Owner or Admin can change this", and a click changes nothing. The half
point lost is on "plain words" (Nit 3). Not checked: axe (not installed in this copy), a real screen reader, 200 % zoom.

## Questions (left out, for the Lead's register)
* Other places that still offer corporate work while hidden are outside the brief's five (for example a new case's
  Pathway list, if it offers a CORPORATE Pathway): named here so the Lead can decide whether it needs an X-row.
* Who switches Maple & Harbour off on staging for Monday's take (the PR body asks the same; this PR changes no firm).

Fresh reviewer: Changes f3fd8cd99eef759779d3fb956fa19e1063849507

## Round 2 (diff only): `git diff f3fd8cd99e 7f9f3a5fc3`, head `7f9f3a5fc303725be6cbd84492a9482e44162b54`
**0 Important, 0 Nit, 1 Pre-existing** (finding 5, unchanged; no new finding).
* Finding 1 (Important, rule 12): **fixed** in 6a2e498483. The four pf-r3-reports screenshots are back to main's files;
  `git diff --stat origin/main...7f9f3a5fc3` lists no png and no file outside the row. Root cause fixed (the file list).
* Finding 2 (Nit, Reports race): **fixed** in 7f9f3a5fc3, `reports-page.tsx:103`. The address's client type is used only
  when `corporate === true`, so it is never sent while the answer is loading or hidden.
* Finding 3 (Nit, header words): **fixed**. The header now says "Only an Owner or Admin can change them; every change is
  recorded in the Activity log." That holds for all three switches: the portal default's key
  (`agent/portal:configure-policy`) is granted to OWNER and ADMIN only (`pf3_platform_tables/migration.sql:882-883`).
* Finding 4 (Nit, stale pointers): **fixed** in `corporate-work.ts:2,5` and `MODULE.rows/CORP-HIDE-RETAIL.md:1`.
* Finding 5 (Pre-existing): left for a later row, as agreed.
* Rerun on my own copy (port 4465, one command, then stopped and removed): `check_corp_hide_retail` **39/39, exit 0**.
  I did not rerun `check_pf121_switches_browser` (the builder reports 35/35); the header text it might read is the
  only change near it, and CI's `pr-suites` covers it.

Fresh reviewer: Approve 7f9f3a5fc303725be6cbd84492a9482e44162b54
