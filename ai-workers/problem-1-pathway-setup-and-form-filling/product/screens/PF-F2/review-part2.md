# PF-F2 part 2 (R1.64, the browser client that resumes an upload; no product screen): review

**Reviewed head:** `3ff40ec988d803654faf148cc5ee2d14ee2445c1` on `claude/runtime-pff2-client` (draft PR #3303, stacked on #3277). Only `git diff origin/claude/quirky-mayer-g0iinz..HEAD` was reviewed: `web/src/lib/resumable-upload.ts`, `tests/check_pff2_resume_browser.ts`, `package.json` and the lockfile (tus-js-client 4.3.1), gate page entry 23, and `web/src/MODULE.rows/PF-F2.md`. I did not build it. **Verdict: Block.**

**How I checked it.** I read the diff and the tus-js-client 4.3.1 source (`lib/upload.js`: `start`, `abort`, `_emitError`, `shouldRetry`/`defaultOnShouldRetry`, `_resumeUpload`, `_addChunkToRequest`, `_handleUploadResponse`). I read the server it talks to (`api/src/platform/files/uploads/rail.ts`, rules 1-5) and part 1's lost-answer test (`check_pff2_uploads.ts:139-144`). I read the PF-F2 row, STANDARDS §1 and P-587.
- **The suite:** `tests/check_pff2_resume_browser.ts` passed 14, failed 0 (Postgres 18 on :54329, `/opt/pw-browsers/chromium`, about 34 s).
- **Web typecheck:** `tsc -p web/tsconfig.json --noEmit` is clean.
- **Probes:** I ran a harness built from the suite's own setup (same app, same door, same esbuild bundle of the real lib), in the ignored `studio/var/`, deleted afterwards. Its results are quoted below.
- **Ports:** the suite and my probe copied its `nest.listen(0)`, so both used a random local port. Nothing used :4400.

**Not applicable (no product screen):** concept fit, D1-D20, the BIC scorecard and the journey score. CS-D1 will be the first page to use the client.

## Blocker

**B1. When the server fails to finish the upload, the client reports success, with no file id.** It also resolves with an empty id after a lost final answer.
- **Cause.** If the last PATCH gets no usable answer, tus-js-client retries with `start()`, which sends a HEAD. The rail's HEAD answers 200 with `Upload-Offset` equal to the length. This holds even when `finish` never stored the file, because the staging copy stays (rail rule 4 keeps it, and a `files.put` or DB error does not remove it). In that case tus-js-client calls `_emitSuccess(HEAD response)` (`upload.js` `_resumeUpload`, "offset === length"). The HEAD answer carries no `Upload-File-Id` (only `onUploadFinish` sets it, on a PATCH). So `resumable-upload.ts` `onSuccess` reads `getHeader("Upload-File-Id") ?? ""`, reports `done` and resolves `""`.
- **Reproduced (G), finish fails once:** I made `FilesPort.put` throw once, which gives a 500 on the last PATCH. Requests: `PATCH:786432>500 | HEAD:->200:1048563`. Words: `"100%", "Upload paused: reconnecting", "Resumed, 100%", "100%"`. Result: `settled: true, result: ""`. **plat_file rows added: 0.** A person is told their passport is uploaded when nothing is stored.
- **The same path catches every refusal at finish that leaves the staging copy:** the rail's 409 "This file is already stored.", PF-15's plan-limit 409, and any 5xx.
- **Reproduced (A), lost final answer:** the server answered `204` with `Upload-File-Id: c88450ee-…`, and Playwright then reset the connection. Requests: `FAILED PATCH:786432 | HEAD:->200:1048563`. Result: `result: ""`. The file is stored, but the page never learns its id. The module card's own contract ("resolves with the stored file's id") is broken.
- **Fix.** In `onSuccess`, when `Upload-File-Id` is missing, send the empty PATCH at `Upload-Offset = size` that part 1 built for this case. Its test DW1 "a retry (an empty PATCH at the end) answers 204 with the same Upload-File-Id" covers it, and it re-runs `finish` if the first run failed. Send it with the bearer token from `o.token()`, and resolve with the id it returns. If it is still missing, or the answer is an error, go to the failure path with the server's words. Never resolve `""`.
- **Tests to add (each fails today):** (a) lost answer to the last PATCH: `result` equals the server's id; (b) finish fails once: the second attempt stores the file and resolves its id; (c) finish refuses (409): it ends `failed` with the server's words and nothing stored.

## Major

**M1. Once its retries ran out while offline, the client has none left after "online". One failed request after reconnecting ends the upload for good.**
- **Cause.** `onError` waits for `online` and calls `upload.start()` on the same `Upload`. tus-js-client's `_retryAttempt` is still at `retryDelays.length`. It resets only once a chunk lands (`_offset > _offsetBeforeRetry`). So if the first HEAD after `online` fails while `navigator.onLine` is true, `shouldRetry` returns false at once. Your `onError` then sees "online" and fails for good.
- **Why it matters.** This is common on mobile: `online` fires when the radio attaches, before routing or DNS work. That is the row's own user, "a person on a weak connection (mobile, abroad)". With the default delays it takes more than 19 s offline.
- **Reproduced (C).** Setup: `retryDelays [0, 200]`, cut at 25 %, wait 2.5 s, then the first request after `online` is aborted once. The page ends `failed: "The upload could not be finished."`. Requests: `FAILED PATCH:1572864 | FAILED HEAD ×3`. The control run (C-control: same steps, nothing aborted) completes.
- **Test gap.** The suite's third run uses `retryDelays: null`, which never retries at all, so it cannot see this.
- **Fix.** When `online` arrives, start a fresh `Upload` with `uploadUrl: upload.url` and the same options. It begins with a new retry counter and resumes by HEAD. The alternative is to keep the client's own back-off loop while the error is retryable. Add a test where retries run out offline and the first request after `online` fails: the file still completes.

**M2. A refused token on resume shows the raw JSON problem body as the page's words.**
- **Cause.** `onError` shows `originalResponse.getBody()` whole. The rail's own refusals are `text/plain`, but PF-4's guard answers 401 (and other guard and Nest errors) as `application/problem+json`.
- **Reproduced (E).** The token was replaced while cut. Requests: `HEAD:->401 | POST:->401`. The page words were `{"type":"https://expatready.local/problems/token-refused","title":"Sign in again","status":401,"detail":"This sign-in token is not one this server issued. Sign in again.","code":"TOKEN_REFUSED"}`. That breaks the plain-words bar and choice (4), "the server's own words".
- **Fix.** When the body is problem JSON (by content type, or it parses with a `detail`), use `detail`, falling back to `title`. Add a test: a refused token on resume shows "… Sign in again." and no `{`.
- **Positive control (E2):** a refreshed token from the getter is used on resume, and the upload completes.

**M3. Gate entry 23 does not show P-587's six checks.**
- **Missing checks.** P-587 (3) says "each §1 gate note shows the six checks". The entry records licence, releases and the npm maintainer count. It does not record the project's own tests and CI, nor a security policy.
- **What I found.** `tus/tus-js-client/.github/workflows/ci.yml` exists, with Puppeteer and Node 20-26 suites. No `SECURITY.md` answered at the repo root, at `.github/`, or at the org's `tus/.github` (404, 23 Nov).
- **Upkeep and maintainers, not said plainly.** P-587 asks for "a release in the last 6 months" and "more than one maintainer". The stable line's last release is 4.3.1, about 22 months ago; only 5.0 pre-releases are inside 6 months. Of the 2 npm maintainers, one is `tus-bot`.
- **Fix.** Add the six checks as a list, each with met / not met / not verified and its evidence: tests/CI met (`ci.yml`); security policy not found; 6-month release not met on 4.x (pre-releases only); one human maintainer on npm; Scorecard is the Lead's. The Lead then decides knowingly. No code change.

## Minor

**n1. `abort()` leaves `done` pending forever.**
- **Reproduced (D).** Abort while waiting for `online`: no request goes out after `online`, which is right. But `settled: false` 3 s later and never after: tus-js-client suppresses errors once aborted.
- **Failure scenario.** CS-D1 awaits `done` in a cancel flow and hangs.
- **Fix.** `abort` rejects `done` with an "aborted" error, or resolves it to a defined value, and removes the `online` listener.

**n2. A 4xx on resume silently starts the file again under "Resumed, N%".**
- **Reproduced (F).** Upload expired while cut: `HEAD:->410 | POST:->201 | PATCH:0>204`. The words go from "30%" to "Resumed, 0…100%". The rail's "This upload expired … Start it again." is never shown.
- **Same path elsewhere.** A lost answer to a refused finish (staging removed, HEAD 404) re-sends the whole file before it shows the refusal again.
- **Fix.** Keep the restart, but when `onUploadUrlAvailable` fires with a new URL after a resume, go back to `uploading` (plain "N%"), not `resumed`.

**n3. "Upload paused: reconnecting" is shown for server errors (5xx, 409, 423) while the connection is fine.**
- **Failure scenario.** The rail-off 503 shows "reconnecting" for about 19 s and then its words.
- **Fix.** Tell `paused` only for status 0 (no answer). Keep a server error on the plain "N%" while it retries.

**n4. The suite does not prove the cut hits an in-flight PATCH.**
- **It does in practice.** My probe (B) logged `FAILED PATCH:1572864 (net::ERR_INTERNET_DISCONNECTED)` at the cut: Chromium's offline emulation fails throttled requests that are in flight. With 1 MB/s throttling and 256 KB chunks it nearly always lands mid-PATCH.
- **But nothing asserts it.** The suite only checks HEAD, then a PATCH at an offset above 0, and that check also passes if the cut falls between chunks.
- **Fix.** Record `requestfailed` and assert that a PATCH failed at the cut.

**n5. The gate entry has two "Reconsider when" lines that say different things.**
- **Where.** One is inside the "Installed in part 2" bullet, one at the entry level.
- **Fix.** Merge them into one.

## Judged as fine
- **Choice 1:** retry by status even offline. Correct against `defaultOnShouldRetry`'s `isOnline()`. There is no double start: `onError` runs only once tus has stopped retrying, and the listener is `once` and checks `stopped`. The flaw is M1.
- **Choice 2:** `storeFingerprintForResuming: false`. A reload starts the file again, and the staging copy is swept after 24 h by part 1. Acceptable.
- **Choice 3:** a test page served from the same origin, bundled by esbuild from the real lib with the `browser` field. A sound stand-in until CS-D1.
- **Choice 4:** plain "N%". Fine. Failure words need M2's fix.
- **`onProgress` before the first PATCH:** "0%", and after a HEAD "Resumed, N%" at the server's offset. Correct.
- **409 on a PATCH at a wrong offset:** retried through HEAD. Correct.
- **Each suite test fails without its code.** DW8d is a pure word check. If the paused words or the online wait were removed, the suite would time out into its catch and count a fail. DW8c fails if 4xx were retried (it checks `patches === 1`). "Never from 0" counts finished PATCHes at offset 0.
- **Lockfile:** checked entry by entry against the base.
  - **New packages:** exactly 15, all from `registry.npmjs.org` with integrity, and the installed versions match.
  - **Changed entries:** 4 lose `devOptional` (`graceful-fs`, `proper-lockfile`, `proper-lockfile/node_modules/signal-exit`, `retry`).
  - **Registry facts:** licence fields agree; `combine-errors` `License.md` says MIT. The registry confirms 56 releases, 4.3.1 on 16 Jan 2025, and pre2/pre3 in the last 365 days.
  - **Not checked:** GitHub's advisory database and the Scorecard were not reachable here; they are the Lead's.

**Verdict: Block.** Fix before Approve: B1, M1, M2, M3, each with the named tests. The Minors are the builder's call.

---

# Round 2

**Reviewed head:** `2261b901e9731e989dc5c2fb0837797ce827f7d7`. Only `git diff 3ff40ec988d803654faf148cc5ee2d14ee2445c1..2261b901e9731e989dc5c2fb0837797ce827f7d7` was reviewed: `resumable-upload.ts` rewritten (the client owns its retry loop), the suite (+10 tests), gate entry 23, and the module card row. **Verdict: Block.**

**How I checked it.**
- **The suite:** `tests/check_pff2_resume_browser.ts` passed 24, failed 0 (same set-up as round 1).
- **Code:** I read the new client against tus-js-client 4.3.1 (`_resumeUpload`, `_addChunkToRequest`, `abort`).
- **Probes:** I ran a probe harness built from the new suite's own set-up, in the ignored `studio/var/`, deleted afterwards. Its results are quoted below.
- **Ports:** the suite and my probe used `listen(0)`, a random local port. Nothing used :4400.

## Round-1 findings
- **B1, fixed.** The client is done only with `Upload-File-Id`. An answer without it is confirmed by the empty PATCH at the end, and a refusal there is final, in words. DW8e covers the lost answer, a finish that fails once, and a refused finish (409, its `detail`). Each would fail on the round-1 code.
- **M1, fixed.** Every attempt is a fresh `Upload` with `uploadUrl`, so retries never run out. DW8 run 3 (delays [0, 200], a 5 s cut) and DW8f (a 6 s cut the browser does not notice) prove it.
- **M2, fixed.** `refusalWords` uses problem+json's `detail`, else `title`. It uses the body only when it is `text/plain` and at most 500 characters, and never shows markup. DW8g shows plain words on a refused token, then a new sign-in and `retry()` resume from the offset with no new POST.
- **M3, fixed.** Gate entry 23 lists the six P-587 checks with evidence. It says plainly that the stable line is a one-person, 22-month-old release with no security policy. The judgement is recorded for the Lead.
- **n1 to n5, fixed.**
  - **n1:** `abort()` settles as "Upload stopped." and removes the listener (DW8i).
  - **n2:** a 404 or 410 on resume is said in words; there is no endpoint on later attempts (DW8h).
  - **n3:** "paused" is shown only when no answer came back.
  - **n4:** the suite asserts that the cut failed a PATCH in flight.
  - **n5:** the "Reconsider when" lists are merged into one.

## Blocker

**R2-B1. A persistent server error makes the client retry with no delay, forever: about 100 requests a second from one browser. A finish error re-runs the server's whole finish each time.**
- **Cause.** `onProgress` sets `failures = 0`. tus-js-client calls `onProgress` before any byte is accepted:
  - `_addChunkToRequest` emits `_emitProgress(offset, size)` before it sends each PATCH;
  - `_resumeUpload` emits `_emitProgress(length, length)` when HEAD reads complete.
- **Effect.** So every attempt whose HEAD succeeds resets the back-off, and `later()` always waits `delays[0]` = 0 ms. Rule 1 also says 5xx is tried "until abort", so the loop never ends. The page shows a frozen "N%" or "100%" and never the server's words.
- **Reproduced.** Each run uses default options, a 1.2 MB file and a 6 s window:
  - **H1, `FilesPort.put` always fails (500 at finish):** 526 requests, alternating `HEAD` and the empty `PATCH:1228787` every ~12 ms. Each PATCH re-runs `finish` on the server (reads the whole staged file, runs PF-F4's check, calls `put`). The words stayed "100%".
  - **H2, every PATCH after the first answers 503:** 664 requests (`HEAD`, `PATCH:262144`, …, every ~18 ms). The words stayed "21%".
  - **H3, every PATCH after the first is reset while HEAD works** (a middlebox or proxy that drops large bodies): 734 requests. The words stayed "Upload paused: reconnecting".
- **Why it matters.** Any server fault after creation (storage down, PF-15's store, a bug in a door's `onComplete`) turns every open upload page into a request flood against our own API.
- **Not affected.** A real offline cut is not affected: HEAD fails, there is no progress, and the back-off works. That is why the suite stays green.
- **Fix.**
  - **Back-off:** reset `failures` only when the server's offset has moved past the offset at the start of the attempt (`onChunkComplete`, or the offset in `onProgress` exceeding the attempt's starting offset after a 2xx). Do not reset it on any `onProgress`.
  - **Answered 5xx:** once the delay list is spent on answered 5xx, stop and show the server's words through `refuse(refusalWords(...))`. Keep the upload for `retry()`, as with a 401. Keep "until abort" only for no answer (status 0).
  - **Test:** add one in which finish always fails and a mid-file PATCH always answers 503. Assert a bounded request count in a fixed window, increasing gaps, and, after the list, the server's words on the page.

## Minor
- **r2-n1. A file that can no longer be read loops forever as "Upload paused: reconnecting".**
  - **Cause:** tus-js-client wraps a read failure as a request error with no response, so it looks like status 0. Examples: a moved or revoked file, an Android content URI, a file that changed size ("source is done after N bytes").
  - **Fix:** treat an error whose `causingError` is not a network failure (for example, there is no `originalRequest` response and the source read failed) as final, in plain words.
- **r2-n2. A 409 on a PATCH is now final and shows tus's own "Upload-Offset conflict".**
  - **Reproduced (H4):** the page words were "Upload-Offset conflict", which is not the product's words.
  - **Context:** every attempt starts from HEAD, so this is rare. Round 1 retried it.
  - **Fix:** treat a 409 on a PATCH as "try again" once, through a fresh HEAD, or map tus's bare bodies to words.
- **r2-n3. `retry()` after a successful `done` starts a new attempt.** It sends HEAD and the empty PATCH, and gets the same id back. **Fix:** return `done` when the upload is already done.
- **r2-n4. `confirm()`'s `fetch` has no timeout or stall cut.** A hung confirm leaves the page at "100%". **Fix:** give it an `AbortSignal.timeout(stallMs)`.

## Judged as fine
- **Rule 4:** a 401 keeps the upload and `retry()` resumes it.
- **Stall cut:** it aborts and resumes. A long server-side finish beyond `stallMs` re-joins the same finish through `#finishing` and the confirm PATCH.
- **No double attempt:** `later()`/`now()` clear each other, `addEventListener` de-duplicates `now`, and `abort` clears both.
- **The new tests fail on the round-1 code:** DW8e resolved `""`, DW8i never settled, and DW8h restarted with a POST.
- **Gate entry 23** meets P-587 (3), with the decision left to the Lead.

**Verdict: Block.** Fix before Approve: R2-B1, with its test. The Minors are the builder's call.

---

# Round 3

**Reviewed head:** `61f5503630d2c935d9a033c225c3104c2b56984f`. Only `git diff 2261b901e9731e989dc5c2fb0837797ce827f7d7..61f5503630d2c935d9a033c225c3104c2b56984f` was reviewed: `resumable-upload.ts` and the suite (+3 tests). The scope is the Lead's round-3 allowance. **Verdict: Block.**

**How I checked it.**
- **The suite:** `tests/check_pff2_resume_browser.ts` passed 27, failed 0.
- **Probes:** I ran a probe harness built from the suite's own set-up, in the ignored `studio/var/`, deleted afterwards. For a real server error after the body, it replaced `UploadRail.store.write` with one that reads the PATCH body to the end and then throws, so the rail answers 500. Its results are quoted below.
- **Ports:** the suite and my probe used `listen(0)`, a random local port. Nothing used :4400.

## R2-B1: fixed for errors at finish, still open for a server error after a PATCH's body was sent

- **Fixed for finish errors (probe R3).** `FilesPort.put` always fails, default delays, a 25 s window. Requests ran at 0.25, 1.3, 4.3, 9.3 and 19.4 s, 16 in all. The page then showed "The upload could not be finished. Try again in a moment; what you sent so far is kept." DW8k proves the same and that `retry()` then completes.
- **Still open: a real mid-file 5xx.**
  - **Cause.** `onProgress` resets `failures` when `sent > base`. But `sent` counts bytes the browser has handed to the network (XHR upload progress), not bytes the server accepted. So any PATCH whose body goes out before the server answers 5xx resets the delays, and the loop has no delay again.
  - **Examples:** a disk-full or staging write error answered 500 by the rail's `#words`; a load balancer's 502 or 504 after the upload.
- **Reproduced.**
  - **R1:** every PATCH after the first is read to the end, then answered 500; default delays; an 8 s window. **939 requests**: `HEAD` and `PATCH:262144` about every 10 ms. Each one re-sends a 256 KB chunk, so about 120 MB went in 8 s from one tab. The words stayed "21%" and never showed the server's words.
  - **R2:** delays [0, 150, 300], a 4 s window. **540 requests**, the same pattern.
- **Why DW8k misses it.** Its 503 case uses `route.fulfill`, which answers before the browser sends the body. No upload progress fires, so it cannot see this. It is the same scenario as round 2's H2, now with a real server answer.
- **Fix (one line).**
  - **The change:** reset `failures` only on the server's own acceptance, that is, in tus-js-client's `onChunkComplete(chunkSize, bytesAccepted)`, which runs only after a 2xx PATCH answer. Drop the reset from `onProgress`. The offset in a HEAD answer above the previous attempt's offset may also count.
  - **The test:** replace `rail.store.write` with one that reads the body to the end and then throws (a real 500 after the body). Assert at most N requests, a growing gap between attempts, and the server's words at the end. It fails on this head.

## The rest of round 3
- **r2-n2, fixed.** tus's plain-text 409 is tried again through a fresh HEAD; our problem+json 409 stays final (DW8e).
- **r2-n3, fixed.** `retry()` returns `latest` when the upload is running, stopped or done.
- **r2-n4, fixed.** The confirm `fetch` has a stall timeout, and `abort()` cancels it.
- **The 410 with no body** now gets the expiry words. Right: a HEAD answer has no body.
- **r2-n1, still open. Minor, not blocking.**
  - **Why the fix does not reach it:** the new `!e.originalRequest` branch does not catch a browser read failure. tus-js-client's browser `FileSource.slice` only slices the `Blob`, and the bytes are read when the XHR sends it. So a moved or revoked file still fails as a network error with a request (status 0) and loops as "Upload paused: reconnecting".
  - **Fix:** check the read itself (for example, `await file.slice(offset, offset + 1).arrayBuffer()` after a status-0 failure). If it throws, say "The file could not be read. Choose it again."
- **New Minor r3-n1: `AbortSignal.any` needs Safari 17.4 or later (March 2024).**
  - **Failure scenario:** on an older iPhone, `confirm()` throws a TypeError. It is caught as "no answer", so a lost final answer loops forever as "paused".
  - **Fix:** fall back to `AbortSignal.timeout` alone, or to one controller with a `setTimeout`, when `AbortSignal.any` is missing.

**Verdict: Block.** Fix before Approve: R2-B1 for a server error after the body (reset the delays in `onChunkComplete`), with the test above. r2-n1 and r3-n1 are the builder's call.

---

# Round 4 (the last; Lead 13's scope: the onChunkComplete reset, the hand-built abort signal, the changed-or-deleted-file Minor)

**Reviewed head:** `24a72150ec7bd312c222e7c64408bca9472d6bc6`. Only `git diff 864009b3314a653f45b971a049010e31469bba60..24a72150ec7bd312c222e7c64408bca9472d6bc6` was reviewed: the failing-first tests in `52261c51` and the fixes in `resumable-upload.ts`. **Verdict: Approve.**

**How I checked it.**
- **The suite:** `tests/check_pff2_resume_browser.ts` passed 31, failed 0.
- **Probes:** I re-ran my round-3 probe unchanged against this head, in the ignored `studio/var/`, deleted afterwards. In it, the rail's staging write reads the whole body and then throws.
- **Ports:** the suite and my probe used `listen(0)`, a random local port. Nothing used :4400.

## The three items
- **R2-B1, fixed.** `failures` resets only in `onChunkComplete`, which tus-js-client calls only after a 2xx PATCH answer.
  - **R1 (default delays, 8 s):** 939 requests at 61f55036; now **9**. The PATCHes went at 0.3, 1.3 and 4.4 s, following the delay list.
  - **R2 (delays [0, 150, 300]):** 540 requests at 61f55036; now **9**. The page ends in the server's words ("The upload could not be finished. Try again in a moment; what you sent so far is kept.").
  - **R3 (finish always fails):** unchanged and correct, 16 requests, then words.
  - **DW8l:** uses a real 500 after the body (not `route.fulfill`). It allows 2-6 PATCHes and at least 450 ms of back-off, then words. `retry()` then resumes from the offset with no new POST. This is the test round 3 asked for.
- **r3-n1, fixed.** The confirm uses one `AbortController` and a `setTimeout`. Only a `TypeError` or an `AbortError` counts as "no answer"; any other throw is refused in words.
  - **DW8m:** deletes `AbortSignal.any` before the page loads and loses the last answer. The upload still ends done with the stored file's id.
  - **`abort()`** still cancels a confirm in flight.
- **r2-n1, fixed.** After a no-answer failure, the client reads `file.slice(0, 1).arrayBuffer()` before retrying. Chromium rejects reads of a picked file that changed on disk. **DW8n** rewrites the picked file at 25 % and gets "The file could not be read. Choose it again." within 12 requests, with nothing stored.
- **Each new test fails without its fix:** DW8l would hit the tight loop (the old reset counted bytes sent), DW8m the `AbortSignal.any` TypeError, and DW8n the endless "paused" retry. This matches what the commit message records for 61f55036.

## Minor (follow-ups, not blocking)
- **r4-n1. Retries with no answer and server errors share one `failures` count.** A long offline cut with no chunk accepted pushes `failures` past the list. Then the first answered 5xx after reconnecting, for example one 503 during a deploy, refuses at once, without the delay list. The upload is kept for `retry()`, so nothing is lost. **Fix:** count answered errors separately from no-answer retries.
- **r4-n2. A leftover comment.** `let confirming …` still carries round 3's "the offset this attempt started from" comment. **Fix:** drop it.
- **From earlier rounds, already recorded as follow-ups in the PR:** while a chunk is in flight, the percent counts bytes sent, not bytes the server kept (in R1 the page said "42%" when the server held 21 %).

**Verdict: Approve.** There is no open Blocker or Major at `24a72150ec7bd312c222e7c64408bca9472d6bc6`.

---

# Round 5 (diff-only, 73a7f219 onward)

**Reviewed head:** `b3ef75bb06705e13cb2ad06b3809ace6a83398b7`. The Lead allowed a diff-only read of `73a7f219` onward (P-277). What I read: `git show 73a7f219`, which changes `tryAgain` in `web/src/lib/resumable-upload.ts` and adds one DW8e assertion to `tests/check_pff2_resume_browser.ts`. I did not re-review the rest of the PR.

**The merges change none of the PR's files.** `git diff 73a7f219 HEAD -- $(git diff --name-only origin/main...HEAD)` is empty (0 lines over the PR's 8 files). So the merges `172bf2de1` and `b3ef75bb0` touch nothing in this PR.

