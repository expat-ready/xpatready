Title: runtime: CP9-1 (AG-15-10, -11, -12, AG-17-21) — migration: a company's portal seats, its roster of files and a file's portal switch (schema only)

Migration: `20261208160000_platform-client-identity__cp91_seats` adds three enums, three new tables (`platform_client_seat`, `platform_client_roster_file`, `platform_client_case_visibility`), their keys, checks, four trigger functions and PF-12's wall on each. No existing table, row or function changes. It ships a `rollback.sql`. Area `platform-client-identity` (PF-4p's area file, platform baton, P-438b). The Lead reads the migration before the label (P-600, P-601). No changed shared contract; three registry lines each in FO-9b's merge inventory, PF-21d's eraser and PF-26's person export (below, "Deviations").

## Explainer
What changed: the database can now hold an employer's portal seats. A seat ties one client portal account to one company and to that company's contact, as the PRIMARY seat or an ADDITIONAL one, with a status (ACTIVE, SUSPENDED, REVOKED) and a scope (every file on the roster, or listed ones). Each company has a roster of the firm's files, and each file has one switch, "the employer does their items in the portal", which starts off.
Why: P-954 puts AG-17 and CP-9 in Release 1; CP9-1 is the first row (AG-15-10, -11, -12, AG-17-21). Nothing writes these tables yet: CP9-2 (company seats) and the later rows do.
What could break: nothing that runs today (no code reads or writes the tables). The rules are in the database: a company has at most one live PRIMARY seat (SUSPENDED counts as live; a REVOKED one frees the place), a seat, roster file or switch can only name the firm's own account, company, contact and case, and a seat is never deleted (revoke it). A later row that wants a different rule changes this migration's rules in its own migration.

