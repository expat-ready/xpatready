# Break report: R1.52-F2 (QA-926, Reply on a record's email thread; PF-19ms (connected mailboxes on the record) PR 2)

Commit under test: `2ff7b8d907` on `claude/exciting-cray-od95n0`. Isolated copy `brf2` on :4447 (AI_LIVE=off, PLATFORM_IDENTITY=local, US$0), stopped after.
Scope: concept BR-8 (thread on the record, Reply) and BR-9 (role limits shown). Out of scope, as briefed: the sent copy not coming back into the thread on a local copy (QA-925, R1.52-F1), Move/Un-file (R1.52-F3), Forward.

**Caveat on what ran.** The working tree held uncommitted edits to `thread-panel.tsx`, `contract.ts` and the check while I ran (someone else's, not mine: keep the draft on Escape, an `aria-disabled` look on Reply, words for SENT/FAILED). The copy served that working tree. Findings m1 and m2 below are about the commit as given and come from reading its code. The working tree already fixes both; the commit does not.
Probe scripts (not committed): `/tmp/claude-0/s/251997037847/scratchpad/brf2/*.mts`; screenshots in the same folder.

## Findings

### M1 (Major): a retry can go out a second time when the thread has a newer message
- Code: `thread-panel.tsx:33` reads `last = t.messages.at(-1)` on every render, and `:43` posts to `/emails/${last.id}/reply`. The client key stays the same across retries (`:35`). But the server's idempotency key is `mailbox-reply:${staffId}:${e.id}:${key}` (`reply.ts:124`, unchanged), and it includes the email id.
- Steps: (1) Send a reply and lose the answer. I tested this by cutting the connection after the server answered: `route.fetch()` then `abort`. The server wrote one outbox row and the page said "Could not send. Please try again." (2) Before you retry, the thread's list gets read again. With global `refetchOnWindowFocus: false` (`lib/api.ts:63`) this still happens two ways: React Query's default `refetchOnReconnect` fires when the network returns, which is exactly when an answer gets lost; and `invalidateQueries` fires after a successful Reply in a second open thread on the same page (`:47`). If the sent copy (once QA-925 is fixed, or in production) or a client's new email has joined the thread, `last` is now a different email. (3) Press Send again.
- Expected: one email to the client. Actual (from the code): a new server key, so a second outbox row and a second email to the same client. This went to the sender's first outside recipient, so the person who gets the copy is the same.
- Not reproduced end to end on a local copy. The fake mailbox does not thread a follow-up delivered with `inReplyTo` (it got its own thread `fake-msg-1010`), and QA-925 keeps the sent copy out. What I did confirm live: the same key with the same email id sends once (see "Held").

### m1 (Minor at commit; fixed in the uncommitted tree): greyed Reply does not look greyed
- `thread-panel.tsx:69` uses `variant="outline"`. In `components/ui/controls.tsx:21-23`, the `aria-disabled:` look is only defined on the `default` variant, so a blocked Reply looks and hovers exactly like a live one. The reason text beside it is the only cue (BR-9 says "greyed").
- Steps: as the Owner, open a thread that came to a colleague's own mailbox and compare its Reply with one on a firm thread.
- In the working tree it measured opacity 0.6 and `cursor: not-allowed`, from a local `className` that is not in the commit.

### m2 (Minor at commit; fixed in the uncommitted tree): Escape or Cancel throws the draft away
- `thread-panel.tsx:35`: `start()` calls `setText("")`. Steps: Reply, write a long answer, press Escape by accident (the textarea handles Escape, `:60`), then press Reply again. The box comes back empty and nothing asks first.

### m3 (Minor): focus drops to the page body while sending and stays there after a failure
- `:63`: Send is natively `disabled` while busy, so the focused button loses focus. Measured: `document.activeElement` was `BODY` during the send. After a 409 (mailbox not connected) the error is announced (role=alert), but focus stays on BODY. A keyboard user has to Tab back in from the top of the page (WCAG 2.4.3, focus order).
- Steps: Tab to Send, press Enter with the reply's response held back for 2 s (or with the mailbox disconnected), then check where focus is.

### m4 (Minor): a reply that is only invisible characters gets sent
- `:40` checks `text.trim()`, and the server's `Text` rule (`reply.ts:49`) does the same. `trim()` does not remove U+200B (zero-width space).
- Steps: type two zero-width spaces and press Send. Actual: one outbox row was written, and the page said "Reply on its way … to client-b@sample.example". The client gets an email that looks empty. Spaces, tabs and newlines alone are refused correctly ("Write something to send.").

### m5 (Minor): text past 100,000 characters is cut off without a word
- `:59` sets `maxLength={100_000}`. Pasting 100,100 characters left exactly 100,000 in the box with no message, so the end of what was pasted is lost unseen. If the length limit is bypassed (a script setting the value), the server's 422 shows a field code: "One field needs a change: text: This is too long…". Only scripts can reach that.

### m6 (Minor): the result line may not be read aloud, and the hint can be wrong
- `:54`: the `role="status"` paragraph is created together with its words, so some screen readers (NVDA, VoiceOver) do not announce a live region that appears already filled. Keep the region mounted, as `Field calm` does (`controls.tsx:61`).
- `contract.ts` `replyHint` says "Goes to the sender". When the thread's newest email is one the firm sent, the server instead replies to that email's first outside recipient (`reply.ts:107-108`), so the hint is wrong in that case.

## What held (tried live on :4447)
- **Double-click and Enter spam:** I double-clicked Send, then pressed Enter 6 times, with the response held back 800 ms. Result: 1 request, 1 key, 1 outbox row, and the "on its way" line.
- **503 then retry:** both requests carried the same key; one outbox row was written and the reply was then shown as on its way.
- **Lost answer then retry, same email:** same key, server answers `repeated`, no second row.
- **Disconnected mailbox:** the 409 words are shown in full, as an alert: "The mailbox this goes out from is not connected. Connect it again (Settings → Connections …), then send." The retry reuses the key.
- **Escape while busy:** it is ignored, the form stays open, and Cancel is disabled. The send finishes and shows its line. Nothing is lost and nothing is sent twice.
- **Spaces, tabs or newlines only:** refused on the page with "Write something to send.", and nothing is written.
- **Non-English text** (Arabic, Chinese, emoji, umlauts): sent.
- **Greyed Reply on a colleague's own mailbox thread:** click, Space and Enter open nothing, and focus stays on Reply. `aria-describedby` points to the reason. The API also refuses (403 COLLEAGUE_MAILBOX, `reply.ts:75`).
- **Read-only role:** Reply is greyed with "Your role can't send emails — ask a colleague." (`:26`; the server refuses too, `reply.ts:76`). I did not run this live in my probes; the existing check `tests/check_pf19ms_reply_browser.ts` covers it. The person's own mailbox thread is offered without the send key, which matches the server's rule (Lead 44). The concept's BR-8 wording differs there; that is not new in F2.
- **Two threads open at once:** sending in A kept B's form open with its draft. No duplicate ids. Each form's name is "Reply: <subject>".
- **Widths:** 400, 1024 and 1440 px, and 200 % zoom (720 px at scale 2), with a 99-character client address and a 300-character word. No sideways scroll with the form open or after sending (scrollWidth equals clientWidth every time). Screenshot: `w-400-1.png`.
- **From line:** it shows the masked mailbox (`From ••••@firm.example`) before Send, and the full address never appears.
