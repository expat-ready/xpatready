# Review: PR #6003, CS-98r (the LMIA rule tables as cited-or-Sample data on a release)

Reviewer: fresh, independent reviewer (no earlier round on this PR). Round 1, full review of head `bc8583ab952b620dc0f6c2ca78b83ed5e80c38b7`.
Read first: root `REVIEW.md`, `product/rules/review-judgement-rules.md`, the PR body, the brief `design/briefs/CS-98r.md`'s Done when as the PR quotes it, and the whole diff (`git diff origin/main...bc8583ab`).
Compared against the pattern it copies: AS-1g's score grids (`api/src/library-score-grids.ts`, its bypass use, migration `20261201163500_library-score-grids__as1g_score_grids`, `tests/check_as1g_score_grids.ts`).
**Risky PR** (REVIEW.md §5): a schema change and migration, and permissions (the write wall and a new bypass use). Each Important finding has to be fixed before Approve.
Journey test: does not apply. There is no screen and nothing a person sees changes, so there is no score.

**3 Important, 3 Nit, 1 Pre-existing**

## Evidence run

* `zsh tools/isolated.sh rev_cs98r 4438 start --ttl 60 && npx tsx tests/check_cs98r_lmia_rules.ts 4438 xr_studio_rev_cs98r` gave **44 passed, 0 failed**. The copy was stopped by a trap.
* I ran two probes on a fresh copy on :4438, with scripts in the session scratchpad. They found I-1 and I-2 below, and the outputs are quoted in those findings.
* Ports :4400 and :4436 were not touched. Live AI was off and nothing was spent.

## Important

**I-1. An approved import cannot be withdrawn, so a wrong rule file can lock its key for good.** Bug class: missing recovery path (dropped from the pattern).
* Where:
  * `api/src/library-corporate-rules.ts:87-91`: an APPROVED import holds the key while any combination it names is live.
  * `api/src/library-corporate-rules.ts:97-98`: `matches` does not store `before`, the set it replaces.
  * `api/src/library-changes.ts:338`: `RULES_KIND` can be withdrawn only while WAITING or RETURNED.
  * `api/src/library-corporate-rules.bypass.ts:5`: the bypass route allows `approve` only.
* What the copy dropped from AS-1g: `withdrawApprovedScoreGrid` (`library-score-grids.ts:327-349`, fresh review r2 I-1 on AS-1g), the `before` copy in `matches`, and the `withdraw` route on the bypass use.
* Failure (reproduced on :4438):
  * Propose `samples/lmia-rules.json` (every row names only `lm.high_wage`), and a second person approves it.
  * Propose a corrected file: `409 RULES_AWAIT_RELEASE … waits for a release of lm.high_wage`.
  * The proposer withdraws the approved import: `409 Only a new shared field, a rename … is withdrawn.`
  * The PR itself says `lm.high_wage` cannot be released on main ("Nothing to release yet"). So the key `corporate_rules.lmia` stays locked until that combination can release or is retired. AG17-EVm's cited import (the next step the PR plans) cannot land, and any wrong value stays in every `lm.high_wage` draft.
* Fix: port `withdrawApprovedScoreGrid` with the same safeguards.
  * Store `before: rulesFileOf(now)` with `before_sha256`.
  * Add an APPROVED `RULES_KIND` branch in `withdrawChange`. Only the proposer may withdraw, under the key's lock.
  * Refuse the withdraw when a release already carries the import, or when the stored set changed since.
  * Restore the old set, or delete it when there was none.
  * Add `withdraw` to the bypass use's route regex.
  * Tests (pass and fail): the proposer withdraws (pass); another person gets 403 (fail); an import a release already carries is refused (fail).

**I-2. BR-5 ("one row is current for a day") is not enforced across rule sets, so `ruleAt` silently picks one row.** Bug class: missing uniqueness check / order-dependent read.
* Where:
  * `contracts/library-corporate-rules.ts:140`: the overlap check compares rows within one file only.
  * `engine/corporate-rules.ts:52`: `ruleAt` returns the first match across all sets, in key order.
  * `engine/snapshot.ts` (the draft branch): carries every set whose rows name the combination.