**How I checked it.**
- **The suite at this head:** passed 32, failed 0. `tus-js-client` 4.3.1 was declared but not installed in this copy's ignored `node_modules`. I added it there; no tracked file changed.
- **Probes:** three scratch probes (R5-A, R5-B, R5-C) went into copies of the suite in the session scratchpad, never into the repository. I ran them twice:
  - **At this head:** passed 35, failed 0.
  - **With the client from before `73a7f219` (`73a7f219^`):** passed 33, failed 2.
- **Ports:** everything used `listen(0)`. Nothing used :4400. I dropped the one scratch database that a first failed run left behind.

## The four checks
1. **The server's real body matches after trimming.**
   - `@tus/utils` 0.7.3 (`dist/constants.js`) defines `INVALID_OFFSET` as `{ status_code: 409, body: 'Upload-Offset conflict\n' }`. `@tus/server` 2.4.7's `PatchHandler` throws it when `upload.offset !== offset`.
   - The rail's `onResponseError` (`#words`) returns `undefined` for any error that carries `status_code` and `body`, so tus's own body is sent unchanged.
   - Probe R5-A recorded the body the browser received from the real rail: exactly `"Upload-Offset conflict\n"`. Trimmed, it equals the literal in `tryAgain`.
2. **The body reaches `tryAgain` on both paths.**
   - **tus-js-client (`onError`):** a non-2xx PATCH goes to `_emitHttpError(req, res, …)`, so `DetailedError.originalResponse` is set. The browser `XHRHttpStack.getBody()` returns `xhr.responseText`, and no `responseType` is set, so the text is there. `onError` passes `res.getBody?.()` to `lost`, and `lost` passes `res?.body` to `tryAgain`.
   - **`confirm()`:** passes `r.text()` as `body` to `lost`.
   - The probes prove both paths. R5-A covers `onError` with a real rail 409. R5-B covers `confirm()` with a stubbed 409 carrying tus's body.
