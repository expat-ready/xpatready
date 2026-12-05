# QA-844 review, round 1 (R1.97 tamper-evident audit chain; SA-11-5 chain head anchored to the write-once archive)

Reviewed commit: `c5ad8019defe50047acb76be18a5b0637b7c960c` on `claude/cool-gauss-qgj4ve`, diff `git diff origin/main...c5ad8019de`
(7 files, +561). The PR is **risky** (REVIEW.md §5: database schema and a migration), so every Important has to be fixed,
or resolved with a one-line reason, before Approve. This is a backend cron job with no screen, so there is no journey
walk and no journey score, as the brief says.

**1 Important, 3 Nit, 0 Pre-existing**

## Test run
`COPY_PREFIX=rev844 bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/run-suites.sh --only check_qa844_chain_anchor.ts`
gave `| check_qa844_chain_anchor.ts | PASS | 14 s | 36 passed, 0 failed |`. The default prefix was busy because another
run (`--changed`, pid 4985) was using it, so this run used a prefix of its own.

## The four required tests, and whether they prove their claims
| Required | Test | Proved? |
|---|---|---|
| A head advance writes one anchor | A1, A3 (`tests/check_qa844_chain_anchor.ts:93-116`) | Yes |
| No advance writes none | A2 (`:107-110`) | Yes for firm chains. The run is made outside `asJob`, though, so it never sees the production path for 'platform' (Important 1) |
| A chain that no longer matches its anchored head raises one alert | A4, A5, A8 (`:119-196`) | Yes. A4 first shows that the checker alone misses a rewrite, which is the reason the anchor exists |
| A failed anchor write is retried and alerted, never silent | A6, A7 (`:147-178`) | Yes: 3 tries, one alert per failing spell, the spell is cleared once the store is back, and an alert that could not be raised throws so pg-boss retries the run |

Every test would fail without the change, because the module is new.

## Findings

### 1. Important: each run lists the chain's whole archive history, and the platform chain gains an anchor every run, so the list grows without limit
* **Where:** `api/src/platform/audit/chain/anchor.ts:164` (`this.archive!.list(\`${ANCHOR_PREFIX}/${key}/\`)`, run for every
  chain on every run) together with `anchor.ts:97` (`touchPlatform` writes the run's own firm-less `platform.bypass` line before
  the chain keys are read).
* **Bug class:** unbounded per-run work (list grows with history). There is also a test-path gap: A2 runs off the job path.
* **Evidence:** in production the job runs inside `asJob`. There `touchPlatform` records a line under
  `platformAuditWorkspaceId` (`api/src/platform/audit/audit-event.ts:29`, the "never reset" platform workspace). The
  chain-key function in `20261202103000_audit__aud1c_hash_chain/migration.sql:85-93` maps that line to `'platform'`. So
  the platform chain's head moves on every run, because the run itself moves it, and a new
  `audit-chain/platform/head-*.json` is written every run: 48 a day, about 17,500 a year, each kept 7 years
  (`ARCHIVE_YEARS`). Nothing ever removes them. `latest()` lists the whole prefix every run. The S3 adapter pages through
  ListObjectsV2 1,000 keys at a time (`write-once/s3.ts`, `list`), so 'platform' alone costs about 18 pages a run after
  one year and about 120 pages after seven. Active firm chains grow the same way, and the chains are walked one after
  another inside a 30-minute window. Run time and LIST cost per run rise with history, not with new work, until a run
  outlasts its own cadence. A2 (`tests/...:107-110`) calls `anchor.run()` outside `asJob`, where `touchPlatform` writes
  nothing (`firm-scope.ts:362`). That is why "a run on unchanged chains writes no put" passes while production never
  sees an unchanged 'platform' chain. A12 (`:235`) runs once inside `asJob` and never counts puts.
* **Fix:** keep the archive as the trusted source, as designed, but bound the listing. Add an optional `startAfter` to
  `AuditArchivePort.list` (S3 ListObjectsV2 `StartAfter`; the fake filters on `k > startAfter`), and pass
  `anchorKey(key, anchored_seq_from_aud_chain_anchor - 1)` as a hint only. If nothing comes back from the hint, fall
  back to the full listing. That stays sound with a tampered row: a hint set too high returns an empty list, which falls
  back to the full listing, and a hint set too low only lists more. Every value still comes from the archive.
  Separately, decide on the self-advance and write it down. One option is to accept one platform anchor per run and say
  so in the header comment and in A2. The other is not to count the run's own line. Either way, run A2 (or a twin of it)
  under `asJob(CHAIN_ANCHOR_QUEUE, ...)` and assert the platform outcome you chose. If the port change is out of scope
  for this item, resolve this finding with a one-line reason and an X-row for the bounded listing (REVIEW.md §5).

