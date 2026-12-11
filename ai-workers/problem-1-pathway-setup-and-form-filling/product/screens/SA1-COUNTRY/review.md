# Review round 1: SA1-COUNTRY (R1.84 pathway set-up, R1.19 a firm is created once)

Head reviewed: `660c2a1969304afc587a6d08e67941d2ad7e30c6` (branch claude/eloquent-heisenberg-2i9xuu), diff `origin/main...660c2a19`.
Risky PR (migration + permissions): REVIEW.md §5 applies, so every Important must be fixed or resolved with a one-line reason before Approve.

**3 Important, 2 Nit, 0 Pre-existing**

Verdict: **Ship after fixes** (Changes). There is no concept.md for this row. The row says "new screen part: yes (concept addendum)", so I checked against the row's own cells and Done-when.

## What I ran (isolated copy `sa1r` on :4439, never :4400; live AI off; US$0)
* `check_sa1_country.ts`: 18/18. `check_sa1_country_browser.ts` on a fresh copy: 14/14 (axe 0 at 1440 and 1024).
* My own walk (headless Playwright, scratch script). Owner path: menu "Country", then Draft, then Activate, then confirm (double-click). Result: 1 ALLOWED line with before/after. Esc closes the dialog and focus returns to Activate. After a reload the page reads Active. Auditor: read-only, the direct POST is 403. Widths 400, 1024 and 1024 at 200 % (512 CSS px): no sideways scroll, axe 0. Sign-up page with Canada Draft shows "This country is not open for sign-up."
* Database probes (findings I1, I2): `psql` as `xr_app` inside a firm session.

## Findings
**I1 Important: missing database wall (authorisation).** `prisma/migrations/20261211053000_shared__sa1_country/migration.sql:281-328`: `plat_country` has no row-level security (`relrowsecurity = f`), and `xr_data` holds INSERT, SELECT and UPDATE on it. Every sibling platform table this console writes has forced RLS with a "no firm session" write policy: `plat_banner`, `plat_setting_version`, `plat_system_role_permission` and `plat_system_staff_country` all show `t|t`. The PF-12 (firm walls) guard misses it because `plat_` is outside its families and the table has no `firm_id`. Proof: `begin; set local role xr_app; select set_config('app.firm_id','<firm>',true); update plat_country set name='Hacked by a firm', status='DRAFT', ... returning ...` gives `UPDATE 1`. In the same firm session, `insert ... ('US', ..., 'ACTIVE', now(), 'staff:x')` gives `INSERT 0 1`. So a firm-scoped request (one bug or injection away) can close Canada or open a country with no published release and no audit line. Doing the same on `plat_banner` gives `UPDATE 0`. **Fix:** ENABLE + FORCE RLS on `plat_country`, add a SELECT policy `USING (true)` (sign-up reads it without a firm), and make INSERT and UPDATE need `platform_session_firm() IS NULL`. Add a pass and a fail line to `check_sa1_country.ts` in the shape of `check_pf114_banner.ts:202-204`. The rollback drops the policies with the table.

**I2 Important: row deviation not yet resolved (Question 1).** `migration.sql:331-332` seeds Canada ACTIVE (`seed:sa1_country`). The row's first test line says "the seeded Canada is Draft until activated", and `check_sa1_country.ts:58` asserts ACTIVE.
* *Raised clearly, not silently:* yes. It is in the PR's Questions, the migration header and the test name.
* *Sound:* yes as a stopgap. The row contradicts itself: Draft Canada versus pf5, r190 and j_19 "unchanged", and pf5 signs up before any release exists.
* *Not ready to merge as it stands:* it leaves the second half of QA-1067 open: "nothing stops a firm before a pack is released". On my fresh copy there was no published release (C2 ran as-is), yet Canada was Active and sign-up was open. It also means golden journey GJ1 ("Launch Canada", Draft to Active) cannot be walked on the demo (PR body, "On the demo").

