# Journey test: RQ-07-P2 (linked cases part 2), reviewer, 13 Dec 2026

Commit `1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0`, run on the isolated copy at :4741 (database `xr_studio_rt_rq07b`, PLATFORM_IDENTITY=local), never :4400. Sample data only, US$0.
Persona: a case officer (user-R, holding `agent/case:create` and `agent/case:edit`). For the access lines I relied on the builder's limited user (BILLING_FINANCE stand-in).
Full review: `product/qa/reviews/claude-runtime-rq07-p2.review.md`. Finding numbers below are that review's.

## Journeys
1. **Main path.** The case officer opens a re-application from an earlier case. Steps: open the case at 1024 px, Tab to "New case from this case", press Enter, choose a program, set the kind, Open.
   - Held: the button is reached after 9 Tabs. Focus lands on "New case for Rhea Sample". The kind is preset to "Related" (the earlier case is open) and changes to "Re-application of".
   - Opened by keyboard, the new case's header says "Linked: C-2026-00003 (re-application of)", and the earlier case's header says "Linked: C-2026-00021 (re-applied as)".
2. **Alternate: the earlier case is withdrawn.** The kind is preset to "Re-application of" (builder W1, seen in its screenshot).
3. **Wrong role.** A user who may open only the new case sees the earlier case's number as plain text, with no link, no End control and no button (builder W2; API D1 and D4: 403 or 404 and no case).
4. **End a link.** End link → confirm in place → Keep it changes nothing. End it moves the link under "Earlier links" with "ended 13 Dec 2026" (builder W3). Focus is lost after either choice (N-3).
5. **Recovery: Back after Open.** The New case panel reopens with the same preset, ready to open a second linked case. **Fails (I-2).**
6. **Recovery: a retry with the same create-request key after changing the kind.** The server answers the old case and keeps the old kind, with no refusal. **Fails (I-1)**, reproduced by API on :4741.
7. **Screen sizes.** At 400, 1024 and 1440 px there is no sideways scroll, and axe finds no WCAG 2.2 A/AA violation on the case page with its links.

## Data underneath
* After journey 1: one new case for the same client, and one ACTIVE `REAPPLICATION_OF` link from the new case to the earlier one.
* The audit lines are in place (builder D3, which I read). Part 1's and RQ-03's checks re-run at this head: 26/26 and 38/38.

## Break-it (short)
* Same key with different `linkFrom` → I-1.
* Back after create → I-2.
* Another firm's case, or a random id, as `linkFrom` → 404, no case (D4).
* `WORKER_PERMIT` → 400.
* Console: the only error is `GET /api/demo/status` 403 on every case page (pre-existing, P-1). It would fail a `JOURNEY_STRICT=1` run.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1, by keyboard |
| Next step obvious | 1 | Button under the header; the panel opens with the preset and its hint |
| Plain words | 1 | "Linked: C-… (re-application of)", "re-applied as", "End this link? It stays on record." |
| Feedback and state | ½ | Toast on open and end; a failed links read shows nothing (N-2) |
| Correct data | ½ | A retry can keep the wrong kind silently (I-1) |
| Error recovery | ½ | Back reopens a ready-to-submit panel (I-2) |
| Accessibility and screen sizes | 1 | axe clean at 400, 1024 and 1440 px; keyboard main path; focus nit N-3 |
| Speed | 1 | Case page ready in 1.4 s; one links read per case |
| Visual quality | 1 | Team components; screenshots at 400, 1024 and 1440 px |
| Trust and sources | 1 | Sample banner; no AI on this screen |
| **Total** | **8.5/10** | Pass (8 or more, no 0) |

Fixes that would raise the score, most valuable first: I-1 (correct data), I-2 (recovery), N-2 (feedback).

## Not tested
* A real screen reader.
* True 200 % zoom (400 px stands in).
* An intended user's unaided walk (D17 and D20 stay with the founder).
* `JOURNEY_STRICT` timings (LCP and CLS) were not measured.
