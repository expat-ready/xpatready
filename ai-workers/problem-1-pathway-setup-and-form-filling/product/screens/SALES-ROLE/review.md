# SALES-ROLE review, round 1 (R1.1, the Sales / Intake starter role; founder P-1049; SA-06 v3.20 SA6-D12)

Reviewed: `claude/eager-volta-1gocp7` at **3566e2f80a2a7349ff03651dd3056676f7e8ab42** against origin/main 5aebbcb22b. Fresh context, did not build it.
Risky PR (REVIEW.md §5: permissions, schema, migration): every Important is fixed or resolved with a one-line reason before Approve.
Note: during this review the builder pushed 280f78484d and e5ba245e2e into the same checkout (breaker round 1). Those are
**not** reviewed here; they are the round-2 diff (`git diff 3566e2f80a..HEAD`). Where they touch a finding, it says so.

**2 Important, 3 Nit, 2 Pre-existing**

## What I ran
* `npx tsx tests/check_sales_role.ts 4448 sales_rev` on 3566e2f: **54 passed, 0 failed, exit 0** (~5 min, isolated copy).
* Key matrix from the copy's database: all six existing roles hold `agent/case:show`, `agent/client:view.own`, `agent/case:view.own` and `:view.all`; SALES_INTAKE holds the 21 listed keys and none of `case:show`, `case:edit`, `client:show`.
* My own GET sweep of every route (tests/lib/routes.ts), as Sales and as a no-key staff member, bearer mode on 3566e2f; x-staff-session mode ran ~04:41 and may have run on 280f78 code (see the note above).
* Headless browser walk as Sales at 1440, 1024 and 400 px, axe 2.2 A/AA. It ran on e5ba245 code (the shared checkout moved), so for the UI I judged 3566e2f from its source.

## Questions from the brief, answered
* **Does any existing role gain access?** No. Every role holding `agent/case:show` also holds `agent/client:view.own` (DW1 checks this). `forRequest` (case-person.ts:33) already gave every `case:show` holder the case duty on a GET. So the new client-list key (features/clients.ts:21) and `listsCasesOnly` (runtime.ts:1249) change nothing for the six existing roles. Role rows are global, and custom roles stay deferred (BACKLOG X-1, P-572), so no firm can hold `view.own` without `show` today.
* **Can Sales reach a case detail, a form, a document or an invoice?** No. `forRequest` never upgrades Sales: it has no `case:show`. `reach`/`mayReach` (runtime.ts:170-205) still require the case duty. My sweep showed no `/api/runtime/cases/:id/*` or `/clients/:id*` GET answering 2xx, and no invoice, payment, form or settings route either. DW3 sweeps every keyed route (403 exactly when a key is missing). The breaker's write sweep agrees (break-report.md "What held").
* **Does the list leak detail?** Yes, at 3566e2f. See finding 1.
* **Missed role-name switches?** None. Grepping the whole studio for the role names turns up the PR's table plus false positives that are only constant names (`READ_ONLY` in client-money/reads/payments.ts, settings/profile/service.ts, assessment-panel.tsx, identity-panel.tsx, sales/contract.ts, complaints/contract.ts; `READ_ONLY_WORDS` in engine/runtime/review.ts; a test fixture in notification-prefs-port.contract.ts). reports/contract.ts `defaultDashboard` falls back correctly, and Reports refuses in words.
* **Is the test sound?** Mostly. DW1, DW2 (both ways per declared key) and DW3 (full keyed sweep) are strong, and the claimed mutations would flip them. The gap is finding 1: DW4 checks only the list with no query.

