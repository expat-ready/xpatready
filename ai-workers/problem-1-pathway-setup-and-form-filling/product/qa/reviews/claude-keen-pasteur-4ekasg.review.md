# Review: PR #7251, SE-3 (four Visitor visa cases at four stages), round 1, fresh reviewer

Head `2cd068673d99be410aef4e957afbdc7617d461f9` against origin/main `a7d022a62f`. Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, BACKLOG row SE-3, design page `design/sample-estate-2026-12.md` §2b and §5, the PR body, and the whole prototype diff. I ran one golden reset on an isolated copy (:4437, `isolated.sh se3_rev`, stopped and removed afterwards). It returned `PASS golden demo copy`, and I read the four cases back through the case API as `user-O`. Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration or CI.

**1 Important, 2 Nit, 0 Pre-existing**

## Findings

1. **Important: wrong data (a fee receipt on a case that has not been submitted).** `studio/api/src/finished-story.ts:494` (`MORE_STAGES.ready` runs `documents` with no `plan`), with `:373-376`.
   SAMPLE-VV-READY-1 is meant to be "Ready to file, not submitted". But its documents stage receives every open line, and that includes the **Fee payment receipt**. That line gets IRCC's "Transaction Approved" page (`transaction-approved-sample.pdf`). SE-1's specimen renders that page with Payer Sofia Lindqvist and **Receipt number `SAMPLE-RECEIPT-1`** (`samples/finished-story.json:80`), which is the family case's recorded receipt.
   I read it back on :4437: READY-1's `fee_payment_receipt` line is `received` and its file is `transaction-approved-sample.pdf`.
   So a case that has not been submitted shows a payment, and two different applicants' payments share one receipt number. This also contradicts the PR's own rule at `:358-359`: "the fee receipt last: nothing is paid before filing". It blurs the line between stage 3 and stage 4, which design page §2b marks as "Submitted with a fee receipt".
   No test catches it. `stageOf` reads only the filing's `record`, never the checklist.
   **Fix:** on a partial run (`opts.only`), do not upload to the fee-receipt line. Leave it Requested, as `leave_requested` already does for the marriage certificate (`:370`). The `ready` stage then passes its "documents not collected" warning with a reason, as it does on the family case. If the release makes that line a block on Ready to file, say so under Questions instead. Add a line to `check_se3_four_cases.ts`, "READY-1's fee payment receipt line is not received", with a fail twin.