3. **A genuine offset conflict is still tried again, but no test in the PR proves it.**
   - **R5-A (onError path).** It resends the second chunk's PATCH to the real rail with a stale `Upload-Offset`, and the rail answers its own 409. Requests: `POST, PATCH:0, PATCH:262144 (409), HEAD, PATCH:262144, …, PATCH:1048576`. The upload ends done, with the original sha256.
   - **R5-B (confirm path).** The last PATCH's answer loses `Upload-File-Id`. The empty PATCH at the end then gets `409 text/plain "Upload-Offset conflict\n"` once. Requests: `… PATCH:1228787 (409), HEAD, PATCH:1228787`. The upload ends done with the stored file's id.
   - The one mention of "Upload-Offset conflict" in the suite is a comment. See r5-m1 below for the severity I give this gap.
4. **Narrowing the retry causes no regression I would count. Only the behaviour changed.**
   - **R5-C:** a proxy-style `409 text/plain "Conflict"` mid-upload now ends at its first answer. There is no HEAD, and the page says "Conflict". `retry()` then resumes the same upload and finishes it.
   - **With the old client,** R5-C failed my "final at first answer" check: it retried the 409 silently and completed.
   - **Why I accept the change:**
     - It matches rule 3: "A refusal (4xx) is final".
     - The upload address is kept.
     - 409 is an answer about the application, not something a proxy normally sends.
     - The rail's own plain-text 409s ("This file is already stored.", a plan limit) are now final, which is the point of the fix.
   - **The new DW8e assertion has teeth.** Against the old client it fails, with `HEAD, PATCH:1228787, HEAD, PATCH:1228787` after the refused finish. That matches the commit message.

