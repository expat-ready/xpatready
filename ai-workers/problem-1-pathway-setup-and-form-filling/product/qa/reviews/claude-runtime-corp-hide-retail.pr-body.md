Title: runtime: R1.80 CORP-HIDE-RETAIL — one firm switch "We also work for employers", on by default; off hides the five corporate places

**What and why.** Founder decision P-1121 (19 Dec): one Release 1, retail proven first; Film 1's firm shows no corporate (FILM-2-FIRM). Today the Corporate menu and filters hide only when a plan allows 0 corporate cases, and every plan on sale allows some. Lowering a plan's number would change what we sell. So this adds one firm switch. Brief: `product/night/briefs/2026-12-19-4.md` (on `lead/2026-12-18-l21b`).

**As built.**
- **The switch**: PF-3 setting `corporate.work` ("We also work for employers"), registered in `api/src/case-kind.ts`. It is **on by default**, so no firm changes by itself. No migration: the definition row is written by the settings home's own start-up sync, like every registered key.
- **One answer**: `corporateOffered` (case-kind.ts) now says "plan allows corporate cases AND the switch is on". `CorporateEmployers.on` (`GET /api/runtime/corporate`) calls it. So places 1 and 2 follow with no edit:
  1. the menu's Corporate › Employers (`useCorporateOn`; `frame.tsx` not touched);
  2. the All / Individuals / Corporate filter on Cases and Clients (`corporate_offered`).
- **Places 3, 4, 5** read the same answer through `useCorporateChoices` (new, `web/src/modules/platform/corporate-choices.ts`), which is `useCorporateOn()`:
  3. Pipeline's Individual / Corporate switch (`pipeline-page.tsx`, 3 lines);
  4. a lead's "Engage as: Corporate" (`lead-page.tsx`, 3 lines; the Individual choice stays);
  5. Reports' Client type (`reports-page.tsx`, 3 lines).
- **Change it**: Settings › Advanced gets a third switch row, "We also work for employers", with its plain words. `GET /api/platform/corporate-work` (any staff member; says `on`, `offered`, `canChange`) and `PUT /api/platform/corporate-work {on}` (Owner or Admin: `agent/firm-capability:manage`, as the Advanced page's other two switches). One audit line per change through PF-3's `writeSetting`; the same value again writes nothing; the firm's lock for the key, so two changes at once write one line. New feature file `api/src/features/corporate-work.ts`.
- **Off refused** (409 CORPORATE_ON_FILE) while the firm has a company client, a corporate prospect or an open corporate case, in words that say which, e.g. "Your firm has 1 company client on file. Corporate items stay shown while any is on file, so nothing that exists is hidden." The case-side count is `corporateOnFile` in `employers.ts` (an open case of a company client, or one an LMIA file holds or names: CORP-FILTERS' rule, no case_client relation read).
- **Not a permission**: it hides menus and choices only; no rule on who may see a record changes, and no route is refused because of it.

**Deviation, with the reason (never silently).** The brief says items 3-5 read the answer "through `useCorporateOn`". `useCorporateOn` never asks for a person without `agent/case:show` (Sales / Intake, SALES-ROLE P-1049), so on its own it would hide Pipeline's Corporate switch and "Engage as Corporate" from Sales / Intake in a firm that does corporate work: a change for firms that should not change. `useCorporateChoices` is `useCorporateOn()`, plus, for a person without `agent/case:show` only, the same server answer from `GET /api/platform/corporate-work` (`offered`). `frame.tsx` is not touched.

**Checks and results** (this cloud copy, 19 Dec):
- `tsx studio/tests/check_corp_hide_retail.ts 4461 xr_studio_runtime_corphide` on an isolated copy (PLATFORM_IDENTITY=local): exit 0, 21/21. Each line has a pass and a fail:
  - H1 on (the default, no stored row): all five places show at 1440 and 390, no sideways scroll;
  - H2 off: none of the five at 1440 and 390 (Engage as Individual still there); the API says off (`/runtime/corporate` on false, `corporate_offered` false on both lists); one audit line, none on a repeat;
  - H3 off refused with a company client on file, and with a corporate prospect on file, in words naming it; still on, no line;
  - H4 a Case Officer gets 403 and nothing changes; they read it as not changeable;
  - H5 another firm (sample-solo) is unaffected: still on, no stored row, no line.
- Fails on main: on main `PUT /api/platform/corporate-work` does not exist, so H2 fails (the five places stay).

Done when: `tests/check_corp_hide_retail.ts` shows, with a pass and a fail each: on = all five show; off = none of the five, at 1440 and 390 px; off refused with a company on file; staff without the right get 403; another firm is unaffected. The CORP-NAV and CORP-FILTERS suites still pass, CI is green and a fresh reviewer's Approve is on the full head. Stop after 3 tries on any step.

Mutation: in `case-kind.ts`, `corporateOffered` returning `true` instead of reading the switch turns `check_corp_hide_retail.ts` red: 17/21, failing "H2 pass (1440 px): switched off, none of the five places shows" with every place still true.

Duplicate check: origin/main 4ca3d39e51 (19 Dec): searched open PRs and branches for corp-hide, retail, employer, corporate; found only https://github.com/expat-ready/xpatready/pull/7747 (CORP-GOLDEN, the golden story's Sample employer: a different thing). AG17-PLAN's "Corporate work" pause is the platform's emergency stop, a different thing. `settings-hub.ts` is not edited; `lead-page.tsx` has 3 changed lines (https://github.com/expat-ready/xpatready/pull/7779 goes first).

Docs read: none (no new library API).

Card unchanged: `api/src/features/MODULE.md` gets its row file `MODULE.rows/CORP-HIDE-RETAIL.md` (entry points and test).

Part of R1.80 (one row, CORP-HIDE-RETAIL; it completes no item: R1.80 has other open parts).

Source: P-1121; FILM-2-FIRM ("Film 1's firm shows no Corporate menu"). No immigration value is involved. US$0, live AI off.

Explainer: a firm that only serves people and families now has one switch under Settings › Advanced, "We also work for employers". It starts on for every firm. Turned off, the Corporate menu and the corporate choices on Cases, Clients, Pipeline, leads and Reports disappear. It can only be turned off while the firm has no corporate client, prospect or open case.