* Failure (reproduced on :4438):
  * Two files, `probe.b` (ON 2222 cents) and then `probe.a` (ON 1111 cents), both apply to `wp.family` from 2026-01-01.
  * Both are proposed and approved with 201.
  * The draft carries both: `[["probe.a",[["ON",1111,"2026-01-01"]]],["probe.b",[["ON",2222,"2026-01-01"]]]]`.
  * `ruleAt(…, r => r.region === "ON", "2026-06-01")` gives **1111**. The later approval is ignored without a word, because the key happens to sort later.
  * A second LMIA file, for example a 2027 key, would do the same with a real wage threshold.
* Fix: check this at propose and again in `recheck`, under the key's lock.
  * Refuse a row whose table, identity (`IDENTITY`), a shared `applies_to` combination and overlapping dates match a row in another stored set.
  * Also make `ruleAt` refuse more than one current match: return a "conflict" result, not the first row.
  * Tests (pass and fail): a second set overlapping the first is refused (fail); a second set with non-overlapping dates is accepted (pass).

**I-3. The release-race guard and the approval recheck added by this PR are not tested.** Bug class: test proves nothing (unproven claim).
* Where:
  * `api/src/studio.ts:1129` and `:1195`: `rulesUnchanged` on both release paths.
  * `api/src/library-corporate-rules.ts:130-138`: `rulesUnchanged` itself.
  * `api/src/library-corporate-rules.ts:105-110`: `recheck` "Changed since".
  * `:90`: `RULES_AWAIT_RELEASE`.
* The PR claims "`rulesUnchanged` refuses a release if the rules changed after its snapshot was built", but `tests/check_cs98r_lmia_rules.ts` never reaches `RULES_CHANGED`, "changed while", "Changed since" or `RULES_AWAIT_RELEASE`.
* Failure: delete either `rulesUnchanged` line in `studio.ts`, or the before-hash comparison in `recheck`, and all 44 checks still pass. Its own Mutation list says it removed neither. A release could then ship a rule set the library no longer holds, and nothing would catch it.
* AS-1g proves the same guard at `tests/check_as1g_score_grids.ts:262-280`: it holds the key's advisory lock, starts the release, changes `import_sha256`, then releases the lock and expects 409. That test was dropped in the copy.
* Fix:
  * Copy that race test for `corporate_rules:<key>`.
  * Add a recheck fail: approve after the stored set changed, expect 409 "Changed since".
  * Add an approved-and-held fail: expect 409 `RULES_AWAIT_RELEASE`.

## Nit

**N-1. Each snapshot's `corporate_rules` carries the whole set's import hash, though it holds only that combination's rows.** Bug class: over-broad fingerprint.
* Where: `engine/corporate-rules.ts:42` (`sha256: s.importSha256`), and the diff at `engine/validate.ts:447` compares it.
* Effect: changing a row for one combination also changes the fingerprint of every other combination the set names. Each of them then gets a "Corporate rules changed" line on its Review that needs the expert's sign-off, even though its own rows are the same.
* Fix: in `validate.ts`, compare the rows without `sha256`, or say "unchanged rows; the file changed" in the line.

**N-2. The DW6 "no number in code" guard misses several of the rule values this PR adds.** Bug class: incomplete guard pattern.
* Where: `tests/check_cs98r_lmia_rules.ts:200`.
* The pattern misses `windowDays: 28`, `length: 6` or `validityMonths: 24`, `reminderDays: [30]`, and `smallEmployerThreshold: 10`. The pass line's name says it covers "advertising-day number".
* Fix: add `window_?days|validity|months|reminder|small_?employer` to the pattern, and add planted stand-ins for them.

**N-3. The Sample file's note says more than the file does.** Bug class: wording does not match data.
* Where: `samples/lmia-rules.json:4`.
* The note says "every value is left empty (not known)", but the Sample rows set `stays_active_until_decision: false`, `channel_requirement: "REQUIRED"` and `unit: "MONTHS"`. The schema does not allow these to be empty.
* AGENTS rule 4 is not broken, because every row is labelled Sample.
* Fix: say "every number is left empty; the required flags and units are placeholders, not ESDC's".

## Pre-existing

