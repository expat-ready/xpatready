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