This PR merges by itself once approved, so the Lead's choice must be on record first. **Resolve:** the tech lead answers Question 1 on the PR in one line. Either accept Active-by-seed and note that QA-1067 stays partly open, or choose Draft in the migration and add a one-line activation step to pf5, r190 and j_19.

**I3 Important: claim the tests do not prove (untested branch, wrong message).** The PR's Explainer says the invited sign-up and the email check also ask the record. Removing either check fails no test:
* `api/src/platform/firms/signup.ts:301` (invited sign-up)
* `api/src/platform/firms/signup.ts:341` (verify)

The verify-time refusal comes after `identity.confirm` has accepted the code. It answers 422, and `web/src/modules/platform/signup/verify-page.tsx:52` maps any 422 to "This link has expired or was already used.", which is the wrong plain reason for a closed country (read in code; not walked, because it needs the emailed code). **Fix:** add a pass and a fail for each door to `check_sa1_country.ts`: a link made while Active and used after Draft, and a pending sign-up verified after Draft. Then either show the server's `countryCode` words on the verify page, or answer with a distinct code the page names.

**N1 Nit: dead code / left-out work not named.** `api/src/platform/countries/service.ts:51` `activeCountries` ("the sign-up form's list") and `seedCountry` have no caller. The sign-up form still sends the literal `countryCode: "CA"` (`web/src/modules/platform/signup/signup-page.tsx:52`). That is fine with one country, but per REVIEW §1 it should be named under Questions, or the unused helpers dropped.

**N2 Nit: words.** The menu says "Country" while the page title and crumb say "Country settings" (`web/src/modules/system/placeholders/sections.tsx:18`). Currency shows "Canadian Dollar (CAD)": the code comment says "Canadian dollar", but `Intl` capitalises it. The sign-up refusal gives no next step (for example, "Contact us").

## Checks of the code (screen-review §5)
* **Correctness:** activation locks the row (`FOR UPDATE`), re-reads it, checks the release and writes one ALLOWED line in the same transaction. A refusal writes one REFUSED line after rollback. A double-click gave one ALLOWED line.
* **Migration:** additive. The CHECK and the triggers hold the code, the time zone, English and the activation pair. Delete and truncate are refused. Rollback is beside it. Prisma's schema matches.
* **Server authorisation:** `system/country:manage` is held by the Platform Owner only (Sample keys, named in the PR). Support and Auditor get 403. The gap is the database wall (I1).
* **Tests:** removing the release check fails C2 (code read). The builder's own mutation of `openForSignUp` fails C5. The doors in I3 have no test.
* **Graph:** `graph.mjs` exits 0. Both routes are named by `check_sa1_country.ts`.

## D1-D20 (one line each)
D1 7: the row is met except the Draft seed (I2). D2 6: the DB wall is missing (I1). D3 9: one record, one helper. D4 N/A. D5 9: reload, double-click and Esc all hold. D6 8: activated by and when are kept and audited. D7 N/A (no AI). D8 9: console crumb and menu. D9 9: one action, Activate. D10 8 (N2). D11 9: status pill, done message, the reason inside the dialog. D12 9: team components (screenshot `j1-draft-1440.png`). D13 9: axe 0 at 400, 1024 and 200 %, keyboard (B3). D14 9: matches the console pages. D15 10: page shows in about 170 ms. D16 6 (I3). D17 and D20: simulated only. D18 7: the record's values come from ISO/IANA lists; activation by whom is not shown on the page. D19 7: sign-up closes and opens with the status; GJ1 can't be walked on the demo (I2).

## BIC-01-BIC-20 (EXPERIENCE.md §6)
N/A: this is a console (platform) screen, outside §6's case-side scope.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). The verify-page wording end to end (it needs the emailed code). pf5, r190, j_19 and C5.1 I did not rerun; I took the builder's results.

Journey score (reviewer, the one score for this check): **8/10**. See `journey-test-reviewer-2026-12-11.md`.

Reviewer: Changes 660c2a1969304afc587a6d08e67941d2ad7e30c6

# Round 2 (diff only, `git diff 660c2a19..8c7db36f`, P-277)

