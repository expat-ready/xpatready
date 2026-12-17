# Journey test (reviewer): QA1082-WON-PROSPECT, 13 Dec 2026

Head cb13f92e1fc52efefe22ee731dd2e5a1be703a6d. Copies: `isolated.sh rev_qa1082 4433` (after the IR-2c suite) and
`rev_qa1082b 4434` (PL-2 from an empty firm); both stopped. Signed in as the Sample firm's Owner (local sign-in).
Headless Chrome (the image's channel), not a headed pane; screenshots stay on the reviewer's copy (git-ignored).

## Journeys
1. **Main (the Owner, demo scene 5):** open Sales › Pipeline, find "Retainer sent" and "Won – client", open the won
   prospect, read its retainer. Expected: Priya Raman on Retainer sent; Tomas Novak on Won – client; card "Signed".
2. **Alternate:** open Priya Raman's page: card "Sent".
3. **Error (template off):** IR-2c's fail step: the reset drafts nothing and leaves the prospect on Engaged. Held.
4. **Person's change (withdraw):** IR-2c's step-2 fail: a withdrawn retainer is never signed or replaced. Held.
5. **Person's change (draft):** the Owner withdraws Priya's seeded retainer and drafts a new one, unsent; reset.
   Expected: the draft stays a draft. **Failed:** the reset sent it (review finding 1).
6. **Recovery (second reset):** nothing changes (IR-2c snapshot). Held, but each reset adds one "Prospect updated ·
   The system" line to the won prospect's timeline (review finding 5, pre-existing).

## What held (data checked underneath)
* Pipeline at 1440, 1024, 400 px: both columns and both names present; no sideways page scroll; axe WCAG 2.2 A/AA:
  0 violations; 0 page errors. Load to content 0.39–0.60 s.
* Tomas Novak: "Won – client", "Won by: A signed retainer", card "Signed · Version 1 · Signed by Tomas Novak and
  Elena Marchetti on Dec 13, 2026 · Signed copy · Evidence"; conflict check "Cleared"; identity check shown; axe 0.
  Audit: `prospect.stage_moved` by the Owner, then `prospect.won` by `system:signing-webhook` (E_SIGNED).
* Priya Raman: card "Sent".
* PL-2 from an empty firm: exactly one Won – client (E_SIGNED) reading Signed; Retainer sent >= 1.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 2: both stages and "Signed" on screen |
| Next step obvious | 1 | won page says "This prospect is a client" |
| Plain words | 1 | product words unchanged; Sample ribbon |
| Feedback and state | 1 | card status, signers and date |
| Correct data | ½ | journey 5: a person's draft sent by the reset |
| Error recovery | ½ | refusals said in the log's `why` and the reset goes on; journey 5 overrides a person |
| Accessibility and screen sizes | 1 | axe 0 at three widths; no sideways scroll |
| Speed | 1 | 0.3–0.6 s per page |
| Visual quality | ½ | timeline grows one system line per reset (pre-existing cause) |
| Trust and sources | 1 | Sample ribbon; fees Sample; legal "Unconfirmed: no counsel" in the file |

**8.5 / 10, pass (no 0).** Raise: fix journey 5 (review finding 1) → correct data and recovery to 1.

## Not tested
Keyboard-only walk, a real screen reader, a headed browser pane, two tabs at once, an intended user's unaided walk
(D17/D20 stay with the founder), the live sign on staging (not this row).
