Shared contract changed: `checkModuleExport` in `ports/firm-export.ts` now refuses two stored files whose names differ only in letter case (stricter; no caller on main registers files yet).

**Base:** #3411 merged; this branch now holds `origin/main` (merge commit resolves two conflicts with main's firm-day file name, see below), so the PR's base should be `main`. The lane cannot change the base (REST PATCH denied): the Lead or Founder desk retargets it.

**What and why.** R1.22's data download on exit, part 1b: the five Minors the round-2 reviewer carried off #3411 (comment 7123805927) and Lead B's two (comment 7124052587). Item 2 matters most: if scheduling the expiry fails, a full unmasked copy of a firm's data stays stored forever.

**Plan / what changed** (`api/src/platform/firm-export/service.ts`, `export.bypass.ts`):
1. **Download vs expiry race (m1, Lead B m1):** the zip is read **before** the transaction (Lead B m2: no 25 MB read inside it); the move to DOWNLOADED is `updateMany` from READY or DOWNLOADED, same hash, before `expires_at`; no match → 410. The expiry is `updateMany` from READY or DOWNLOADED past its date; no match → nothing written.
2. **Missed expiry (m2) and kept zips (m3):** new daily job `platform.firm_export.sweep` (07:45 America/Toronto, after PF-11c's 07:30 close). It expires READY/DOWNLOADED rows past their date, and deletes an EXPIRED row's zip still stored once no `ALL_FIRM_DATA` hold covers the firm, with one `platform.firm_export.file_deleted` line. Each firm in its own `withFirm`; the cross-firm list goes through a declared bypass use (`job:platform.firm_export.sweep`, P-785 (2)) and writes one `platform.bypass` line per firm it reads (`touchEachFirm`, as the sibling daily sweeps do). A failed delete is logged and retried the next day.
3. **Letter-case names (m4):** refused in `checkModuleExport`.
4. **Four untested fixes (m5):** tests added for the claim's compare-and-set, the zip-header bytes and the CHECK's `IS NOT NULL` clauses (sha256, size_bytes, downloaded_at). **Not added:** the firm row `FOR SHARE` test (see Questions).

**Merge with main (3 Dec):** main's #3411 follow-ups name the download by the firm's own day (`exportFileName(readSetting(TIME_ZONE))`, inside the transaction). Resolved by keeping this part's read-before-transaction and taking the name from the compare-and-set transaction, so both changes hold; the test imports `SWEEP_JOB` and `exportFileName`.

**Review round 1** (`screens/PF-11/review-part1b-round1.md`, Changes at c9f84e0): Major 1 fixed in b9a14b4 (bypass line per firm, tested by counting each firm's bypass line (as the table owner, not through the walled pool), mutation M13 now caught); Minor 3 fixed (each firm's failure logged); Minor 4 fixed (size_bytes CHECK tested, M12 caught); Minor 2 wording fixed (the line says the file "is being deleted", which stays true if the delete fails and is retried; a retry writes a second such line, accepted: each line is one attempt). Minor 1 (the sweep re-reads every EXPIRED row daily) accepted for Release 1 volume (Owner-only, rare exports); reconsider point: a nullable `file_deleted_at` when any firm passes 50 exports, carried to part 2's list.

**Checks and results** (head after the merge with main):
* `tests/check_pf11_firm_export.ts`: **59 passed, 0 failed** at e62a0ed (DW1-DW7 plus DW8's lines, main's firm-day name line included). `check_bypass_uses` 52/0, `check_pf12_walls` 110/0, `check_pf12b_bypass_audit` 70/0, `check_pf0p_ports` 127/0, each exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects nearly every suite (shared contract) and hit the lane's 15-minute limit (exit 124) while rebuilding the web bundle; per `/next` §4 the touched files' suites ran alone (above), and the PR's GitHub check runs the rest when it is marked ready.
* Mutations (run by this lane at 8e505ac and b9a14b4, each alone, then reverted; each fails a named DW8 line; the merge with main changes no mutated line): download compare-and-set removed; expiry compare-and-set removed; `toLowerCase` removed; the claim's `attempt` condition removed; the sweep's READY/DOWNLOADED branch removed; zip-header bytes not counted; CHECK `size_bytes IS NOT NULL` removed; the sweep's `asBypass`/`touchEachFirm` removed.
* `graph.mjs --check` exit 0. `count-any.mjs`: 415, equal to main.

**Before and after:** nothing visible (API and job only).

**On the demo:** nothing new to click; the sweep runs daily.

**Cost:** US$0.

**Left for part 2 (#3686):** the release after a locked account is closed (Platform Owner with `system/firm:investigate`, reason, Owner's verified email, audited), the front office's sections registered on `FirmExportPort`, the case side's sections (asked of the release holder), and Minor 1's reconsider point above.

**Review round 2** (`screens/PF-11/review-part1b-round2.md`): Approve at ffc7bad, 0 Important; Nit 1 (a firm whose bypass line failed being dropped is untested, M14 survives) left for part 2.

**Questions**
* Question for the tech lead: please retarget #3650's base to `main` (lane REST denied), then mark it ready after the suites pass. Recommendation: yes.
* Question for the tech lead: the firm-row `FOR SHARE` interleave test is left out (a deterministic one needs a lock probe across two connections). Recommendation: leave it to the breaker's attack list.

**Done when:** DW8's lines pass, and each fails under its mutation; this PR is retargeted to main with full `ci` green. Stop after 3 tries on any one failing check.

Card unchanged: row fragment `api/src/platform/MODULE.rows/PF-11b.md` carries this part's items (P-712).

Docs read: none (no new library API)

Duplicate check: searched open PRs (search "PF-11", "export hygiene", "firm_export"), BACKLOG (PF-11 rows) and main's code (`firm_export.sweep`, at c2ed00c1e and fb3168220); none. The items come from #3411's own review; #3686 (part 2) is a separate draft.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrQueWT1jQem6T9pti
