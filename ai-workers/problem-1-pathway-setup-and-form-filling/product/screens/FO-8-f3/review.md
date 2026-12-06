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
