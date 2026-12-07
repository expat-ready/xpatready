Title: runtime: R1.105 PF-11c part 2 — a closed firm's live data leaves module by module, with a deletion record (plus QA-801)

Shared contract: new port `ports/firm-purge.ts` (FirmPurgePort) with its contract test. Migration: one new folder for `plat_firm_deletion`.

## Explainer
What changed: after day 90, once PF-11c part 1 has closed a firm (archive copy first, firm DELETED, staff sessions ended), a daily purge at 07:45 Toronto (15 minutes after the close) removes the firm's live data module by module. Each module registers one purger that deletes only that firm's rows. Before anything is deleted, rows a floored keep period must keep (money 7 years and the like) are written to the write-once archive and read back byte for byte. Then, in one transaction, the client portal's sessions are ended, every purger runs, and a deletion record is written: the firm, the time, the archive keys, the modules purged with counts, and the date the last backup copy expires (deleted at + 35 days). Audit lines and the firm's own record are never purged. A legal hold stops it (one line a day) until released. QA-801: j_105 W2 now drives PF-21d's real erasure path instead of two routes nobody built.
Why: R1.105 (qa's capability report lists "PF-11c part 2" and "QA-801" as its missing parts); SA-2-7, SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit" (Unconfirmed: no counsel). Brief: Lead 44 via the founder desk, 7 Dec.
What could break: deletion is final. Each purger is limited to its own firm (firm B untouched, tested, and the purgers run under PF-12's firm wall), runs only for a DELETED firm with no deletion record, never under a legal hold, and only after the floored rows are safely archived; any failure rolls the whole purge back. In production nothing runs yet: no write-once archive is wired (CLOSURE_ARCHIVE unset), so part 1 closes no firm and there is nothing to purge.

## Plan (as built)
1. `ports/firm-purge.ts`: `FirmPurgePort.register(purger)` / `purgers()`, the same registry rules as PF-21d's `ports/erasure.ts` (one per module, dotted name, registration order). A purger has `kept(tx, order)` (the rows a floored class keeps, for the archive) and `purge(tx, order)` (deletes only its module's rows of that firm, answers PURGED or NOTHING with counts; idempotent). Contract test `ports/contracts/firm-purge-port.contract.ts` (registry rules, plus `purgerCases` each module's test runs on its purger).
2. `prisma/schema/platform-firm-closure.prisma` + migration `20261207060000_shared__pf11c_firm_deletion` (with `rollback.sql`): `plat_firm_deletion` (one per firm; every archive key under the firm's folder; backup expiry exactly deleted at + 35 days; PF-12's forced wall; a trigger run as xr_wall_reader refuses update, delete and truncate). The firm is not a Prisma relation (as `platform_firm_demo`), so `platform.prisma` is unchanged.
3. `api/src/platform/firm-closure/purge.ts` (`FirmPurge`) + `purge.bypass.ts` + `purge-registry.ts`; wired in `features/platform-firm-closure.ts`. Blocked steps raise AlertPort's existing `firm_closure_blocked` with a `PF-11c.*` rule (no new alert kind).
4. Purgers: `platform-purger.ts` deletes the platform's rows a firm session may delete today: settings, notification choices, staff invitations, firm exports, client portal invitations and credentials, staff credentials, role grants, office links. The test module (`check_pf11c_purge.ts`) registers a ledger with a floored class and is purged. Everything else is part 2b (Question below).
5. QA-801: j_105 W2 creates a person with a money record and an activity-log line, a "delete my data" request, approves it through `/api/system/erasure/requests/:id/approve` as our Platform Owner, moves `erase_on` past the window, sends `platform.register.erasure_daily` by name (PF-14's envelope), and asserts HELD with the front office's KEPT step (money records, activity log lines) and both rows still there. The header's copy line gains `PLATFORM_SYSTEM_IDENTITY=local AI_LIVE=off` (our staff's sign-in). W5's job send uses the same envelope (it sent `{}` before, which the runner refused); W5 stays red for its stated reason (no archive on a copy).

## Done when; stop after 3 tries on any one failing step
Done when: `tests/check_pf11c_purge.ts` passes with a pass and a fail each (fake clock, fake archive): a closed firm under a legal hold → nothing removed, clock paused, resumes when released; a closed firm → every registered module's rows gone, the deletion record written with the backup-expiry date; a floored class's rows are in the archive and not in the live database; the firm's audit lines all remain and its chain still verifies; a test module registers and is purged; firm B is untouched; the job run twice the same day does nothing the second time; and `tests/journeys/j_105.ts` W2 drives the real erasure path (QA-801). `check_pf11c_close.ts` stays green.

## Checks
- `check_pf11c_purge.ts` 46/46, twice (exit 0); `check_pf11c_close.ts` 48/48 (exit 0; its feature line now finds FirmClosure among three providers).
- run-suites `--only` the touched suites: check_pf11c_purge, check_pf11c_close, check_pf12_walls (111/111 after the guard function moved to xr_wall_reader), check_pf0p_ports 127/127, check_bypass_uses 52/52, check_contract_seams 125/125, check_pf21d_erasure 41/41 — all PASS.
- j_105 by `walk.mjs` on an isolated copy (:4475): 23/24, W2's four lines PASS; the one FAIL is W5 (no write-once archive on a copy, CLOSURE_ARCHIVE unset: unchanged reason).
- migration-slots PASS (1 new migration after main's newest 20261206190000); graph.mjs --check exit 0; count-any exit 0 (413 = base).
- module-cards: fragments `api/src/platform/MODULE.rows/PF-11c-2.md`, `api/src/features/MODULE.rows/PF-11c-2.md`; its only FAIL is main's `api/src/MODULE.cases.md` at 41 lines (41 on main too, not this PR's).
Mutation: purge.ts no hold check -> "hold fail" fails (exit 1)
Mutation: purge.ts no archive read-back -> "a copy that does not read back" fails (exit 1)
Mutation: purge.ts no re-read of the floored rows under the lock -> "a floored row written after the copy" fails (exit 1)
Mutation: purge.ts no deletion-record check (both) -> "twice pass" fails (exit 1)
Mutation: purge.ts client sessions not ended -> "sessions pass" fails (exit 1)
Mutation: purge.ts a firm that is not DELETED -> "not closed fail" fails (exit 1)
Mutation: platform-purger.ts the delete without its firm filter -> the purger's own rule 4 case and "firm B pass" fail (exit 1)

## Questions
Question for the tech lead: the row's size is "2 PRs (port and closure job; deletion record and each module's purger)", and part 1 built the closure job without the port. This PR is the port, the deletion record, the purge step, the platform's purger (the tables a firm session may delete today) and a test module, plus QA-801. Part 2b, my recommendation: (a) each module's own purger (front office, client money, messages, client portal, register/import/custom fields/tasks/files, the case side's asked of the release holder); (b) the platform tables each with its own guard trigger (web address and history, terms acceptances, support tickets and messages, the storage mark, limit changes, subscription changes and the subscription itself with its our_billing floor, person exports) and the tables only our staff write (feature usage, account manager, demo marker): each guard learns "the purge of a DELETED firm" in its own migration; (c) platform_staff, platform_office and platform_client_account last, after every purger, because other modules' RESTRICT foreign keys point at them (a purger refused by one rolls the whole purge back today, tested). Agree?

Duplicate check: searched open PRs for "PF-11c", "QA-801", "firm-purge", "plat_firm_deletion" (only qa's report #5578 mentions them); main at 6d5c6b06f has part 1 (`api/src/platform/firm-closure/closure.ts`, `tests/check_pf11c_close.ts`) and no purge port; BACKLOG row PF-11c and the R1.22-later line; qa/BUGS.md QA-801.
Docs read: none (no new library API: Prisma's $queryRawUnsafe/$executeRawUnsafe and $transaction as already used in closure.ts and the erasure eraser)
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovi6KX7CSB3QceLX2g
