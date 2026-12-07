# Review: QA-893 (R1.66 virus scan, CS-D5 document preview), round 1

Commit `d25795711074596be53fdfe103d67c9869ca53b9` vs `origin/main` (branch `claude/charming-meitner-b94ifh`). Reviewer did not build it.
Rules: root `REVIEW.md` (wins on severity and rounds); `.claude/skills/screen-review` scoped to the fix; journey score in
`journey-test-reviewer-2026-12-06.md` beside this file: **9/10, pass**.

**0 Important, 2 Nit, 2 Pre-existing**

Not risky under REVIEW.md §5: no money, permissions, schema, migration, CI or merge rules.
**Fix type: root cause.** The web side now matches the gate's answer by its Problem Details `type`, not by the
words shown to a person. The 409 that means "file changed on disk" (review M1) still shows "could not open".

## What was checked
* **Diff vs claim.** `document-preview.tsx:31-32,50` matches `type === .../file-still-checking`, or else the title
  "Still being checked". Any other 409 is still BROKEN (line 51). `api.ts:36` adds the optional `type` field. This only
  widens a type and changes no behaviour.
* **Does the filter carry `type` on this route? Yes.** `POST /runtime/documents/:id/preview-link` →
  `DocumentPreviews.link` → `x.bytes()` → `bytesOf` → `readCaseFile` → gated `FilesPort.get`. That path throws
  `FileStillChecking`, which carries `type` (`gate.ts:38`). `documents/store.ts:81` re-throws only `CaseFileUnreadable`.
  `ProblemErrors` (`api/src/main.ts:206`) sends `body` as `extra`, so `type: extra.type` (line 185) keeps the gate's
  type. The M1 409 (`store.ts:83`, `fail(CHANGED_WORDS, 409)`) has no `detail` in its body. It goes through line 208:
  title "Conflict", type `.../409`, so it never matches.
* **The 410 branch matches with no condition. That is fine on this route.** Its only 410 source is
  `FileRemovedUnsafe` (`gate.ts:42`). The other `HttpStatus.GONE` throws (change-sets, checklist, form-additions,
  sources, studio) cannot be reached from `preview-link`. This line is not part of the diff.
* **Do other web callers have the same bug? No** (scope note only). `git grep` over `web/src` for "Checking for
  viruses", "Still being checked" and "Removed — infected" finds only `document-preview.tsx`. `checklist.tsx:222`
  reads the scan state from the API's field, not from a refusal. Other screens that read gated bytes show the gate's
  `detail` as a generic refusal, which is correct wording.
* **Would the test fail without the fix? Yes.** `check_csd5_preview_browser.ts:173-176` now injects the gate's real
  body. That body has no `message`, so main's exact-message match falls through to BROKEN, and the "Checking for
  viruses…" assertion fails. j_66 W1 is the end-to-end fail test: the builder ran it 15/16 on main and 16/16 with the
  fix. M1 is still covered by the real changed-on-disk 409 (`check_csd5_preview_browser.ts:200-204`).
* **My own run:** `isolated.sh rev893 4447` (never :4400; TTL 30; stopped after), live AI off, US$0:
  **j_66 16/16**. W1 output: `pv1.said "Checking for viruses…This file is still being checked. Try again in a
  minute.Try again"`, `tryAgain:1`. Underneath: 409 "Still being checked". W3: 410, with no Try again. Screenshot
  `screens/R1.66/screenshots/w1-checking.png` (git-ignored) shows the info notice with Try again and the file's facts.
  Caveat: this checkout had uncommitted edits to `api.ts` and `document-preview.tsx` that undo the `type` field and
  cast `e.problem` instead. The behaviour is the same, but the copy's web bundle was built from that working tree,
  not from the commit byte for byte. I read the commit itself via `git show d257957110:`.

## Findings
1. **Nit: the title fallback depends on display words** (bug class: matching on display words).
   `web/src/runtime/document-preview.tsx:28-32`. The comment says the title is used "for an answer without [a type]".
   On this route no such answer exists: every gate refusal passes through `ProblemErrors`, which keeps the gate's
   `type` (main.ts:185,206). The only typeless form of these words is `S3FileLinks.open` (`s3-files.ts:263`), and the
   preview never calls it. A false positive is not possible today, because no other 409 has that title, so this is
   safe to leave. The cleaner fix is to match on `type` only. If the fallback stays, make the comment name its
   one purpose: tolerating a reworded or typeless answer.
