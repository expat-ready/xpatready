# IR-8 Trust page: break report (independent breaker, 7 Dec; branch claude/ir-8-trust-build-1796607396 at 1893cca43a; P-303)

Scope: what concept §6 and the tech lead's conditions list (the two routes, `probeWalls`, the firm page, the public `/trust`, the claims check). The copy used was the isolated one on :4498 (database xr_studio_ir8); :4400 was never touched. US$0: no model call. Scratch scripts are in `studio/var/brk/` (git-ignored). On the copy, as superuser, I planted two firms of my own (`brk-a`, `brk-b`, with an Owner and a Case Officer each), 150,000 audit lines on brk-b's chain, one altered line on brk-a's chain, and a 4 s lock on `plat_task`. **All of it is removed.** I checked that afterwards: 0 firms, staff, workspace and audit lines remain, no planted policy or table is left, and `git status` is clean. Side effect: signing in as user-R, user-O and user-S ended any other session for those three people, because the app allows one session at a time.

## Verdict
**No Blocking break.** No path lets a firm read or reveal another firm's rows. The probe always runs as `xr_app` with no firm id passed in, and both routes refuse every request without a valid staff session. There is **one Important break**: the "one live read per firm per 10 s" limit does not hold when requests arrive in parallel. There are four Minor breaks.

## Breaks