Head reviewed: `8c7db36fa981e07973253d2b3fad516d0a4ce292`. I read only the four commits since round 1: 5434159b, 24e716bc, 38066928 and 8c7db36f. I reran `check_sa1_country.ts` at the head on an isolated copy (`sa1r`, :4439; stopped afterwards): **26/26**. That includes C7, C8 and the break lines F2, F3 and F4.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff)

* **I1: fixed.** `migration.sql` now forces row-level security on `plat_country`. Every session can read it (`USING (true)`). Insert and update are allowed only when `platform_session_firm() IS NULL`. This is the same shape as `plat_banner`. The Canada row is inserted before the wall goes up. C8 proves it: a firm session reads 1 row, its update changes 0 rows, its insert is refused by row-level security, and Canada is unchanged. Without the policies, the C8 fail line could not pass. Root cause fixed.
* **I2: resolved with a one-line reason, which I accept.** The PR body's "Review rounds" records it as the tech lead's Question 1, raised before the label. It states that QA-1067 stays partly open until the Lead answers, because a copy with no release still has Canada Active.
  * The stopgap keeps today's sign-up behaviour, so nothing regresses.
  * The deviation is written down in the PR, the migration and the test names.
  * Flipping to Draft later is a one-line migration plus one step in each suite.
  * The Lead's answer is still owed; it is a decision, not a code fault.
* **I3: fixed.** `signup.ts` now refuses the invited door and the verify door with 409 `COUNTRY_NOT_OPEN` and the words "Sign-up in this country is not open at the moment. Ask us when it opens again." On the web side:
  * `verify-page.tsx` shows the server's words, not "expired".
  * `invited-page.tsx` `goneOf` handles the code on submit (line 132).

  C7 has a pass and a fail for both doors: a link used after Draft gives 409 and the link stays unused; a verify while Draft gives 409 with no firm made; once Active again, the same confirmation makes the firm. Root cause fixed.
* **N1: fixed.** The unused helpers are gone, and the sign-up page's "CA" literal is named as a follow-up (Question 4).
* **N2: fixed.** The menu now says "Country settings". `check_console_routes_browser.ts` was updated to match.
* **The rest of the diff, checked:**
  * Sign-up and the private link now read the country after the field and email checks. The pf5v DW2 line was updated: a malformed code still gets its field error, and US is covered by C5.
  * The pf4s Appendix A copy lists the two Sample keys.
  * F2: a bad code gets 404 with a fixed audit target, never the raw text.
  * F3 and F4: the database checks are proved by the C1 fail line.
  * F6: focus moves to the heading after activating (browser B3).
  * Nothing new to raise.

Verdict: **Ship** (Approve). No Important is open. I2 is resolved with its reason and stays with the tech lead as Question 1.

Reviewer: Approve 8c7db36fa981e07973253d2b3fad516d0a4ce292

## Push after Approve: `git diff 8c7db36f..6307a841` (diff only)

**What the push is:** one commit, a rename only. The migration folder becomes `20261211053000_shared__sa1_country`, because it also writes `plat_system_role_permission`, and pr-rules' migration-slots step requires `shared__` for that.
* `migration.sql` is unchanged (100 % similarity).
* `rollback.sql` changes its path comment and its `_prisma_migrations` name to match.
* The comments in the schema, the service and pf4s, plus the PR body and this file's I1 path, now carry the new name.
* `git grep platform-country__sa1_country 6307a841` finds nothing left.
* The migration has never reached main or the demo, so renaming it loses no data.

**0 Important, 0 Nit, 0 Pre-existing.** Nothing to raise.

**Round count:** REVIEW.md §6 and P-293 count a push after Approve as a round. Rounds 1 and 2 are used, so this is round 3. Round 3 needs the tech lead's `Lead allows round 3:` line on the PR, or a fresh reviewer's `Fresh reviewer:` line. The pure-merge exception does not apply, because the push touches the PR's files. My verdict on this diff is **Approve, with no finding**. The `Reviewer:` line for 6307a841 is held back until the Lead's line is posted.
