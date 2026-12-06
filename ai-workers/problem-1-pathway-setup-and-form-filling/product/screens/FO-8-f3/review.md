# FO-8-f3 review, round 1: "Open a case?" asks for the principal applicant's name

Reviewer: a fresh Opus context that did not build the change. Branch `claude/confident-cray-02bz4a`, head
`8e267e71ad85668df94c3be66f8e8c53f9c4015f`, base origin/main `d5cccb8e74`. Rules: root `REVIEW.md`, `screen-review` and
`journey-test` skills. The PR is not risky under REVIEW.md §5: no money, permissions, schema, migration or CI change.

**0 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve).

## What was checked
* **Diff, 3 files, all part of the row (judgement rule 12):** `web/src/runtime/clients.tsx` (`OfferCard`), the new
  `tests/check_fo8f3_offer_principal_browser.ts`, and the new `web/src/runtime/MODULE.rows/FO-8-f3.md`. The API and the shared
  contract are unchanged, as the row requires.
* **Server context:** `api/src/case-clients/prospect-won.ts:147` `principalNameOf` (cut to 120 UTF-16 units, null when
  under 2), and `:207-214` (FO-8-f1: the body's principal is taken only when the offer has none, otherwise
  `PRINCIPAL_NOT_OFFERED`). `contracts/runtime.ts:82,106` (`text(…, 2, 120)` trims, then checks length and control
  characters). The card's limits (`clients.tsx:206`, trimmed `.length` in UTF-16 units) match the server's.
* **Done when, run on my own fresh isolated copy** (`rv_fo8f3`, :4661, never :4400): **15/15 passed, exit 0.** The
  builder had 15/15 on its own fresh copy (fo8f3, :4651), so that makes two fresh copies. Each line is proved:
  * pass: a 1-character name shows the field and opens one case with the typed, trimmed name. Checked in the database:
    principal = typed name, the client keeps "Q".
  * fail: a normal name shows no field and sends no principal.
  * keyboard and screen reader: the field's name is "Principal applicant", it is described by its hint and by its error
    (role alert, aria-invalid), "Why we ask" opens by Enter, and axe finds nothing on either state.
  * the Mutation line (LR-138, "a PR names one Mutation line") is in the PR body: `askName` forced false -> P1 fails.
* **My own walk** (scratch script, the same copy): no sideways scroll at 1440, 1024 and 400 px, or at 1440 px with
  200 % zoom (a 720 px viewport). Non-English name "Zoë 李小龍" for a client named "李": one case, correct principal.
  A double click on Open made one case. A 150-character client name gets a 120-character pre-filled principal, so no
  field shows. A zero-width character, and the client renamed after the card loaded, are under Issues.
* **Graph (P-86):** `graph.mjs` runs clean on G1, G2, G4 and G5. Its G3 misreading is item 4.

## Issues (ranked)
1. **Nit: a refusal the card offers no way to act on (bug class: stale client state).** `clients.tsx:255`. Steps: the card
   loads for client "S", the client's name then becomes "Sam Stale" (a prospect.won re-sync), and the user types a name
   and presses Open. The server answers 422 `PRINCIPAL_NOT_OFFERED`: "…Leave the principal out and it is filled in for
   you." The field stays on the card and every Open sends the principal again, so only a reload gets out (walked:
   screenshot `stale.png` in my scratch folder). This is rare: react-query refetches the offer when the window regains
   focus. Fix: `else if (code === "PRINCIPAL_NOT_OFFERED") reread();` next to `OFFER_CHANGED`, so the card shows the
   offer's name and Open sends none.
2. **Nit: a server error on the typed name is not shown on the field (BIC-13, "errors where it happened").**
   `clients.tsx:254`. Typing "Al​ice Sample" passes the card's length check, and the server's 400 "Remove the control or
   invisible characters from this text." shows in the refusal line below the button. The field is not marked invalid
   and the focus goes to the refusal. The text is clear and the field can be fixed, so this does not block. Fix: when
   `askName` and the problem's field errors name `principal.displayName`, put the text in `nameError` (aria-invalid,
   focus to the field).