**I-1 Important. The 10 s limit on the live read fails under parallel requests, and the probe has no statement time-out.**
* **Steps:** sign in as a Case Officer of a non-Sample firm. Wait more than 10 s, then send 30 `GET /api/platform/trust/live` requests at once (`stampede.mjs`: `Promise.all` of 30 fetches).
* **Actual:** all 30 answers had `cached:false`, with 22 different `probe.readAt` values. That means 30 catalogue reads plus 60 probe transactions for one firm in one window.
* **Second test:** as superuser, `lock table plat_task in access exclusive mode` for 4 s, then one live read. It took **3.5 s** and held a pool connection the whole time. The probe has no `statement_timeout` (`firm-scope.ts:673-674`), so it waits on any lock.
* **Why it matters:** together, these let any signed-in staff member tie up connections whenever a probe is slow. Every request that misses the cache starts its own probe.
* **Expected:** at most one live read per firm per 10 s (BR-4; the tech lead's "including through the 10 s cache"). Requests that arrive while a read is running should wait for that read (single-flight), and the probe should be bounded like Verify's pages.
* **At fault:** `api/src/platform/trust/service.ts:39-45`. The cache entry is written only after `countWalls` and `probeWalls` resolve, and nothing records a read that is still running. `tests/check_ir8_trust.ts` only sends requests one after another, so it misses this.

**m-1 Minor. "Busy" tells one firm that another firm is running Verify, and for how long.**
* **Steps:** brk-b (150,002 lines) presses Verify. 0.3 s later, brk-a presses Verify.
* **Actual:** brk-a got `429 BUSY` "Another check is running on this server" while brk-b's run took 4.4-6.0 s. A firm can never be BUSY because of itself (its own second press gets `TOO_SOON` first, `service.ts:66-73`), so a BUSY answer always means another firm. By polling BUSY, a firm can time other firms' runs and roughly estimate their chain lengths. Nothing names the other firm, so the leak is weak.
* **Also:** firms signed up self-serve can take turns pressing Verify, each run holding the lock for up to about 15 s plus one page time-out, and keep Verify BUSY for every firm.
* **Expected:** per the tech lead, "a firm cannot learn anything about another firm (timing)".
* **At fault:** `service.ts:72-77`, one server-wide `verifying` flag. This is the design the Lead approved (P-937), so this finding only records the side effect. The answer could leave out "on this server".

**m-2 Minor. Reloading during Verify throws the result away and blocks a re-run for 60 s.**
* **Steps:** on brk-b, click Verify now and reload 0.4 s later. Click Verify now again.
* **Actual:** 429 "Your firm's chain was checked 0 seconds ago. You can check again in 60 seconds." The first run finished on the server (`verified.set` runs before the read, `service.ts:73`), but nobody sees its result. A colleague who presses within 60 s also gets only "checked N seconds ago", never the result.
* **Expected:** the last result, or at least "no result to show", within the window. Minor: the platform's own check still runs.

**m-3 Minor. The claims check never reads the public page's words.**
* **Steps:** on a scratch copy of `claims.ts` (`var/brk/claims-planted.ts`), change the Sign-in card's `publicSentence` to "Every staff member signs in with a second step and passkeys." (R1.5 is Partial). Change its `publicText` to "…two-step and passkeys, proven". Run the real check's logic against that copy (`var/brk/claims-check.ts`).
* **Actual:** neither change fails. Only the planted firm-side Proven (canada, R1.1) is caught.
* **Expected (BR-1):** "never more than qa says" also covers the public page, which is the investor-facing one.
* **At fault:** `tests/check_ir8_trust_claims.ts:24-43`. `problems()` checks only `sentenceRows`, `lines[].status` and `evidence`, never `publicSentence` or `publicText`.

**m-4 Minor. The failed state states something it has not checked.** When the live read fails, the page says "The walls are still on" (`web/src/modules/platform/trust/contract.ts:29`). The page cannot know that at that moment; the honest wording would be "the check didn't answer". Region and sign-in fail with it too, because one rejection fails the whole `live()` call (`service.ts:42`; challenge m3 asked that only the probe be limited).

## What held
* **No session:** both routes answer 401 with no session, an `alg:none` token, Basic auth, a token sent as a cookie, `x-simulated-person`, `x-actor` or `x-xr-actor`. Path variants also answer 401 or 404 (`/api/platform/Trust/live`, a trailing `/`, `;x`, `%6C`). `/API/...` returns only the web app's HTML page, no data. `GET` and `OPTIONS` on verify-chain answer 404.
* **Deactivated, held, locked or closed:** a deactivated person gets 401 STAFF_NOT_ACTIVE. A firm on PAYMENT_HOLD gets 402. SECURITY_LOCK gets 401 FIRM_LOCKED and DELETED gets 401 FIRM_CLOSED, on both routes.
* **Picking a firm:** `firmKey`, `firmId` or `chainKey` in the query or body, and `x-firm-key` or `x-firm-id` headers, are all ignored. The answer is always the session firm's (sign-in counts differ per firm: 2, 1, 2).
* **Table names:** a Case Officer reading straight after an Owner, inside the same 10 s cache window, got the cached numbers with no `stillToWallNames`. A Read-only person likewise. Owners and Admins see 32 names.
* **Verify:** on a firm of my own it answered "no-break" for 2 lines, then for 150,002 lines in about 5 s. With one altered line (as superuser, triggers off) it answered `mismatch`, `fromSeq: 2`, with none of the line's content. Verify wrote no audit line: the chain length was unchanged. A second press inside 60 s, by the same or another person of the firm, got 429 TOO_SOON with `retryAfter`. A Sample firm got "sample" with nothing read.
* **Probe code:** no firm parameter. It opens its own scope (which drops any bypass), checks `current_user = xr_app`, and makes read-only EXISTS reads. `seen` table names never reach the answer.
* **Public `/trust`:** no `/api` request, signed out or with a staff session in storage. No sideways scroll at 400 px, 720 px or 1440 px.
* **Firm page:** no sideways scroll at 400 px, 1024 px, 1440 px or 200 % zoom (640 px at scale 2). Screenshots: `/tmp/claude-0/s/181918391897/scratchpad/officer400.png` and `/tmp/claude-0/s/181918391897/scratchpad/owner1024.png`.
* **Keyboard:** Tab reaches Check again, See which, Verify now, the activity log link and the export link, in that order. Enter runs Verify and opens See which. After a 429 the button is disabled and the reason is shown.
* **Links:** a Case Officer gets no links and no "See which". Signed out, `/platform/trust` shows the sign-in page.
* **Claims check:** a planted Proven on a Partial row (R1.1) fails it; the real file passes 10/10.

## Round 2 (diff 1893cca43a..b9755af281)
Re-attacked only the diff, on :4498 restarted on b9755af281. As in round 1, I planted two firms of my own (`brk-a`, `brk-b`) with an Owner and a Case Officer each, and took short superuser locks on the copy: `plat_task` for 4-6 s and `audit_event` for 3-6.5 s. **All of it is removed.** I checked that 0 firm rows remain in any firm table, that no lock is held and that no `xr_app` connection is left idle in a transaction. Scripts: `/tmp/claude-0/s/181918391897/scratchpad/r2.mjs`, `r3.mjs`, `r4.mjs`, and `studio/var/brk/b3.ts`.

**R2-1 Minor. The m-2 fix does nothing in the browser: the page never receives `last`.**
* **Steps:** brk-b's Owner presses Verify (no-break, 2 lines). Within 60 s, brk-b's Case Officer opens /platform/trust and clicks Verify now.
* **API:** answers 429 TOO_SOON with `"last":{"result":"no-break","linesRead":2,…}`.
* **Page:** still shows "Re-check your firm's own chain from its first line." No result appears (screenshot `/tmp/claude-0/s/181918391897/scratchpad/r2-toosoon-last.png`).
* **Cause:** `staffApi` builds `e.problem` with `problemOf` (`web/src/modules/front-office/sales/contract.ts:6-13`), which copies only fields it knows by name. It drops `last`, and also `retryAfter`. So `trust-page.tsx:54` always reads `p.last === undefined`.
* **Also:** `trust-page.tsx:56` always falls back to 60 s. The button stays disabled for 60 s while the text says "You can check again in 31 seconds".
* **Expected:** the firm's last answer is shown, and the button waits only as long as the server says.
* **Why no test caught it:** `check_ir8_trust.ts` checks `last` only at the API, and the browser check never covers it.

**R2-2 Minor. `last` can be an old answer presented as the new one.**
* **Steps:** more than 60 s after brk-b's last run, brk-b's Owner presses Verify while `audit_event` is locked, so the run is in progress. 0.5 s later the Case Officer presses Verify.
* **Actual:** 429 "Your firm's chain was checked 0 seconds ago" together with `last.checkedAt` 02:23:11, from the run before, 76 s earlier. The run in progress finished at 02:24:27, and nobody but the Owner saw it.
* **Cause:** `service.ts:89-96`. `lastVerify` is written only when a run finishes, and the TOO_SOON answer returns whatever it holds, even if that answer is from an earlier window.
* **Expected:** return `last` only when it belongs to the current window, or say "a check is running".
* **Why Minor:** the answer carries its own time. The page shows only the time of day, not the date (`contract.ts` `time()`), and today R2-1 hides it entirely.

**R2-3 Minor (rest of m-4, not fixed).** When only the probe fails (a 2 s lock on `plat_task`), the whole of `/live` answers 500. The Region and Sign-in boxes then say "We couldn't run the live check just now" too, although neither depends on the probe (`service.ts:56` and `:67`). The new words themselves are honest.

**Held in round 2**
* **I-1 single-flight:**
  * 30 parallel live reads after the cache expired gave 1 answer with `cached:false` and 1 `readAt`; the rest shared it.
  * Under a 6 s `plat_task` lock, 20 parallel reads used **one** `xr_app` connection (`active:Lock`). All answered 500 at about 2.1 s.
  * The in-flight map cleared after the failure: a retry during the lock ran a new probe and failed at 2.0 s. The first read after the lock was released answered 200, `probe.ok: true`.
  * No connection was left idle in a transaction or locked. A failed shared read did not poison later reads.
* **Verify:**
  * With `audit_event` locked, Verify answered 200 "stopped", 0 lines, after 5.08 s, with no connection left open.
  * While it ran, the same firm got TOO_SOON and another firm got BUSY (m-1, unchanged as stated).
* **`last` stays within its firm:** brk-a's answers carried brk-a's `last` ("stopped") and brk-b's carried brk-b's ("no-break"). Neither firm ever received the other's.
* **Failed state on the page:** shows the new words, and "Check again" recovers to "Wall holds".
* **Probe transaction:** each probe read runs in a read-only transaction with `set local statement_timeout`, and its scope is still opened with no firm id taken from outside.
* **Comments:** the `/pricing` and `/trust` route comments are back in their right places.

## Round 3 (diff b9755af281..3a5140e436)
Re-attacked only the diff, on :4498 running 3a5140e436. As before, I planted two firms of my own (`brk-a`, `brk-b`) with an Owner and a Case Officer each, and took short superuser locks: `platform_office` for 6 s and `audit_event` for 6 s. **All of it is removed.** I checked that 0 firm rows remain, no `pg_sleep` session or lock is left, and no `xr_app` connection is idle in a transaction. Scripts: `/tmp/claude-0/s/181918391897/scratchpad/r5.mjs` and `studio/var/brk/b4.ts`.

**R3-1 Minor. "Being checked now" never clears, and the button stays disabled until a reload.**
* **Steps:** lock `audit_event` for 6 s. brk-b's Owner presses Verify through the API, so the run takes about 5 s and ends "stopped". 0.5 s later, brk-b's Case Officer opens /platform/trust.
* **During the run:** the page says "Your firm's chain is being checked now. The answer shows here when it is done." and Verify now is disabled. This is correct.
* **8 s after the run ended:** the same words are still there, with no answer and the button still disabled (screenshot `/tmp/claude-0/s/181918391897/scratchpad/r3-running-after.png`). Only a reload shows "Stopped after 0 lines … (02:40)" and "You can check again in 46 seconds".
* **Cause:** `running` comes from the one live read. The live query has no refetch (`trust-page.tsx:80`: `refetchOnWindowFocus: false`, no interval). The 1 s interval only advances the clock (`trust-page.tsx:56-59`). So nothing re-reads after the run ends, and the promise in `contract.ts:38` ("The answer shows here when it is done") is never kept.
* **Same on a press:** a person who presses Verify and gets 429 RUNNING is put into the same stuck state by `refresh()`.
* **Expected:** while `running` is true, re-read live every few seconds (or once after `retryAfter: 5`) until the answer arrives.

**Held in round 3**
* **Single-flight:** 30 parallel live reads after the cache expired ran 1 read (`cached:false` once).
* **Lock on a sampled table (`platform_office`, 6 s), 20 parallel reads (15 from brk-a, 5 from brk-b):**
  * All 20 answered **200** with `walls: null` at about 2.2 s at most. `signIn` and `verify` were present in every answer.
  * Exactly one `xr_app` connection per firm waited on the lock (2 in all).
  * A retry during the lock started a fresh read and answered 200 `walls: null` after 2.0 s, so the failure was not cached.
  * After the lock was released, the next read answered 200 with `probe.ok: true` and `cached: false`.
  * No connection was left idle in a transaction, and the app stayed up (`/api/platform/me` 200). I saw no crash and no sign of an unhandled rejection.
* **`verify.last` stays within its firm:**
  * After brk-a's Owner verified, brk-a's Case Officer saw brk-a's `last` with `retryAfter: 60`.
  * brk-b's Owner and Case Officer both saw `last: null` and `retryAfter: 0`.
  * Within a firm, every role sees the same `last`. That is intended: every staff member may run Verify.
  * `running` is true only for the firm's own run. Another firm still gets only BUSY (m-1, unchanged).
* **Wait text matches the button:** after a reload, the page said "You can check again in 44 seconds" and the button re-enabled 44.1 s later. The last answer was shown with its time (R2-1 fixed).
* **RUNNING instead of an old answer:** while the firm's own run is going, the page shows "being checked now" with no previous answer (R2-2 fixed on the server).
* **R2-3 fixed:** a failed walls read affects only the walls box. Region, sign-in and Verify's state still answer.

## Round 4 (diff 2bb879d2c1..fe56ee12dd)
Re-attacked only the diff (`trust-page.tsx:78-85`: re-read live every 3 s while `verify.running`), on :4498 serving fe56ee12dd (the served bundle carries the `refetchInterval`). I planted one firm of my own (`brk-b`, an Owner and a Case Officer) and took three superuser locks on `audit_event` (6 s, 6 s and 8 s), so each run took about 5 s and ended "stopped". **All of it is removed.** I checked that 0 rows of the firm remain in any firm table, that no `pg_sleep` session, `audit_event` lock or idle-in-transaction connection is left, and that `git status` is clean. Script: `studio/var/brk/b5.ts` (git-ignored), modes a, b and c.

**R4-1 Minor. One failed re-read during a run blanks three boxes for 3 s.**
* **Steps:** the Case Officer's page is open while the Owner's run is going. One of the automatic re-reads fails (I answered it 500 through a Playwright route, standing in for a network blip or a restart). The next re-read succeeds.
* **Actual:** for those 3 s the Live check, "This service runs in" and "Your firm" boxes all switch to "We couldn't run the live check just now". Then they switch back. The answer already on screen was good, and the person asked for nothing. The Live check text has `role="status"`, so a screen reader announces the failure too.
* **Cause:** `failed = q.isError` (`trust-page.tsx:86`) wins over data the page still holds (`:27`, `:103`, `:116`). Before this diff, only a person pressing Check again could cause this. Now an unattended background re-read can.
* **Expected:** a failed background re-read keeps the last good answer and retries on the next tick. Show the failed state only when there is no data, or when the person pressed Check again.
* **Held within this:** re-reading carried on after the error (`running` came from the data still held), and the page cleared normally on the next good read.

**Note (not from this diff).** When a firm already has an earlier answer, the page shows that earlier answer, with its own time, next to "Your firm's chain is being checked now" for the whole run. The live read returns `last` together with `running: true` (`service.ts:81`). The time stops it from passing as the new answer, so R2-2 is not reopened. The round-3 "held" line was observed only with `last: null`.

**Held in round 4**
* **Stuck state clears (R3-1 fixed):** the Case Officer opened the page 0.5 s into the Owner's run and saw "being checked now" with the button disabled. The run answered after 5.4 s. The page cleared **1.5 s** after the lock ended. It showed "Stopped after 0 lines … (02:47 a.m.)" and "You can check again in 53 seconds", with the button disabled to match. Screenshot: `/tmp/claude-0/s/181918391897/scratchpad/r4-cleared.png`.
* **Re-reading stops:**
  * In run a, the page made 3 live reads in all (on open, then at +3 s and +6 s). Over the **30 s after clearing** it made **0 live reads**.
  * In run b, it made 0 trust reads in the 30 s after (one unrelated notifications count).
  * The 1 s clock kept ticking the wait down with no requests.
* **429 RUNNING press:**
  * The Case Officer pressed Verify now with the keyboard (focus + Enter) during the Owner's run. The server answered 429, the page re-read live and showed "being checked now".
  * Re-reads followed every 3 s (27.6, 30.6, 33.6 s). The page cleared **0.9 s** after the run ended, with the new answer (02:48) and "check again in 54 seconds". Screenshot: `/tmp/claude-0/s/181918391897/scratchpad/r4-press-cleared.png`.
* **No storm and no flicker:** I sampled the Verify box every 50 ms. It went straight from "being checked now" to the answer, with no empty or loading frame in between and no page errors. Re-reads stayed at one every 3 s per open page, and only while the run lasted.
* **Leaving and coming back:**
  * The Owner's tab reloaded mid-run and showed "being checked now", then went to /platform. It made 0 trust reads while away (the query is dropped on unmount, `gcTime: 0`).
  * Back on the trust page, it showed the new answer and the remaining wait (38 s).
  * A reload mid-run on the Case Officer's tab resumed re-reading and cleared normally.
* **Firm without a run:** with `running: false`, no re-read starts (`refetchInterval` returns `false`). Another firm's run shows as BUSY, never as `running`, so another firm's page never re-reads because of it (m-1, unchanged).
* Not tested: a hidden browser tab (TanStack pauses intervals in the background by default, and `refetchOnWindowFocus` is off). Next tick after the tab is shown again, the re-read should start.
