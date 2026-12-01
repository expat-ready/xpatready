# Break report: PF-26 part 3a (R1.34, one person's data export): the front office's sales sections

Round 1. PR #4525, branch `claude/runtime-pf26-3a-sales`, head f7e9043e18c3608d0b6483f8929d98fc86c0cdbf.
Module `front-office.sales`, `api/src/front-office/person-export/sales.ts` (API only). Focus: personal data and permissions.
Scope: shape.md part 3a (`screens/PF-26/shape.md:21`, :39-40). Not checked, because the shape does not list them:
screens, keyboard, zoom, uploads, budgets (API only); bookings and services (part 3b); family links `party_relationship` (part 4).

## How
* Ran `tests/check_pf26_person_export.ts` on the head: 36 PASS, 0 FAIL.
* Wrote a probe (scratch only, database `xr_breaker_3a_<pid>`, dropped afterwards; :4400 not touched). It builds all migrations,
  seeds the Sample firms and front office, then calls `salesExporter.sections` through the API's own `Db`
  (`xr_app`, walled, inside `withFirm`). It compares the result with the same call made as the superuser (no walls).
* Read the writers of each table: `sales/calls.ts:42,92,117`, `sales/prospects.ts:177,357`, `sales/corporate/service.ts:128,285,348-358`,
  `duplicates/merge/service.ts:151-176`, `tasks-host.ts`, `platform/tasks/service.ts:187`, plus the plat_task host check and immutability trigger.

