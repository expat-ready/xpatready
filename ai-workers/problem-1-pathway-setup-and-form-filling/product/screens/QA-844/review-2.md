# QA-844 review, round 2 (R1.97 tamper-evident audit chain; SA-11-5 chain head anchored to the write-once archive)

Reviewed commit: `b50e2b2dbca72b8091bba405d8ac40f60419475b` on `claude/cool-gauss-qgj4ve`. This round reads only the diff since round 1,
`git diff c5ad8019de b50e2b2dbc`, leaving out the round-1 reports (11 files, +284 −89). The branch head is now
`2ad40edfda`, which is a records-only commit (the PR body). The PR is **risky** (REVIEW.md §5: database schema and a
migration). This is round 2, the last allowed (P-916, REVIEW.md §6), so any Important still open is a Block and the tech
lead decides. It is a backend job with no screen, so there is no journey walk and no journey score.

**2 Important, 0 Nit, 0 Pre-existing**

## Test run
`COPY_PREFIX=rev844b bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/run-suites.sh --only "check_qa844_chain_anchor.ts check_aud2_s3_archive.ts"`

| Suite | Result | Last line |
|---|---|---|
| check_qa844_chain_anchor.ts | PASS | 54 passed, 0 failed |
| check_aud2_s3_archive.ts | **FAIL** | 34 passed, 2 failed: `S3AuditArchive: list(prefix, startAfter) ...` returned `["audit/x/b.jsonl","audit/x/c.jsonl","audit/x/c.jsonl","audit/x/d.jsonl"]` |

The PR body gives the neighbour suites' results at c5ad8019de, from before this change. At b50e2b2dbc, the suite for AUD-2's
port fails (finding 5).

## Round-1 findings: are they fixed?
| Round 1 | Status at b50e2b2dbc | Root cause or symptom |
|---|---|---|
| 1 Important: unbounded listing; 'platform' anchors itself every run | **Fixed in the job.** `latest()` lists from `anchorKey(key, hint − 1)` (`anchor.ts:202`), using our table's seq only as a hint. A hint set too high, or no listing, is a mismatch (`:208`). `advanced()` (`:228-231`) does not count the three audit jobs' own `platform.bypass` lines. The use names match `checker.bypass.ts:4,9` and `anchor.bypass.ts`, and `entity_key` is the use (`firm-scope.ts:376`). The A2 twin runs under `asJob` (`tests/check_qa844_chain_anchor.ts:115-120`) and A3 asserts the startAfter (`:131`). The port change itself breaks AUD-2's S3 contract run: see finding 5. | Root cause |
| 2 Nit: wording about clearing a mismatch | Fixed in the header (`anchor.ts:38-42`), the schema doc comment, the migration comment and the MODULE row | n/a |
| 3 Nit: a held run cleared the failing spell | Fixed: the held path returns before the clearing UPDATE (`anchor.ts:164`) | Root cause |
| 4 Nit: misleading log name | Fixed: `audit_chain_anchor_chain_failed` with the chain key (`anchor.ts:144`) | n/a |
| Breaker B1, M1, M2, m1, m3 | Fixed. The chain set is lines, state rows and the index (`:122-136`). The check runs every run, and the claim re-alerts after 24 h or when its time is in the future (`:272-273`). Empty or short listings are a mismatch or a failure (`:129-130`, `:207-209`). `seqOfKey` is tied to the exact prefix and the 19-digit width, and caps at int64 (`:84-89`). | Root cause |
| Breaker m2 | Stated as a limit (`anchor.ts:57-59`) | n/a |

## Findings (new, all inside the round-2 diff)

### 5. Important: the new `list(prefix, startAfter)` contract case fails against the S3 adapter, so AUD-2's suite is red
* **Where:** `prototype/studio/tests/fixtures/pff1-s3/fake-s3.ts:83` together with `api/src/platform/audit/write-once/s3.ts:111`.
  The case is `ports/contracts/audit-archive-port.contract.ts:86`.
* **Bug class:** test fixture out of step with the adapter (paging state depends on a parameter that is sent only once).
* **Evidence:** the adapter sends `StartAfter` on the first page only. The recorded fake S3 uses the continuation token
  as an index into the list filtered by `start-after`. On page 2 there is no `start-after`, so the same index lands in
  the unfiltered list. With `pageSize: 2` (`tests/check_aud2_s3_archive.ts:99`), page 1 is `[b, c]` with token 2, and page 2
  is `[a, b, c, d].slice(2)`, which is `[c, d]`. The result is `b, c, c, d`, as the run shows. `check_aud2_s3_archive.ts`
  exits 1, so the PR's `ci` check will be red, and the "S3 StartAfter, contract case" claim in the PR body and the MODULE
  row is not proved. The duplicate does no harm in `latest()` (it takes the maximum), but the contract says "returns every
  key ... sorted", with no duplicates.
