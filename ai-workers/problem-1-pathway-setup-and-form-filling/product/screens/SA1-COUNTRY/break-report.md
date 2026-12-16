# SA1-COUNTRY break report (R1.84 pathway set-up, R1.19 a firm is created once) — head 660c2a19

Breaker, focus permissions and schema. Isolated copy `sa1x` on :4432 (`xr_studio_sa1x`), AI_LIVE=off, PLATFORM_IDENTITY=local,
PLATFORM_SYSTEM_IDENTITY=local; US$0, no model call. Staff seeded for all six roles plus one with no role, as
`tests/check_sa1_country.ts` does. No code changed. Scope: the row's build list (BACKLOG.md:1600). There is no concept
addendum under `screens/SA1-COUNTRY/` (the row says "new screen part: yes (concept addendum)"), so the row and the PR body were used.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| F1 | Major | As `xr_app` (the app's role) with a firm session set (`set_config('app.firm_id', <sample-firm>)`), in a rolled-back transaction: `update plat_country set status='DRAFT' …` and `insert … ('XX', …, 'ACTIVE', now(), 'staff:not-a-real-staff')` | The table is "ExpatReady's own; firms neither read nor write it" (migration header). Every sibling `plat_system_*` table enforces this with FORCE RLS and the policy `plat_system_no_firm` (`platform_session_firm() IS NULL`). A firm-scoped session should be refused. | Both ran (`UPDATE 1`, `INSERT 0 1`). In the same session `plat_system_role_permission` read 0 rows, so the sibling wall held there. A firm-scoped code path, or an injection in one, can close Canada, open any code for sign-up with no published release and no audit line, or forge `activated_by` (`seed:sa1_country`, or any `staff:` id that is not a real staff member). `plat_country` is the only `plat_*` table without RLS (`relrowsecurity=f`). | migration.sql:19-31, 61-62 (no `ENABLE/FORCE ROW LEVEL SECURITY`, no policy) |
| F2 | Minor | Owner: `POST /api/system/countries/CA%00/activate` | 404 COUNTRY_NOT_FOUND and one REFUSED line, as for every other bad code | **500 "Server error"** and **no audit line**. The service writes the raw `code.slice(0, 8)` ("CA\0") into `target.country`; jsonb refuses NUL (Prisma P2039), so the fail-closed REFUSED write throws. The guard's own `target.code` was cleaned. | api/src/platform/countries/service.ts:84 (`code.slice(0, 8)`), :96 |
| F3 | Minor | Inserted (as the owner role) a row with `languages = array[['en','fr'],['de','es']]` (2-D; passes the CHECK and the trigger), then `GET /api/system/countries` as Support | One bad row cannot take the page down | The list answered **404 "Not found (it may have been removed by a reset)"**, so the console page goes blank for every role. The row cannot be deleted (by design), so only an UPDATE repairs it. `GET /countries/CA` still 200. | migration.sql:34-35 (no `array_ndims(languages) = 1`) |
| F4 | Minor | DB inserts (rolled back) as `xr_app`: currency `ZZZ`; languages `{en,en,xx}`; name `E'Evil\nName‮'`; `activated_at = 2999-01-01`; `time_zone = 'US/Eastern'` / `Etc/UTC` | "currency ISO 4217 … picked from lists, never typed"; languages ISO 639-1; a plain name | All accepted. Only `seedCountry` (service.ts:57-63) checks the currency against `Intl.supportedValuesOf`. The database takes any 3 capitals, duplicate or unknown 2-letter languages, control or bidi characters in the name, a future activation time, and legacy zone links. (`posix/…` was refused.) | migration.sql:32-38, 46-51 |
| F5 | Minor | Activated a second Draft country `ZY` (test row) with the one Canada pack release present | The row asks for "a published production pack release" **for the country** | `ZY` became Active at once: any `pack_version` in any workspace counts. The PR raises this as Question 2 (Unconfirmed). It is recorded here because, today, a release opens every Draft country. | service.ts:37-40 `releasePublished` |
| F6 | Minor | Keyboard only at 1024 px: Tab to "Activate Two-D (Sample)", Enter, Tab to confirm, Enter | Focus moves to a sensible place (the heading or the status line) | Status "… is active." shown, but **focus fell to `<body>`**: the return target (the Activate button) is gone once the country is Active | web/src/modules/system/countries-page.tsx:79-80 (`returnFocus={() => last.current}`) |
| F8 | Minor | Invited link made while Active, then country set Draft: `GET /api/public/signup/:token` | The preview says the country is not open, before the person types a password | The preview answers 200 with the full form, and the refusal comes only after submit (422 on a field the invited form does not show; the summary lists it). | signup.ts:281-285 (no `openForSignUp` on the preview) |
| F7 | Minor | Our console's private link with `countryCode: "ca"` / missing | The same plain 422 "This country is not open for sign-up." that the public door gives | The link route answers "This is not in the expected format." / "This must be text." The public sign-up door gives "This country is not open for sign-up." even for a **missing** field, where "Choose a country" would be plainer. | signup.ts:76,105 (LinkBody parsed in front of the door's own words) |

