Migration: `20261203070000_audit__aud1c_chain_check` adds one new table, `aud_chain_check` (the checker's state per chain), with a CHECK constraint, forced row-level security, no grant for `xr_data`, and SELECT, INSERT, UPDATE for `xr_staff_bypass`. No existing table, row or function changes. Under P-823 it is "read first" (a CHECK with a regex, grants): the Lead reads it before the merge (P-600, P-601). Shared contract: `ports/alert.ts` gains two optional fields, `fromSeq` and `toSeq` (seq numbers only), on `AlertDetail` (P-584).

## Explainer
What changed: a background check now looks at the audit record's hash chain (part 1) every 30 minutes, and reads the whole of it once a week. If a line was changed, removed or cut from the end, it raises one alarm naming the firm and the line numbers, never what the line said. Each finished check also writes a heartbeat number (`audit.chain_verify_ok`: 1 all intact, 0 broken), so a check that stops running is noticed too.
Why: R1.97 requires a chain-verify job every 30 minutes and a weekly deep check, and that a break is an immediate alarm (SA-11-6, SA-11 BR-2, AG-13-42, NFR5-08). Part 1 made breaks detectable; nothing looked for them yet.
What could break: (1) Each 30-minute run writes one firm-less `platform.bypass` line on the platform chain (48 a day), because it reads every firm's lines across the firm walls. (2) A changed line that an earlier 30-minute run already verified is found by the weekly pass, not by the next 30-minute run (the 30-minute run reads only new lines, plus the one line it stopped at). (3) A run whose alarm cannot be raised fails, so the job runner retries it; no heartbeat is written for it.

## What and why
R1.97, tamper-evident audit chain (map row 97; SA-11-4@4cfd3199, SA-11-6@c624a887, AG-13-42@a9a48286, SA-11 BR-2, NFR5-08; P-570 (1), P-571 (1)). This PR is **AUD-1c part 2: the checker**, on PF-14's job runner.
* **`api/src/platform/audit/chain/checker.ts`**, `AuditChainChecker.run(mode)`:
  * **incremental** (queue `platform.audit.chain_check`, cron `*/30 * * * *` UTC): each chain from its last verified seq and hash (`aud_chain_check`). First it reads the line it stopped at again (the anchor: still there, same stored hash, its content still gives that hash); then only the newer lines, through part 1's `verifyChain`. A chain already known broken is left as it is until the weekly pass.
  * **full** (queue `platform.audit.chain_full`, cron `17 3 * * 0` UTC, Sunday 03:17: Sample, the requirement says weekly but not when): the same anchor read, then every chain from seq 1.
  * **Which chains:** every chain with lines, plus every chain checked before whose lines are now all gone (a cut end from seq 1). A Sample chain whose demo workspace row is gone is left out (the reset's leftovers; never a page).
  * **A break never heals** on a firm's chain or `platform` (the trail is insert-only, so a break is tampering): a chain made to look whole again (a cut end refilled, a rewritten end) stays broken; the weekly pass still reads it whole and moves the range only to an earlier seq, which alerts again. A Sample chain is read again and may become intact (a reset).
  * **Races:** every "intact" write is conditional on the row's version as this run read it (`xmin`), so a break another run wrote meanwhile, either way round, is never cleared. One chain that cannot be checked or saved is logged and counted broken; the run goes on and its metric is 0.
  * **Sample demo chains** (`sample:<workspace>`): an anchor gone or changed means the demo reset removed the chain (P-571 (1)), so the chain is read again from seq 1, never an alarm. A firm's chain and `platform` never restart: there, the anchor gone with the head below it is a break `head` (lines cut from the end), and the anchor changed is a break `hash` from that seq.
  * **Lines in no chain** (committed with the triggers off, part 1's `unsealedLines`) are the pseudo chain `unsealed`, with their count.
  * **One alert per break:** `AlertPort.raise("audit_chain_break", { rule: "BR-2", firmId (a firm's chain only), entity: "audit_chain", entityKey: <chain key>, fromSeq, toSeq })`, no summary, detail or actor. The run that claims the break's first seq (`UPDATE … SET alerted_from = <from> WHERE alerted_from IS DISTINCT FROM <from>`) raises it; any other run at the same time finds it claimed. If the raise throws, the claim is undone and the run throws, so pg-boss retries it; the retry (a 30-minute run) raises a stored break no run has alerted yet. If the adapter does not raise it (its 5-minute repeat window), the claim is undone too and a later run raises it. Seq numbers past 2^53 are capped in the alert. Unsealed lines are claimed by their count, so more of them alert again.
  * **The heartbeat:** each completed run writes one embedded-metric line, metric `audit.chain_verify_ok` (1 or 0), dimension `ChainCheck` = the mode, with counts only (chains, lines read, broken). A failed run writes none. PF-23c alarms on its absence.
* **Firm walls:** the two jobs run on their own declared bypass uses (`checker.bypass.ts`: `job:platform.audit.chain_check`, `job:platform.audit.chain_full`, audit `platform`, no route), which `asJob` finds; each run writes its one firm-less `platform.bypass` line, as the support queue does for a read that spans firms.
* **`api/src/features/audit-chain.ts`** registers both handlers and both schedules on `PlatformJobs`.
* **`aud_chain_check`**: one row per chain: `last_seq`, `last_hash` (where the next run starts), `intact`, `from_seq`, `to_seq`, `reason` (`gap`, `link`, `hash`, `head`, `unsealed`), `alerted_from`, `checked_at`, `full_at`. A broken row keeps its last good seq. The CHECK refuses a broken row with no range, an intact row with one, a hash that is not 32 bytes, and a key that is no chain (a uuid, `platform`, `unsealed`, `sample:<uuid>`).

## Plan
* Part 2a (this PR): the checker, its state, its alert and its heartbeat.
* Part 2b (next, its own PR; see Questions): `GET /api/platform/audit/integrity` (`agent/audit:read`, the session's firm's chain: last checked at, intact or the failing range, read through a definer on `aud_chain_check`) and the system-wide service function for PF-4s's route; the `chain.restarted` line on a restarted Sample chain. Then AUD-4s-i (the Activity log's integrity pill) and AUD-2c.

## Done when (this part); stop after 3 tries on any one failing check
Each line has a passing and a failing test in `tests/check_aud1c_checker.ts`, K0–K11 (scratch database with every migration; US$0):
* **K0:** the migration's own stamp, unique, after part 1's; one CREATE TABLE, nothing dropped, no other table altered.
* **K1 (an intact chain passes):** the first run reads all 15 lines of 4 chains, none broken, no alert, each chain's last seq kept; its metric line is `audit.chain_verify_ok = 1`, valid embedded metric format, no line text.
* **K2 (only new lines):** a second run on an unchanged trail reads 0 lines; after 3 new lines it reads exactly 3. Fail side: the full pass reads all 18 again.
* **K3 (one altered row is found by the next run and alerts once):** firm A's seq 10, changed as the owner with the triggers off before any run verified it, is found by the next 30-minute run: exactly firm A, seq 10 to 11, reason hash; one `audit_chain_break` with the firm and range and no line text; that run's metric is 0. Three more runs (30-minute and weekly) raise nothing more. Firms B, C and `platform` stay intact.
* **K4 (the weekly pass):** firm B's seq 2, changed after a run verified it, is not reread by the 30-minute run (by design); the weekly full pass finds it (seq 2 to 4), one alert; the next full pass raises nothing.
* **K5 (the anchor):** firm C's last verified line changed is found by the next 30-minute run (seq 3, hash), one alert; lines cut from `platform`'s end are found (`head`, seq 3 to 3), one alert with no firm.
* **K6 (Sample chains):** the demo reset's delete and new lines restart a `sample:` chain: read again from seq 1, intact, no alert. Fail side: a changed Sample line is still a break (full pass), one alert.
* **K7 (unsealed):** none → no row, no alert; a line inserted with the triggers off → `unsealed`, count 1, one alert over two runs.
* **K8 (alert failure):** a throwing AlertPort makes the run throw, undo the claim and write no metric line; the retry raises it once.
* **K9 (at once):** three full passes at the same moment raise exactly one alert for a new break.
* **K10 (walls):** `xr_app` cannot read or update `aud_chain_check`; `xr_staff_bypass` (set from `xr_app`) reads it and cannot delete; the CHECK refuses a broken row with no range and a key that is no chain.
* **K12 (the breaker's round 1):** a firm chain whose lines are all deleted is still checked from its state (head, 1 to 4), one alert; a weekly pass's break written while a 30-minute run is under way is never overwritten with intact; a chain key the state table refuses does not stop the run (a later firm's break still alerted, metric 0); an alert the repeat window swallowed is not counted and the next run raises it.
* **Review round 2 and breaker round 2 (in K12):** a rewritten end (the last verified line given a new self-consistent hash) is caught and the weekly pass after it keeps it broken (one alert, metric 0); fewer unsealed lines raise no new alert; a weekly pass that read a chain intact never clears a break a 30-minute run wrote meanwhile; after a head break, a change further back is found by the weekly pass and alerts once more.
* **K11 (the runner):** the feature registers both handlers and the two schedules (every 30 minutes, weekly, UTC); each job crosses the walls only on its own declared use (`job:<queue>`, audit platform, no route); a run as the job writes its one firm-less `platform.bypass` line; on the app's own walled pool (`xr_app`, unscoped queries walled as in the API server) a run outside its use is refused and the full job on its use reads every chain.
* Also from review round 1: K5 lines cut from a firm chain's end just before the weekly pass are found by it, and stay a break; K6 a gone demo workspace's leftover line is left out; K7 a second unsealed line alerts again; K8 the retry is a 30-minute run.

Mutation: checker.ts's claim without `AND "alerted_from" IS DISTINCT FROM ${o.fromSeq}` -> K3 "raise nothing more", K4 "the next full pass raises nothing more", K7 "one alert over two runs" and K9 "exactly one alert between them" fail (24 passed, 4 failed; exit 1)
Mutation: the anchor read compares only the stored hash (no recompute; the first draft) -> K5 "firm C's last verified line (its anchor) changed" fails (exit 1)
Mutation: checker.ts as fresh-reviewed (fb795a4) -> K12 "a break at seq 1 found on the first check stays broken after the chain is emptied" fails (43 passed, 1 failed; exit 1)
Mutation: checker.ts as reviewed in round 2 (9e4cfc1) -> K12 rewritten end, unsealed count drop, R2-1 and R2-2 fail (39 passed, 4 failed; exit 1)
Mutation: checker.ts as reviewed in round 1 (ec46ca444) -> K5 cut before the weekly pass and never heals, K6 leftover, K7 second batch, K8 retry, K12 B1, B4, B5 and both B8 fail (29 passed, 10 failed; exit 1)

## Checks
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_aud1c_checker.ts`: 44 passed, 0 failed, exit 0 (after the fresh review's fix).
* `run-suites.sh --only` (the suites this change reads; `--changed` selects ALL for a migration, so CI runs the rest): check_aud1c_chain 43/43, check_aud1c_checker 28/28 (at ec46ca4; 39/39 at 9e4cfc1), check_bypass_uses 52/52, check_pf12_walls 110/110, check_pf23_observability 100/100, check_pf23w_jobs_wired 31/31; exit 0.
* `check-port-contracts.mjs`: 44 ports, 0 problems. eslint on the new files: clean. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 415, the same as base. `module-cards.py pr`: exit 0 (items in `MODULE.rows/AUD-1c.md`).
* No screen, no route: no walk at 1440 px (nothing a person sees changes; the integrity pill is AUD-4s-i).
* Review: round 1 Changes on ec46ca4 (3 Important, 3 Nit: all fixed in 9e4cfc1); round 2 Block on 9e4cfc1 (Important 2's rewritten-end half, Nit 7: fixed in fb795a4). A third round needs the Lead's line; a fresh reviewer's whole-head review of fb795a4: Changes (1 Important: a break at seq 1 found on a chain's first check kept last_seq 0 and could heal; 1 Nit: a dead condition), both fixed in the next commit with a test that fails on fb795a4 (43 passed, 1 failed). That fix is not yet reviewed: it needs the Lead's round-3 line or the @claude review. Records: `product/screens/AUD-1c/review-part2.md`, `fresh-review-part2.md`.
* Breaker (schema, permissions): round 1 Changes on ec46ca4 (B1-B5 Major, B6-B10 Minor; B1-B5, B7, B8 fixed in 9e4cfc1); round 2 Changes on 9e4cfc1 (R2-1, R2-2 Major, R2-3, R2-5 Minor: fixed in fb795a4; R2-4 a known limit). Record: `product/screens/AUD-1c/break-report-part2.md`.

## Deviations (said, not silent)
* **The alert kind stays `audit_chain_break`, not the brief's `audit.chain_integrity_failure` (Lead 61's ruling).** Since the ruling, the CDK alarm list (`deploy/cdk/lib/observability.ts:25,44`), the breach register (`api/src/platform/register/breaches/service.ts:54,158`, which turns this alert into a breach draft) and four suites use `audit_chain_break`. Renaming it reaches the CDK and the breach register (another area), so I ask first (Questions).
* **The state table is `aud_chain_check` (the brief's name) with the row's fields**, plus `reason`, `alerted_from` and `full_at` (one alert per break, the weekly pass's time). The brief's `verified_seq`/`status` are `last_seq`/`intact` here.
* **The checker hashes in SQL (part 1's `verifyChain`, the trigger's own `aud_event_canonical`), not with `canonical.ts`** (the brief's wording), so checker and writer can never disagree on a spelling (part 1's review, Nit 2 and m5: hash only what the database reads back).
* **The alert detail also carries `rule: "BR-2"`, `entity` and the chain key as `entityKey`** (AlertDetail requires a rule; the chain key is what names a `platform` or `sample:` chain). Still ids and seq numbers only (SA-11-6: firm id and sequence range).
* **The two integrity routes and `chain.restarted` are not in this PR** (Plan: part 2b). The Lead's task for this session names the checker; the routes need a definer for a firm's read of `aud_chain_check` and an isolated-copy test.

## Known limits
* A line changed after a 30-minute run verified it, and not the one the run stopped at, waits for the weekly pass (by design of the row: incremental reads only new lines).
* A chain rewritten from some line to its end with new hashes, before any run read it, is not seen by the chain alone (part 1's limit); AUD-2's daily write-once export holds hashes to compare.
* A demo reset that deletes and refills a Sample chain between one run's two reads of it can give one false `link` alert on that Sample chain (breaker B6). Sample only; no firm or `platform` chain.
* Any bypass use (the shared `xr_staff_bypass` role) could rewrite `aud_chain_check` (breaker B9); delete and truncate are refused. A table only the checker can write needs its own role or a definer (a question for the Lead).
* A Sample chain rewritten whole with recomputed hashes looks like a reset restart (breaker B10); that is P-571 (1)'s rule for Sample data.
* A chain the state table refuses (only by an owner-level tamper of `chain_key`) is logged and counted broken, and the metric is 0, but raises no alert of its own (breaker R2-4): its alarm is the metric's, PF-23c.
* Old Sample chains' state rows stay after each reset (one per reset; reviewer question e).
* The alert's repeat memory in `LogAlerts` is per process; the once-only rule here is in the database, so it holds across processes and restarts.

## Questions
* **Question for the tech lead:** rename the alert kind to `audit.chain_integrity_failure` (SA-11-6, Lead 61's ruling) now that the CDK alarms and the breach register use `audit_chain_break`? My recommendation: keep `audit_chain_break` (its rule `BR-2` and the breach register's words already say it is SA-11-6's chain-integrity failure); if the name must change, one small PR across `ports/alert.ts`, the CDK list, the breach register and the four suites.
* **Question for the tech lead:** the alarm on a missing `audit.chain_verify_ok` (PF-23c; `deploy/cdk/README.md:67` names this PR for it) is not in this PR: the metric is written, the CDK alarm is not. Recommendation: one small CDK row (PF-23c) next to AUD-2c.
* **Question for the tech lead:** the bypass use's audit is `platform` (one firm-less line per run) though the run reads every firm's lines; a per-firm line would grow the very chains it checks every 30 minutes. Recommendation: confirm, as Lead 1's ruling on #3155 for the support queue.
* **Question for the tech lead:** part 2b (the two integrity routes, `chain.restarted`) as its own PR next, as in the Plan? Recommendation: yes, before AUD-4s-i.

On the demo: nothing to click; the checker runs in the API every 30 minutes (its runs show as `job` log lines on queue `platform.audit.chain_check`).
Cost: US$0 (no model call). Context share: about half of this session.
Docs read: none (no new library API; pg-boss `recurring` through PF-14's PlatformJobs, as other features do).
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (AUD-1c), open PRs (none on AUD-1c part 2 per the Lead, 12:23 IST), main's code (`git grep -n "chain_verify_ok\|aud_chain_check\|AuditChainChecker"`: none) and qa/BUGS.md; none.
Size: 12 files, 959 lines: code and tests 585, records 374 (review, break report, this body). Over about 800 with the records: the PR stays a draft and the Lead decides (A588).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoQhR5z8n57DaQUbnx