## Blocker
None.

## Major
None.

## Minor
- **r5-m1. No test pins the one 409 that is still retried.**
  - **The risk:** the retry depends on an exact string from a transitive dependency (`@tus/utils` `^0.7.3`, through `@tus/server` 2.4.7). If tus ever changes that text, genuine offset conflicts quietly become final refusals and CI stays green. Until `retry()` is pressed, the page would show the tus jargon "Upload-Offset conflict".
  - **Why it is Minor, not Major:**
    - This head behaves correctly (R5-A and R5-B).
    - The failure mode is safe: the upload is kept, `retry()` resumes from HEAD, and nothing is stored wrongly.
    - The case is rare: every attempt starts with HEAD, so a conflict needs a stale offset, for example after a stall cut while the server is still writing.
  - **Fix:** add R5-A as a named DW8e pass test. It bends one PATCH's `Upload-Offset` through `route.continue`, the real rail answers 409, and the test expects HEAD, then done with the original sha256.

## nit
- **r5-n1. A stale test name.** The existing DW8e test name still says "a refused finish (409 problem+json)". The answer is actually text/plain: tus's `write` sends a string body, and `refusalWords` takes the `text/plain` branch. The new comment right below it says so correctly. **Fix:** rename it to "(409 plain text)".
- **Outside this diff, not counted:** a genuine conflict that outlasts the delay list is refused with the raw words "Upload-Offset conflict". The pre-fix client did the same.

