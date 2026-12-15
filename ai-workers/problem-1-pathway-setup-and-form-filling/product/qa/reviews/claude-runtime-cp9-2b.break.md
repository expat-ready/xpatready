# Break round 1: CP9-2b (the staff routes behind a company's seats panel)

Branch `claude/runtime-cp9-2b` at 482c093403. API-only runtime row, no screen. Scope: BACKLOG CP9-2b; concept
`screens/CP-9-employer-portal/concept.md` BR-9 (staff panel by keys), BR-12 (roster toggle per file), BR-13 (portal switch on the file header).
Code: `studio/api/src/platform/client-identity/staff/company-roster.ts`, `CompanyRosterController` in `staff/routes.ts`.
Method: the row's harness (`tests/check_cp9_2b_staff_routes.ts`, 25/25 pass) copied to the scratchpad with extra staff
(Read only, Billing and finance, a deactivated Owner) and about 40 probes. Each run used its own scratch database on 127.0.0.1:54329, and all of them have been dropped.
Nothing ran on :4400, and no code under test was changed.

**Verdict: Changes.** 0 Blockers, 1 Major, 2 Minors.

## Findings

### M1 (Major): after a company merge, an LMIA file on the roster can no longer be taken off, and both reads report the old state
FO-9b's company merge (`front-office/duplicates/merge/service.ts`, built; it does not refuse companies that have cases) leaves
`case_client.fo_company_id` on the merged-away company: CS-K2's re-point is not built (`merge/columns.ts:49`). It also leaves the
roster row and the seats on that company, and `merge/columns.ts:45-46` says "a reader follows merged_into_id". This row's code follows nothing:
* `setRoster` needs a live company (`company-roster.ts:157-159`) and a file whose case client is that same company (`:152`).
  With the old id the call fails on the company. With the survivor's id it fails on the file. Both answer 404, so the roster row cannot be deleted.
* `GET files/:caseId/portal` still answers 200 with `company: {id: <merged-away id>, name: "Sample Employer CO"}, onRoster: true`
  (`fileView`, `:137-144`). The header links to a company whose panel answers 404.
* The survivor's panel lists only rows whose `fo_company_id` is the survivor (`:54` seats, `:123` files). The merged-away company's
  files and seats are missing from it, and the old company's panel answers 404.