2. **Nit: the test header promises checks the test does not make.** `studio/tests/check_se3_four_cases.ts:7` and `:10-11`.
   - The header says the Ready to file case has "the representative of record named as reviewer". `stageOf` (`:31-38`) never reads a reviewer. (The case's representative is `user-T`, and the `ready` route needs that review, so the claim holds in practice.)
   - The fail list names "a case with nothing to show reads as new only when nothing is received". There is no such fail line (`:50-53`), and "ready" has no fail twin either.
   **Fix:** assert the reviewer, or cut those words, and add the two fail twins.

3. **Nit: a name clash with people already in the demo.** `studio/samples/finished-story.json:183`.
   - DOCS-1's principal, Daniel **Okafor**, shares a first name and a family initial with that same case's representative of record, `user-T` "Daniel Osei" (`samples/firms.json:13`). Wherever names are shortened, the two read alike.
   - The family name is also already in use for front-office lead Amara Okafor (`samples/demo-front-office.json:8`) and Home's overdue task "Send the retainer to the Okafor family" (`samples/demo-bookings.json:11`).
   **Fix:** use another realistic family name.

## Points asked about

1. **The family case's run is unchanged when the options are absent. Holds.**
   - With no `plan`, the flattened `open` list (`:360`) has the same person-then-line order as the old nested loop. `receive = open.length`, `later` is always false, and the request body stays `{}`.
   - `stage()` skips nothing when `only` is undefined.
   - `own()` returns undefined, so `valueOf` and the date-of-birth skip (`:132`, `!undefined`) behave as before.
   - The saved-read upload is limited by `!opts.only` (`:376`).
   - Confirmed by the builder's `check_pl2_golden` 41/41 and `check_ir2d_finished_documents` 10/10, and by my golden PASS.
2. **Every write goes through HTTP routes. Holds.**
   - `openMoreCase` uses `POST /runtime/cases` (whose contract accepts `representative`: `contracts/runtime.ts`, `NewCase`, BR-20) and `POST /runtime/cases/:id/people`.
   - Every stage writes through `r.call` or `r.upload`.
   - No direct database write. The only SQL in the diff is the existing test reads in `C10.2.test.ts`.
3. **The overdue line and the reminder are honestly stated. Holds.**
   - `dueOf` (`api/src/case-checklist.ts:173-176`) refuses any date before today, and all three request doors go through it (`:400`, `:414`, `:437` via `dueFor`).
   - The chase is a job `firstDays` after the request (`api/src/documents/chase.ts` header). I found no staff route that sends a reminder.
   - The PR body marks both as "Not built as worded" and asks Question 1 with a recommendation. The test checks "due on the firm's today" and claims no more.
   - On :4437, DOCS-1 shows 6 lines: 3 received, 3 Requested, one due 2026-12-15 (= `due_today`). This is a stated deviation from the row's Done when; the tech lead decides it.
4. **The stage reader and its twins. Sound, with gaps.**
   - It is sound: the "other" bucket stops one case from counting twice, and the twins for collecting, submitted, and three-or-five cases are real.
   - Gaps: see finding 2. It is also blind to checklist content on Ready to file, which is how finding 1 got through.
   - Mutation (drop step 210 → "4 cases" fails) is reported by the builder. I did not re-run it.
5. **Names and values. No residue match and no new immigration value.**
   - The names match no pattern in `samples/demo-residue-names.json`.
   - The new facts are only names, dates of birth and sex (all Sample).
   - Forms, checklist and fees come from the release. The name clash is finding 3.

Knock-on edits:
- `check_c102_finished_story_refusals.ts` and `C10.2.test.ts` count 2 → 4, and still require exactly one four-person case. Correct.
- `check_ir2b_realistic_names_browser.ts` raises its wait from 420 s to 900 s, matching `demo-golden.sh`'s own loop. Reasonable.

The module row page `MODULE.demo.rows/SE-3.md` is present (P-712).

## Journey test (reviewer role)

This is a runtime row about demo data, with no screen, so I applied the skill's §4 "data underneath" to the golden copy. Walked: the four cases through the case API and the Demo status log. Not walked: a person-like browser walk, axe, and the 400/1024/1440 px widths. The builder reports a 1440 px walk with 0 page errors; I did not repeat it.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 4 cases at 4 stages; golden PASS |
| Next step obvious | ½ | builder's walk ("Next step: Ready to file, then Record the submission"); not walked by me |
| Plain words | ½ | stage log reads "1 other documents" |
| Feedback and state | 1 | the Demo status log names every stage for each case |
| Correct data | 0 | finding 1: a receipt on an unsubmitted case, with another case's number |
| Error recovery | ½ | a refusal is reported and never thrown (`openMoreCase`); not exercised |
| Accessibility, sizes | ½ | not walked by me |
| Speed | 1 | golden reset well inside its 15 minutes |
| Visual quality | ½ | not walked by me |
| Trust and sources | 1 | Sample references, synthetic specimens, cited release values |

**Journey score: 6.5/10 (data walk only).** This is a fail: below 8, with one criterion at 0. Fixing finding 1 raises "correct data" first.

## Questions for the tech lead (left out, P-582)

- The builder's Question 1 (overdue line and reminder) stands, and the recommendation is reasonable. It needs the X-row for a demo clock offset if the founder wants "overdue" on the reset day.

Reviewer: Changes 2cd068673d99be410aef4e957afbdc7617d461f9
