# Journey test: FO-5p (retainer preview with a real record), R1.45 (firm templates, preview with a real record). Reviewer, 30 Nov 2026

PR #4374 at `39b1440edc303618c638a481b5aa26dd681bafae`. This row is API-only (no screen; the preview button is not built), so the walks are API calls made as a person's client would make them, on an isolated copy `rv45` on :4437, never :4400. The copy is stopped and its database dropped.

## Journeys
1. **Main.** The Owner (user-R) chooses their own prospect and previews a retainer template with a fee. Expected: a filled `.docx`, marked, with the gaps beside it, and nothing stored. **Held** (J-45 R1; check D2, D4).
2. **Alternate.** The same template with no record chosen. Expected: the Sample record's made-up values, marked, no gaps. **Held** (D2 fail, D3 fail).
3. **Empty value.** No fee amount, and the client's phone empty. Expected: the fee listed as blocking Send, the phone listed as missing. **Held** (D3; J-45 R1). The fee's label reads "Fee rows (loop: {#fees} … {/fees})" (review Nit 4).
4. **Wrong role.** The Case Officer (own records only) asks for the Owner's prospect. Expected: 404, naming nothing. **Held** (D1; J-45 R1 fail).
5. **Error.** The test email's body names an address (`to`). Expected: 422 on that field, nothing sent. **Held** (D5; J-45 R2).
6. **Send me a test, through the real mail path.** Expected: one email to the caller's own address with "[Test]" in the subject, and one note on the template's history. **Held:** 200 in 0.16 s, one outbox row, one audit line.
7. **Break it: a hostile file.** A template whose page setup carries a tracked change (`w:sectPrChange`). Expected: marked on every page, or refused. **Failed:** 4 pages, 0 marks (review Important 1).
8. **Break it: a slow send.** Not run, because no slow mail adapter is available. Read from the code instead: the send runs inside the note's transaction and commits on its own connection, so a timeout after the send leaves the email sent with no note and the caller gets a 500 (review Important 2).

## Data underneath
* After the previews, the counts of retainers, versions, fee rows, audit lines, events and files are unchanged (D4). A draft moves them (the control).
* The test email writes one `msg_outbox` row and one `retainer.template.test_sent` line on `fo_retainer_template`. Nothing is written on the prospect.
* The server enforces roles: 404 for records the person may not open.

## Score (API-only: accessibility and visual quality do not apply; 6 of 8 scored, scaled to 7.5/10)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 6 |
| Next step obvious | ½ | The gaps say what blocks Send, but there is no screen yet to act on them |
| Plain words | ½ | The fee gap's label shows template syntax (Nit 4) |
| Feedback and state | 1 | `stored: false`, `no-store`, `sentTo`; a held email is not reported (Nit 5) |
| Correct data | ½ | Real values match the database, but a template with a tracked page-setup change comes back unmarked (Important 1) |
| Error recovery | ½ | Fields are refused by name, but a send timeout leaves the email sent with no note and a 500 (Important 2) |
| Accessibility, screen sizes | N/A | No screen |
| Speed | 1 | Test email 0.16 s; preview well within the budget |
| Visual quality | N/A | No screen |
| Trust and sources | 1 | Sample values labelled; the mark is named in the answer; the note holds no personal data |

**7.5/10. Below the pass line of 8.** To raise it, most valuable first:
1. Close the unmarked path (Important 1).
2. Move the send out of the note's transaction (Important 2).
3. Use a plain gap label (Nit 4).

## Not tested
* A screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
* Microsoft Word rendering (LibreOffice only).
* The SES adapter.

---

## Round 2 re-score at `9297c46374c97f5ada1d2d9188a59911c47759a0` (diff only)
No live copy this round. The changed journeys are re-judged from `check_fo5p_preview.ts` (25/25), which runs the real render path through `preview.preview`.
* **Journey 3, empty value:** the fee gap now reads "Fee". **Held.**
* **Journey 6, Send me a test:** `held` is now in the answer. **Held.**
* **Journey 7, break it with a hostile file (`w:sectPrChange`):** marked on every section, and no page-setup history is left in the file. The same check against round-1 `mark.ts` fails (both sections unmarked). **Held** (was Failed).
* **Journey 8, break it with a slow send:** still not run live. Read from the diff: with MessagesMail, the note and the outbox row commit together and dispatch runs after the commit. A slow store or a timeout rolls both back and nothing is sent, so a retry is safe. **Held by reading.**

| Criterion | R1 | R2 | Evidence |
|---|---|---|---|
| Task completed | 1 | 1 | Journeys 1, 2, 6 |
| Next step obvious | ½ | ½ | There is still no screen to act on the gaps |
| Plain words | ½ | 1 | The label reads "Fee" (D3) |
| Feedback and state | 1 | 1 | `held` is now returned |
| Correct data | ½ | 1 | Tracked page-setup template marked (D2) |
| Error recovery | ½ | 1 | Note and email commit together; a refusal rolls the note back (D5) |
| Speed | 1 | 1 | Unchanged |
| Trust and sources | 1 | 1 | Unchanged |

**7.5 of 8 scored, scaled: 9.4/10** (pass line 8). Accessibility and visual quality are N/A (no screen).
