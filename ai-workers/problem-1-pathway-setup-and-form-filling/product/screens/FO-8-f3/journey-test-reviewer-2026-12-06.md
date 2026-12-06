# FO-8-f3 journey test, reviewer role, 2026-12-06

Commit `8e267e71ad85668df94c3be66f8e8c53f9c4015f`. Run on an isolated copy `rv_fo8f3` (:4661, its own database, removed
afterwards), with `PLATFORM_IDENTITY=local` and `PROSPECT_WON_POLL_MS=500`. Sample rows only, live AI off, US$0. The
browser was headless Chromium, driven by the builder's check and by my own scratch script.

## Journeys
| # | Persona and goal | Steps | Expected | Held? |
|---|---|---|---|---|
| J1 main | Case manager: "open the case for the client I just won, whose name came through as one letter" | Open the client page, read "Why we ask", type the name, press Enter | One case; principal = typed name; the client keeps its name | Yes (check P1 pass, database read) |
| J2 alternate | Case manager, normal client name | Open the client page, press Open | No field; the offer's name is used | Yes (F1) |
| J3 error | Presses Open with the field empty, then with 1 character | Open | Refused on the card, nothing sent, focus back in the field | Yes (P1 fail) |
| J4 keyboard | Keyboard-only user | Tab to "Why we ask", Enter, Tab to Open, Enter | Everything reached and named | Yes (A1) |
| J5 sizes | Same, at 1440, 1024 and 400 px, and at 200 % zoom | Look at the card | No sideways scroll | Yes (scroll width equals client width at every size) |
| J6 non-English | Client "李", principal "Zoë 李小龍" | Type, double-click Open | One case, exact name | Yes |
| J7 hostile text | A zero-width character in the name | Open | Refused with plain words | Refused, but under the button rather than on the field (review item 2) |
| J8 recovery | The client is renamed after the card loaded | Type a name, Open | Card refreshes, or tells me what to do | 422 tells the user to "leave the principal out", which the card cannot do; only a reload helps (review item 1) |
| J9 boundary | Hand-off to the case page | After Open | Lands on `/cases/<id>`, with a toast | Yes |
| J10 API | Direct call without a principal | POST open-case | Still 400, unchanged | Yes |

## Data underneath
J1: `runtime_case` count for the client = 1. The principal participant's label is the typed name, trimmed. The
`case_client.display_name` is still "Q". J2: the principal is the offer's name. J6: one case after the double click.
J7 and J8: 0 cases. The server's FO-8-f1 rule is still enforced. Not read: the audit row of the opening itself, which
this PR does not change.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J6 |
| Next step obvious | 1 | one field and one button; the hint names the limit |
| Plain words | 1 | the "Why we ask" text quotes the client's name and says it is not changed |
| Feedback and state | 1 | the error is an alert and the field is marked invalid; busy button; toast |
| Correct data | 1 | database reads above |
| Error recovery | ½ | J7 and J8 (review items 1 and 2) |
| Accessibility and screen sizes | 1 | axe clean on both states, keyboard path, 400 px, 1024 px and 200 % zoom |
| Speed | ½ | no budget timing or LCP measured; no wait seen in the walk |
| Visual quality | 1 | screenshots card-1440 and card-400: team Input and FoldOut, aligned with the other rows |
| Trust and sources | 1 | no AI; the card says where the name comes from; demo chrome still marked Simulated |

**9 / 10, no 0: pass.** To raise it: (1) on `PRINCIPAL_NOT_OFFERED`, reread the offer (`clients.tsx:255`); (2) put the
server's field error on the field (`clients.tsx:254`); (3) run the check with `JOURNEY_STRICT=1` to get timings.

## Not tested
A real screen reader (the name and description were read from the DOM). A user without the create key (taken from the
code). An intended user's unaided walk: D17 and D20 stay with the founder. Screenshots are in my scratch folder, not
committed.

## Round 2 (c61ee14a090f6a57fac3a849c9af002568b9ca3f)
Score 9/10, pass, unchanged. Only the diff was checked. The changed paths ran in a real browser in my run of
`check_fo8f3_offer_principal_browser.ts` on a fresh copy from a clean worktree of c61ee14a (:4664): 18/18 passed, exit 0. Those paths: an emoji, a hidden
zero-width space and 121 characters are refused on the card with nothing sent; a server 400 on the name shows on the
field with the focus in it; a 422 PRINCIPAL_NOT_OFFERED reads the offer again; typing clears an old refusal. No fresh
hand walk was done. The one rough edge left: a 400 that is not about the name would show on the field (review round 2,
item 5).