Verdict: Approve b3ef75bb06705e13cb2ad06b3809ace6a83398b7

# Round 6 (fresh reviewer, diff-only 817891fc..bf3b85421; "Lead allows round 6: diff-only 817891fc..88b17457", the brief extends it to HEAD)

**0 Important, 1 Nit, 0 Pre-existing.**

Reviewed head `bf3b85421f10534646eb495e11a3a9cc1b6fb1a8`. `817891fc` is records only on top of round 5's `b3ef75bb` (this file, +59 lines), so it is the right base. I read only the diff since then (P-277, review round 2 is diff only), as three parts.

## The three parts

1. **88b174576, two type fixes in the suite.**
   - `tests/check_pff2_resume_browser.ts:91`: `new Set<string>(...)`.
   - `:336`: the `init` callback now awaits `ctx.addInitScript(...)` and returns nothing.
   - Neither changes behaviour. Awaiting the script is, if anything, stricter: it is in place before the page opens.
2. **647976373, the merge of origin/main (merge base for the PR now `d200c96cf`).**
   - **The PR's own files.** Of the PR's own files, only `studio/package.json` and `package-lock.json` changed since 817891fc. `resumable-upload.ts`, `MODULE.rows/PF-F2.md` and the gate page are byte-identical. The suite differs only by commit 1 and commit 3. `git diff d200c96cf HEAD --stat` lists the same 8 PR files as before, and nothing from main.
   - **package.json.** Main's file plus one line, `"tus-js-client": "4.3.1"` (`git diff d200c96cf 647976373 -- studio/package.json`).
   - **The lockfile.** I diffed `packages` with python, `d200c96cf` against HEAD:
     - **Added: exactly 16 packages, removed: none.** Each new entry is identical (version, resolved, integrity) to the one in the PR's earlier lock at 817891fc.
     - **Changed: only the root entry and four flags.** The root entry gains `tus-js-client: 4.3.1`. `graceful-fs`, `proper-lockfile`, `proper-lockfile/node_modules/signal-exit` and `retry` lose `devOptional` and nothing else.
     - No other top-level key differs. The claim holds.
   - **Versions against gate entry 23.** They equal it: tus-js-client 4.3.1, js-base64 3.9.6, url-parse 1.5.10, querystringify 2.2.0, requires-port 1.0.0, is-stream 2.0.1, combine-errors 3.0.4, custom-error-instance 2.1.1, lodash.uniqby 4.5.0 and its six `lodash._*` helpers. The 16th, `buffer-from` 1.1.2, is new only because main has dropped it since the gate was written. See r6-n1.
