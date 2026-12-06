# AS-1x journey test (reviewer role), 4 Dec, commit 6c851482fda4c580cee801e0dfbfd5060a1646c6

Scope: AS-1x has no screen. Score grids are imported over the API (`POST /api/library/score-grids`, no web page
yet), and the eligibility port (`ConfiguratorEligibility`) has no HTTP route. So I walked the only surfaces a person
reaches: the grid author's import and the second person's approval, on an isolated copy (rev_as1x, :4441, never
:4400). I called the door in-process through the builder's G7. The script was a scratch file and is not committed.

## Journeys
1. **Author imports an FSW-like grid** with a SUM factor shared by the principal and the spouse in cap group `adapt`
   (maximum 10, 8 with spouse), all values Sample. Result: 201 WAITING, with the hash and the words "2 factors, 3 bands,
   0 language rows; a pass mark; for wp.family".
2. **Error: the author's mistakes.** Each one was refused with a 400 and "Nothing was proposed":
   * an uncited cap group: "Cap group "adapt" has neither a source_ref ... nor the label Sample"
   * a cap group above the grid's maximum: "Cap group "adapt"'s maximum is above the grid's"
   * `combine: "PICK"`: "factors.0.combine: Invalid option: expected one of "ONE_OF"|"SUM""
   * `grid.lowest_clb.x` (a one-part prefix): "... is not a grid input"
3. **Double submit:** 409 "Already waiting". Nothing is duplicated.
4. **Wrong person:** the proposer approving their own import gets 403 "A different person decides".
5. **Second person approves:** 201. The read-back has `combine: SUM`, `cap_group` and `cap_groups`, and the hash is the
   same. G8 also proves the read-back is byte for byte.
6. **Underneath (database), break-it:** I used the owner role and rolled back afterwards. It accepts a cap group in
   `score_ruleset.cap_groups` with no source and maximum -5, and a factor whose `cap_group` is "nope". The same edit
   that removes a factor's source is refused by `score_factor_cited`. This is review Important 1.
7. **Door (G7, in-process):** married with an accompanying spouse gives 38 of 100, below the pass mark of 40, so Not
   eligible; the grid is named and the reason says "2 below". When the spouse's work is not answered, the result is
   Possibly eligible with `{role: spouse, key}` and the spouse's line shows points null. This matches assess().

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 5 |
| Next step obvious | 1 | Each refusal names the row and what is wrong |
| Plain words | ½ | Journey 2: the combine refusal is the parser's own text ("Invalid option") |
| Feedback and state | 1 | WAITING, 409, 403 |
| Correct data | 1 | Same hash on read-back; G8 |
| Error recovery | 1 | Nothing is proposed on a refusal; the author can import again |
| Accessibility and screen sizes | n/a | No screen in this change |
| Speed | 1 | Every call returned in well under 1 s on the isolated copy |
| Visual quality | n/a | No screen in this change |
| Trust and sources | ½ | Cap groups are cited only by the import. The database does not enforce it, unlike every other grid row (Important 1) |

**Score: 7 of the 8 criteria that apply, which is 8.75/10. No criterion is at 0, so it passes (8 or more).**
The two criteria without a screen are not scored, and they are not counted as passes.

## Could not test
No browser walk, no axe check and no screen sizes, because there is no page. No screen reader, and no unaided walk by
an intended user (these stay with the founder, D17/D20). No real Express Entry values (AS-1c's data comes later).

## Fixes that would raise the score
1. Make the database enforce that cap groups are cited and well formed (Important 1). This raises Trust to 1.
2. Replace the parser's "Invalid option" text for `combine` with plain words. This is outside this review's diff
   (the shape errors were there before), so it is not a finding.
