# Review, round 1: bulk Minor lane A (api), branch `claude/screens-bulk-minor-api-1797422246`

Head reviewed: 7a14ac69d75bc59257308feab2a9fae35db82bf9 (base origin/main 5f7ee82fbd). Reviewer: a fresh Claude context; no
earlier round on this PR. Read: `git diff 5f7ee82fbd..7a14ac69d7` (9 fix commits and the PR body), the nine BUGS.md rows,
REVIEW.md and the 18 judgement rules. Ran on the isolated copy :4481 (xr_studio_bma, PLATFORM_IDENTITY=local), never :4400.

**1 Important, 3 Nit, 1 Pre-existing**

Risky PR (REVIEW.md §5): yes. It touches sign-in (`sign-in.ts`), permissions (`main.ts` releases) and money
(`client-money/reports/exports.ts`). Every Important must be fixed, or resolved with a one-line reason, before Approve.

## What I ran
* `check_bulk_minor_api_a.ts 4481 xr_studio_bma`: **16/16 PASS**.
* `check_pf4bs_sign_in.ts` (its own scratch database): **107 passed, 0 failed**, QA-840 (2 lines) and QA-832 included.
* The existing QA-617 check's stand-in, run against this head in a scratch script (deleted afterwards): `saveEnabled`
  throws `TypeError: tx.msgConsentWording.aggregate is not a function` (status undefined) instead of 422
  NO_CONSENT_WORDING. See Important 1.

## Each fix: does it fix the row as written, can it break a caller, is its check real?
| Row | Fixes the row? | Breaks a caller? | Check fails without the fix? |
|---|---|---|---|
| QA-541 | Yes. `readablePhone` (`retainers/service.ts:825`). Both callers load the person with `include: { subjectPerson: true }` / `person: true`, so `phoneReadable` really arrives (schema `front-office-sales.prisma:176`). | No. | Yes. Stand-in `mergeValues` with `phoneReadable: false` gives `"12"` on main. |
| QA-618 | Yes. On main it answered 422. Now 200, with one Sample wording linked. | **Yes: `check_fo4w_web_form_settings_browser.ts:157` (QA-617) now fails.** Important 1. | Yes (422 on main). |
| QA-759 | Yes, in both refusal paths. zod 4.6.7's `max` counts code points (checked: `z.string().max(1)` accepts one emoji), so the outer bound agrees. | No API caller. The web textarea has no `maxLength` on the body. | Yes. 3 lines fail on main (the `.length` checks). |
| QA-832 | Yes. Same code `ATTEMPT_EXPIRED`, so the page restarts as before. Only `check_pf4bs_sign_in.ts` reads these words. | No. | Yes. |
| QA-840 | Yes. `/\s+/g` is stripped before `/^\d{6}$/`, and `CodeInput` keeps `max(20)`. | No. | Yes (CODE_REFUSED on main). |
| QA-869 | Yes. Read, compare and write happen in one transaction under `pg_advisory_xact_lock`. `writeSetting` runs on the given tx (`settings.ts:198`). | No. Firm wall: the key is per firm and per setting. | Yes. 6 at once, 5 rounds. The PR body names a mutation, but its result is not written (Important 1). |
| QA-914 | Yes. The created line is skipped when one exists, under the export's lock. | No. `audit_event` has no RLS, so the read sees the line. Audit rules: still written through `audit.record`. | Yes. On main the stand-in records 2 lines. The lock itself is not exercised (stand-in `$executeRaw`). |
| QA-603 | Yes. The From name is read back from the stored file, hash-checked as `storedRecipients` does, with `firmScope` and `withFirm`. | No. `MESSAGE_PORT` is in the same feature module (`features/platform-messages.ts:52`), so `@Optional` resolves. | Yes. On main it shows the renamed firm. |
| QA-188 | **Half.** The row's Expected has two parts: 403 for a client on `/api/releases`, and `/api/activity` limited to case events for case staff. Only the first is done (see Questions). | No. No client page calls `/releases` (`web/src/pages/history.tsx` is the studio's). `check_forms_qa53.ts` 228/382/383 keep officer and author at 200, and unknown and nobody at 401. | Yes (Client A 200 on main). |

## Findings

