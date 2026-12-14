# Review round 1: CP9-2b, the staff routes behind the seats panel (`claude/runtime-cp9-2b` @ 482c0934034e0dfb36f11361bd022df2a8124447)

2 Important, 1 Nit, 1 Pre-existing

Reviewer: fresh context, round 1, whole diff `71280c0cf4..482c093403` against BACKLOG CP9-2b (line 1871) and concept
`screens/CP-9-employer-portal` BR-9, BR-12, BR-13, §6 and §7 Q3/Q4. This is a risky PR (REVIEW.md §5: permissions), so before
Approve each Important has to be fixed, or resolved with a one-line reason I accept.
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_cp9_2b_staff_routes.ts`: **25 passed, 0 failed** (the same as the PR body).
* A mutation, applied in place and then restored (`git status` clean afterwards). In `company-roster.ts` I made two changes:
  (a) dropped `for update` from the employer-items row read (line 109); (b) moved `parseInput` ahead of `idOk` in `setRoster` (lines 72-73).
  Result: **25 passed, 0 failed**. The suite catches neither change (see 2 and 3).
* I did not run the whole-project `tsc` (it runs out of memory in this container). The test imports and runs every changed file under tsx.

## What holds
* **Keys (BR-9, §7 Q3):** both reads use `LIST_KEY` (`agent/portal:list`) and both writes use `MANAGE_KEY` (`agent/portal:manage`), at `staff/routes.ts:57-67`. The test reads the Case Officer's grants live (case:edit + portal:list, no :manage) before relying on them (test:122). It proves 403 with nothing written, for both writes (test:126-129).
* **Firm walls:** every Prisma read goes through `firmScope`. The raw SQL (roster insert/delete, visibility insert and lock) runs inside `withFirm` and its `$transaction`, on tables with FORCE ROW LEVEL SECURITY (CP9-1 migration lines 149-152), and also names `firm_id` explicitly. Another firm gets 404 both ways, on the panel, the toggle, the switch and the header (test:140, 155, 183-184).
* **This company only:** seats are filtered by `foCompanyId`; files by `clientOfFirm.foCompanyId` plus `corpJob`. The roster read is filtered by company and case ids, and the visibility read by case ids. `lmiaFile(…, companyId)` refuses C2's file on CO's roster. The test covers C2's seat and C2's file being absent, and the plain and individual cases (test:135-139, 152-154). The person read is firm-scoped and limited to the seats' person ids. Nothing beyond §6's fields is returned.
* **Roster concurrency:** each direction is one statement on the unique key (`on conflict do nothing returning` / `delete … returning`), and the audit line is written only when a row came back. The race at test:150 proves one row and one line.
* **Audit:** one line per change, inside the write's transaction, carrying the case id and no name or email (test:190-193). A repeat writes nothing.
* **The 404/422 order in code** follows PF-28 (ids, then body, then record) at `company-roster.ts:72-77` and `99-103`. The switch never writes `portal_on` (test:172 reads `null`).

## Findings

1. **Important (missing case-scope check): the panel's file list, the file header and both writes ignore the staff member's case scope.**
   `api/src/platform/client-identity/staff/company-roster.ts:123` (`files`) and `:150` (`lmiaFile`, used by `filePortal`, `setRoster` and `setEmployerItems`) read `runtime_case` with `firmScope` only.
   `api/src/case-access.ts:1-8` defines `caseScope` as "the one rule for which cases a staff member may see. Built once here; later rows import it and nobody re-derives it": `agent/case:view.all` sees every case, `view.own` sees only own or team cases. CS-98b's LMIA file code applies that rule (`case-delivery/corporate/setup.ts:89-90, 230-231, 245-246`).
   Here, a firm whose role holds `agent/portal:list` but only `agent/case:view.own` would see every LMIA file of the company: file number, occupation and step. With `:manage`, that person could also put a file they cannot open onto the employer's portal, or switch its employer items on. That exposes the file to a third party.
   Today's seeded roles all hold `view.all`, so the suite cannot see this.
   Fix: read the scope once per request (`caseScope(db, ctx)`, passing `ctx.keys`). AND `caseScopeWhere(scope)` into the `files()` query, so files outside the scope are not listed, and into `lmiaFile()`, so a file outside the scope is the one 404. Add one K pair to the test: a staff member granted `view.own` + `portal:manage` (team row on F1 only) sees F1 in the panel but not F2, and gets 404 on F2's toggle and switch.

2. **Important (test proves nothing for the claim): the switch's race is claimed but never run.**
   The PR body says under "each write leaves one audit line": "**R fail**/**S fail** a repeat and a race write none extra". The test races only the roster toggle (`tests/check_cp9_2b_staff_routes.ts:150`). The switch is tested only by a sequential repeat (test:174).
   Removing `for update` at `company-roster.ts:109` leaves the suite at 25/0 (mutation (a) above). Without the lock, two concurrent "on" requests both read `false`, and both update and audit, so two lines for one change.
   The code is right as written (CP1-PORTAL-SWITCH's pattern). The proof of the Done-when line is what is missing.
   Fix: add an S fail of two `items(…, { on: true })` at once on a file whose switch is off (`Promise.all`): both 200, `employer_items_on` true, exactly one `platform.portal.employer_items_on` line more. Name the no-lock mutation in the PR's Checks.

3. **Nit (untested order claim): the PF-28 order "id 404, then body 422" is stated but not tested.**
   `company-roster.ts:17-18` states the order and the PR body repeats it. The only malformed-id calls send a valid body (test:158, 184), so swapping the order passes (mutation (b)).
   Fix: send `roster(tOwner, "nope", { on: "yes" })` and `items(tOwner, "nope", 1)`, and expect 404 for both.

4. **Pre-existing (missing case-scope check, same class as 1):** `api/src/platform/client-identity/portal-switch.ts:121-124` (`ownCase`, CP1-PORTAL-SWITCH, on main) also finds the case with the firm only, not `caseScope`. A later row should fix this; it is not for this PR.

## Questions (left-out work, REVIEW.md §1; for the tech lead)
* **The per-seat `files[]` in §6's panel contract is left out.** The PR's Q1 says it waits on #6779 (CP9-3's `platform_client_seat_file`). CP9-5 needs it, so it needs an owning row: a one-line follow-up here, or CP9-5's touch list.
* **Route name for the switch.** §6 says `PUT /api/runtime/cases/:id/corporate/portal-switch`; the PR uses `PUT /api/platform/client-identity/files/:caseId/portal/employer-items`, following the row's "under the client-identity staff routes". I agree with the PR's recommendation (it keeps this apart from CP1-PORTAL-SWITCH's `…/cases/:caseId/portal-switch`). The concept's §6 line needs the Lead's one-line update so CP9-5 calls the right path.
* **Off with #6779 on main:** taking a file off the roster cascades the seats' listed-file rows (`ON DELETE CASCADE`) without a line of their own. That matches BR-12 ("removes it from every seat at once"; a scoped seat may end up with an empty roster). Worth one sentence in CP9-3's or CP9-5's test so the cascade is proven where it lands.

## Journey test (`.claude/skills/journey-test`, reviewer role)
**Score: not applicable (no score out of 10).** This row is API-only and has no screen until CP9-5. The skill walks a person's clicks in the browser and allows "no API shortcuts", so there is nothing for it to walk. The skill's after-journey checks (record exists once, audit line there, roles enforced on the server) are covered above by the suite and the mutations. The journey score belongs to CP9-5's review.

## Verdict
Changes: fix 1 and 2, each with a failing test first (REVIEW.md §7). Then round 2 is diff-only against 482c0934034e0dfb36f11361bd022df2a8124447.

**Verdict: Block** (open Important: 1, 2; screen-skill wording)

Reviewer: Changes 482c0934034e0dfb36f11361bd022df2a8124447