## What and why
CP9-1, word for word from BACKLOG "AG-17 and CP-9 in Release 1 (P-954)": in `platform-client-identity.prisma` (PF-4p's area), one migration:
* **`platform_client_seat`**: firm, account (composite key to the firm's own `platform_client_account`), `fo_company_id`, `fo_company_contact_id`, kind PRIMARY/ADDITIONAL, status ACTIVE/SUSPENDED/REVOKED (default ACTIVE), scope ALL_ROSTER/LISTED (default ALL_ROSTER), created by/at. **One live PRIMARY seat per company**: partial unique index `platform_client_seat_one_primary_key` on (firm, company) where kind PRIMARY and status not REVOKED. One seat per account per company. One live seat per account per company (partial, so a REVOKED seat frees the account for a new grant). Trigger `cp91_client_seat_ok`: the account, the company and the contact are the firm's own, the contact is that company's live link (`valid_to` empty) and its person is the account's person, the account is not REVOKED, the company is not merged away, a PRIMARY seat is on a PRIMARY contact; firm, account, company, contact, kind and author never change; REVOKED is final. Trigger `cp91_client_seat_kept`: never deleted or truncated (as its account, AG-15-6).
* **`platform_client_roster_file`**: firm, company, case id, created by/at; once per company and case. Trigger `cp91_client_roster_ok`: the firm's own company and case (`runtime_case`); fixed once written (a file leaves the roster by delete).
* **`platform_client_case_visibility`**: firm, case, `employer_items_on` boolean NOT NULL default false, updated by/at; one per case. Trigger `cp91_client_case_ok`: the firm's own case; the case never changes.
* All three: PF-12's forced policy and firm-first gate; trigger functions definer, owned by `xr_wall_reader` (PF-12's rule).
* Company, contact and case are checked by trigger, not by a key, as PF-4p's person rule: those tables are other owners' files, and a key needs a Prisma relation and a back-relation line there (a key in SQL only is dropped by `prisma migrate diff`). So **no slot line in `platform.prisma` was needed** (no relation to `PlatformFirm` or `PlatformStaff`; `created_by` is text, as PF-4p's invitation).

## Plan
1. Schema and migration with rollback (done). 2. `tests/check_cp9_1_seat_schema.ts`, a pass and a fail per Done-when line (done). 3. The three column registries (done). 4. Mutation (below). 5. Reviewer and breaker (schema) on the exact head.

## Done when (the row, word for word); stop after 3 tries on any failing step
`tests/check_cp9_1_seat_schema.ts`: two live PRIMARY seats for one company refused; a seat on another firm's account refused; a roster file of another firm refused; the switch defaults off; migration measures right after itself (rev 16.7); demo reset passes. Plus: breaker: yes (schema); ci green; a fresh Opus reviewer's `Reviewer: Approve <full head sha>` on the PR.
* DW1: a second live PRIMARY seat refused (also while the first is SUSPENDED, and two in one statement); after REVOKED another PRIMARY passes; ADDITIONAL beside it passes.
* DW2: another firm's account refused (the trigger names it, the composite key backs it); another firm's company, another company's contact, a contact who is not the account's person refused; firm B's own seat passes.
* DW3: a roster file of another firm's case, or at another firm's company, refused; the firm's own passes.
* DW4: the switch reads false when not named (column default `false`), NULL refused, switched on passes.
* DW5: measured right after its own migration on a scratch database (every migration up to its own, none after); stamp later than all before; rollback in one transaction leaves nothing of it and keeps PF-4p's tables; applies again; applied twice refused; the later migrations apply on top.
* DW6: on an isolated copy, reset, the configured checkpoint loads, a seat, a roster file and a switch are written on the Sample family case as the Sample firm, `POST /api/demo/reset` answers 2xx with the tables in place (the seat kept), and the checkpoint loads again.

Mutation: migration.sql without the partial unique index platform_client_seat_one_primary_key -> DW1 "a second live PRIMARY seat for the same company is refused … even for the new primary contact", "a SUSPENDED PRIMARY is still live" and "two PRIMARY seats written in one statement" fail (exit 1)
Mutation: cp91_client_roster_ok without its case check -> DW3 "a roster file of another firm's case is refused" and "an unknown case is refused" fail (exit 1)
Mutation: employer_items_on DEFAULT true -> DW4 "the switch defaults off" fails (exit 1)

## Checks
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a schema change), so the touched files' suites ran by their usage lines (`run-suites.sh --only`): `check_cp9_1_seat_schema.ts` PASS 49/49 (isolated copy, demo reset included), `check_pf4p_client_identity.ts` PASS 67/67, `check_pf4pa_activation.ts` PASS 82, `check_pf11c_purge.ts` PASS 73, `check_pf12_walls.ts` PASS 111, `check_prisma_schema.ts` PASS 8 (migrate diff empty), `check_pf0p_ports.ts` PASS 127; plus `check_fo9b_merge.ts`, `check_pf21d_fo_eraser.ts`, `check_pf26_services_money_export.ts` exit 0. The rest: the PR's GitHub check.
* Round 1 fixes (2d5ce8df): `run-suites.sh --only` cp9_1 PASS 53/53, pf4p PASS 67, pf12_walls PASS 111, prisma_schema PASS 8, fo9b_merge PASS 88 (exit 0); the CP9-1 test run twice on one isolated copy, 53/53 each, exit 0 (re-runnable); pf26 export 19/19.
* `node P/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.
* Mutations, each run and restored: no partial index → DW1 fails; no roster case check → DW3 fails; default true → DW4 fails (each exit 1).
* First run caught two of mine, fixed: the usage line's form (the runner reads `tsx studio/tests/…`), and PF-4p's rollback test (below).

## Round 1 findings, each answered once (reviewer Changes 78796a78b, 2 Important, 1 Nit; breaker Changes 78796a78b, 1 Major, 5 Minors)
* Reviewer Important 1 = breaker F1 (Major): the full unique (firm, company, account) counted REVOKED seats, so a revoked seat could never be re-granted. Fixed: partial `platform_client_seat_one_live_per_account_key` WHERE status <> 'REVOKED' (SQL only; the Prisma `@@unique` dropped); fail test "a second live seat … refused" and pass test "(break F1) a REVOKED seat frees its account".
* Reviewer Important 2: DW6's setup counted whole tables, so a second run on one copy failed. Fixed: it counts only this run's rows; proven by two runs on one copy (Checks).
* Reviewer Nit 3: the export line now says the seat is the person's portal access, reached through its account (LATER); kept EXCLUDED on the company column, since PF-26's test pins the LATER list.
* Breaker F2 (ended contact link), F3 (PRIMARY seat on a non-PRIMARY contact), F4 (REVOKED account, merged company), F6 (author of tabs or newlines): fixed in the trigger and the checks, each with a fail test.
* Breaker F5 (Minor, listed, not fixed): company, contact and case are checked when a row is written, not when the contact, company or case later changes (a trigger on those tables is their owners'). CP9-2's reads check the live link and the case; see Questions.

## Round 2 findings (breaker Approve 2d5ce8df9, 3 Minors; listed, not fixed: a fix would open a third round)
* G1 (Minor): a SUSPENDED seat can go back to ACTIVE after its account is revoked, its link ended or its company merged: the trigger checks links at insert only (F5's gap). Follow-up for CP9-2, the first writer: its resume repeats the insert checks; or a trigger line in CP9-2's own migration.
* G2 (Minor): a seat insert racing a company merge or a link ending is not serialised (no `FOR KEY SHARE` on the company and contact rows). Follow-up for CP9-2's grant path (lock them in its transaction).
* G3 (Minor): an author of only no-break or zero-width spaces passes the check. Authors are written by code (`staff:<id>`), never typed; listed.

## After the Lead's read (Lead 68 on 6e6515f7b)
* The Lead's read accepts the shared stamp with CS-98r's `20261208160000_shared__cs98r_rule_tables` (https://github.com/expat-ready/xpatready/pull/6003; "do not rename"). The DW5 check "stamp later than every one before it and unique" would fail once both are on main, whichever merges first. Fixed (test only): the stamp is no earlier than every one before it, and the folder is the only one of its area at that stamp. Proven with a probe folder `20261208160000_shared__…` beside it (PASS) and without (PASS); `run-suites.sh --only check_cp9_1_seat_schema.ts` 53/53, exit 0. No migration or schema change; a new head needs the Lead's read line again for the ready opener.
* The Lead's answers to the three Questions are taken as recommended (CP9-5: reset delete; CP9-3: `platform_client_seat_file`; CP9-2: reads follow `merged_into_id`; the breaker's three Minors to CP9-2).

## Deviations (said, not silent)
* **Three registry lines outside the touch list.** FO-9b's merge inventory (`duplicates/merge/columns.ts`), PF-21d's eraser (`erase/columns.ts`) and PF-26's person export (`person-export/columns.ts`) each read the live schema and fail on any new `*_company_id` column not classified, so `fo_company_id` on the seat and the roster needed one line each: merge STAYS (fixed by its trigger; a reader follows `merged_into_id`), eraser and export NOT-PERSON / EXCLUDED ("names a company"). Data only, no code.
* **The firm export's table list** (`api/src/platform/firm-export/platform-sections.ts`, found by CI `parts (7)` on 79d65ca9d; I had missed this registry): PF-11x-p2's check fails on any firm table that is neither exported nor left out with a reason. The seat, the roster file and the case switch are firm content with no secret column, so they are exported beside the client accounts (`client-seats`, `client-roster-files`, `client-case-visibility`), 3 lines, data only. `run-suites.sh --only "check_pf11x_p2_export_schema.ts check_pf11_firm_export.ts"`: 16/16 and 82/82, exit 0.
* **One line in PF-4p's test** (`check_pf4p_client_identity.ts`): its rollback check rolls back the later migrations that point at `platform_client_account` first, newest first; it named PF-4pa's only, now PF-4pa's and CP9-1's (the seat's key points at the account, so PF-4p's rollback alone is refused, as with PF-4pa's credential).
* **Rules the row does not spell out**, taken as the plain reading of "seat" and named here: the contact's person must be the account's person, on a live link; a PRIMARY seat is on the PRIMARY contact (AG-15-10); no seat on a REVOKED account or a merged-away company; seat columns other than status and scope never change; REVOKED is final; a seat is never deleted (as its account, AG-15-6); SUSPENDED counts as live for the one-PRIMARY rule.

## Questions
* Question for the tech lead: roster files and switches name a case by trigger (no key), so the demo reset, which deletes the Sample cases, leaves their roster and switch rows naming a case that is gone (the reset still passes; DW6). Nothing writes them until CP9-3/CP9-5. My recommendation: the first writer (CP9-5) adds their delete to `demo.ts` `wipeCaseSide` beside the cases; the alternative, a key, needs a back-relation line in `cases.prisma` (another owner's file).
* Question for the tech lead: a LISTED seat's files have no table yet (the reviewer's note); my recommendation: CP9-3 adds `platform_client_seat_file` (seat, roster file) beside its read.
* Question for the tech lead: a company merge (FO-9b) keeps seats and roster rows on the merged-away company (STAYS). My recommendation: CP9-2's reads follow `merged_into_id`, as the portal account does; re-seating on merge is a later row if the founder wants it.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the CP9 rows), open PRs (none on CP9, seats or `platform-client-identity.prisma`, 8 Dec), main's code at c1b39cf4e (`grep -rn "CORPORATE_SEAT\|seat" prisma/schema/platform-client-identity.prisma`: none; `platform_client_seat|client_roster|employer_items_on|case_visibility` in prisma, api/src, tests: none; entitlement "seats" are staff seats), qa/BUGS.md (none); none
Docs read: none (no new library API: plain SQL and Prisma schema as PF-4p's migration)
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: nothing to see (schema only; nothing writes the tables until CP9-2).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/CP9-1.md`.