### Important
1. **Important: an existing suite now fails, and the PR claims its suites passed without showing results.**
   `api/src/front-office/sales/web-form-settings.ts:147` (QA-618) now calls `ensureBookingWording` inside `saveEnabled`.
   The registered suite `tests/check_fo4w_web_form_settings_browser.ts:139-157` ("QA-617 fail: a firm with no consent
   wording at all … 422 NO_CONSENT_WORDING … nothing written") drives `saveEnabled` with a stand-in tx. That tx has only
   `msgConsentWording.findFirst`. On this head the call throws `TypeError: tx.msgConsentWording.aggregate is not a
   function`, so `refused.status` is undefined and the line fails.
   * The PR body's Done-when ("`run-suites.sh --only` on the touched areas' suites exits 0 (below)") and its mutation
     line ("result below") point to a "Checks and results" section that still reads "(filled when the suites finish)".
   * Bug class: caller broken, claim unproved. Symptom-level for the suite; the QA-618 fix itself is root cause.
   * Fix: change the QA-617 stand-in to the case that can still happen, so it no longer pretends a firm has no wording and
     nothing is written. Either `ensureBookingWording` finds nothing and writes nothing (stub `publishWording` and the
     second `findFirst`, then assert 422 and no row write), or its write fails (assert the 422 or the error, and no
     `fo_web_form` write). Then run `run-suites.sh --only` on the touched areas and fill "Checks and results" with its
     output and the QA-869 mutation result.

### Nit (at most 3)
2. **Nit: the phone check lets a number through when the flag is missing.** `retainers/service.ts:822,825`.
   `phoneReadable?: boolean` together with `!== false` means any future caller that loads the person with a narrow
   `select` prints an unreadable number. Bug class: optional flag fails open. Fix: make `phoneReadable: boolean` required
   in `Person`, so the type checker catches such a caller.
3. **Nit: the Messages box now reads up to 50 files one after another, inside one database transaction.**
   `platform/messages/send/messages.ts:220-234`, called from `staff-routes.ts:111` (PAGE = 50). Each file is fetched and
   hashed while a pooled connection stays held, with a 30 s timeout. On S3 this can add a second or more to every
   Messages box load. Bug class: N+1 read under a transaction. Fix: select the hashes first, end the transaction, then
   fetch the files in parallel (`Promise.all`, with a small cap).
4. **Nit: after a retry, the export's audit line can show different row counts from its files.**
   `client-money/reports/exports.ts:162`. A retry builds the CSVs again from a new snapshot and writes `done.json` with
   its own `rows`, but keeps the first run's audit line and that line's `rows`. Bug class: stale record. Fix: none needed
   for this row. If wanted, have the retry reuse the files from the first run, or say in a comment that the line records
   the first run's counts.

### Pre-existing
5. **Pre-existing: a try sent after the attempt has already ended still gets the timeout words.**
   `platform/identity/session/sign-in.ts:271`. When a try arrives after the fifth wrong code has ended the attempt (a
   parallel try, or a second tab), the door answers `expired()` ("That took too long.") because the nonce is now in
   `usedNonces`. This is the same wording problem as QA-832, one step later. Bug class: wrong cause in words. For a later
   row: keep why an attempt ended next to its nonce.

## Questions (left-out work, for the Lead's X-row or register row, P-582)
* **QA-188's second half is neither fixed nor named.** The row expects "`/api/activity` shows case staff case events
  only". `studio.ts:1287` still gives firm staff the configuration lines. Its comment (C6.11 review Major 1, QA-225)
  says this is by design, so the row's Expected and the later design may conflict. The PR body should say QA-188 is
  fixed only in part, so qa's retest does not read the half as a regression. Whether the activity half stands is for
  the tech lead to decide.
* The front-office card row `front-office/MODULE.rows/QA-617.md` still says `saveEnabled` only reads msgConsentWording.
  Since QA-618 it can also write one (Sample, through `ensureBookingWording`). Update the row, or add a
  `Card unchanged: <reason>` line to the PR body.

## Judgement rules (REVIEW.md §9)
Rule 12: every file in the diff belongs to one of the nine rows or the PR body. Rule 80: no new account, key or paid
plan. Rule 105d: no change needed. No other rule touched.

## Journey score
Not applicable. No screen changed (API only), so there is no journey for a person to walk and no score out of 10 is
given. In its place I checked the data underneath (journey-test §4) through the suites above: the records exist once,
roles are enforced on the server for QA-188, and there is one audit line each for QA-869 and QA-914.

**Verdict: Changes.** Fix Important 1 (the QA-617 stand-in check, and the suite and mutation results written into the
PR body). Then ask for round 2 on the diff.

Reviewer: Changes 7a14ac69d75bc59257308feab2a9fae35db82bf9