## Attacks
| # | What I did | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Family member F's lead with `possible_match_person_id` = the person P (a flag pointing AT P) | not in P's leads or possible-matches | absent from both. F's id appears nowhere | Held |
| 2 | P's own lead flagged as a possible match of F | one flag, id only | 1 item `{leadId, possibleMatchPersonId}` (suite) | Held |
| 3 | F's company link to the same company as P. F's task (context F's lead) | absent | absent. P's link only, with `companyName` | Held |
| 4 | Firm B: a person and a lead. A firm-B `plat_task` with `host_id` = P's id (host_id has no foreign key) | absent | absent (`firmScope` plus the wall) | Held |
| 5 | Same ids in another firm | none possible | lead, prospect, task and call ids are global primary keys. Person links are (firm_id, id) foreign keys | Held |
| 6 | Earlier record OLD merged into P after its rows existed (tombstone set by SQL, rows left on OLD) | OLD's rows in | OLD's lead and task in, through `s.records`. A real merge moves the rows to the survivor (merge/service.ts:151-176). `plat_task.host_id` is immutable and stays on OLD; it is still found through `s.records` | Held |
| 7 | Tasks on P with context LEAD (P's lead) and PROSPECT (a corporate prospect) | in | both in. Every task is hosted `fo_person`/the person (`tasks-host.ts:27`); the context is only the record it was added from. The host refuses a context of another person (tasks-host.ts:60-66) | Held |
| 8 | Calls or notes on P's prospect saved under another person_id | not P's | a call/note on a lead must carry the lead's person (FK `(firm_id, lead_id, person_id)`). A prospect call/note takes the prospect's person at write time (calls.ts:42). A call by the earlier contact F on a corporate prospect stayed out of P's export | Held (see m1) |
| 9 | Corporate prospect: subject a company, primary contact P, `value_cents` and `lost_note` set | shape: in ("where they are the company's contact") | in, whole row (value, lost note, owner, lead_id) | Held by the shape; see m1 |
| 10 | Walls: read all eight tables as `xr_app` in firm A, compared with the superuser | same rows | identical counts. `has_table_privilege('xr_app', …, 'SELECT')` true for all 8. Only `pf12_firm` policies, no restrictive ones | Held |
| 11 | Walls mismatch: `withFirm(B)` with a firm-A subject | not silently partial | every section empty (0 rows), with no error. The service builds inside the export row's own firm (service.ts:312), so this cannot be reached through the route | Held (route) |
| 12 | Upper-case ids in `records` | same result | same counts (`LowerUuid` in the port, uuid columns) | Held |
| 13 | Attribution (UTM) row on P's lead | in, nested | in, as `attribution` | Held |
| 14 | "Recently deleted" note marked (shape:21) | marked where it exists | no soft-delete column on fo_note, fo_call, fo_lead, fo_prospect, fo_company_contact or plat_task. Archived tasks are exported with `archivedAt` | Held |

## Findings
**m1 (Minor): a corporate prospect follows only its current primary contact.**
- `sales.ts:27` picks prospects by `primaryContactPersonId`.
- `corporate/service.ts:285` replaces the contact on open prospects. After that, the new contact's export carries the company's
  value and the lost note, including what was written before their time, plus `leadId`, which is another person's lead id.
- The earlier contact's export loses the prospect. Their own calls and notes on it stay in their export, but those point at a
  `prospectId` the package does not contain.
- A non-primary contact (an `fo_company_contact` row) never gets the prospect.
- This matches the shape's words ("the company's contact"), so it is a question about the rule, not a defect. For the founder:
  should earlier contacts get it, and is a company's lost note the person's data? (Unconfirmed: no counsel.)

**m2 (Minor): ids, not words.**
- Company links resolve `companyName` (`sales.ts:31,39`). Leads and prospects export only ids: `stageId`, `lostReasonId`,
  `closeReasonId`, `interestedInServiceId`, `ownerStaffId`.
- The reason the firm recorded for closing the person's lead or losing their prospect is content about the person. In the
  package it cannot be read: a UUID stands in for "Too expensive". Part 5's PDF may resolve these, but the JSON package does not.

**m3 (Minor): suite gaps.**
- The 3a checks seed one shape: an individual prospect, and P's own lead flagged at F. They compare counts only
  (`check_pf26_person_export.ts`, part 3a block).
- Not covered: another person's lead flagged AT the person (#1), a corporate prospect through the contact (#9), task
  contexts (#7), the attribution row (#13) and a firm-B task naming the person's id (#4).
- The probe shows all five hold today. Nothing would catch a regression.

No Blocker or Major found. I found no leak of another person's or another firm's rows, and no missing rows of the person's own.

Verdict: Approve f7e9043e18c3608d0b6483f8929d98fc86c0cdbf

## Round 2 (diff only: f7e9043e1..f3fe5eedc)
New in `sales.ts`: the `prospect-moves` section (`fo_stage_move`, keyed by the ids of the prospects already chosen), and
words from `fo_stage`, `fo_reason` and `fo_service`. Probe 2 is in scratch only, database `xr_breaker_3a_<pid>`, dropped afterwards.
It seeds, all in firm A unless named:
- for P: a closed lead with a close reason and a service, and a lost prospect with two moves;
- for OLD (merged into P afterwards): a prospect with one move;
- for the family member F: a lost prospect with moves;
- a corporate prospect made from F's lead with F as contact, which then moves and has its contact switched to P;
- in firm B: a service, a stage and a prospect with a move.
The suite on the new head: 37 PASS, 0 FAIL.

| # | What I did | Expected | Actual | Result |
|---|---|---|---|---|
| R2-1 | F's own prospect with 2 moves | absent | absent (moves only for P's and OLD's prospects) | Held |
| R2-2 | Merged record OLD's prospect move | in | in | Held |
| R2-3 | Corporate prospect: a move while F was the contact, then the contact switched to P | consistent with m1 | before the switch: not in P's export. After it: the whole history, including the move made under F, is in P's and none is in F's | Held (same as m1) |
| R2-4 | Firm B's service label, and every firm-B stage, reason and service id, searched in P's export | absent | absent. The words come only from the firm-A ids already chosen (`firmScope` plus the wall). The keys `(firm_id, stage_id)`, `(firm_id, reason_id, kind)` and `(firm_id, service_id)` also stop a cross-firm id from being stored | Held |
| R2-5 | BigInt `seq` and nulls | valid JSON | `seq` comes out as a string ("2", "4" …). With no reason, service or from-stage the value is `null`. `JSON.stringify` passes. A person with no prospects (empty `in`) gives empty sections, no error | Held |
| R2-6 | Walls on the 4 new tables, `xr_app` compared with the superuser | same rows | identical rows and values. The only differences were timestamps shown in another zone, caused by my superuser client, which has no UTC session; the API pool pins UTC. SELECT granted on all 4. Row-level security forced, only the permissive `pf12_firm` policy | Held |
| R2-7 | Words appear | readable | close reason `{key, label}`, service `{label}`, stage `{key, label, kind, pipeline}`, lost reason `{key, label}`; moves have `fromStage`/`toStage` | m2 fixed |

Round 2 findings: none new. m1 remains Minor (now also covers stage history). m2 is fixed. m3 is partly covered: the suite now
seeds closed leads and lost, won and corporate prospects; a lead flagged AT the person, task contexts and the firm-B task are still unseeded.

Verdict: Approve f3fe5eedce96e17ccd8a8a9ffca65bbcee5afb92
