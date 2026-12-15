# qa capability RETEST-MAJORS-E — QA-1069 (GJ3: a firm moving in imports its open cases), 14 Dec

**Run:** qa lane (cloud), records only, asked by the tech lead (Lead 2) via the Founder desk. Main **f383b08e10** (after #6661 AG18-CASE, #6932, #7026, #7011). Isolated copy `qa1069` on :4471 (Sample firms, `PLATFORM_IDENTITY=local`), never :4400. US$0, no model call.

**Verdict: QA-1069 stays open; the cause changed (new row QA-1250, Major).** AG18-CASE works: the case target is on screen and imports a case for someone who is already a client. The GJ3 chain still breaks at its second step, because a person brought in by the People import is a contact, not a client.

## Journey (by screens, as the firm's Owner, user-R; database read underneath)
Check: `studio/tests/qa/qa_1069_case_import.ts`, headless at 400, 1024 and 1440 px, plus a first run at 1440 (4 runs, the same 5/6 each time: not flaky).

| Step | What a person does | Result |
|---|---|---|
| S1 | Settings › Import › New import, People, file `Given names,Family name,Email` with 1 row → Columns → attestation → Preview → Import | PASS: 1 created (`fo_person` with that email) |
| S2 (GJ3) | New import › "What you are importing": open cases (offered) · file `Client email,Case no.,Program,Submitted on,Owner` with that person's email, `OLD-<run>-1`, `PR`, 2026-10-12, the case officer · Columns offered from the headers · Programs: "PR" mapped to a released program and confirmed · Preview | **FAIL**: "Errors 1 · Client's email: no client of your firm has this email (a case import never creates a client)"; "Import 0 people" disabled, "Nothing new to import."; no case |
| S3 (control) | The same case file for a person who is already a case client (a case opened by the case officer) | PASS: preview "To create 1 · Starts at: Submitted"; imported; `runtime_case` with origin IMPORT and the old number |
| S4 (next capability's first step) | Find by the old number (`GET /api/platform/find`), open `/cases/<id>` | PASS: found; the case page opens at Submitted |
| — | page errors | none |

Screenshots (git-ignored, on the run's copy): `qa/reports/2026-12-14-capability-qa1069/qa1069-{s1-people-done,s2-columns,s2-preview,s2-result,s3-result,s4-case-page}-{400,1024,1440}.png`. The decisive one, `qa1069-s2-preview-1440.png`: title "Import open cases from moving-cases-…", step 4 Preview, chips To create 0 · To merge 0 · Skip 0 · Errors 1, row 1 "Client's email: no client of your firm has this email (a case import never creates a client)", button "Import 0 people" disabled, "Nothing new to import."

## Why (underneath)
`api/src/case-import-target.ts` `resolve`: the row's email finds `fo_person`, then requires a `case_client` (PERSON) on that person; none → `client_not_found`. The People target (`api/src/front-office/import-targets/person.ts`) writes `fo_person` only. A client is made today only by opening a case (`clients.ts newClient`) or a won prospect (FO-8). Backlog row **AG18-PEOPLE (2)** ("a client row also gets a client number from the firm's one counter") is the planned home; it is not on main.

## Bugs
* **QA-1069** (Gap · Major): kept open, failing step S2, cause moved to QA-1250.
* **QA-1250** new (Gap · Major, runtime, AG18-PEOPLE (2)): an imported person cannot have their open case imported.
* **QA-1251** new (UX · Minor, screens): the case import's Preview says "Import 1 person / 0 people" and the People merge note.
Totals: 0 Blocker · 0 Critical · 1 Major new (QA-1250) + QA-1069 kept · 1 Minor new.

## Underneath / not tested
* Suites: not rerun here; `check_ag18_case.ts` ran green on #6661's CI (merged 12:58 UTC). Coverage (c8) and graph not run: a single-row retest.
* Not walked: keyboard-only, 200% zoom and axe on the case-import steps; two tabs; the shared demo :4400 (a create there is not allowed, and the walk creates).

## Questions for the Lead
1. Is AG18-PEOPLE (2) (client rows on the People import) the fix for QA-1250, or should the case import offer "make this person a client" for a person found by email with no client (AG18-CASE says "a case import never creates a client")? The second is a product decision: founder.

## Suggestions
* *Needed for the proof · Capability*: order AG18-PEOPLE (2) before the GJ3 re-score; QA-1069 and QA-1250 close together when S2 of `qa_1069_case_import.ts` passes.
* *Later · Capability*: the People import's Done page could say "These are contacts; to import their cases, make them clients" until then.
