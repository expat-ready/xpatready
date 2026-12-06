# Fresh review, round 2: FO-3s4 + FO-3s5

Diff only: `git diff 84bd819609f6bc141c8052b64773d9d8ca594887 163e7a88e695f485b1c962ae460db169de07df03` (REVIEW.md §6, P-277; this is the fresh reviewer's second round). Paths are under `prototype/studio/`. The PR is still risky (REVIEW.md §5: an OAuth door and stored provider tokens).

**0 Important, 2 Nit, 0 Pre-existing.** All three Important findings from `review-fresh.md` are fixed, each with a test that fails on the old code and passes now. Nit 2 is fixed. Nit 1 has gone to FO-3s2 as a question; that is fine for a Nit.

## Proof run (my own runs)
* I extracted the head (`git archive 163e7a88e6`) into a scratch folder, so the repository was not touched.
  * `check_fo3s4_calendar_sync.ts` there: **70/70**.
* **Failing first:** in the same scratch folder I put back `sync.job.ts`, `health.job.ts` and `connections.ts` from `84bd819`, and ran the new check: 63/70.
  * Both "fresh review I1" lines fail. My orphan shows up again: `[["family"],["primary","family"],["family"]]`.
  * "fresh review I3" (health) fails with `{"status":"FAILED","mails":1}`, and "fresh review I3" (busy) fails too.
  * The I3 fail case (no reconnect) still passes, as it should.
  * The other failures (M2, M4) are knock-on effects of the reverted lines.
  * The I2 lines import the new `signinKeyOf`, so they cannot run on the old code. Their pass and fail pair is checked against the new code.
  * The scratch folder is deleted.
* I did not rerun `check_fo3s5` or `j_43` myself. The only web change in this diff is an `aria-describedby`, and the builder reports 23/23 and 16/16 twice, on fresh copies. The only cookie change is where the key comes from, and the I2 lines above test that.

## Earlier Important findings
| # | Status | Evidence |
|---|---|---|
| I1: event left in the old calendar | **Fixed at the root cause, apart from the small DB-only gap in Nit 1.** After a successful write, the job re-reads `bookingCalendarId`. If it changed, the job deletes the event it just wrote from that calendar and leaves the row to the re-write that `choose()` queued (`api/src/front-office/calendar/sync.job.ts:102-109`). | "fresh review I1" and its fail case: fail on the old code, pass now. |
| I2: sign-in key made per process | **Fixed at the root cause.** The key is an HMAC of the key ring's current key with its own label (`adapter.ts:22-26`), so every task and every restart gets the same key. A deployed server with no ring gets no key, and `connectUrl` answers 503 (`routes.ts:92`). With no key, `signinMark` returns "", and `sameText` refuses an empty value, so nothing can match. | "fresh review I2" pass and fail lines. |
| I3: stale health or busy result overwrites a reconnect | **Fixed at the root cause.** `tokenCredential: row.tokenCredential` is now part of the `where` of `setHealth` (`connections.ts:151`) and of both health-check writes (`health.job.ts:78,90`). A check that finds the row reconnected returns null, and the follow-up notice is skipped. | "fresh review I3" for health and for busy, plus the fail case: fail on the old code (FAILED, 1 email), pass now. |
| Nit 2: error not linked to the checkboxes | Fixed (`my-calendar-page.tsx:99,109`). | Code read. |
| Nit 1: Google merges back-to-back busy blocks | Sent to FO-3s2 as a question. Accepted. | Not applicable. |

## Nit (new, inside this diff)
1. **There is still a millisecond-wide gap between the re-read and the row update.** *Bug class:* check-then-act across two statements.
   * The job reads `bookingCalendarId` (`sync.job.ts:104`) and then updates the event row in a separate statement (`:110`).
   * If `choose()` commits between those two statements, its snapshot (taken inside its transaction) misses the id this job is about to save. The event in the old calendar then stays.
   * No provider call sits in that gap, so it is a few milliseconds, against one provider call before.
   * *Fix:* do the re-read and the row update in one short transaction that locks the connection row first (`SELECT … FOR UPDATE`). `choose()` updates that row first in its own transaction, so the two then queue. There is still no outside call inside a transaction.
2. **The I3 guard uses a column that a token refresh also changes.** *Bug class:* version guard on a column that changes for other reasons.
   * `onTokens` writes a fresh `tokenCredential` whenever the adapter refreshes an access token during a call (`connections.ts:76`).
   * A health check or busy read that refreshed its token on the way therefore skips its own status write. For example, a recovery from DEGRADED or FAILED to CONNECTED is not stored until the next read that does not refresh (10 minutes later for the check). It heals by itself and sends no false email.
   * *Fix:* guard on `connectedAt: row.connectedAt`, which only `connect()` changes (`connections.ts:192`).

## Journey score
Unchanged at 9 / 10 (pass; `journey-test-reviewer-2026-12-06.md`). Correct data and feedback would each go back to 1 now that I1 and I3 are fixed; m2's banner still holds feedback at ½. This round has no new walk: the screen changed by one attribute only.

## Questions (left-out work)
The questions in `review-fresh.md` still stand and are for FO-3s2:
* The adapter's `booking_id` must be a stable event id.
* `health`, `upsertEvent` and `deleteEvent` need a time limit.
* Back-to-back busy blocks are merged by Google (Nit 1 of round 1).

Fresh reviewer: Approve 163e7a88e695f485b1c962ae460db169de07df03