3. **Nit: code that can never run (bug class: unreachable branch).** `clients.tsx:234` (the "longer than 120 characters"
   words) and `:238` (`> PRINCIPAL_MAX`, which `maxLength` already prevents). `principalNameOf` cuts a long name to 120
   rather than refusing it, so the field only ever shows for a name under 2 characters. The PR body says this
   correctly, but the code comment at `:211` and the row's "outside 2-120" suggest otherwise. Fix: keep the branch as a
   guard, but word the comment as "under 2 characters (a long name is cut to 120 by the server)".
4. **Pre-existing: the graph tool misses a tested route (bug class: tool parse gap).** `product/qa/graph.json` lists
   `POST /runtime/clients/:id/open-case` with `testedBy: []` and `webUse: false`. In fact the card calls it
   (`staffApi(\`…${encodeURIComponent(clientId)}/open-case\`)`) and this check reaches it both from the browser and
   through its own `api()` helper. `graph.mjs` reads neither. For a later qa row, not this PR.

## D1-D20 (QUALITY.md)
D1 requirement fit 5: every Done-when line proved · D2 data integrity 5: trimmed, the server checks it again, a double
click makes one case · D3 4: the limits are copied from the contract, not imported (the web side has no shared Zod
import here) · D4 N/A · D5 4: survives a double click, but item 1 · D6 N/A · D7 N/A: no AI · D8 5: unchanged page
context · D9 5: one field, one button · D10 5: plain words, "Why we ask" names the client's name and the limit ·
D11 4: busy button, field error, but item 2 · D12 5: team Input, FoldOut and tokens (screenshots at 1440 and 400 px) ·
D13 5: keyboard-only path, axe clean, 400, 1024 and 200 % zoom · D14 5 · D15 4: no budget timing taken; no wait seen ·
D16 5: pass and fail lines plus a mutation · D17 simulated only · D18 5: the why text says where the name comes from ·
D19 5: the client page now leads to a case · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6; the checks this card touches)
| Check | Result | Evidence |
|---|---|---|
| BIC-02 asked for a reason | Met | "Why we ask" (screenshot p1-why) |
| BIC-04 invalid is refused | Met | empty and 1-character entries are refused on the card, with nothing sent (check P1 fail) |
| BIC-11 one primary action | Met | only "Open the case" |
| BIC-13 errors where they happen | Partly | the card's own checks are inline on the field; a server error is not (item 2) |
| BIC-14 help in place | Met | the fold-out opens by keyboard |
| BIC-18 states | Met | skeleton, busy, error and refusal states kept |
| BIC-19 low load at 1440 and 1024 px | Met | card-1440 and card-1024: one heading, one button |
| BIC-20 keyboard, zoom | Met | Tab and Enter path; no sideways scroll at 200 % |
| BIC-01, 03, 05-10, 12, 15-17 | N/A | not on this card |

