# Journey test, reviewer: R1.52-F2 (QA-926, Reply on a record's email thread; PF-19ms PR 2), 8 Dec 2026

Head reviewed: 2ff7b8d907ca0bcf1613f1bb11f94125e3ef6ab3 · isolated copy `rvf2` on :4443, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0.
Review: `review-f2.md` beside this file.

## Journeys (concept BR-8, BR-9; Lead 42 on #5482: Reply only, no Forward)
1. **Main, Owner (firm mailbox):** open the lead, open the thread, Reply, read the From line, write, Send. Expected: From line before Send, words saying where it went, one send. Held: "From ••••@firm.example" shows before Send; "Reply on its way from ••••@firm.example to client-r@sample.example…"; one outbox row, one `mail.sent` audit line of ids only; focus back on Reply.
2. **Keyboard only:** Tab to the thread, Enter, Tab to Reply, Enter (focus lands in the box), Tab to Send. Held.
3. **Empty:** Send with nothing written: "Write something to send." as an alert, focus back in the box, nothing written. Held.
4. **Wrong role (Read-only, no agent/communication:send-email):** Reply carries the reason "Your role can't send emails — ask a colleague."; pressing it opens nothing; the API answers 403. Held in behaviour. **Not held to the eye:** the button looks the same as an enabled Reply (review finding 1).
5. **Colleague's own mailbox:** reason "This email came to a colleague's own mailbox."; nothing opens; the API answers 403 COLLEAGUE_MAILBOX; the owner of that mailbox gets Reply. Held in behaviour; same look problem (screenshot `screenshots/r3-colleague-greyed-1440.png`).
6. **Error (mailbox not connected, status set to FAILED underneath):** Send shows the server's words under the box ("The mailbox this goes out from is not connected. Connect it again (…), then send."); the typed text stays. Held.
7. **Recovery, double click on Send:** one outbox row (one idempotency key per reply; Send disabled while busy). Held.
8. **Recovery, Escape:** closes the form and returns focus to Reply. The typed draft is gone when Reply is pressed again (review Nit 2).
9. **Across the boundary (the reply joins the thread):** fails on this head: the outbox row stays QUEUED and no OUTBOUND copy is filed (QA-925, owned by R1.52-F1; the builder reports 16/16 with that fix applied locally, not checked by me).

## Automated replay
`tests/check_pf19ms_reply_browser.ts 4443 xr_studio_rvf2`: **14/16**; the two R2 steps fail for QA-925 as stated. axe WCAG 2.2 A/AA clean on the open form at 1440 and 1024; no sideways scroll at 1024. My own break pass (scratch script, not committed): no sideways scroll at 400 px or at 200 % zoom (512 px viewport, scale 2); the only console error was the browser's own "Failed to load resource: 409" line for journey 6, which is expected. Not run with `JOURNEY_STRICT=1` (the check does not use `acceptance/lib/browser.ts`), so LCP/CLS were not measured; no wait over 1 s was seen.

## Data underneath
One `msg_outbox` row per reply (EMAIL, To the lead, TRANSACTIONAL); one `mail.sent` audit line naming the row, the Owner, the email replied to and the firm mailbox, with no subject, body or address; refusals wrote nothing; the server refuses both BR-9 cases on its own (403).

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | The reply is queued and sent from the right mailbox; on this head it never joins the thread (QA-925, R1.52-F1) |
| Next step obvious | 1 | Reply sits under the open thread; the form opens with focus in the box |
| Plain words | 1 | Concept words exactly; the server's 409 words are shown as they are |
| Feedback and state | ½ | Answer words are clear; the greyed Reply does not look greyed (finding 1) |
| Correct data | 1 | One row, one audit line of ids, nothing on refusals |
| Error recovery | 1 | Blank, 409 and double click all recover; Escape loses the draft (Nit 2) |
| Accessibility and screen sizes | ½ | axe clean, keyboard path works, 400 px and 200 % fine; the greyed state is shown only by aria-disabled and a muted line |
| Speed | 1 | No wait over 1 s seen (not measured under JOURNEY_STRICT) |
| Visual quality | 1 | Team controls and layout; the form fits at every width tried |
| Trust and sources | 1 | The masked From line before Send; "Sent" is never claimed before the mailbox sends |

**Score: 8/10, no 0: pass.** Raises: make the greyed Reply look greyed (+½ to feedback and accessibility); land R1.52-F1 so the reply joins the thread (+½ to task).

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); the 16/16 run with QA-925's fix; `graph.mjs` (it rewrites `qa/GRAPH.md`, which this review may not edit).