### 2. Nit: the comments say a person can clear a mismatch, but clearing the row only raises the alert again
`anchor.ts:19`, `prisma/schema/audit.prisma` (the `AuditChainAnchor` doc comment) and `MODULE.rows/QA-844.md` all say a
mismatched chain is "never anchored again until a person clears its state". Clearing `mismatch_seq` does not resume
anchoring. The next run reads the same latest anchor from the archive, fails `matches()` and raises again
(`anchor.ts:122-123`). Anchoring resumes only when the chain's lines are restored to what was anchored. That behaviour is
correct, and it is the right design: a mismatch never heals and the table is not trusted. Only the wording is wrong.
Bug class: comment contradicts code. Fix: write "never anchored again; clearing the row only re-raises; anchoring
resumes only when the anchored line is restored".

### 3. Nit: a held run clears the failing spell although no write succeeded
`anchor.ts:147` sets `write_failed_at = NULL` on every path that reaches the end, including the held path (`:128`) and a
run that did not move. The header says the spell is "cleared at the next write that succeeds" (`:25`). The effect is
small: a spell can be closed without a successful write, so a later failure of the same outage alerts again. Bug class:
state cleared on the wrong path. Fix: clear `write_failed_at` only when `written` is set, or when the archive list and
read succeeded, and change the comment to match.

### 4. Nit: the log event that reports alert failures also catches other errors
`anchor.ts:106-108` logs any throw out of `chain()` as `audit_chain_anchor_alert_failed`. Database errors in the state
`INSERT`/`SELECT` at `:117-118` land there too. The run still rethrows, so nothing is silent, but the event name misleads
whoever is on call. Bug class: misleading log name. Fix: name it `audit_chain_anchor_chain_failed`, or keep the name
only for the error returned by `raise()`.

## The lane's design choices
* **Latest anchor read from the archive every run, not from our table:** agreed. A rewrite can change our table too.
  This choice is the reason the listing needs a bound (finding 1); the bound must not move trust onto the table.
* **A mismatch never heals, and the chain is never re-anchored:** agreed, and the code enforces it twice: the
  `mismatch_seq` short-circuit, and the archive anchor that keeps failing `matches()`. A4 proves it, including a chain
  that moves on after the rewrite. Only the wording is off (finding 2).
* **A segment that does not link from the anchor is held, and the checker alerts:** agreed, so the job does not raise
  the same break twice. A9 proves that the held segment is not anchored and is logged by name.
* **Existing alert kinds reused (`audit_chain_break`, `audit_write_failed`, rule SA-11-5):** acceptable. The CloudWatch
  filter matches on the kind only (`deploy/cdk/lib/observability.ts`, the `ALARMED_ALERT_KINDS` pattern), so both pages
  fire with no deploy change. The adapter's repeat key for `audit_write_failed` leaves out `entityKey`
  (`observability/alerts.ts:34`). A platform-chain anchor failure can therefore be suppressed by another firm-less audit
  write failure within 5 minutes. When that happens, `raise()` gets `raised: false`, the claim is undone (`anchor.ts:223`)
  and the next run raises it, so the alert is late but not lost.
* **Sample chains not anchored:** agreed. The `UUID|platform` filter (`anchor.ts:100`) and the table's CHECK
  constraint match the chain-key function, which sends sample firms and demo workspaces to `sample:<ws>`.
* **Unset archive logs `audit_chain_anchor_off` on every run:** agreed. A10 and A12 prove it, including the feature
  factory when `CLOSURE_ARCHIVE` is `undefined` or `null`.

## Migration (risky path)
`20261205043000_audit__qa844_chain_anchor` is additive: one table, a CHECK constraint, `REVOKE ALL ... FROM xr_data`,
`GRANT SELECT, INSERT, UPDATE` to `xr_staff_bypass`, and row-level security forced with no policy. That is the same
shape as AUD-1c's `aud_chain_check`. The rollback is written down, and it is safe because the archive is the source of
truth. A0 checks that the migration is additive. A12's walled-pool run shows that the bypass role can write the table
and that a run outside the job's declared use is refused. The Prisma model matches the SQL. Nothing to raise.

## Questions (left-out work, P-582, for the Lead's X-rows)
1. Bounded archive listing (`startAfter` on the port), if finding 1 is resolved rather than fixed in this PR.
2. The real S3 Object Lock anchor path, a put and a list under `audit-chain/`, still needs proof in the founder's AWS
   window. CI only uses the fake, as the lane rules require.
3. A runbook line for the two reused kinds. The alarm descriptions name "SA-11 BR-5" and "SA-11 BR-2"
   (`observability.ts:44`). An on-call person needs to know that `entity: audit_anchor` with `rule: SA-11-5` means the
   anchor job, and that recovery from a mismatch means restoring the chain, not clearing a row.

Reviewer: Changes c5ad8019defe50047acb76be18a5b0637b7c960c
