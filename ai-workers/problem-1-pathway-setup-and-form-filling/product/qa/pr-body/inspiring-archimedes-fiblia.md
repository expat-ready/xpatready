**Row:** STRAY-REPLAY (`product/BACKLOG.md`; item R1.80; QA-1340 to QA-1349). qa only: one new check, its evidence, this text. No app code.

**What.** The 659-address sweep of `product/qa/reports/2026-12-16-explore-stray-addresses.md` (#7382) is now a check that can be run again: `prototype/studio/tests/qa/check_stray_addresses_1216.cjs`. It types each of the sweep's 659 addresses straight in as a fresh page load, three ways (signed out with nothing stored; the demo picker's Case officer; the Sample firm's Owner through the firm's own sign-in card), and prints every failing address under its cause, QA-1340 to QA-1349, with a total. A fault that has no row yet (an error page, a blank page, the simulated-person frame for a signed-out visitor outside Cases and Content) is printed as NEW and fails the check, so it cannot come back unseen. Each cause's rule is the row's own "Expected", read from the screen; the header of the file lists the ten rules. An address that fails is opened a second time, slowly, before it counts.

## Done when
* **The check runs on an isolated copy and prints the failing addresses by cause with a total.** Run on main `1b80e0bc71`, isolated golden copy `qa_strayreplay` on :4471 (never :4400), 16 Dec 11:21 to 11:38 UTC, from `prototype/studio/`:

  ```
  zsh tools/isolated.sh qa_strayreplay 4471 start --ttl 180 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local
  bash tools/demo-golden.sh 4471        → PASS  golden demo copy
  STRAY_WORKERS=8 node tests/qa/check_stray_addresses_1216.cjs 4471
  ```

  **Exit code 1** (it fails today, as a check for open rows must). Its summary lines:

  ```
  FAIL  QA-1340 (Major): signed out, /cases and every case address open in the simulated-person frame, with no sign-in — 29 addresses (16 Dec: 29)
  FAIL  QA-1341 (Major): signed out or as the firm's Owner, a Content address opens as the simulated Configuration author — 30 addresses (16 Dec: 30)
  FAIL  QA-1342 (Major): the picker's Case officer is not signed in to the firm: firm pages show the sign-in card — 114 addresses (16 Dec: 114)
  FAIL  QA-1343 (Major): a case address that names no case is not Page not found — 16 addresses (16 Dec: 16)
  FAIL  QA-1344 (Minor): a wrong id under Content is not Page not found — 14 addresses (16 Dec: 14)
  FAIL  QA-1345 (Minor): for a case person, an unknown Content address is not Page not found — 53 addresses (16 Dec: 53)
  FAIL  QA-1346 (Minor): a firm staff detail page treats a wrong id its own way — 7 addresses (16 Dec: 7)
  FAIL  QA-1347 (Minor): /book and the pages of a firm that does not exist are dead ends — 16 addresses (16 Dec: 16)
  FAIL  QA-1348 (Minor): "Open Team" links to /settings/team, which is Page not found — 1 address (16 Dec: 1)
  FAIL  QA-1349 (Minor): /_throw is not Page not found on the copy — 2 addresses (16 Dec: 2)
  TOTAL: 252 of 659 addresses fail, 407 pass; 282 marks from 10 causes (16 Dec: 252 of 659 fail, 282 marks, 10 causes)
  FAIL: 252 failed
  ```

  Every failing address with what each was shown: `product/qa/reports/2026-12-16-explore-stray-addresses-replay/replay-output.txt` (316 lines). Compared address by address with the report's table: the causes of 0 of 659 addresses differ. No NEW fault. The copy was stopped after the run (database and files removed).
* **The docs check named in RULES:** `bash product/tools/check-docs.sh` → "docs OK", exit 0.
* Tries used: 1 of 3 (no step was red; one step was refused, below).

## What a signed-out visitor sees at the Cases address
Isolated copy, main `1b80e0bc71`, a browser with nothing stored, `/cases` typed in: the firm's four cases (numbers, client names, statuses) as the simulated Case officer, with "Acting as … Simulated" and no sign-in asked. The visit stores `xr-actor = user-O`. This is QA-1340 as logged.

The screenshot (`cases-signed-out-1280.png`, 1280 × 800) is **not in this PR**: `.gitignore` line 79 keeps `product/qa/**/*.png` out of git, and the lane did not force it in. It was handed to the founder in the lane's session. What it shows, top to bottom: the Sample-data banner; the header "ExpatReady | Cases" with the tabs Cases · Clients and "Acting as Case officer · Simulated"; the link "Content (as Configuration author) →"; the heading Cases with "Open a case" and the search field; four rows, C-2026-00004 to C-2026-00001, each with its client's name, "Visitor visa", "Open" and the date; and the toast "Now: Case officer (simulated). Opens cases and prepares forms."

## The same address on staging: NOT READ (refused)
One read-only request was tried (GET `https://app.staging.lab.expatready.com/cases`, no sign-in, no data change; 16 Dec 09:24:59 UTC). It never reached staging. The cloud session's network proxy answered, word for word:

```
HTTP/1.1 403 Forbidden (agent proxy: no rule or network setting allows this host)
curl: (56) CONNECT tunnel failed, response 403
```

The session then asked for that one host to be allowed for this request; the answer was, word for word: `Denied by user`. Nothing went around it, and it was not asked again. So what staging returns at `/cases` is **not known from this lane**. (The repository variable STAGING_URL could not be read either: "Access to this GitHub Actions path is not permitted through this proxy." The address above is the one the product documents name.)

## Not done, and why
* **`tests/qa/README.md` has no row for this check.** The lane's Touches line is one new check file; the README row is one line for whoever next edits that page: `check_stray_addresses_1216.cjs` · QA-1340 to QA-1349 (open) · the command above.
* **Recording mode** was off, as in the sweep.

## Questions for the tech lead
1. **Green on which copy?** The row says the check "is green once the STRAY-* rows merge". STRAY-SIGNIN-GATE's recommendation keeps the simulated-person frame on a Local copy ("the Local copy is unchanged"), and this check runs on a Local golden copy (the firm sign-in stand-in and `demo-golden.sh` are refused elsewhere). If that recommendation stands, QA-1340 and QA-1341 (59 addresses) stay red here after the gate merges. Options: the gate lane gives a way to run a golden copy "as staging" and this check takes it; or the check gets a switch that lists those two causes without counting them on a Local copy. qa recommends the first, so one command proves the gate.
2. **QA-1344 to QA-1349 have no STRAY-* row on main** (only CASE-NOTFOUND, SIGNIN-GATE, PICKER-SESSION). The check stays red on those 93 addresses until they are fixed or ruled as intended. Are rows coming, or should the check count only the Major four?
3. **Staging:** who reads `/cases` on staging, since this cloud session may not reach it?

Mutations (by hand, not committed): with the second look removed, `/platform/import/zz-not-real-1` was once read before its "No such import" words arrived and counted under QA-1346 (9 instead of 7); the second look removes that.
