# MINOR-BATCH-S3: review round 1 (reviewer, 13 Dec 2026)

Commit reviewed: 5c04b3e0c806f2c11e0faddfb9802881d401063f (branch claude/fervent-pasteur-nzd8db, base origin/main 9675287ce).
Isolated copy rv3 on :4443 (configured checkpoint, live AI off, US$0, no priced button pressed). Rules followed: root `REVIEW.md` first, then the screen-review skill.

**4 Important, 2 Nit, 3 Pre-existing**

Verdict: **Ship after fixes** (that is, Changes). Journey score 7.5/10 (`journey-test-reviewer-2026-12-13.md`).

## What I ran
* `tests/check_minor_batch_s3.ts 4443 xr_studio_rv3`: **15/15, exit 0** (the builder's 14 plus the checkpoint load).
* My own probes (scratchpad, deleted): add-a-form coverage against a real copy for every "fills" form on a two-person Visitor visa case, 6/6 equal (IMM 0008 43 = 43, IMM 1295 50 = 50, IMM 5707 26 = 26); Start next stage through the API; the dialog at 1440, 1024 and 400 px and by keyboard.
* Mutation: not rerun (builder: 5/12 on main); each line read against its fix (Important 4).
* Left-open rows: reasons hold. Open PRs touch the named files: #6883 (`readiness.tsx`, `questionnaire.tsx`), #6833 (`filing-changes.tsx`), #6885 (`contracts/runtime.ts`, `api/src/runtime.ts`, `questionnaire.tsx`), #6891 (`person-link.ts`); QA-346 also needs the founder's reading of BR-5.

## Findings

1. **Important: QA-372 is not fixed; the count is still untrue (symptom fix).** Bug class: count disagrees with result.
   * Where: `api/src/case-stages.ts:205-206`.
   * What happens: the dialog and the toast say "1 form: IMM 5710; 4 more if the answers call for them: … IMM 5476 …". The new stage's Prepare application then lists **IMM 5476 and IMM 5710**, so 2 forms, with no answer given. This is in the builder's own check output (`listed: ["IMM 5476","IMM 5710"]`) and again in my walk.
   * The row's expected words were "2 forms now".
   * The check hides it: `tests/check_minor_batch_s3.ts:108` accepts any listed form that sits in `forms ∪ may_apply`.
   * Root cause: the preview's `caseView` (`:195`) works on person answers only. The facts the new stage gets on its start (the firm record, for example the representative behind IMM 5476) are missing, so a form that applies at once reads as "may".
   * Fix: work out `applies` with the same inputs the new stage's Prepare uses. Assert `forms` equals the listed set exactly, and `may_apply` equals what is not listed.
2. **Important: the QA-371 fallback leaks into Start next stage and records the client's answer as "entered by the case officer".** Bug class: provenance rewritten by a prefill.
   * Where: `case-stages.ts:179` (`base.key_details = curView.key_details`, which now carries `answerNow`) and `web/src/runtime/stages.tsx:156` (the dialog pre-fills `d.value`).
   * What happens: the UCI input now opens filled with the client's answer, and pressing Start sends it. Proved through the API: answer `person.uci` 11112222, then preview, then start. The ended stage reads `{"value":"11112222","by":"entered by the case officer"}`. On main the field opened empty and nothing was stored.
   * The dialog's own words "Kept on the ending stage's record (pre-filled only from it)" (`stages.tsx:200`) become untrue.
   * Fix: keep the fallback to the stage panel. The preview's `key_details` carry stored values only (or the dialog pre-fills only when `by` is the officer). Add a check line that the ended stage holds no UCI the officer did not type.
3. **Important: the typed deadline is not the deadline the case will show (rule CS-DL1, deadlines shown with weekday, mark and Missed).** Bug class: duplicated rule drifts.
   * Where: `stages.tsx:263-266` and `:289-293`.
   * The arithmetic is the same as `engine/runtime/stages.ts:122` deadlineOf: UTC midnight plus `add_days × 86 400 000`.
   * The checks around it are not the same. Typed values, as read in the dialog at 1440, 1024 and 400 px:
     * 2026-11-01, which is before today, reads "by 1 Nov 2026" with **no Missed**.
     * 2027-05-30 reads "by 30 May 2027" with **no "Sun" and no "(weekend)"** mark. The started stage would read "Sun 30 May 2027 (weekend)" through `showDeadline`.
     * 1800-01-01 reads "by 1 Jan 1800" as a real deadline. The server refuses that date on start (`inRange`, `isDate`).
   * Fix: one rule in one place. Either let `GET …/stages/next` take the typed key details and return `showDeadline(deadlineOf(...))`, or have the dialog reuse `isDate`/`inRange` and show the weekday, mark and Missed the same way.
   * Add check lines for a past date, a weekend date and an out-of-range date.
4. **Important: QA-347's page change is not proved.** Bug class: test proves nothing.
   * The two QA-347 lines call the pure `review-check-words.ts` only.
   * Deleting the wiring at `web/src/runtime/representative-review.tsx:178` (the "Ticked, but …" line) or `:184` (`roundsWords`) leaves the check 15/15. "Done when" claims every finding line fails without its fix.
   * Fix: one browser or API line on a real review round. Tick "All required documents verified" with fewer verified, then read `[data-check-contradicts]` and `[data-history]`.
5. **Nit: the add-a-form panel still hides the by-hand part (QA-354).** Bug class: totals do not add up.
   * Where: `web/src/runtime/add-form.tsx:135`.
   * "fills" now equals the copy, so the row's first expected outcome is met. But for IMM 1295 the panel shows 50 fill and Not on file (86), out of 168. The 25 `by_hand` boxes the API now returns are not shown, and the sentence "a form field with no confirmed fact … stays blank and is listed" implies that everything else is listed.
   * Fix: name the by-hand count ("25 by hand").
6. **Nit: the QA-370 line cannot catch an arithmetic slip.** Bug class: test proves nothing.
   * `check_minor_batch_s3.ts:91` runs on the sample route, where `add_days` is 0, so a wrong sign or unit would still pass.
   * Fix: assert `typedDeadline` with `add_days: -30` beside it.
7. **Pre-existing: the case page's CLS is 0.183 at 400 px on first load.** `JOURNEY_STRICT=1` fails there. The page was not changed by this diff.
8. **Pre-existing: focus is lost after Escape.** Closing Start next stage with Escape left focus on the page body, not on the Start next stage button (`stages.tsx` `onOpenChange`, not in the diff).
9. **Pre-existing: two 403 console errors on the case page.** They appear on every case page load as the case officer (`Failed to load resource … 403`).

Fixed at the root and checked: QA-410 (`engine/validate.ts:136`, all three branches), QA-356 (`item-channels.tsx:89`, read in the browser), QA-354's count (6/6 forms equal), and QA-347's words.

QA-371 on the panel:
* Nothing leaks across people: it reads only the principal's `subjectId`, `rowKey` null and not superseded, as the other readers do.
* It shows only on the CURRENT stage, only for same-every-stage details.
* The NOT_STARTED and ended stages are unchanged.
* The only fault is Important 2.

## D1–D20 (only those this batch touches)
D3 true words **not met** (Important 1-3) · D5 correct data **partly** (Important 2) · D9 states **partly** (Important 3) · D12 tests prove rules **partly** (Important 4, Nit 6) · D14 sizes met · D17, D20 simulated only. (Round 1; after round 2 all met.)

## BIC table (only those touched; others N/A to this batch)
| BIC | Result | Evidence |
|---|---|---|
| BIC-04 Incomplete is normal; invalid is refused | Partly | 1800-01-01 is shown as a deadline, and refused only on start (Important 3) |
| BIC-12 Check before it leaves | Met | The "Ticked, but …" line, read in code |
| BIC-15 Filing channel per form is explicit | Met | "Added by the case officer on 13 Dec 2026, as PDF upload …" |
| BIC-17 Review returns only what needs work | Met | Rounds read "Round 1, approved · Round 2, sent back" |
| BIC-19 Low cognitive load by layout | Met | Dialog screenshot at 1024 px |
| BIC-20 Accessible and keyboard-complete | Partly | Pre-existing 7 and 8 |

## Could not check
A real screen reader; axe on the review page; the C6.17 and C7.8 acceptance packs (builder's run pending); graph (P-86) not rerun (builder: `graph.mjs --check` exit 0).

## Questions (left-out work, P-582)
QA-346 (BR-5 reading) and QA-371's last-stage key detail wait on the founder; QA-358, QA-409 and QA-413 wait on open PRs.

Round 1 verdict: Changes 5c04b3e0c806f2c11e0faddfb9802881d401063f (Important 1 to 4 open).

## Round 2 (diff only: `git diff 5c04b3e0c..077946cfc`, 13 Dec 2026)
**0 Important, 0 Nit, 0 Pre-existing** new. Own copy rv3 on :4443: `check_minor_batch_s3.ts` **22/22, exit 0** (the builder's 21 plus the checkpoint load).
* Important 1 (QA-372): **fixed at the root.** `case-stages.ts:204-207` hands the firm record's application answers to the next application, so IMM 5476 applies at once. The dialog reads "2 forms: IMM 5476, IMM 5710; 3 more if the answers call for them: IMM 5409, IMM 5475, IMM 5707", the same as the new stage's list. The check line now requires an exact match, so it fails without the fix.
* Important 2: **fixed.** `case-stages.ts:188` pre-fills the dialog from stored values only, while the panel still shows "the client's answer now". The new check line "QA-371 (review I-2)" passes.
* Important 3: **fixed at the root.** `?valid_until=` is read by a strict schema, then `checkKeyDetails`, then `showDeadline(deadlineOf(…))` (`case-stages.ts:231-245`). The browser's own arithmetic is gone (`stages.tsx:168-173, 195-198`). Read on the copy:
  * "Mon 31 May 2027"
  * "Sun 1 Nov 2026 (weekend) Missed"
  * "Sun 30 May 2027 (weekend)"
  * 1800-01-01: "Can't set from the date typed below: … between 1950 and 2100"
* Important 4: **fixed.** A real round 2 is built and ticked by the representative, and the page is read. "Ticked, but 0 of 3 …" shows on the documents item. The history reads "Round 1, sent back · Round 2, under review". The line compares the shown words with the live state, so it fails if the wiring is removed.
* Nit 5 (by-hand count in the panel): still open. Deferring it until #6883 lands is accepted, and a Nit does not block. Nit 6: the weekday is now asserted.
* Also in the diff and read: breaker F5 (by hand follows the copy's own result, 22 = 22 on IMM 0008) and F6 (the added day shown in UTC, as the server records it). No new problem in either.

**Verdict: Approve** (no open Important).

Reviewer: Approve 077946cfc486a2e3fc1c8533e71f6d6bd4b6833d