## Findings
1. **Important: list-only role gets case detail through the list's filters (missing auth check / data over-exposure; root cause).** api/src/runtime.ts:1220 lets a `case:view.own` holder into the whole `list()`. That function was written for case-duty holders, so:
   (a) runtime.ts:1245: `?client=<login>` adds `people` to every row (each person on the case, with name and role). The client login is on every list row, and the web page `/cases/clients/:login` (cases.tsx:400-440) shows these people to Sales by URL. The breaker saw the Sample family's four names.
   (b) runtime.ts:1275 `searchWhere`: `?q=` matches a person's name and an IRCC application number, so Sales can check whether a named dependant or an application number is on file (cases.tsx:163 even tells them so).
   This goes beyond the row ("the list only", P-1049) and the PR's own Done-when line "the client and case lists are visible but read only". The test does not prove the claim: check_sales_role.ts:170 checks `people` only with no `client` parameter, and its name says "unless one client is asked for".
   Fix: in `list()`, a reader without the case duty gets no `people` and a search over case number and own reference only, with a DW4 pass/fail pair for each. *Round 2:* 280f78484d appears to do exactly this (`listOnly`, `searchWhere(words, listOnly)`, two new DW4 cases). My x-staff-session probe (`?client=user-P` returned 200 with no `people`) most likely ran on that code.
