# R1.36 FO-12b + FO-12c: fresh reviewer, whole head (REVIEW.md §6)

Head `4f3d9f318fcf86740b0b1a1db664988559e0cf7d`, branch `claude/runtime-fo12bc`. This reviewer did not take part in rounds 1 or 2. It reviewed the whole change against `origin/main` (26 files), and formed its findings before reading `review.md` and `break-report.md`. It is a risky PR (schema and migration), so REVIEW.md §5 applies.

**2 Important, 3 Nit, 1 Pre-existing**

## What was run
* `check_fo12b_recipes.ts`: 52 passed, 0 failed, exit 0. `check_fo12c_bulk.ts`: 38 passed, 0 failed, exit 0. Both ran from `prototype/` on 127.0.0.1:54329.
* `migration-slots.py check origin/main..HEAD`: PASS (one new migration after main's newest, 20261204090000).
* Two throwaway probes in the scratchpad, each on its own scratch database. Both databases and work folders were dropped and checked gone. Nothing was run on :4400, no code was edited, and `gh` was not used.
* The builder's zod note checks out. At zod 4.6.7, `z.string().max(200)` passes a string of 201 UTF-16 units that is 200 code points, and it also passes 101 emoji (202 units). So `max()` counts code points. Cutting in UTF-16 units in `fit` is the stricter bound and safe (see Nit 1 for the comment).

## Findings

1. **Important** · `api/src/front-office/automation/recipes/service.ts:135-138`, with `recipes/poll.ts:5-6, 51-54` · *non-idempotent event replay (no event-time bound)*.
   * The poller re-reads the last day of `module_event` whenever it starts, so on every deploy or restart. It also says "starts and ends are safe to repeat". The `booking.scheduled` end is not safe to repeat: it ends every running follow-up of the person, including runs that started after that booking.
   * Fail scenario, reproduced by a probe:
     * Client B books today and the host marks No-show. No-show recovery starts (`RUNNING`).
     * The app restarts within 24 h. The new `RecipesPoll` replays the same `booking.scheduled`.
     * The run ends `ENDED / "booked"` before its 2-day step, and the timeline says "booked".
   * The same happens to a post-consult run, and to any Add to follow-up started after a booking made that day. This is a miss with a false reason, which AG16-60 ("duplicate beats a miss") forbids.
   * Fix: pass `module_event.occurred_at` into `onEvent`. End only runs whose `startedAt` is before the event's time (do the same for the closed, engaged, won and lost ends). Add a fail test: scheduled → no_show → scheduled again → the run is still RUNNING.

2. **Important** · `api/src/front-office/automation/bulk/service.ts:97-99` (`#words`) and `:218-219` · *merge value not cleaned to the sink's rules*. This is the same class as break M1, which was fixed only for length (a symptom fix).
   * The web form's `Name` (`ports/arrival.ts:14`) refuses only U+0000-001F and U+007F. MessagePort's `Words.subject` (`ports/messages.ts:29`) also refuses U+0080-009F, U+2028 and U+2029. A first name containing one of those is filled into the subject unchanged. `messages.send` then throws a ZodError inside the batch transaction, and the whole batch rolls back.
   * Fail scenario, reproduced by a probe:
     * Two consented people; one has `given_names = "Ann Lee"` (the arrival shape accepts it, which the probe also checked).
     * Subject `Hi {{ first_name }}`, then preview, Send and `runBatch`.
     * The batch throws "a subject on one line". After the jobs re-run, the send is still `SENDING|0|2`, the other person got no message, and 2 recipients are still QUEUED. Every retry fails the same way. Only Cancel ends it.
   * Fix: in `#words`, replace the characters `Words` refuses in merged values with a space (or check each person's words and skip only that person, with a reason). Add a fail test: one such name in a batch with another person, the batch finishes, and the other person is sent.

3. **Nit** · `bulk/service.ts:50` · *wrong comment*. "as zod's max() counts" is not true: zod 4.6.7 counts code points (evidence above). The cut is still right because it is stricter. Say "stricter than zod's code-point count".

4. **Nit** · PR body draft (`qa/reviews/claude-runtime-fo12bc.pr-body.md`, "Done when" FO-12b) · *claim wider than its tests*.
   * The line quotes the whole Done-when ("the card's tests (AG-2-31 §11, AG-2-39, AG-2-56) each with a pass and a fail") next to 51/0. But several §11 lines are not built:
     * "Call now" and the reply reminder.
     * The reply end and the WhatsApp fallback reason.
     * The missing-firm-detail failure.
     * The Link and WhatsApp-message going-cold resets.
   * "Left for later" and Question 2 do name these, and no `Completes:` line is claimed, so this does not block. Say "FO-12b part 1 of 2" and list the §11 lines still open.

5. **Nit** · `recipes/service.ts:114` · *rule read wider than the source*. Any possible-match lead is refused the thanks email. AG-2-56 rule 6 refuses "returning clients (a lead flagged as a possible match to an existing client)", so a possible match to someone who is only a lead misses the receipt. Narrow the condition, or mark it Unconfirmed in the code head.

6. **Pre-existing** · `recipes/poll.ts:55-56` (the house outbox-poller pattern, as in `booking/consultation-agreement/live.ts`) · *outbox cursor skips late commits*.
   * `seq` is given when the row is inserted, but the row is visible only when its transaction commits. A lower `seq` that commits after a higher one has been read is never read.
   * For this poller, a missed `lead.closed` leaves a follow-up sending to a closed lead's person, and a missed `lead.created` loses the thanks email.
   * `live.ts` covers this with its `catchUp`. This poller has no catch-up.
   * For a later row: a platform-wide fix (read only below the oldest open transaction's `seq`, or a catch-up scan). Not for this PR.

## Checked and holding
* Schema and migration:
  * Additive (3 enums, 2 tables), with keys on the (firm_id, id) pairs.
  * PF-12's forced policy and firm-first trigger are on both tables.
  * The CHECKs match the zod bounds (Postgres `length` and zod `max` both count code points).
  * `rollback.sql` is in reverse order.
  * The new migration takes its own slot after main's newest.
* Engine additions:
  * `endRuns` locks in id order and filters non-uuids.
  * `editStep` locks the step row and writes one audit line (the wording is not kept: nit 9 / Question 4, accepted).
* Message many:
  * Rule 5's skip order is right.
  * The frequency limit is counted under per-person advisory locks taken in id order.
  * `requestId` sits on a unique key with a P2002 catch.
  * A trial firm is refused at preview, at send and before a batch.
  * Cancel and the batch lock the send row.
  * Each send and skip writes one timeline line on the lead, and the `bulk-send.*` events are written once.
* Recipes:
  * New-lead starts once per lead. Once per booking is counted from `startsAt`.
  * A closed lead ends only its own lead's runs.
  * Going cold is worked out when read, and the scan starts the follow-up once per mark. Automatic sends do not reset it.
* Routes: each declares the seeded key, and every body goes through a strict zod parse.

## Questions (left-out work; for the Lead)
* I agree with the PR's Questions 1-5 and their recommendations. Question 4's m7 (a lead that arrives between preview and click is sent without the sender seeing it) is better fixed by putting the previewed party ids into a server-keyed preview key. That fits the follow-up row.
* The first deploy replays the last day of `lead.created`: web-form leads up to 24 h old get the thanks email late, possibly after staff have already called them. Recommendation: on first start, set the cursor to now (or skip leads that already have a first response or are older than an hour). This belongs in FO-12b part 2.

## Journey test (reviewer role)
* There is no screen in this PR (API only), so there was no browser walk. The journeys were walked through the service and API layer: the two suites and the two probes.
* Not tested: a browser, axe, screen widths, a screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Preview → Send → results, filtered by source; a recipe on → run → steps (suites C, V, L, B, A) |
| Next step obvious | N/A | no screen |
| Plain words | 1 | refusals in words with codes (TRIAL, PREVIEW_AGAIN, NO_USABLE_CHANNEL …) |
| Feedback and state | 1 | 202 with batches; results per person; end reasons on the timeline |
| Correct data | ½ | a restart ends a no-show run "booked" (finding 1) |
| Error recovery | ½ | the retry and give-up hold; one name with U+2028 stalls a batch until Cancel (finding 2) |
| Accessibility and screen sizes | N/A | no screen |
| Speed | ½ | 2,000 people in 20 background batches (L); the 5,000-person preview was not re-timed here (round 2 measured about 11 s) |
| Visual quality | N/A | no screen |
| Trust and sources | 1 | wordings and timings labelled Sample; the timings key and the quiet rule marked Unconfirmed |

**Journey score: 5.5 of 7 applicable = 7.9 of 10. Fail (below 8).** Fixing findings 2 and 1 raises Error recovery and Correct data.

## Compared with the earlier rounds (read after the findings above)
* Round 2's findings 12-14 are fixed at this head: the source filter, once per booking from `startsAt`, and the UTF-16 cut. Each has a passing fail test.
* Finding 2 is a new case of break M1's class (characters rather than length).
* Finding 1 is new: round 2 tested replaying `booking.no_show`, not replaying the `booking.scheduled` that comes before it.

**Verdict: Changes.** Fix 1 and 2, each with a fail test. This is a risky PR (schema and migration), so each must be fixed or resolved with a one-line reason before Approve.

Fresh reviewer: Changes 4f3d9f318fcf86740b0b1a1db664988559e0cf7d
