screens: R1.54 — FO-6ds addendum r154 concept, its fresh challenge and the build brief (Track T, P-931; design only)

**DRAFT PR body, not opened (P-931: design only tonight, no PR into the queue).** Records only: no app code, US$0, live AI off, no vendor call. Continues #3220 (FO-6ds concept r2 and its challenge, approved by Lead 18 on 24 Nov, built as #3367) without redoing it.

## What and why
R1.54 is Partial. Measured on main 2a48711c3 (read 6 Dec 15:40 IST), the screens still lack:
* **G1 (QA-888):** the representative cannot countersign. `POST retainers/:id/firm-signing-link` exists; no web file calls it.
* **G2 (W6, row FO-5s):** no "Signed copy" on the retainer card. `retainers/:id/download-link` already answers `signed` and `evidence` (#3536).
* **G3 (new):** the signature-requests list still says "Recorded … no one is emailed", but the door emails every client signer (`any-document/service.ts:150`).
* **G4 (new, Major, live):** "Firm signer (optional)" on an uploaded document makes a request no one can finish. The firm token is dropped, the door is clients-only, and the firm link is retainers-only. It stays "Client signed" for ever; no expiry sweep covers it.

## Files (under `product/`)
* `screens/FO-6ds/concept-addendum-r154-draft.md` (r2): S1 Sign for the firm, S2 Signed copy + Evidence, S3 honest "Sent" words, D-0 hide the firm-signer select now, D-1/S4 later.
* `screens/FO-6ds/design/addendum-r154-board.html`: self-contained board, Sample data.
* `screens/FO-6ds/challenge-addendum-r154.md`: fresh challenger (did not draft). **Build after these changes**, no Blocker, M1-M2 and m1-m7. r2 answers M1, M2, m1-m3, m5-m7; m4 is accepted.
* `design/briefs/FO-6ds-r154.md`: the part-1 start brief (Item, Model, dup check, touch list, completion test, stop rule, RULES, Do it yourself) and a part-2 outline.
* Carried from #3220's head 2da98958b, never on main: `screens/FO-6ds/concept-draft.md`, `challenge.md`, `design/draft-send-for-signature.html`.

## Questions for the tech lead (Lead 39), recommendation first
1. **G4:** (a) PR 1 hides the firm-signer select (D-0), PR 2 adds S4 under its own guard and brings it back; (b) hide it only.
2. **Split:** PR 1 = S1 + S2 + S3 + D-0 (web only, existing routes; closes QA-888 and FO-5s's W6); PR 2 = S4.
3. **Rows:** build S2 under FO-6ds and close FO-5s in the same PR, so the card is touched once.
4. **Focus list:** `tools/focus-check.py` refuses the brief ("FO-6ds, not on the focus list"); `focus-list.md` line 58 lists R1.54 with "FO-6 parts 3+, FO-6d, J-61". The list is the Lead's, so I did not edit it. Add FO-6ds (and FO-5s if Q3 is yes) before the start.
5. **Approval:** approve the addendum r2 (P-223 (4)), so the building lane copies it into `concept.md` as an "Addendum r154" section.

## Duplicate check
Duplicate check: read main 2a48711c3 at 15:40 IST on 6 Dec. `grep -rn "firm-signing-link" web/src` finds nothing. The retainer card and page have no "Signed copy" or "Evidence". There are no open PRs for FO-6ds, FO-5s or QA-888 besides #3220 (parked). No other screens/FO-6ds addendum exists.

## Done when
Done when: `brief-check.sh --brief` exits 0 on the brief (it does) and the Lead approves the addendum and answers Q1-Q5. A builder lane then starts with `design/briefs/FO-6ds-r154.md`. App code starts only after #5288 (merged 6 Dec 09:49 UTC) and #5038 (open, draft) are merged. Check: `brief-check.sh --brief` exits 0 on the brief (it does); `focus-check.py` exits 0 once the Lead adds the row (Q4). Stop after 3 tries on any check and ask.

## Hand-over
6 Dec ~15:5x IST: concept r2, challenge, board and brief are pushed on `claude/fo-6ds-r154-concept-addendum`. The questions are on #3220 as "Question for the tech lead". Next: Lead 39 answers Q1-Q5. Then a fresh `/next screens FO-6ds` lane takes part 1 once #5038 merges. Nothing is in flight in this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTzStktZci3t5Sctoa