**P-1. An "approved, waiting for release" import is held only within one workspace, but the rule tables are shared by every workspace.** Bug class: scope mismatch. This is a later row's work.
* Where: `api/src/library-score-grids.ts:280` (`held` is scoped by `workspaceId`; `library_change_one_open` is per workspace). It is copied at `library-corporate-rules.ts:87`.
* Effect: another workspace's import of the same key can overwrite a set that is approved but not yet released. The first workspace's change then stays APPROVED, and no release will ever carry its hash.
* Today there is only one workspace, so this is logged, not fixed here.

## Checked and found sound

* **`corp_rule_cited` (migration :223-234):**
  * It counts cited, none published and Sample, and the total must be exactly 1. Any citation column filled counts as "cited".
  * A reason is allowed only on a none-published row.
  * A cited row needs an https URL, a quote with visible characters (the same character list as `score_source_ref_ok`, written as literal characters), and a date. A page, if given, needs visible characters.
  * Partial or forged citations are refused: a page alone, a URL and date with no quote, a Sample row that also has a citation, and none_published with a URL. The future-date limit exists only in zod, the same as AS-1g.
  * The value checks hold: a value column is empty only on a Sample or none-published row.
* **The write wall:**
  * `REVOKE INSERT, UPDATE, DELETE, TRUNCATE … FROM xr_data` covers all seven tables.
  * Tested: the app role can select from them; insert, update, delete and truncate are each denied; `SET ROLE xr_staff_bypass` can write.
  * The bypass route regex covers `approve` only, which matches what the code does today (see I-1).
* **The guarded change:**
  * The proposer cannot approve (tested).
  * `recheck` re-parses the file, re-runs `ruleProblems`, re-hashes it and compares `before_sha256` under the key's lock in `apply`.
  * Only one change per key can be WAITING or APPROVED (`library_change_one_open`), so the approval cannot replace a second approved import (unlike AS-1g's line 316). Dropping that line is safe.
  * `releaseCorporateRules` releases a change only while it is still APPROVED.
* **`engine/snapshot.ts`:**
  * A combination no row names gets no key and keeps its hash (tested against its hash from before the import).
  * The draft reads the tables; the published view reads the latest RELEASED snapshot's copy, the same as the grids.
* **`ruleAt` dates:** a row counts from `effective_from` up to, not including, `effective_to`. The database and zod both require `effective_to` to be after `effective_from`. Comparing the YYYY-MM-DD strings gives the right order.
* **`ruleProblems` within one file:** overlap is checked by identity, a shared combination and the half-open date range.
* **No immigration value in code (AG-17-6, P-319):** I found none in `api/src` or `engine`. The test's 1234 and 1235 are fixtures. The province and territory codes are geography.
* **The migration (rev 16.7):** it is measured right after its own migration, is never assumed to be the newest, refuses to apply twice, and `migrate diff` is empty.
* **Done-when lines:** each has a pass and a fail that would fail without the change, except the race and recheck guards (I-3), which the Done when does not name but the PR claims.

## Questions (left-out work, for the Lead's X-rows)

1. **`rulesView` is exported but used nowhere** (`api/src/library-corporate-rules.ts:54`).
   * AS-1g wires `gridView` into `changeView` and `review-queue.ts`. Here, To review shows the second person only the 300-character count line and not the values, hash or replaced hash. The raw `matches` is in the API.
   * This needs a row, either for To review or with the G1 listing follow-up.
2. The PR's own questions 1 to 4 (the schema baton, the brief's design with the guarded change, G1 listing as a follow-up, `ReleasePort.pinnedSnapshot`) are for the tech lead. Nothing here contradicts them.

Reviewer: Changes bc8583ab952b620dc0f6c2ca78b83ed5e80c38b7

## Round 2 (diff since bc8583ab)

Diff only, as REVIEW.md §6 requires: `git diff bc8583ab952b620dc0f6c2ca78b83ed5e80c38b7 f6fcd51c5576c37170b6b59d9d13bf4cee612634`. Head reviewed: `f6fcd51c5576c37170b6b59d9d13bf4cee612634`.

**1 Important, 0 Nit, 0 Pre-existing** (new in this round)

