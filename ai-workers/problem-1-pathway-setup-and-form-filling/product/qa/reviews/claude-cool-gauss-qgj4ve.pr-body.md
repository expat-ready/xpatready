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
* **Done when:** `tests/check_qa844_chain_anchor.ts` exits 0 with a pass and a fail per rule: head advance writes one anchor (A1, A3); no advance writes none (A2, A3 fail); a chain that no longer matches its anchored head raises one alert (A4: rewritten with fresh hashes, which the checker alone finds whole; A5: end cut and refilled, anchored line removed; A8: a different hash or junk under the prefix); anchor write failure retried and alerted, never silent (A6: one failure retried, three failures one alert, no second alert in the same spell, a new spell alerts again; A7: an alert that could not be raised throws and is raised by the retry). Also A9 (unlinked segment held), A10 (no archive: logged), A11 (table refuses bad keys), A12 (runner, bypass use, walled pool). Result: **36/36** (`run-suites.sh --only check_qa844_chain_anchor.ts`, exit 0).
* Stop after 3 tries on the same failing test (brief rule).
* RESULTS_PLACEHOLDER

## Review
REVIEW_PLACEHOLDER

## On the demo
Nothing to see on :4400: the demo has no archive bucket, so the job logs `audit_chain_anchor_off`. On staging, once `PLATFORM_AUDIT_ARCHIVE_BUCKET` names AUD-2c's bucket, `audit-chain/<firm>/head-….json` objects appear every half hour a chain moved.

Cost: US$0 here (live AI off, no AWS). On AWS (Sample, Unconfirmed: S3 price pages not read from this lane): one small PUT per active chain per half hour plus a LIST and GET per chain per run.

Context share: about 40% of this session.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("anchor", "WORM", "SA-11-5", "chain head", AUD-1c, AUD-2, AUD-2c: none plans it, as QA-844 says), open PRs (#5045 is qa's records-only rewrite of QA-844, no code; no other PR touches `audit/chain/` or `AuditArchivePort`), `main` b325bc9a2 (`git grep AuditArchivePort`: only PF-11c's firm closure; no `aud_chain_anchor`, no anchor job) and `qa/BUGS.md` (QA-844 is this gap); none.

Docs read: none (no new library API: AUD-2's own port, Prisma raw queries and pg-boss through PlatformJobs as used across this app)

Card: `api/src/platform/MODULE.rows/QA-844.md` (entry point, table, test).

## Questions for the tech lead
QUESTIONS_PLACEHOLDER

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPg7Tuk8JYG2vAsW4E