2. **Nit: a stale test header** (bug class: stale comment). `tests/check_csd5_preview_browser.ts:5-7` still says
   "Case files have no scan state until PF-F3 (R1.66, virus scan), so main's API never answers 409/410 yet". That
   has been false since CS-D1 part 1 (QA-819), and the new comment at line 172 now contradicts it. Fix: reword it as
   "injected so the race is certain", or similar.
3. **Pre-existing: the preview-link answer still reports `scan: "NOT_SCANNED"` and has a stale header**
   (bug class: stale state field). `api/src/case-documents-preview.ts:7-9,19-20,37`. A link is issued only after the
   gate passed the bytes (CLEAN, or a file with no row), yet the answer says NOT_SCANNED, and the header says case
   files have no scan state. The panel never shows this field as "clean", so no one sees it. It needs a later row:
   answer the gate's state, or drop the field.
4. **Pre-existing: S3 links' 409/410 have no `type`** (bug class: inconsistent problem shape).
   `api/src/platform/files/s3-files.ts:262-263` returns `{ status, ...STILL_CHECKING }` without the gate's `type`.
   Any web caller that one day matches these answers by type, as this fix does, would miss them. For a later row:
   add the type to the shared words, or share one constant.

## Screen-review items (scoped to the fix)
Concept fit: CS-D5 BR-1 fail (AG-9-55's staff words "Checking for viruses…" with Try again, and "Removed — infected
file" with no Try again) is now met on the live gate, not only on injected words. Words: exactly as `words.ts:14`
gives them to staff. The client is never shown this panel. Server authorisation, data, migrations and concurrency:
none of them is touched. D1–D20 and BIC-01–BIC-20: N/A for a two-line fix to a single condition. The screen's last
full review stands. Graph: not re-run, since no page, route or capability claim changed.

## Questions (left-out work, P-582)
* QA-893's row in `qa/BUGS.md:362` stays Open in this diff. qa closes it after the merge walk.
* Findings 3 and 4 need a row each, if the tech lead wants them.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); timings under JOURNEY_STRICT.

Verdict: Approve d25795711074596be53fdfe103d67c9869ca53b9

## Round 2 (diff only, P-277)

Diff `d25795711074596be53fdfe103d67c9869ca53b9..34c38351e26591f798740e00301ddded3c079b6b` under `prototype/` (3 files, +9/−8).
No Important was open after round 1. Not risky under REVIEW.md §5. **Fix type: root cause** (same as round 1).

**0 Important, 0 Nit, 0 Pre-existing**

* **`web/src/lib/api.ts` reverted (b54911671).** `git diff origin/main..34c38351e -- web/src/lib/api.ts` is empty, so this
  branch no longer touches the file that open #5518 also edits. At runtime `api()` still passes the whole problem body
  as `problem` (`api.ts:46`), so `type` still reaches the client. Only the declared type is narrower.
* **`document-preview.tsx:28-32`: Nit 1 taken.** `stillChecking` now matches only on
  `(e.problem as { type?: string }).type === STILL_CHECKING_TYPE`. The title fallback that read display words is gone.
  The local cast only widens a type, which is safe. The new comment is accurate: `main.ts:185,206` keeps `extra.type`
  for a body with `detail`, and the M1 409 goes through line 208 with type `.../409` and title "Conflict", so it does
  not match. `ApiError` is still imported and used (lines 16, 49). `npx tsc --noEmit -p web/tsconfig.json` passes on a
  clean checkout of 34c38351e (rc 0).
* **`tests/check_csd5_preview_browser.ts:5-8`: Nit 2 taken.** The header now says the gate answers 409/410 on this route.
  It says the gate's own two answers are injected only to make the mid-scan race certain, and that j_66 W1 walks the
  real one. This matches the comment at line 172 and the injected body.
* Round 1's Pre-existing findings 3 and 4 are unchanged and out of this diff. Their questions still stand.
* Journeys were not re-run on this round, as asked. The builder runs j_66 on this head. The round 1 journey score
  (9/10, pass) stands: the behaviour is unchanged on this route, because every gate answer here carries `type`.

Verdict: Approve 34c38351e26591f798740e00301ddded3c079b6b