* **Fix:** make the fixture behave like S3, where the token carries the position. For example, make the token the
  last key returned and filter `k > token` on later pages, or remember `start-after` inside the token. Keep the adapter
  as it is (StartAfter on the first page is right for real S3). Rerun `check_aud2_s3_archive.ts` to exit 0 and record the
  result in the PR body.

### 6. Important: a chain anchored while the index was unreadable never gets its index entry, and the job then locks itself into "index failed" for good
* **Where:** `api/src/platform/audit/chain/anchor.ts:171` (the index is written only when `indexed === false`), `:184-185`
  (`anchored_seq` is raised whatever `indexed` is), and `:129-130` (any row with `anchored_seq > 0` that the index lacks
  fails the index for every chain).
* **Bug class:** state that cannot recover (self-locking failure path).
* **Evidence (traced in the code, not run):**
  1. Run 1: the index lists fine, so chain X has `indexed = false`. X's first anchor is written. The index `putOnce`
     then fails 3 times, so X goes to `failed` and `anchored_seq` stays 0, which is correct so far.
  2. Run 2: the index list fails, so every chain gets `"unknown"` (`:140`). For X, `latest()` finds the anchor, it
     matches, and `:171` skips the index write because `indexed` is not `false`. `:184` sets `anchored_seq` to the
     anchor's seq.
  3. Run 3 and every run after: the index lists fine but has no X, and X's row has a seq above 0. `:130` throws, so the
     index is "failed" and every chain gets `"unknown"`. Because of that, `:171` never writes X's entry. Every chain
     with no anchor yet (any new firm) throws at `:209` and is never anchored.

  Nothing heals this. Only a person can get out of it, by writing an index object into the write-once bucket or by
  zeroing the row, and the runbook says neither. It is not silent, because 'platform' is alerted. But in this state the
  'platform' alert also repeats every run, not once a day. `alertFailed("platform")` (`:134`) sets `write_failed_at`, and
  then the loop's own 'platform' chain succeeds, so `:184` clears it again before the next run. The header's "once for
  the failing spell and again each day it lasts" (`:53-54`) therefore does not hold for the index failure, and the
  "unreadable index" case in A6 (`tests/...:236-237`) runs only once, so it cannot show this. The trigger is two archive
  outages in a row, the first one starting between the anchor put and the index put. That is uncommon, but nothing
  recovers from it.
* **Fix:** write the index entry whenever the chain has an anchor and the index is not known to hold it. That means
  `indexed !== true` at `:171`. `putOnce` already accepts a key that exists. Or, more narrowly, do not raise
  `anchored_seq` above 0 unless `indexed === true` or the entry was written in this run. Then keep the index failure's
  alert state somewhere the 'platform' chain's success does not clear. Either give it its own row or column, or clear
  'platform''s `write_failed_at` only when the index step also succeeded. Add an A6 or A5 line: the anchor put succeeds
  and the index put fails, the next run's index list fails, and then the run after it heals, writes the entry and anchors
  a new firm. Also add a line where two runs in a row with an unreadable index raise the alert once.

## Questions (left-out work, P-582, for the Lead's X-rows)
1. m4 from the breaker: when no archive is bound in production, the job only logs `audit_chain_anchor_off`. Should that
   alert instead? This is for the tech lead, as the builder left it.
2. As in round 1: the real S3 Object Lock path (put and list under `audit-chain/` and `audit-chain-index/`, and
   `StartAfter`) still needs proof in the founder's AWS window.
3. As in round 1: a runbook line for `entity: audit_anchor`, `rule: SA-11-5`, now including the recovery from finding 6
   if it stays unfixed.

The two findings are numbered on from round 1's 1 to 4. Round 1's Important 1 is fixed. Findings 5 and 6 are new, both
inside this diff, and both have small fixes. Under REVIEW.md §6 an Important still open after round 2 is a Block, and the
tech lead decides: either a `Lead allows round 3:` line for a diff-only check of the two fixes, or a fresh reviewer.

Verdict: Block
Reviewer: Block b50e2b2dbca72b8091bba405d8ac40f60419475b