## Questions (left-out work, P-582)
* Row FO-8-f3 is not on main's `BACKLOG.md` and there is no `concept.md`. I reviewed against the Lead's brief (Lead 34,
  #5309 q4) as the PR quotes it. Lead: add the row.
* The check counts page errors but does not run under `JOURNEY_STRICT=1` and does not walk 400 or 1024 px. I covered
  both by hand: no console error on the main path, no sideways scroll.

## Not checked
A real screen reader (the accessible name and description were read from the DOM). A user without the create key (read
from the code: `askName` needs `canOpen`, so that user sees "Not set", as before). An intended user's unaided walk:
D17 and D20 stay with the founder.

Journey test (reviewer): 9/10, pass. See `journey-test-reviewer-2026-12-06.md`.

Reviewer: Approve 8e267e71ad85668df94c3be66f8e8c53f9c4015f

## Round 2 (diff only: 8e267e71ad85668df94c3be66f8e8c53f9c4015f..c61ee14a090f6a57fac3a849c9af002568b9ca3f)

**0 Important, 2 Nit, 0 Pre-existing.**

I read only the diff: `web/src/runtime/clients.tsx` and `tests/check_fo8f3_offer_principal_browser.ts`. My own run on a
clean worktree of exactly c61ee14a (rv2b_fo8f3, :4664, `PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`) passed 18/18,
exit 0. An earlier run of mine in the shared checkout (:4663, also 18/18) does not count. While it ran, the builder's
uncommitted edits to both files arrived: a focus effect on `nameError`/`busy`, and a `waitForFunction` in the check.
They are not part of this review. If they are pushed, that push gets its own diff-only review (P-293, "a push after
Approve"). I also ran the
contract's principal schema directly (zod 4.6.7). It counts code points for both limits: "😀" is refused by `.min(2)`,
and 61 emoji (122 UTF-16 units) pass `.max(120)`.

### Earlier findings
| # | Finding | Status | Evidence |
|---|---|---|---|
| n1 | Stale card after a client rename | Fixed (root cause) | `clients.tsx:274` rereads on 422 `PRINCIPAL_NOT_OFFERED`. Check line "review n1, break m3": one GET of the offer after the 422 |
| n2 | A server refusal of the name should show on the field | Fixed, but adds item 5 | `clients.tsx:270-271`: the words go to `nameError`, focus returns to the field, nothing shows under the button. Check line "review n2" |
| n3 | Unreachable "longer than 120" words | Fixed | The why text now says only "shorter than the 2 to 120 characters". The comment at `:219-220` says the server cuts a long name. The `> 120` guard is now reachable, because `maxLength` is gone |
| m1 (break) | Invisible characters reach the server's 400 | Fixed (root cause) | `principalProblem` imports the contract's own `INVISIBLE` and `LONE` and the same tab/newline test (`:213`). Check: a zero-width space is refused on the card and nothing is sent |
| m2 (break) | UTF-16 count against the contract | Fixed for the minimum; the maximum is item 6 | `:210` counts code points, matching zod (the emoji is refused on the card) |
| m3 (break) | Two messages at once | Fixed | `setRefusal(null)` runs before the card's own error (`:250`), and typing clears an old refusal unless it is final (`onChange`) |
| m4 (break) | `maxLength` cuts silently | Fixed | `maxLength` is removed; 121 characters get "Keep … to 120 characters." |

### New findings (in the diff)
5. **Nit: a 400 that is not about the name is shown on the name field (bug class: misattributed error).**
   `clients.tsx:270`. While the field shows, the fallback `e.field("principal.displayName") ?? (e.message || null)` puts
   every 400 under the field and marks the field `aria-invalid`. The same opening also answers 400 with
   `errors: [{ field: "representative" | "caseOfficers" | "clientActor" }]` (`api/src/runtime.ts` `fieldError` after
   `openingTeam`). Example: the signed retainer's representative later loses the licence or leaves the firm. The card
   would then show "X is not a licensed representative…" as a fault in "Principal applicant", and retyping the name
   cannot help. Not Important: it needs two rare conditions together (a client name under 2 characters, and a
   representative or officer no longer valid). The words are still shown and true. Nothing is written. Before this
   change the case could not be opened from the card either. Fix: drop the `?? e.message` fallback. The card now applies
   every rule the contract has for the name (items m1, m2), so a name 400 is no longer expected; any other 400 goes back
   under the button. Better: let `problemOf` (`web/src/modules/front-office/sales/contract.ts:9`) map the runtime's
   `errors[]` into `fields`, so `e.field("principal.displayName")` is exact. The check's stub would then need no
   fallback.
6. **Nit: the card's 120 limit counts UTF-16 units, the contract counts characters (bug class: unit mismatch).**
   `clients.tsx:212` (`name.length > PRINCIPAL_MAX`), while `:210` and the comment at `:206` say code points. A name of 61
   to 120 astral characters (rare CJK Extension B, emoji) is refused with "Keep … to 120 characters" even though the
   server takes it. The card is only stricter, never looser, so no request ends in a 400. Fix: use `n > PRINCIPAL_MAX`
   too. For the trimmed name the counts are the same as zod's.

### Test quality
The new lines would fail without the change. The emoji, zero-width and 121-character cases assert that nothing was sent
and check each card message. The n1 line counts the offer GETs after a stubbed 422. The n2 line stubs a 400 that names
`principal.displayName`, so it does not exercise the fallback in item 5. The zero-width character is really in the
source (bytes e2 80 8b).

### Journey test (reviewer, round 2)
9/10, pass, unchanged. The round-2 paths (emoji, hidden character, 121 characters, server 400 on the field, 422 reread,
typing clears the refusal) ran in a real browser in my own run of the check. I did no fresh hand walk; the main path is
the same as round 1. See `journey-test-reviewer-2026-12-06.md`.

Reviewer: Approve c61ee14a090f6a57fac3a849c9af002568b9ca3f
