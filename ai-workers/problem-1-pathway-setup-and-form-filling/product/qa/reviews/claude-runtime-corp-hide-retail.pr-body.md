Title: runtime: R1.80 CORP-HIDE-RETAIL — one firm switch "We also work for employers", on by default; off hides the five corporate places

**What and why.** Founder decision P-1121 (19 Dec): one Release 1, retail proven first; Film 1's firm shows no corporate (FILM-2-FIRM). Today the Corporate menu and filters hide only when a plan allows 0 corporate cases, and every plan on sale allows some. Lowering a plan's number would change what we sell. So this adds one firm switch. Brief: `product/night/briefs/2026-12-19-4.md` (on `lead/2026-12-18-l21b`).

**As built.**
- **The switch**: PF-3 setting `case_delivery.corporate_work` ("We also work for employers"), registered in `api/src/case-delivery/corporate/employers.ts`. It is **on by default**, so no firm changes by itself. No migration: the definition row is written by the settings home's own start-up sync, like every registered key.
- **One answer, one place** (round 2, Lead 21's rule): corporate items show when the plan allows corporate cases AND (the switch is on OR the firm has any corporate record: a company client, a corporate prospect in any state, or a corporate case in any state). `corporateShown` in `employers.ts` holds the "switch or record" half; `corporateOffered` (case-kind.ts) and `GET /api/runtime/corporate` (`CorporateEmployers.module`) both add the plan to it. A record made after the switch went off (an Engage panel opened before, the API, a race with the change) simply brings the items back: nothing that exists can be hidden, and no lock is needed. Places 1 and 2 follow with no edit:
  1. the menu's Corporate › Employers (`useCorporateOn`; `frame.tsx` not touched);
  2. the All / Individuals / Corporate filter on Cases and Clients (`corporate_offered`).
- **Places 3, 4, 5** read the same answer through `useCorporateChoices` (new, `web/src/modules/platform/corporate-choices.ts`): `useCorporateOn()`, and `null` while that answer is not in yet. While hidden, an old address is ignored: Pipeline drops `?type=CORPORATE` (as Cases and Clients drop a `?kind=` they do not offer) and Reports never sends `clientType`.
  3. Pipeline's Individual / Corporate switch (`pipeline-page.tsx`, 3 lines);
  4. a lead's "Engage as: Corporate" (`lead-page.tsx`, 3 lines; the Individual choice stays);
  5. Reports' Client type (`reports-page.tsx`, 3 lines).
- **Change it**: Settings › Advanced gets a third switch row, "We also work for employers", with its plain words. `GET /api/platform/corporate-work` (any staff member; says `on`, `offered`, `canChange`) and `PUT /api/platform/corporate-work {on}` (Owner or Admin: `agent/firm-capability:manage`, as the Advanced page's other two switches). One audit line per change through PF-3's `writeSetting`; the same value again writes nothing; the firm's lock for the key, so two changes at once write one line. New feature file `api/src/features/corporate-work.ts`.
- **Off refused** (409 CORPORATE_ON_FILE), as a helpful message, while any of the same records is on file, in words that say which and where, a Lost prospect named as lost, e.g. "Your firm has 1 lost corporate prospect on file (Pipeline › Corporate › List, Stage: Lost). Corporate items stay shown while any is on file, so nothing that exists is hidden." The count is `corporateOnFile` in `employers.ts` (a case of a company client, or one an LMIA file holds or names: CORP-FILTERS' rule, no case_client relation read). Deviation from the brief's "open corporate case": a closed corporate case counts too (Lead 21: "a corporate case"), so the refusal and the rule are the same records.
- **Employer routes never read the switch** (break M3): `CorporateEmployers.on` is the plan only again, so `GET /api/runtime/corporate/employers`, an employer's page and a worker case's employer answer by plan and permission only, never 404 because of the switch.
- **Settings › Advanced**: the header covers every switch; the new row sits above the note on missed deadlines (which now names its two switches); a failed read shows "Could not load We also work for employers" instead of nothing.
- **Not a permission**: it hides menus and choices only; no rule on who may see a record changes, and no route is refused because of it.

**Deviation, with the reason (never silently).** The brief says items 3-5 read the answer "through `useCorporateOn`". `useCorporateOn` never asks for a person without `agent/case:show` (Sales / Intake, SALES-ROLE P-1049), so on its own it would hide Pipeline's Corporate switch and "Engage as Corporate" from Sales / Intake in a firm that does corporate work: a change for firms that should not change. `useCorporateChoices` is `useCorporateOn()`, plus, for a person without `agent/case:show` only, the same server answer from `GET /api/platform/corporate-work` (`offered`). `frame.tsx` is not touched.

**Checks and results** (this cloud copy, 19 Dec):
- `tsx studio/tests/check_corp_hide_retail.ts 4461 xr_studio_runtime_corphide` on a fresh isolated copy (PLATFORM_IDENTITY=local): exit 0, 39/39 (round 2's 37 and 37 again on a used copy; round 3 adds the Settings row's two lines). Each line has a pass and a fail:
  - H1 on (the default, no stored row): all five places show at 1440 and 390, no sideways scroll;
  - H2 off: none of the five at 1440 and 390 (Engage as Individual still there); the API says off (`/runtime/corporate` on false, `corporate_offered` false on both lists); one audit line, none on a repeat;
  - H3 off refused with a company client on file, and with a corporate prospect on file, in words naming it; still on, no line;
  - H4 a Case Officer gets 403 and nothing changes; they read it as not changeable;
  - H5 another firm (sample-solo) is unaffected: still on, and its audit lines compared before and after (none added);
  - H6 never hidden, no permission: off with nothing on file, the employer list still answers 200; a corporate prospect made after off brings all five places back at 1440; a company client that arrives while off is listed and opens (200);
  - H3b a lost corporate prospect is named as lost (and not counted as open); a closed corporate case keeps it on;
  - H7 Sales / Intake (no agent/case:show) sees Pipeline's Corporate switch and Engage as Corporate when on, neither when off;
  - H8 while hidden, Pipeline's `?type=CORPORATE` is dropped (Individual shows) and Reports' `clientType=CORPORATE` is never sent;
  - H9 a failed read on Settings › Advanced says so in words; the other switches still show.
- Neighbouring suites, `run-suites.sh --only` on fresh copies at 8b2defb34f: CORP-FILTERS 46/46, CORP-NAV 44/44, `check_csw3_firm_scope` 166/166, `check_features_registry` 27/0, FO-4 sales 47/47, FO-4c corporate 24/24, PF-121 switches 37/37, Reports 42/42, SALES-ROLE 58/0. `check_pf121_switches_browser` failed W2 there: the new row reused the firm-switch row's data attributes, so it counted 3 switches. Fixed in round 3 (the row is tagged `data-corporate-work`), with PF-121's test unchanged; after the fix, `check_pf121_switches_browser` 35/35 and `check_corp_hide_retail` 39/39.
- Fails on main: on main `PUT /api/platform/corporate-work` does not exist, so H2 fails (the five places stay).

Done when: `tests/check_corp_hide_retail.ts` shows, with a pass and a fail each: on = all five show; off = none of the five, at 1440 and 390 px; off refused with a company on file; staff without the right get 403; another firm is unaffected. The CORP-NAV and CORP-FILTERS suites still pass, CI is green and a fresh reviewer's Approve is on the full head. Stop after 3 tries on any step.

Mutation: in `case-kind.ts`, `corporateOffered` returning `true` instead of reading the switch turned `check_corp_hide_retail.ts` red (round 1: 17/21, failing "H2 pass (1440 px): switched off, none of the five places shows" with every place still true). Round 2: in `corporate-choices.ts`, Sales / Intake's read answering `false` (the reviewer's I2 mutation) turns it red: 36/37, failing "H7 pass: Sales / Intake … sees Pipeline's Corporate switch and Engage as Corporate while on" with `{"pipe":false,"engage":false}`.

Review round 1 (a6b5472c9a): reviewer Changes (I1 records added after off stay hidden; I2 the deviation has no test), breaker 3 Major, 3 Minor. Answers: I1 / M1 / M2 fixed by the one rule above (H6); M3 fixed (employer routes by plan only, H6); I2 fixed (H7); m1 fixed (H8); m2 fixed (lost named, H3b); m3 fixed (header, place, failed read, H9). Reports: `product/screens/CORP-HIDE-RETAIL/review.md`, `break-report.md`.

Review round 2 (8b2defb34f): Approve, with 3 Nits. Nit 1 fixed: an Off row with a record on file says "Shown anyway…" (test H6 Settings). Nit 3 fixed (Explainer). Nit 2, the menu's plan read on the clock port while the lists read Date.now, is pre-existing: main's `corporateOffered` already read the plan with Date.now. Left as it is, so this PR stays within its row.

Fresh whole-head review (f3fd8cd99e): Changes, 1 Important. Important 1 fixed in 6a2e498483: four `pf-r3-reports` screenshots, overwritten by a local Reports suite run, are put back to main's files, so this diff holds no file outside the row. Its Nits are fixed too:
- Nit 2: Reports sends a client type from the address only once corporate is known to show, never while loading.
- Nit 3: the Advanced header no longer says every switch starts on.
- Nit 4: the comments now point to the right files.
Pre-existing 5 is the same clock point as round 2's Nit 2. The reviewer also asked whether corporate choices outside the brief's five places (a corporate Pathway when opening a case) need a row. That is the tech lead's call. After the fixes: `check_corp_hide_retail` 39/39 and `check_pf121_switches_browser` 35/35, and no other tracked file changed.

**Switching Maple & Harbour off (the exact clicks, for the Owner with the desk, once this is on staging; no script, no DB change).**
1. Sign in to staging as Maple & Harbour's Owner. Open **Settings** (the menu's Firm group), then under **Firm details** click **Advanced** (address `/platform/advanced`).
2. The first switch row on the page is **We also work for employers**, with an On/Off switch and the words under it. It reads **On**.
3. Click the switch once. It moves to **Off** and the message "We also work for employers: turned off" appears. The Activity log gets one line (`platform.setting.change`, key `case_delivery.corporate_work`).
4. What then shows:
   * The menu has no **Corporate › Employers** group.
   * **Cases** and **Clients** have no All / Individuals / Corporate filter.
   * **Pipeline** has no Individual / Corporate switch.
   * A lead's **Engage as** offers only Individual.
   * **Reports** has no Client type.
   * The menu changes at once; other open tabs follow on their next load.
5. If it is refused, the switch stays **On** and the row shows the refusal in words, naming what is on file and where. For example: "Your firm has 1 corporate prospect on file (Pipeline › Corporate)…" or "1 lost corporate prospect (Pipeline › Corporate › List, Stage: Lost)". Nothing is hidden while a company client, a corporate prospect (lost ones too) or a corporate case (closed ones too) is on file. The record is dealt with first, by a person, never by a script.
6. If the row says **Shown anyway: your firm has a corporate record on file**, the switch is Off but a corporate record arrived later, so the items show. That is the same reason as step 5.
7. A firm whose plan has no corporate cases already shows none of the five. There the switch changes nothing on screen.

**Still shown (corporate words outside the five places; not in this PR).** File and line are on the PR head. "Film 1" means the scenes in `product/design/demo-script-2026-12.md` as `tests/demo/capture-staging.ts` films them.

| # | Screen | Words shown | File:line | In Film 1? | In firm set-up? |
|---|---|---|---|---|---|
| 1 | Programs (the configurator's list) | Pathway type switch "Retail · Corporate and employers", with a count each | `web/src/pages/programs.tsx:278` (TypeSwitch 379-387; words 37-42) | No | **Yes**: an Owner who sets up the firm's programs sees it ("No program is set up yet. Ask your firm's Owner to set one up.", `runtime/cases.tsx:396`) |
| 2 | Program structure | Pathway type chips "Retail" / "Corporate and employers" and its tip "Who applies: an employer or organisation, such as for an LMIA." | `web/src/pages/structure.tsx:36`, `:218` | No | **Yes**, as row 1 |
| 3 | Add to structure (the panel) | Pathway type choice "Corporate and employers" | `web/src/components/add-to-structure.tsx:23` | No | **Yes**, as row 1 |
| 4 | Level trails and tips | "Pathway type: who applies, a person and their family (Retail) or an employer." | `web/src/components/levels.tsx:10` | No | **Yes**, as row 1 |
| 5 | Case page › Details (closed by default) | "Relies on an employer case", then "Not offered: the … has no employer facts." | `web/src/runtime/cases.tsx:594`, `runtime/employer.tsx:44`; reason words `engine/runtime/employer.ts:44-47` | Only if Details is opened. Scene 6 films the case page with Details closed, and the recorder never opens it | No |
| 6 | Open a case (right panel) | The same line for the chosen program, and any released Corporate program in the Program list | `web/src/runtime/cases.tsx:400`, `:424` | No (line 23: no case is opened on camera) | No |
| 7 | Clients list | Column "Person or Company" | `web/src/runtime/clients.tsx:195` | No (Film 1 does not open Clients) | No |
| 8 | A company client's page | "Open an LMIA file" (only on a company) | `web/src/runtime/clients.tsx:265`, `runtime/lmia/open-file.tsx` | No | No |
| 9 | A Corporate prospect's page | Company and contacts; the conflict check's company terms (only on a corporate prospect) | `front-office/sales/prospect-page.tsx:163`, `:170` | No (Maple's prospects are Individual) | No |
| 10 | Mailbox › Move to… | Lists corporate prospects to file an email on | `modules/platform/mailbox/refile.tsx:74-75` | No | No |
| 11 | Pay from trust | Hint "the employer agreed to pay these fees from its deposit" | `client-money/trust/pay-from-trust.tsx:145` | No | No |
| 12 | Readiness and scope tags on a case | "The employer", "for the employer" (only on employer items) | `runtime/readiness.tsx:41`, `runtime/scope-tag.tsx:36` | No (the family case has none) | No |
| 13 | Pricing (public) | A plan's "N active corporate cases" | `modules/platform/signup/pricing-included.ts:17` | **Scene 1** (`/pricing`), when a plan includes corporate cases | No |

Rows 1-4 are the configurator's own Pathway type: what a combination is. That is not a firm-level choice. Row 13 is shown to a visitor with no firm, so no firm switch can apply to it. Rows 5-12 appear only where a corporate record or an employer item already exists, except rows 5-7, which are not filmed. The question on rows 1-4 and 13 is on the PR, asked before 14:00 IST.

Questions for the tech lead: see the PR comment "Question for the tech lead" (rows 1-4 and 13 above). A full API type check does not fit this cloud copy's memory (tsc runs out of heap at 12 GB). The changed files type-check clean on their own, and CI's `types` runs the whole.

Duplicate check: origin/main 4ca3d39e51 (19 Dec): searched open PRs and branches for corp-hide, retail, employer, corporate; found only https://github.com/expat-ready/xpatready/pull/7747 (CORP-GOLDEN, the golden story's Sample employer: a different thing). AG17-PLAN's "Corporate work" pause is the platform's emergency stop, a different thing. `settings-hub.ts` is not edited; `lead-page.tsx` has 3 changed lines (https://github.com/expat-ready/xpatready/pull/7779 goes first).

Docs read: none (no new library API).

Card unchanged: `api/src/features/MODULE.md` gets its row file `MODULE.rows/CORP-HIDE-RETAIL.md` (entry points and test).

Part of R1.80 (one row, CORP-HIDE-RETAIL; it completes no item: R1.80 has other open parts).

Source: P-1121; FILM-2-FIRM ("Film 1's firm shows no Corporate menu"). No immigration value is involved. US$0, live AI off.

Explainer: a firm that only serves people and families now has one switch under Settings › Advanced, "We also work for employers". It starts on for every firm. Turned off, the Corporate menu and the corporate choices on Cases, Clients, Pipeline, leads and Reports disappear. It can only be turned off while the firm has no company client, corporate prospect (lost ones too) or corporate case (closed ones too); a corporate record that arrives later brings the items back, so nothing that exists is ever hidden.
