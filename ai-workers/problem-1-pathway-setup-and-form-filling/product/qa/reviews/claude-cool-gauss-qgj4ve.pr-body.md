migration: one new table, `aud_chain_anchor` (audit area), additive.

## What and why
R1.97 (tamper-evident audit chain), gap **QA-844** (Major), SA-11-5: "The chain head SHALL be anchored off-site to an immutable (WORM) store when it has advanced past the last anchor". AUD-1c (#4592, #4768) chains and checks the lines; AUD-2c (#4882) builds the Object Lock bucket; AUD-2 part 2 already has the write-once archive port (`AuditArchivePort`) with its fake and its S3 Object Lock adapter. But nothing wrote the chain into the archive, so a chain rewritten from some line to its end with fresh hashes looked whole to the checker. This PR adds the anchor job (Lead 23's reading on #5034/#5045: anchor the head when it advances; the requirement's words win over the row's "daily export").

* **`AuditChainAnchor`** (`api/src/platform/audit/chain/anchor.ts`), a platform cron job `platform.audit.chain_anchor` at :15 and :45 UTC on PF-14's runner (`features/audit-chain-anchor.ts`), on its own declared bypass use `job:platform.audit.chain_anchor` (audit "platform", one firm-less line a run).
* Each run, for each firm chain and `platform` (Sample demo chains restart at each reset and are not anchored):
  1. reads the chain's latest anchor **from the archive** (`audit-chain/<chain>/head-<seq, 19 digits>.json`), never from our own table;
  2. checks the line at the anchored seq: there, its stored hash is the anchored one, and its content still gives it. If not → one `audit_chain_break` (rule SA-11-5, entity `audit_anchor`, seq numbers only), and that chain is never anchored again (a rewrite is never blessed);
  3. when the head moved past the anchor and the lines since link from the anchored hash → writes the head once (kept `ARCHIVE_YEARS`, 7 years, the closure copy's period); no move → no write;
  4. an archive step that fails is tried 3 times in the run; still failing → one `audit_write_failed` per failing spell (rule SA-11-5), logged every run, cleared at the next good write. Never silent.
* Existing alert kinds are reused, so PF-23c's alarms already page on both (no change to `deploy/cdk`).
* No archive bound (`PLATFORM_AUDIT_ARCHIVE_BUCKET` unset: local copies, CI) → each run logs `audit_chain_anchor_off` and does nothing.
* **No AWS call from CI or this lane, no key (P-551):** the job runs on AUD-2's port; CI uses `fakeAuditArchive`; the S3 adapter is on main already, proven by `check_aud2_s3_archive.ts` on the same contract; the real bucket is proven in the founder's AWS window.

## Plan (as built)
1. The anchor module and its bypass use. 2. The state table (migration + Prisma model). 3. The feature wiring the job to AUD-2's archive binding (`CLOSURE_ARCHIVE`). 4. `tests/check_qa844_chain_anchor.ts`, a pass and a fail per rule.

## Checks and results
* **Done when:** `tests/check_qa844_chain_anchor.ts` exits 0 with a pass and a fail per rule: head advance writes one anchor (A1, A3); no advance writes none (A2, A3 fail); a chain that no longer matches its anchored head raises one alert (A4: rewritten with fresh hashes, which the checker alone finds whole; A5: end cut and refilled, anchored line removed; A8: a different hash or junk under the prefix); anchor write failure retried and alerted, never silent (A6: one failure retried, three failures one alert, no second alert in the same spell, a new spell alerts again; A7: an alert that could not be raised throws and is raised by the retry). Also A9 (unlinked segment held), A10 (no archive: logged), A11 (table refuses bad keys), A12 (runner, bypass use, walled pool). Result: **60/60** at the round-2 fix commit (54/54 at b50e2b2dbc, 36/36 at c5ad8019de), `run-suites.sh --only check_qa844_chain_anchor.ts`, exit 0. Round 1's new lines (A2 under the job, A3 startAfter, A4 poked claims and the daily repeat, A5 deleted, respelled and empty-listed chains, nested and oversize keys, A6 daily repeat and unreadable index, A9 held keeps the spell) each fail on c5ad8019de's code; round 2's new lines (A2 own lines anchored after 6 hours, A13 index write lost then healed, claim swallowed by a trigger, claim refreshed each run still logs) fail on b50e2b2dbc's code, 6 FAIL lines; the A13 one-alert-across-two-unreadable-index-runs line passes there too, because this test's 'platform' chain is already mismatched (A5), so the old clearing never ran: that fix (`keepSpell`) is shown by the code, not by a fail-first line.
* Stop after 3 tries on the same failing test (brief rule).
* **Mutation:** the anchored-line comparison forced true (`matches` returns true) → 15 lines fail (A4, A5, A8 among them), 39/54; restored.
* AUD-2's port change: `check_aud2_s3_archive.ts` runs the contract (new case: `list(prefix, startAfter)`) on the fake and on the S3 adapter against the recorded fake bucket (StartAfter sent on the first page).
* Neighbour suites at c5ad8019de, exit 0 each: check_aud1c_chain 43/43, check_aud1c_checker 44/44, check_aud2_s3_archive 34/34, check_aud2c_retention_parity 8/8, check_bypass_uses 52/52, check_features_registry 27/27, check_pf12_walls 110/110, check_pf12b_bypass_audit 70/70, check_pf8b_f4_migrations 9/9, check_pf8b_f6_pg18_nobypass 26/26, check_cssd1_no_drift 17/17. `run-suites.sh --changed` selects ALL (a migration is shared), so per the skill only the touched files' suites ran here; the PR's GitHub check runs the rest. At b50e2b2dbc (before round 2's fixes): check_aud2_s3_archive **34/36** (the new contract case red against the S3 adapter: review 2's Important 5), the rest green (check_pf11c_close 47/47, check_pf0p_ports 127/127, check_aud1c_checker 44/44, check_bypass_uses 52/52, check_pf12_walls 110/110, check_features_registry 27/27, check_cssd1_no_drift 17/17, check_pf8b_f6_pg18_nobypass 26/26). At 76247d6bde, exit 0 each: check_qa844_chain_anchor 60/60, check_aud2_s3_archive 36/36, the recorded fake S3's other users check_pff1_s3_files 74/74, check_pff1b_bind 33/33, check_pffw_files_limits 45/45 (j_65 also imports the fixture: its GitHub walk runs it), check_pf11c_close 47/47, check_aud1c_checker 44/44, check_bypass_uses 52/52, check_pf0p_ports 127/127, check_cssd1_no_drift 17/17.
* `migration-slots.py check` PASS (one new migration after main's newest); `check-migration-additive.sh` 59/59; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 at base, 413 now. `typecheck.mjs` PASS: no new type errors (15 known, 0 fixed; web 0).

## Review
* Round 1 at c5ad8019de: reviewer **Changes** (1 Important, 3 Nit; `product/screens/QA-844/review-1.md`), breaker **Block** (1 Blocker, 2 Major, 5 Minor; `product/screens/QA-844/break-report.md`). Posted `Reviewer: Block c5ad8019de…`.
  * Important 1 (each run lists a chain's whole archive folder; the run's own platform.bypass line moved 'platform' every run): fixed in b50e2b2dbc: `AuditArchivePort.list(prefix, startAfter?)` (port, fake, S3 StartAfter, contract case), the table's anchored seq as the start only; the audit jobs' own lines alone are no advance (A2, A3).
  * Nit 2 (wording "a person clears it"): fixed in b50e2b2dbc (heals only when the chain matches again). Nit 3 (held run cleared the spell): fixed in b50e2b2dbc (A9). Nit 4 (log name): fixed in b50e2b2dbc.
  * Breaker B1 (a chain with every line deleted, or respelled, never checked): fixed in b50e2b2dbc: chains from lines, state rows and the archive's index `audit-chain-index/<chain>.json` written with the first anchor (A5).
  * Breaker M1 (`mismatch_seq` poke switches the check off): fixed in b50e2b2dbc: the check runs whatever the table says; a claim re-alerts after a day, or when stamped in the future (A4).
  * Breaker M2 (an empty listing re-anchors a rewrite): fixed in b50e2b2dbc: a hint with nothing listed, or an indexed chain with no anchor, is a mismatch; an index short of a chain the table saw anchored is a failure and no chain starts afresh that run (A5).
  * m1 (nested key hides the head) and m3 (seq past 64 bits): fixed in b50e2b2dbc (A5). m2 (lines after the last anchor) and the forged-newer-anchor case: stated in the module header as SA-11-5's limit. m4 (no archive in production only logs): question below. m5: as Nit 4.
* Round 2 at b50e2b2dbc (the last under P-916): reviewer **Block** (2 Important; `review-2.md`), breaker **Changes** (1 Major, 4 Minor; `break-report.md`, Round 2). Round 1's findings confirmed fixed (B1, M2, m1, m3, m5 fixed; M1 partly). Posted `Reviewer: Block b50e2b2dbc…` with the round-3 question.
  * Important 5 (the recorded fake S3 paged by position after filtering with StartAfter, so the contract case was red against the S3 adapter): fixed in 76247d6bde: the fixture's continuation token is the last key returned (S3's is opaque), StartAfter on the first page only; the adapter unchanged. check_aud2_s3_archive 36/36.
  * Important 6 and breaker N4 (a lost index write locked the index check, and the 'platform' alert for it repeated every run): fixed in 76247d6bde: the index entry is written whenever not known present (`putOnce`), and the index's spell on 'platform' is not cleared in a run whose index read failed (A13).
  * Breaker N1, Major (a trigger or a refreshed claim silenced the mismatch with no log line): fixed in 76247d6bde: a claim the row does not show after the UPDATE is no claim, so the alert goes out; every mismatched run logs `audit_chain_anchor_mismatch` (error) naming the chain, as failures do (A13).
  * Breaker N2 (index write failing after a first anchor left `anchored_seq` 0): fixed in 76247d6bde: the anchored seq is recorded right after the anchor write, so the next run reads the index as short and heals (A13); the 30-minute window where a database owner deletes the lines and the row too is stated as a limit.
  * Breaker N3 (a planted state row keeps the index short, so no first anchors): loud (an alert a day, an error line a run), stated as a limit; no change.
  * Breaker N5 (the jobs' own lines never anchored): fixed in 76247d6bde: they count once the last anchor is 6 hours old (Sample), the header says "up to 6 hours" (A2).
  * Round 3 needs `Lead allows round 3:` (or a fresh reviewer, REVIEW.md §6): asked on this PR.

## On the demo
Nothing to see on :4400: the demo has no archive bucket, so the job logs `audit_chain_anchor_off`. On staging, once `PLATFORM_AUDIT_ARCHIVE_BUCKET` names AUD-2c's bucket, `audit-chain/<firm>/head-….json` objects appear every half hour a chain moved.

Cost: US$0 here (live AI off, no AWS). On AWS (Sample, Unconfirmed: S3 price pages not read from this lane): one small PUT per active chain per half hour plus a LIST and GET per chain per run.

Context share: about 40% of this session.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("anchor", "WORM", "SA-11-5", "chain head", AUD-1c, AUD-2, AUD-2c: none plans it, as QA-844 says), open PRs (#5045 is qa's records-only rewrite of QA-844, no code; no other PR touches `audit/chain/` or `AuditArchivePort`), `main` b325bc9a2 (`git grep AuditArchivePort`: only PF-11c's firm closure; no `aud_chain_anchor`, no anchor job) and `qa/BUGS.md` (QA-844 is this gap); none.

Docs read: none (no new library API: AUD-2's own port, Prisma raw queries and pg-boss through PlatformJobs as used across this app)

Card: `api/src/platform/MODULE.rows/QA-844.md` (entry point, table, test).

## Questions for the tech lead
Question for the tech lead (also posted as a PR comment):
1. No archive bound outside local (breaker m4): today the job logs `audit_chain_anchor_off` every run, as PF-11c's close stops without one. Recommendation: production and test start-up refuse to start without `PLATFORM_AUDIT_ARCHIVE_BUCKET` once AUD-2c is deployed (a small runtime row on the loader), rather than an alert every half hour.
2. Left out, for rows: the live proof of this path on AUD-2c's bucket in the founder's AWS window (6 Dec): one anchor object written and its delete refused (R1.97 clause 3); and a runbook line for the two reused alert kinds (`audit_chain_break` and `audit_write_failed` with entity `audit_anchor`, rule SA-11-5: recovery from a mismatch is restoring the chain from backup, not clearing a row). Recommendation: both on AUD-2c's live-proof row.
3. R1.97 is not completed by this PR (no `Completes:` line): the live proof above is left.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPg7Tuk8JYG2vAsW4E