2. **Important: write actions offered to a read-only role (claim not met, SA-6-56 rule 7 "hidden, not greyed", which this PR cites).** web/src/runtime/cases.tsx:247 always shows **Open a case** on /cases, and cases.tsx:422 always shows **Open a case for {name}** on `/cases/clients/:login`. For Sales, each opens the full New case form, which then fails ("does not hold the case duty"; breaker #3). The row says the lists are read only.
   Fix: hide both when the signed-in person lacks `agent/case:create`, as clients.tsx:224 already does for New case. *Round 2:* e5ba245 hides the /cases button only (my walk: not visible). On e5ba245, `/cases/clients/user-P` still shows "Open a case for Client A", and its People column now says **"No one added yet"** on a case that has people. That wording is untrue, so the page should be refused or show no People column for a list-only reader.
3. **Nit (business language, rule 99): wrong refusal words.** runtime.ts:169 tells a signed-in Sales person "{name} (simulated) works on configuration, not on cases" on every case address. *Round 2:* e5ba245 rewords it, and adds a DW4 test for the new words.
4. **Nit (wording): actions Sales cannot take.** clients.tsx:170 says "open its case from the client's page", and clients.tsx:221 offers **Try again** on a 403 that cannot succeed. *Round 2:* both changed in 280f78/e5ba245.
5. **Nit (noise): one failed call on every page load for Sales.** `GET /api/runtime/corporate` answers 403 on every page (my walk: 3-4 failed requests per page; breaker #8). Under `JOURNEY_STRICT=1` the console errors would fail a strict journey. Fix: skip the read when the person holds no case key (or answer 200 `false`).
6. **Pre-existing (menu shown to every role):** web/src/modules/platform/home/release-one-menu.ts:12-21 shows Reports, Complaints, Unmatched, Settings and Web form to every signed-in staff member, and each page refuses in words. That is by design (BK-384), and Read only sees the same. The brief's "default: no access" for the side menu is therefore not met for any limited role. It needs a later row, not this PR (the PR body's frame.tsx line should say that rather than "key-driven").
7. **Pre-existing (scope not applied):** api/src/clients.ts:99-120 ignores the `client:view.own` / `:view.all` pair (SA-6-24). Every holder sees every client of the firm. Sales holds `view.all`, so nothing changes today.

## Standards and the rest
* Migrations: the enum value goes in its own migration (PostgreSQL cannot use a new enum value in the transaction that adds it), then 21 data rows. Both are additive with written rollbacks. They applied on the fresh copy (three times here). I did not repeat the seeded-database apply.
* D1 requirement fit: partly, because of findings 1 and 2. D2 data integrity: met (no new write path). D8 orientation: met (crumbs "Clients and cases"). D9 next step: partly (finding 2). D10 words: partly (findings 3 and 4). D11 feedback: met. D12/D14 look: met (screenshot at 1440 px: team tokens, plain-text numbers). D13: axe clean and no sideways scroll at 400, 1024 and 1440 px; the keyboard order runs top bar, menu, search, table. D15: pages settle in about 2.4-2.9 s including my 0.8 s wait; LCP not measured. D16 testability: partly (finding 1). D3-D7 and D18: N/A (no content, AI or sources). D17/D20: simulated only. D19: met for leads, prospects, bookings and retainers (DW2 and DW3).
* BIC-01 to BIC-20 (EXPERIENCE §6): N/A. No case-side screen is added; the lists gain a plain-text variant only.
* Graph (P-86): not run; this item has no concept.md capabilities to map.
* Look (P-1052): the visible changes are the role words on Invite and Compare roles and the plain-text cells. PR question 4 already asks the founder's look-OK.

## Questions for the tech lead (left-out work, P-582)
* PR Q1: accept a non-data-only migration (the enum value). I agree it is unavoidable.
* PR Q3: support tickets for Sales. Q2: convert and download stay out until the founder says otherwise.
* A later row for finding 6 (menu entries for limited roles) and finding 7 (client-list scope).
* At 3566e2f the PR body showed `run-suites.sh --changed: RESULT_PENDING`. The newer body lists per-suite results; check that on the round-2 head.

Journey score (reviewer, the one score for this check): **7 / 10, below the pass line of 8.** See `journey-test-sales-intake-2026-12-17.md`.

**Verdict: Block.** Fix findings 1 and 2. Round 2 is diff only (`git diff 3566e2f80a..<new head>`) and checks those two; 280f78/e5ba245 already address 1 and part of 2.

Reviewer: Changes 3566e2f80a2a7349ff03651dd3056676f7e8ab42

---

# SALES-ROLE review, round 2 (diff only, P-277: `git diff 3566e2f80a..c30d5b2c18`)

Reviewed: `claude/eager-volta-1gocp7` at **c30d5b2c188f7710bcbc0eecf7eed98358c68851**. Only the four commits since 3566e2f80a
(280f78484d, e5ba245e2e, 9e2ea2da99, c30d5b2c18) were read: runtime.ts, check_sales_role.ts, frame.tsx, cases.tsx, clients.tsx,
the break report and the PR body. Risky PR (permissions, migration): both round-1 Importants are fixed (below).

**0 Important, 1 Nit, 1 Pre-existing** (new in this round; numbering goes on from round 1)

## What I ran (on c30d5b2c18)
* `npx tsx tests/check_sales_role.ts 4447 sales_rev2`: **58 passed, 0 failed, exit 0** (isolated copy, started and stopped by the check).
* A browser walk on my own isolated copy (port 4449, Local identity, Live AI off, US$0, stopped afterwards), with Playwright,
  the /opt/pw-browsers Chromium and axe 2.2 A/AA. The Sample case officer was switched to each role by its live grant.
  Sales at 1440 px: /home, /clients, /cases, /cases?q=Sales, /cases/clients/user-P, a typed case address and a typed client
  address. Sales at 400 and 1024 px: /cases and the client's cases page. Read only and Case officer at 1440 px: the same two pages.
* A write sweep as **Read only** (every POST/PUT/PATCH/DELETE route under /api/runtime with the staff session): 166 routes,
  of which 49 refusals carry the new list-only sentence (Nit 8).
* `npm run typecheck`: web clean. api has one error that typecheck-known.txt does not list (see the note under the findings).

## Round-1 findings, checked
1. **Important 1 (the list leaks people; name search): fixed, at the root cause.** runtime.ts:1228 `listOnly` (no case duty)
   drops `people` from every row even with `?client=` (runtime.ts:1253). `searchWhere(words, listOnly)` (runtime.ts:1285) reads
   only the case number and own reference. The new DW4 cases (check_sales_role.ts:178-189) fail without the change: no people
   with `?client=`, a person's name finds nothing, and the case number still finds the case. The pass half shows Read only
   still gets people and name search. Walk: /cases?q=Sales (a client's name) shows "No case matches" with the narrower hint.
2. **Important 2 (write actions shown to a list-only reader): fixed.** cases.tsx:252 and :430 hide **Open a case** and
   **Open a case for Client A** without `agent/case:show`. The client's cases page drops the People column (header and cell,
   cases.tsx:442-446, and the phone card), and both empty notices are neutral. Walk: Sales sees no Open a case button on any page,
   at 400, 1024 or 1440 px. The client's cases page shows two cases with columns Case, Combination, Status and Opened. Read only
   and Case officer still see the People column with names, so other roles are unchanged.
3. **Nit 3 (refusal words): fixed for Sales.** A typed case address now reads "Your role sees the case list but does not open
   cases. Ask your firm's Owner or Admin." DW4 checks it (check_sales_role.ts:170-172). The same change misleads Read only; see Nit 8.
4. **Nit 4: fixed.** clients.tsx:170 leaves out "open its case…" when the person cannot open it. clients.tsx:222 shows a 403
   as "You cannot open this client" with no **Try again**.
5. **Nit 5: fixed.** frame.tsx:88 and cases.tsx:217 ask for corporate and at-risk data only when the person holds
   `agent/case:show`. Walk: 0 failed requests and 0 console errors on /home, /clients, /cases and the client's cases page as Sales.
6. **Pre-existing 6 (menu) and 7 (client-list scope): leaving them as PR Questions 6 and 7 is acceptable.** REVIEW.md §3
   logs a pre-existing bug for a later row and never fixes it in this PR; §1 (P-582) wants left-out work named under
   Questions. Both questions give a recommendation and say who decides (founder look-OK for the menu, P-1052).

## Breaker's round-1 fixes (break-report.md), checked in the diff
M1 and m3: same as Important 1. M2: same as Important 2. m4, m5, m6 and m8: same as Nits 3, 4 and 5. m7: Question 6. The
PR body's answer table (pr-body.md "Review and break") matches the code.

## New findings (in this diff only)
8. **Nit (wrong refusal words, rule 99): Read only is told it "does not open cases".** api/src/runtime.ts:170 picks the
   list-only sentence when the person holds `agent/case:view.own`. Every role holds that key, Read only included. On a write,
   `forRequest` (case-person.ts:34) adds the case duty only for a GET, so a Read only person who tries any case write gets
   "Your role sees the case list but does not open cases." My sweep found it on 49 routes, for example
   `POST /api/runtime/cases/:id/documents` and `PUT /api/runtime/cases/:id/stages/:stage/key-details`. Read only does open
   cases; it cannot change them. Before this diff the words were "(simulated) works on configuration", which was also wrong,
   so this is a wording slip, not a new hole (status 403 as before). Fix: key the sentence on
   `!keys.includes("agent/case:show")`, and give a holder of `case:show` "Your role can read cases but not change them. Ask your
   firm's Owner or Admin."
9. **Pre-existing (dead-end action for Read only): Open a case still shows for Read only.** cases.tsx:252 and :430 now gate
   on `agent/case:show`, not `agent/case:create`, so Read only (show, no create) still sees **Open a case** and **Open a case
   for Client A** (walk: openBtn 1 on both pages). The same is true on main, so this diff did not cause it, and Sales is covered.
   For a later row: gate both buttons on `agent/case:create`, as clients.tsx:224 does for New case.

**Note for the builder, not a finding (outside this diff; CI's `types` job enforces it, REVIEW.md §2):** `npm run typecheck` →
`api tests/check_sales_role.ts(79): TS2339: Property 'token' does not exist on type 'Body'` (the `signIn` line, unchanged since
3566e2f; `Body` at line 37 has no `token`). This is not in typecheck-known.txt, so the PR's types check should be red. Add `token?: string` to `Body`.
I missed it in round 1.

## Journey score
Reviewer re-score on c30d5b2c18: **8.5 / 10, pass (8 or more, no criterion at 0).** See the round-2 section of
`journey-test-sales-intake-2026-12-17.md`.

## Questions for the tech lead
* Nit 8 and Pre-existing 9 can go in one small follow-up with the menu row (Question 6), or Nit 8 can be fixed here if the
  builder pushes again for the type error. Any such push is round 3 and needs `Lead allows round 3:` (REVIEW.md §6).

**Verdict: Approve.** No open Important. Both round-1 Importants are fixed with failing-first tests. Before merge, CI's type
check must be green (the note above).

Reviewer: Approve c30d5b2c188f7710bcbc0eecf7eed98358c68851

## Round 3 (diff only: c30d5b2c188f7710bcbc0eecf7eed98358c68851..7277f25a85f099338bd7b6cf9ce0808fe629ff1c)
Allowed by the tech lead: "Lead allows round 3: since c30d5b2c188f7710bcbc0eecf7eed98358c68851" (REVIEW.md §6).

**0 Important, 0 Nit, 0 Pre-existing.**

* **Code:** one line, `prototype/studio/tests/check_sales_role.ts:37`, adds `token?: string` to `type Body`. This fixes the
  root cause of the round-2 note (the `signIn` read at line 79 had no field on `Body`), not a cast at the call site. Test-only;
  no app code in the diff.
* **Other files:** records only, under `product/qa/reviews/` (PR body and comments) and `product/screens/SALES-ROLE/`
  (break report, journey-test report, review.md round 2).
* **Typecheck** (from `prototype/studio`, `npm run typecheck` at 7277f25a85): api 15 errors, web 0, `PASS  no new type errors
  (15 known, 0 fixed)`. The TS2339 on `check_sales_role.ts(79)` is gone.
* No walk: a test-only type change (no screen, no port used). Nit 8 (refusal words) is deferred by the tech lead until after
  Film 1 and is not counted here; Pre-existing 9 stays for a later row.
* Journey score unchanged: 8.5 / 10 (round 2), as no product behaviour changed.

**Verdict: Approve.** No open Important.

Reviewer: Approve 7277f25a85f099338bd7b6cf9ce0808fe629ff1c

## Round 4 (diff only: 3475af3cf6c5897092fba90ab8cc6905be95d5b5..8f1911799ed92fa89f9106400dd2cbd862fd63a7)
Allowed by the tech lead: "Lead allows round 4: since 3475af3cf6c5897092fba90ab8cc6905be95d5b5" (REVIEW.md §6).

**0 Important, 0 Nit, 0 Pre-existing.**

* **Scope:** one file, `prototype/studio/tests/check_fo13c_conflict.ts` (+3 −1). No app code, no migration, no records.
* **Fix (root cause):** CI part 5 failed on 3475af3cf6 because the FO-13c key check read the holders of
  `agent/conflict:check` after every later migration had run, and this PR's `20261217100100_platform__sales_intake_keys`
  (line 22) also gives the key to `SALES_INTAKE`. Line 66 now reads the holders right after FO-13c's own migration
  (line 63) and before the later ones (line 67), the same point where `after` counts are taken (line 64).
* **Not weaker:** the check is unchanged: one migration with that stamp; exactly +4 role rows and +1 catalogue row;
  holders exactly `OWNER,ADMIN,CASE_MANAGER,CASE_OFFICER`; catalogue `NONE:GENERAL`. It now isolates what FO-13c's
  migration does, which is what the test name says. SALES_INTAKE's grant is checked by this PR's own test, not here.
* **Run** (from `prototype/studio`, scratch database on 127.0.0.1:54329, at 8f1911799e): `FO-13c: 46 passed, 0 failed`,
  including the "FO-13c key pass" line. Port 4400 not used; Live AI off; no walk (test-only change).
* Journey score unchanged: 8.5 / 10 (round 2), as no product behaviour changed.

**Verdict: Approve.** No open Important.

Reviewer: Approve 8f1911799ed92fa89f9106400dd2cbd862fd63a7
