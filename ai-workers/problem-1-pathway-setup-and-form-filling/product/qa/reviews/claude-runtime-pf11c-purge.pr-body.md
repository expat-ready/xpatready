Title: runtime: R1.105 PF-11c part 2 — a closed firm's live data leaves module by module, with a deletion record (plus QA-801)

Shared contract: new port `ports/firm-purge.ts` (FirmPurgePort) with its contract test. Migration: one new folder for `plat_firm_deletion`.

## Explainer
What changed: (in progress) after day 90, once PF-11c part 1 has closed a firm (archived first, firm DELETED, sessions ended), its live data leaves the database module by module. Each module registers one purger that deletes only that firm's rows. A deletion record keeps the firm, the time, the archive keys, the modules purged and the date the last backup copy expires (deleted at + 35 days). Audit lines are never purged.
Why: R1.105 (qa's capability report lists "PF-11c part 2" and "QA-801" as its missing parts); SA-2-7, SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit" (Unconfirmed: no counsel). Brief: Lead 44 via the founder desk, 7 Dec.
What could break: deletion is final. Each purger is limited to its own firm (firm B is untouched, tested), runs only after the close, never under a legal hold, and leaves floored classes in the archive copy.

## Plan
1. `ports/firm-purge.ts`: `FirmPurgePort.register(purger)` / `purgers()`, the same registry rules as PF-21d's `ports/erasure.ts` (one per module, dotted name, registration order); a purger's `purge(tx, order)` deletes only its module's rows of one firm, is idempotent, and answers PURGED, NOTHING or KEPT with why (a floored class kept in the archive copy, never in the live database). Contract test `ports/contracts/firm-purge-port.contract.ts`.
2. `platform-firm-closure.prisma`: `plat_firm_deletion` (firm, deleted at, archive keys, modules purged, backup copy expires at = deleted at + 35 days, SA-2-21) and one migration folder (rev 16.7: the migration test measures right after its own migration).
3. The closure job: after the close, a purge step per closed firm, in firm scope: a legal hold stops it (the clock pauses), every registered purger runs, the deletion record is written once, a second run the same day does nothing. The client portal's sessions are ended with the staff ones.
4. Purgers: the platform's own rows first, and a test module that registers and is purged; the other modules' purgers in the next PR if this one grows past the size rule (Question for the tech lead below).
5. QA-801: j_105 W2 probes two routes nobody built. Drive PF-21d's real path instead (approve, window, daily job) on a person with a money row and an activity line; assert KEPT, HELD and the rows kept.

## Done when; stop after 3 tries on any one failing step
Done when: `tests/check_pf11c_purge.ts` passes with a pass and a fail each (fake clock, fake archive): a closed firm under a legal hold → nothing removed, clock paused, resumes when released; a closed firm → every registered module's rows gone, the deletion record written with the backup-expiry date; a floored class's rows are in the archive and not in the live database; the firm's audit lines all remain and its chain still verifies; a test module registers and is purged; firm B is untouched; the job run twice the same day does nothing the second time; and `tests/journeys/j_105.ts` W2 drives the real erasure path (QA-801). `check_pf11c_close.ts` stays green.

## Checks
(to come)

## Questions
Question for the tech lead: the row's size is "2 PRs (port and closure job; deletion record and each module's purger)", and part 1 built the closure job without the port. I plan this PR as the port, the deletion record, the purge step, the platform's purger and a test module, plus QA-801; the other modules' purgers (front office, client portal, case side) would follow as part 2b. Agree?

Duplicate check: searched open PRs for "PF-11c", "QA-801", "firm-purge", "plat_firm_deletion" (only qa's report #5578 mentions them); main at 6d5c6b06f has part 1 (`api/src/platform/firm-closure/closure.ts`, `tests/check_pf11c_close.ts`) and no purge port; BACKLOG row PF-11c and the R1.22-later line; qa/BUGS.md QA-801.
Docs read: none (no new library API yet)
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovi6KX7CSB3QceLX2g