3. **bf3b85421, DW8e and DW8m reach the confirm again.**
   - **The root cause is real (`api/src/platform/files/uploads/rail.ts:81-85`).** Since part 1b, a HEAD at offset = size runs `finish` and sets `Upload-File-Id`. tus-js-client's resume then succeeds on the HEAD answer, so `onSuccess` found an id and `confirm()` (`resumable-upload.ts:118`) was never called. So this commit fixes the root cause, not a symptom: the two tests now take the path they are named for.
   - **The assertion proves rule 3 (done only with the stored file's id).** The cut PATCH always carries `Upload-Offset` < size: it is cut when `off + 256 KiB >= size`, so `off` is the last chunk's start. tus-js-client sends no PATCH after a HEAD that reports offset = size. So `PATCH:${small.length}` in `reqs` can only be the client's empty PATCH at the end. Together with `!!result`, `rowOf(result) === smallSha` and one row, this shows the confirm ran and its answer gave the stored id.
   - **Re-run on bf3b85421.**
     - Unchanged: 32/32, exit 0, 85 s.
     - **Mutation M2** (`if (id) finish(id); else void confirm();` → `finish(id ?? "");`): exit 1, and both DW8e (`:195`) and DW8m (`:337`) fail.
     - I restored the file with `git checkout`, and `git status` is clean.
   - **Stripping the header is a fair model.** `Upload-File-Id` on a HEAD answer is the rail's own extension, not tus: a standard tus server names no file on HEAD. The same holds for a proxy or CDN that drops headers it does not know, or for an older rail during a rolling deploy. Only the HEAD answer is changed. The real rail still answers the confirm PATCH, and the stored row and sha256 are real.
   - **Nothing else in the suite became vacuous for the same reason.** Only DW8e (`:195`) and DW8m (`:337`) name the confirm. The other paths that now go through the HEAD finish claim nothing about the confirm:
     - DW8e "finish fails once" (`:201`): the retried HEAD now runs the finish and names the file. The test claims only "tried again, done with the stored id, one file", which still holds.
     - DW8k "finish always fails" (`:285`): the HEAD's 500 feeds the same retry loop. The test claims retries, words and the kept upload.
     - DW8e "refused finish" (`:207`, `:211`): refused at the PATCH, before any HEAD.
     - DW8i, abort while paused (`:268`): it never reaches the confirm, and claims nothing about it.

## Important
None.

## Nit
- **r6-n1. Gate entry 23's lockfile count is stale after the merge.**
  - **Where:** `product/design/tech-gate-files-tus-2026-11-23.md:42`. Bug class: record accuracy, P-587 (gold-class only; licence, upkeep, maintainers recorded).
  - **What is wrong:** the page says "15 packages new (130 lines added)". Against today's main the lock adds 16 packages, and the lockfile diff is +140/-7 lines. The 16th is `buffer-from` 1.1.2: main has removed it since 23 Nov, and tus-js-client's Node entry brings it back.
  - **What the page already says:** line 45 names `buffer-from` as reached only by the Node entry, which the web app never loads.
  - **What is missing:** the page records no licence for it (MIT in the lockfile).
  - **Severity: Nit, not blocking.** The version is the gated tree's own, there is no runtime effect in the browser, and the Lead reads the lockfile before the label (P-423).
  - **Fix:** in line 42, say "16 packages new (since the merge of main on 30 Nov; `buffer-from` 1.1.2, MIT, Node entry only)", with the line count re-measured.

## Judged as fine
- **Round 5's r5-m1 and r5-n1** (the one 409 still retried has no test; a stale test name) are outside this diff and stay as round 5 left them. I raise nothing new on them.
- **The confirm's own failure branches** (a 5xx, no answer, or a 4xx on the empty PATCH) were not touched by this diff. I raise nothing on them here.

Verdict: Approve bf3b85421f10534646eb495e11a3a9cc1b6fb1a8