The file therefore stays on a roster that a reader following `merged_into_id` (CP9-3's employer read) will show to the survivor's seats.
No staff route can take it off, which conflicts with BR-12 ("off removes it from every seat at once").
The employer-items switch keeps working (`switch: 200`), so the file can be partly managed but not removed.
Repro (probe X14): CO has seat Pat and files F1 and F2, with F1 and F2 on the roster. Run `update fo_company set merged_into_id = C2, merged_at = now() where id = CO`. Then:
`PUT companies/CO/portal/roster/F1 {on:false}` gives 404; `PUT companies/C2/portal/roster/F1 {on:false}` gives 404;
`GET files/F1/portal` gives 200 with `{company:{id:CO,…}, onRoster:true}`; `GET companies/C2/portal` lists C2's file and seat only;
and `platform_client_roster_file` still holds F1 and F2 for CO.
Expected: resolve the company through `merged_into_id` in the panel read, the header read and the toggle. The alternative is an explicit refusal
with a path that still takes the file off. The 404 for a merged-away company id in the URL can stay.

### m1 (Minor): "off" on a file with no visibility row writes a row and changes `updated_by`, with no audit line
`setEmployerItems` always inserts the case's `platform_client_case_visibility` row first (`company-roster.ts:106-107`).
When the value does not change (off on a file that has never been switched), the call still creates the row
(`employer_items_on false, portal_on null`) and sets `updated_by` to the caller, but writes no line.
The same row holds CP1-PORTAL-SWITCH's column, so `updated_by` now names someone who changed nothing.
Repro (probe X10): `PUT files/F2/portal/employer-items {on:false}` on a fresh file gives 200. The table then holds `false null` with updated_by `staff:<id>`, and there are 0 audit lines.
Expected: no write when nothing changes (read first, and insert only when turning on), or leave `updated_by` alone on a no-op.

### m2 (Minor, latent): the reads and the switch skip `caseScope`, the one rule for which cases a staff member may see
`case-access.ts:1-12` says later rows import `caseScope` rather than re-derive it, and CS-98's corporate set-up does so
(`case-delivery/corporate/setup.ts:89, 230, 245`). The panel's `files` (`:122-135`), `filePortal` and both PUTs find the case by firm only.
A role holding `agent/portal:list` with `agent/case:view.own` but not `:view.all` would see every file number, occupation and step of the company.
It could also switch files it cannot open.
This is not reachable today: role permissions are global, and every seeded role with `portal:list` also holds `case:view.all`
(PF-3 migration lines 605-613 and 891-895). It becomes reachable when firm-edited roles arrive.
Repro: none on main. Reading the code shows no `caseScope` call in `company-roster.ts`.

## What held
* **Keys (BR-9):** a Case Officer (`case:edit` + `portal:list`) and a Read only user (`portal:list` only) read the panel and the header (200).
  Both get 403 on the roster toggle and the switch. Billing and finance gets 403 on all four routes. A request with no token gets 401.
  A deactivated Owner's live token is refused. Nothing is written and no audit line appears on any refusal.
* **Firms and companies:** a firm B token on firm A's company, panel or file gets 404. Firm B's company with firm A's file gets 404. Firm A reading firm B's file gets 404.
  Another company's file in this company's URL gets 404. A case with no LMIA job gets 404. An individual's case gets 404.
* **Ids:** upper-case ids are accepted and stored lower-case. The nil UUID, `{uuid}`, a trailing `%20`, 5,000 characters, SQL-like text and an encoded `../` all get 404.
  POST, PATCH and DELETE on the PUT paths get 404.
* **Bodies:** `[true]`, `{}`, no body, text/plain, `{on:"yes"}`, `{on:1}`, an extra key and `__proto__` all get 422 and write nothing.
  A bare `null`, `"true"` or `1` and broken JSON get Nest's 400 before the route. 200 kB gets 413. A duplicate key takes the last value (normal JSON).
* **Races:** 30 parallel alternating on/off roster toggles from two staff all got 200. The added and removed lines strictly alternate, and the last one matches the row.
  30 parallel alternating employer-items switches, starting with no row, all got 200. Each line's `before` equals the previous line's `after`, and the last one matches the row (the row lock holds).
  Two simultaneous "on" requests gave one row and one line (the harness's own check).
* **Audit:** exactly one line per change and none on a repeat. Each line has its firm, `case_id`, an actor of the form `staff:<id>`, `actor_type FIRM_STAFF`, the
  value before and after, and ids only (no name or email). The harness shows no `correlation_id`; it has no PF-23 request scope, so that was not judged.
* **Panel exposure:** only this company's seats (revoked seats are listed with their state) and only its own LMIA files. Nothing from another company or firm appears.
  The portal switch's own column (`portal_on`) is never written.
* BR-13 m3 holds: the switch can be on while the file is off the roster, and the header says so. Closed files are still listed (last, step "Closed") and can still be toggled; the concept does not say otherwise.

Probe script: `/tmp/claude-0/s/869164349910/scratchpad/probe/probe.mts` (the harness's set-up followed by the probes X1-X14).

## Round 2: head 629c106b94 (`git diff 482c093403..629c106b94`)

The row's harness now passes 32 of 32 in 50 of 51 runs (19 one after another, then 12 in parallel batches of 6). One early run reported
"30 passed, 2 failed" and could not be reproduced, so I could not tell which checks failed. Treat it as a possible flake (most likely the
8-click switch race under a cold start), not a finding. Probe script: `/tmp/claude-0/s/869164349910/scratchpad/probe/probe2.mts`
(13/13 on three runs). Scratch databases dropped; nothing on :4400; no code changed.

**Verdict round 2: Approve.** M1, m1 and m2 are fixed as far as this row can fix them. No new findings.

* **M1 fixed (the file is no longer stuck on the roster).** After CO is merged into C2, `PUT companies/CO/portal/roster/F1 {on:false}` answers 200
  with the file's line (`onRoster:false`) and writes one `roster_file_removed` line. Repeating it answers 200 with no line. Ten
  parallel offs through the merged company all answer 200 and leave one line. Turning a file "on" through the merged company is 404,
  and so are its panel and the survivor's id for CO's file. C2's file through CO is 404, firm B is 404, and a Case Officer gets 403.
  Bad bodies through CO get 422. The switch still works on the merged company's file.
  Still open, and with the tech lead as PR question 4 rather than counted here: the survivor's panel lists only C2's file and
  seat. The header still names the merged-away company, and that company's panel answers 404.
  Repro: `probe2.mts` R2-X14.
* **m1 fixed.** "Off" on a file that was never switched answers 200 off, makes no row and writes no line (R2-X10). Twenty alternating
  on/off requests on a fresh file, which mixes the new no-row early return with the locked path, all answer 200. The audit lines'
  before and after values chain, and the last one matches the row (R2-X10b).
* **m2 fixed.** With `case:view.all` removed from the Case Manager and Case Officer roles in the scratch database:
  * A team row on F1 only gives a panel listing F1 only. F2's header, toggle and switch are 404.
  * No team row gives a panel with no files (the seats still show) and a 404 header.
  * The toggle's answer (the panel) lists only files in the caller's scope.
  * Being the file owner of F2's client brings F2 into the panel and its header to 200.
  * Ending the team row puts F1 back to 404, including "off".
  Repro: R2-S.
* **New code held:** 120 parallel writes (60 switch, 60 roster, mixed on/off, two staff) all answer 200. The audit line for "off" through a merged company
  holds ids and before/after values only. Note for the screen row (CP9-5): the roster PUT's answer has two shapes. It is the panel, or the file's line when "off" goes through a merged-away company.