## Attempts that held

- **Roles (`GET` list, `GET :code`, `POST activate`):** Owner 200/200/409; Admin, Support, Billing Ops, Content Publisher and Auditor 200/200/**403** with `canActivate=false`. A staff member with no role got 403 on all three, and the page shows "Not available … (system/country:view)", with no Country menu entry (key-gated). A firm staff token (user-R) got 403 FIRM_SESSION_REFUSED. No token got 401. Each 403 wrote a REFUSED MISSING_PERMISSION line.
- **Codes:** `ca` and `Ca` both resolve to CA (409 ALREADY_ACTIVE). `C A`, `CAN`, `XX`, `ÇA`, a 5,000-character code, `..%2F` and `ca%2Factivate` all give 404 COUNTRY_NOT_FOUND with one REFUSED line each (the line's own `country` is cut to 8 characters).
- **Concurrency:** 12 parallel activations of a Draft CA with a release gave one 200 and eleven 409 ALREADY_ACTIVE: exactly **one** ALLOWED line (before DRAFT, after ACTIVE) and eleven REFUSED lines. A double Enter on the dialog's confirm also produced one ALLOWED line.
- **Release dating:** the only pack_version dated +1 day gave 409 NO_PUBLISHED_RELEASE, a REFUSED line, `releasePublished=false` on the list, and the country stayed Draft.
- **Database (owner role and `xr_app`):** changing the code is refused (trigger). DELETE and TRUNCATE are refused for `xr_app` by privilege and for the owner role by trigger. Lower-case `zz`, ACTIVE without `activated_by`, a typed zone and no English are refused (CHECK and trigger). `created_at` cannot be rewritten.
- **Sign-up door:** `ca`, missing, null, a number, ` CA`, `CA\0`, a 100,000-character string, `ÇA` and `US` each gave 422 on countryCode with nothing stored. The web summary lists the message even though there is no country field.
- **Reload mid-dialog:** the dialog is gone, nothing changed, the row is still Draft. At 1024 px and at 200 % (512 CSS px) the page has no horizontal scroll.
- **Invited link made while Active, then the country set to Draft:** POST gives 422 "This country is not open for sign-up." on countryCode. The link stays unused, and once the country is Active again the same link gives 202 check-email. The verify step's check (signup.ts:341) was read in the code, not run.

## Verdict
Breaker: Changes 660c2a1969304afc587a6d08e67941d2ad7e30c6. One Major (F1: the country table has no firm wall, unlike every other `plat_system_*` table), seven Minor. No Blocker.

## Round 2 — head 8c7db36f (fixes 24e716bc, 38066928)

Fresh isolated copy `sa1y` on :4433 (`xr_studio_sa1y`; the app connects as `xr_app`), AI_LIVE=off, US$0, stopped afterwards.
Plus `tools/rds-shape-check.sh` (a throwaway PostgreSQL 18 cluster shaped like RDS, where the migrating user is not a superuser).

| Was | Re-try | Result |
|---|---|---|
| F1 Major | As `xr_app` with `app.firm_id` = sample-firm: SELECT, then UPDATE CA to Draft, INSERT an Active `XX`, `INSERT … ON CONFLICT (code) DO UPDATE` on CA, `ALTER TABLE … NO FORCE ROW LEVEL SECURITY` | **Fixed.** The read returns 1 row. The UPDATE changes 0 rows. The INSERT and the upsert get "new row violates row-level security policy". The ALTER gets "must be owner". `relrowsecurity` and `relforcerowsecurity` are both on. |
| F2 Minor | Owner activating `CA%00`, `%00%00`, a 3,000-character code, `ÇA` | **Fixed.** Each gives 404 COUNTRY_NOT_FOUND with one REFUSED line, `country: "(not a country code)"`. |
| F3 Minor | Insert with `languages = {{en,fr},{de,es}}` | **Fixed.** Refused by `plat_country_facts_set` (`array_ndims = 1`). |
| F4 Minor (part) | Name with `\n`, U+202E, U+2066, U+0085; languages `{en,en}` and `{fr,en,FR}`; `activated_at` in 2999 | **Fixed.** All refused. A Unicode name (`Côte d'Ivoire 日本`) is still accepted, as it should be. |
| F6 Minor | Keyboard only at 1024 px: Tab to Activate, Enter, Tab to confirm, Enter | **Fixed.** Focus lands on `#countries-title`, the status line says "Canada is active…", and the row is ACTIVE. |

**Could the fix break something? (all held)**
- Our console activates through the wall: as `xr_app`, 12 parallel activations gave one 200 and eleven 409 ALREADY_ACTIVE. That is one ALLOWED line (DRAFT to ACTIVE, `staff:<id>`) and eleven REFUSED lines.
- With no release, all 12 gave 409 NO_PUBLISHED_RELEASE with 12 REFUSED lines. Support still gets 403 on activate and 200 on the list.
- Every migration applies from empty with a non-superuser migrating user: `rds-shape-check.sh` passed all 21 lines, including "xr_app cannot turn row security off" and the PF-12 stop paths.
- Sign-up doors after the change:
  - A link made while Active, used while Draft: 409 COUNTRY_NOT_OPEN "Sign-up in this country is not open at the moment. Ask us when it opens again." The invited page shows these words.
  - Confirming a pending sign-up while Draft: 409 COUNTRY_NOT_OPEN, no firm made, the pending row left unused. Once Active again, the same confirmation gives 200.
- Nothing still calls the removed `seedCountry` or `activeCountries` (grep). Neither 1024 px nor 200 % (512 CSS px) has a horizontal scroll.

**Still open, as the PR lists (not new findings)**
- F5 (any release opens every country) is the PR's Question 2.
- These are listed as follow-ups (Question 4):
  - F7 (wording);
  - F8 (the preview of a link for a Draft country still answers 200: re-checked);
  - the rest of F4: currency `ZZZ`, language `xx` and zone `US/Eastern` are still accepted. A name with invisible characters U+200B, U+061C or U+FEFF is also accepted (U+FEFF is the byte-order mark). These pass the new bidi and control check and belong with that follow-up.
- A non-security note: `activated_at` up to 1 minute ahead (+50 s) and in 1900 are both accepted.

**Not run:** the verify page in a browser while Draft. I read its `COUNTRY_NOT_OPEN` branch in verify-page.tsx:53 and ran the API answer.

Breaker: Approve 8c7db36fa981e07973253d2b3fad516d0a4ce292. F1 (Major) is fixed and F2, F3, the targeted part of F4, and F6 are fixed. No new Blocker or Major. The Minors still open are F5, F7, F8 and the rest of F4, all named in the PR as Questions 2 and 4.