### Evidence run
* I ran the suite on my own copy on :4438, starting and stopping the copy in one command: **59 passed, 0 failed**.
  * One earlier run had 8 failures, but my own probe had caused them: it left rule sets named `probe.*` in the platform-wide tables, and the suite clears only `cs98r.*`. After I deleted those rows, the suite passed in full.
* One probe on a fresh copy on :4438 reproduced R2-I-1, quoted below. Ports :4400 and :4436 were not touched, and nothing was spent.

### The round-1 findings
* **I-1 (an approved import could never be withdrawn): fixed at the root cause.**
  * Added: `withdrawApprovedCorporateRules` (`api/src/library-corporate-rules.ts:146-166`), the `before` copy stored in `matches` (`:109`), the branch in `withdrawChange` (`api/src/library-changes.ts:332-337`), and `withdraw` on the bypass route.
  * Tested: another person's withdraw gets 403, the proposer's withdraw brings the replaced rules back, and the next import is no longer locked out.
* **I-2 (BR-5 across rule sets): fixed on the proposal and approval paths, but not on the withdraw path** this diff adds. See R2-I-1.
  * `crossSetProblems` runs at proposal and again at the approval recheck, and `ruleAt` now throws instead of picking one row. Both are tested.
  * So the fix is incomplete: the root cause is only partly closed.
* **I-3 (the release-race guard and the recheck had no test): fixed.**
  * The release race is tested on the combination's release and on the shared release (409 `RULES_CHANGED`, then the release passes once the rules are put back).
  * The recheck's "Changed since" and the held key's `RULES_AWAIT_RELEASE` are tested too.
* **N-1:** the reason given is accepted. **N-2:** the guard was widened, and leaving out window days and validity months is explained; accepted. **N-3:** the note is reworded; fixed.
* **Left out, `rulesView`:** now asked as the tech lead's question 5; accepted.

### Important

**R2-I-1. Withdrawing an approved import writes the old rule set back without the cross-set check, which brings back I-2. A release then carries two current rows for one rule, and that release is frozen for good.** Bug class: invariant skipped on one write path.
* Where:
  * `api/src/library-corporate-rules.ts:160` (`writeRules(tx, m.before, …)` in `withdrawApprovedCorporateRules`) never calls `otherSetProblems`.
  * `rulesUnchanged` (`:170`) compares only hashes, so a release does not catch the conflict either.
* Failure, reproduced on :4438 (scratchpad probe `probe3.mts`):
  1. Set `probe.a` v1 has Ontario 1111 for wp.family from 2026-01-01 to 2026-07-01. It is approved and released.
  2. `probe.a` v2 moves Ontario to start on 2027-01-01. It is approved but not released.
  3. Set `probe.b` has Ontario 2222 from 2026-03-01 to 2026-05-01. It passes the cross-set check against v2 and is approved.
  4. The proposer withdraws v2 (201), which writes v1 back.
  5. The draft now carries `["probe.a",[["ON",1111,"2026-01-01","2026-07-01"]]],["probe.b",[["ON",2222,"2026-03-01","2026-05-01"]]]`, and `ruleAt` on 2026-04-01 throws "Two wage_thresholds rows are current".
  6. **Release 2 goes through with 201** and carries both sets. Every case pinned to that release fails when it reads its wage threshold, and a release snapshot cannot be corrected.
* The same gap allows a narrower race. Two approvals of different keys at the same moment each take only their own key's lock, so neither sees the other's rows in its recheck.
* Fix:
  * Before `writeRules` in the withdraw, run `otherSetProblems(tx, m.before)`. If it finds a clash, refuse with 409, saying which set conflicts.
  * As the backstop for both write paths and the race, run `crossSetProblems` over each snapshot's `corporate_rules` inside `rulesUnchanged`, and refuse the release with 409. A release is the point where a conflict becomes permanent.
  * Tests: a withdraw that would restore an overlap is refused (fail); a release whose snapshot holds two current rows is refused (fail); the existing withdraw test still passes (pass).

### Verdict
This is round 2, and R2-I-1 is an open Important on a risky PR (schema, migration, permissions). REVIEW.md §6 says an Important still open after round 2 is a Block, and the tech lead decides what happens next. The fix is small and clear (two calls and two tests). A round 3 needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer.

Reviewer: Block f6fcd51c5576c37170b6b59d9d13bf4cee612634
