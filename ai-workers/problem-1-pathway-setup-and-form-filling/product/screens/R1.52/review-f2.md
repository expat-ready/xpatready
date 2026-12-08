# Review round 1: R1.52-F2 (QA-926, Major: Reply on a record's email thread; PF-19ms PR 2)

Head: 2ff7b8d907ca0bcf1613f1bb11f94125e3ef6ab3 (branch claude/exciting-cray-od95n0) · diff `git diff origin/main...2ff7b8d907` · reviewer context with no part in the build.
Read: root `REVIEW.md`, `product/rules/review-judgement-rules.md`, concept BR-8, BR-9 and Questions 2 and 3 with Lead 42's answers on #5482, QA-926, the server route `api/src/platform/messages/channels/mailbox/reply.ts` (unchanged).
Ran: `tests/check_pf19ms_reply_browser.ts` on isolated copy `rvf2` :4443 (AI off, US$0): **14/16**. The two R2 steps fail for QA-925 (the send channel is not bound to the fake mailbox; owned by R1.52-F1). Plus my own break pass and journey test: `journey-test-reviewer-2026-12-08.md`, **8/10, pass**.
Not a risky PR (no money, permissions model, schema, migration or CI change; the server still decides who may send).

**Summary: 1 Important, 3 Nit, 0 Pre-existing.**

## What holds
* **BR-8 Reply on the thread.** Reply sits under an open thread's messages. The From line "From ••••@firm.example" (the masked mailbox the thread came through) shows before Send. Send posts to the existing `POST /api/platform/emails/:id/reply` with the newest message's id. The answer words name the To and Cc the server chose. "Sent" is never claimed before the mailbox has sent it.
* **BR-9 reasons.** Reply carries the concept's exact words ("This email came to a colleague's own mailbox.", "Your role can't send emails — ask a colleague."). It is kept focusable and opens nothing when pressed. `replyBlocked` (`thread-panel.tsx:26-27`) gives the same answers as the server's `mayUse`: OWN needs no key, FIRM needs agent/communication:send-email, COLLEAGUE is refused. The server refuses both cases on its own (403, checked).
* **Lead 42, answer 3:** Reply only. No Forward and no Move or Un-file (those belong to R1.52-F3).
* **Code.** One idempotency key per reply that is written (`:35`): my double click on Send gave one outbox row, and a retry after a lost answer reuses the key. Send is disabled while busy. Blank text is refused before the call, and the server refuses it again. Server words such as the 409 "not connected" appear under the box with the draft kept. After a send the thread is read again with one query and no per-row requests. The Thread key `messages[0].id` (`:125`) keeps the open state when the thread is read again.
* **Tests fail when a rule is removed.** Drop `replyBlocked` and the colleague step fails. Drop `maySend` and the Read-only step fails. Drop the trim check and the blank step fails. axe is clean at 1440 and 1024. No sideways scroll at 1024 (check), or at 400 px and 200 % zoom (mine).
* **House rules (§9):** every file in the diff belongs to the row (rule 12). No account, key or paid plan (80). Sample data only.

## Findings

**1. Important: the greyed Reply does not look greyed (BR-9 not met to the eye).** Bug class: state shown only to assistive tech. `web/src/modules/platform/mailbox/thread-panel.tsx:69`: the blocked Reply is `variant="outline"` with `aria-disabled`, but the `outline` variant (`web/src/components/ui/controls.tsx:22`) has no `aria-disabled:` styles; only `default` does (`:21`). So a sighted person sees an ordinary Reply button next to a muted line. Pressing it does nothing, and nothing on screen says the button is off. Evidence: `screenshots/r3-colleague-greyed-1440.png` (the Reply button is the same as on an open thread). BR-9: "sees the action greyed with …". The check only reads the `aria-disabled` attribute, so it passes without proving the look.
Fix: when blocked, give the button the greyed look, as `audit/activity-log-page.tsx:184` does (`className={cn(blocked && "opacity-60")}` or the text-muted/surface classes), or add `aria-disabled:` styles to the `outline` variant. Add one step to the check that reads the computed style, for example opacity below 1 or the text-muted colour, so the step fails without the change.

**2. Nit: the answer says "on its way" for every state but SUPPRESSED.** Bug class: state words not mapped. `thread-panel.tsx:44` and `contract.ts:91`. A repeat answer (`repeated: true`, a retry after a lost answer) can come back FAILED or BOUNCED, and the page still says "Reply on its way". Fix: show the on-its-way words only for QUEUED, SENT and DELIVERED, and give FAILED or BOUNCED a plain "Not sent" line.

**3. Nit: Escape throws away the draft without asking.** Bug class: typed work lost. `thread-panel.tsx:36` and `:35`: Escape (or Cancel) closes the form, and the next Reply clears the text (`setText("")` in `start`). A person who presses Escape by accident loses a long reply. Fix: keep the text until it is sent (clear it only after a send), or ask before closing when the box holds text.

**4. Nit: the Read-only step can pass without testing BR-9.** Bug class: test proves nothing on a fallback branch. `tests/check_pf19ms_reply_browser.ts:173-183`: if the Read-only person cannot read the lead's email, the `else` branch passes on a 403 or 404 and never checks the greyed Reply. On this head the real branch ran. A later change to the seed or the read rules would quietly turn the step into a no-op. Fix: fail (STOP) when the Read-only person cannot read the thread, or set the copy up so that they always can.

## Questions (left-out work, P-582)
* **Merge order with R1.52-F1:** while QA-925 stays open, this check is 14/16 on main. If pr-suites runs it, this PR stays red until F1 merges. The two R2 steps are the only proof of BR-8's "the reply joins the thread". I did not check the builder's 16/16 run with F1's fix applied locally.
* **Cc removal (AG-10-9 "staff MAY remove any of them"):** the server accepts `removeCc`, but the screen offers no way to remove a Cc, and it shows To and Cc only after Send. BR-8 asks only for the From line before Send, so this is not a finding. If the Lead wants it, it needs a row.
* **Hint wording:** "Goes to the sender…" (`contract.ts:86`) is not quite right when the newest message is one the firm sent. In that case the server replies to that message's first outside recipient. This is not raised as a fourth Nit (REVIEW.md §3 allows at most 3).

## Could not check
A real screen reader. An intended user's unaided walk (D17, D20 stay with the founder). `graph.mjs`, because it rewrites `qa/GRAPH.md` and this review may write only its own files. BIC-01 to BIC-20 are N/A (concept §4c: a front-office and platform screen).

Reviewer: Changes 2ff7b8d907ca0bcf1613f1bb11f94125e3ef6ab3
