# Journey test: RQ-07-P2 (linked cases part 2), fresh reviewer, 13 Dec 2026

Commit `5cdf72f54205983f67d9bda297da3e9b233ea17f`, on the builder's isolated copy at :4741 (database `xr_studio_rt_rq07b`, PLATFORM_IDENTITY=local), never :4400. Sample data only, US$0.
Persona: a case officer (user-R, holding `agent/case:create` and `agent/case:edit`). For the limited user I relied on the builder's stand-in (BILLING_FINANCE: `agent/case:create`, no `agent/case:edit`).
Full review: `product/qa/reviews/claude-runtime-rq07-p2.review.md`, section "Fresh reviewer (whole head 5cdf72f542)". Finding numbers below are that section's (F-n).

## Journeys
1. **Main path, by keyboard (1024 px).** Open case C-2026-00008, Tab to "New case from this case" (11 Tabs), Enter.
   - Held: the client page opens with the New case panel and the focus on "New case for Rhea Sample". The kind is preset "Related" (the case is open), and the address no longer carries the preset.
   - The builder's walk (W1, re-run by me: 24/24) carries it on: program, Open, one new case, one ACTIVE re-application link, the page moves to the new case.
2. **Alternate: the earlier case is withdrawn.** Preset "Re-application of" (W1, re-run). A decided filing takes the same branch of `presetKind` (pure-rule line only; see the review's Questions).
3. **Badge both ways.** "Linked: C-… (re-application of)" on the new case and "(re-applied as)" on the earlier one, each a link (W2, re-run). Seen by me at 400, 1024 and 1440 px on C-2026-00008: "Linked: C-2026-00010 (related) · End link · Earlier links (1) · New case from this case".
4. **Wrong role.** The limited user sees the other number as plain text, no End link, no "New case from this case" (W2 fail); by API the POST with `linkFrom` is 403, no case (D4).
5. **End a link.** Keep it changes nothing, focus back on End link; End it moves it under "Earlier links" with "ended 13 Dec 2026", focus on the group (W3, re-run).
6. **Recovery: Back after Open.** No panel, no second case (W1 fail, re-run). **Reload of the client page while the preset panel is open:** the panel is gone and the preset with it (0 panels after reload); the person goes back to the case and presses the button again. Nothing is written twice. Scored under error recovery.
7. **Recovery: a retry with the same key and another link.** 409, nothing written (D3 fail, re-run 18/18).
8. **The step across the boundary.** The case page hands to the client page's panel and back to the new case page. When the client has a waiting "Open a case?" offer, the panel cannot open and the preset is dropped without a word (F-2, from code; not walked: no such client on the copy).

## Data underneath
* D3 (re-run): one case, one ACTIVE `REAPPLICATION_OF` link from the new case to the source, one `case.opened` audit line, one `case.opened` event, one `case.link.created` line naming the source's number.
* D5 (re-run): the link step made to throw → 500, no case, no link, no `case.opened`.
* Roles enforced on the server: 403 without `agent/case:edit` (D2 end route, D4 opening); 404 for another firm's case or a made-up id (D1, D4).

## Break-it (short)
* `WORKER_PERMIT` as `linkFrom.kind` → 400 naming the field (D4). A made-up `fromNumber` in the address is ignored (W1 break F1).
* Same key, other link → 409 (D3). Back after create → no panel (W1).
* Console: the only error is `GET /api/demo/status` 403 on each case page load (pre-existing, round 1's P-1). It would fail a `JOURNEY_STRICT=1` run; not this row's.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3; keyboard main path |
| Next step obvious | 1 | Button under the header; panel opens with the preset and its hint |
| Plain words | 1 | "Linked: C-… (re-application of)", "re-applied as", "End this link? It stays on record." |
| Feedback and state | 1 | Toasts on open and end; a failed links read says so with Try again |
| Correct data | 1 | D3, D4, D5 re-run; 409 on a reused key with another link |
| Error recovery | ½ | Back is safe; a reload, or a waiting offer (F-2), drops the preset with no word |
| Accessibility and screen sizes | 1 | No sideways scroll at 400, 1024, 1440 px (mine); axe clean in 5 states at 1440 (W4, re-run) |
| Speed | 1 | Case page with its links ready in 0.6 to 1.1 s |
| Visual quality | 1 | Team components; screenshot at 400 px reads cleanly |
| Trust and sources | 1 | Sample banner; no AI on this screen |
| **Total** | **9.5/10** | Pass (8 or more, no 0) |

Fix that would raise the score: F-2 (say why the panel did not open, or keep the preset until it can).

## Not tested
* A real screen reader; true 200 % zoom (400 px stands in).
* An intended user's unaided walk (D17 and D20 stay with the founder).
* `JOURNEY_STRICT` LCP and CLS were not measured; the pre-existing 403 would fail it anyway.
* The two-transaction mutation was not re-run by me (it needs the builder's copy restarted); the code it mutates is unchanged since the builder's run at 1ad35fdd, and D5 passes at this head.
