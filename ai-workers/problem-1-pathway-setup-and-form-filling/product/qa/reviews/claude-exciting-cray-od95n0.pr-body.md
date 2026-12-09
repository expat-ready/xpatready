Title: screens: R1.52-F2 (QA-926) — Reply on a record's email thread (PF-19ms PR 2)

No migration, no shared contract changed (the screen calls PF-19mi part 2's existing `POST /api/platform/emails/:id/reply`; no API file changed).

## What and why
QA-926 (Major, qa capability R1.52, 8 Dec): a person could read a lead's or prospect's email threads but not answer them ("Reply is PR 2"). Row R1.52-F2 (Lead 77's draft, Lead 78's BACKLOG; the founder's "Yes, start it", 9 Dec). Concept `screens/R1.52/concept.md` BR-8 and BR-9, walk W5; Lead 42 on #5482: Reply only, Forward and attachments later.

On an open thread in a record's Emails section:
* **Reply** opens a form on the reply box. The From line ("From ••••@firm.example", the mailbox the thread came through, AG-10-62 rule 3) shows before Send.
* **Send** posts to the reply route, answering the thread's newest message, with one idempotency key per reply written (a second click or a retry after a lost answer sends once). The page then says, as a status line, "Reply on its way from ••••@firm.example to client-r@sample.example. It joins this thread once the mailbox has sent it." It never claims "sent" before the mailbox has sent it. Focus goes back to Reply and the thread is read again.
* A blank reply is refused on the page ("Write something to send.", an alert, focus in the box). Escape or Cancel closes the form and nothing is sent.
* **Greyed, with words (BR-9, challenge M4, M5):** on a colleague's own mailbox's thread, "This email came to a colleague's own mailbox."; on a firm mailbox's thread for a role without `agent/communication:send-email`, "Your role can't send emails — ask a colleague." The button stays focusable (aria-disabled with the reason as its description) and opens nothing. The server refuses both too (403).
* The server's own words are shown on any refusal (for example 409 "The mailbox this goes out from is not connected…").
* React keys for threads are now the thread's first message id, not its position, so an open thread and its reply status stay on the same thread when a reply reorders the list.

Threading and audit are the server's (PF-19mi part 2): the outbox row carries the original's thread, In-Reply-To and References; `mail.sent` is written with ids only; the mailbox's sync brings the sent copy back, filed OUTBOUND on the same record under the same thread.

Files: `web/src/modules/platform/mailbox/thread-panel.tsx` (ReplyBox), `web/src/modules/platform/mailbox/contract.ts` (words, `ReplyAnswer`, `KEY.sendEmail`), new `tests/check_pf19ms_reply_browser.ts`, `web/src/MODULE.rows/R1.52-F2.md`.

## Plan
One S PR, screens only. Use the reply route as it is. Do not touch the mail port's local stand-in or the send channel (R1.52-F1), and add no Move or Un-file (R1.52-F3).

## Done when
- `zsh studio/tools/isolated.sh pf19msr 4472 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf19ms_reply_browser.ts 4472 xr_studio_pf19msr` exits 0, and these steps pass:
  - R1: by keyboard, Reply → From line → Send. The page names the To. Underneath, one outbox row (EMAIL to the lead, TRANSACTIONAL) and one `mail.sent` audit line naming that row, the person, the email replied to and the mailbox, with ids only.
  - R2: the reply is SENT and filed OUTBOUND on the same lead under the original's thread key, and it shows inside that thread.
  - BR-9 fails, each with the API's 403: a Read-only role and a colleague's own mailbox.
  - A blank reply and Escape send nothing.
  - axe is clean at 1440 and 1024, with no sideways scroll.
- The mutation below fails the check.
- ci, pr-rules and pr-suites are green, and a fresh reviewer's `Reviewer: Approve <full sha>` names the head.
- Stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- **On the merged head (main with R1.52-F1 #6106 and R1.52-F3 in; Lead 86's go to resolve thread-panel.tsx keeping both sides):**
  - `check_pf19ms_reply_browser.ts`: **26/26, exit 0, three runs in a row** after the round-5 fixes (24/24 at 474bb7e; 22/22 at 07c4e15; 23/23 at 1f901ef, though the round-4 reviewer saw 22/23 once there, which was finding 10). R2 passes: the reply is SENT and filed OUTBOUND in the same thread on the same lead.
  - `check_r152f3_refile_browser.ts`: 19/19, exit 0, also after the round-4 fixes.
  - `check_pf19ms_browser.ts`: 45/45, exit 0.
  - The Reply check's own port moved to 4442, in the screens range.
- Earlier, before F1 merged:
- `check_pf19ms_reply_browser.ts` on this head: **20/22, exit 1, twice** (14/16 at 2ff7b8d). The two failures are R2 (the reply joining the thread). The outbox row stays QUEUED, "send failed: try n of 5": this is **QA-925**, where the local send channel is not given the fake mailbox that connect and sync use. R1.52-F1 owns that fix.
- With QA-925's fix applied locally and **not committed**, the same check was **16/16, exit 0**. That fix gave `withMailbox` the binding's fake port and secret box on local. The reply was SENT, and the sync filed it OUTBOUND as `fo-lead:<id>` under thread `fake-msg-1001`, the original's. Simulation tries: 3 (the third passed).
- `check_pf19ms_browser.ts` (PR 1's suite, on the panel this PR changes): 45/45, exit 0 (at 2ff7b8d).
- run-suites.sh --changed selected every browser suite ("thread-panel.tsx: no route found"). Per /next §4, only the touched files' suites ran here; CI runs the rest.
- graph.mjs --check: exit 0. count-any.mjs --against origin/main: 413 = base. tsc and eslint on web: exit 0.

## Mutation
Mutation: in `thread-panel.tsx` `replyBlocked`, drop the COLLEAGUE case (`t.mailbox === "COLLEAGUE" ? WORDS.colleagueMailbox :`). The check's "BR-9/M5 fail" step then fails (Reply is offered on a colleague's own mailbox's thread). Result: see the PR comment.

## Explainer
Staff could read a client's emails on the client's record but had to leave the app to answer. Now they press Reply under the email, see which address it goes out from, write, and press Send. The reply goes from the firm's connected mailbox, is recorded on the audit trail, and appears in the same conversation on the record once the mailbox has sent it. People who may not send see why, instead of a missing button.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("Reply", "QA-926", "PF-19ms PR 2"), open PRs (only #6104, the records PR that adds this row), main's code (`grep -rn "emails/.*reply\|data-email-reply" web/src`: no match) and qa/BUGS.md (QA-926 is this row); none.

## On the demo
:4400 → a lead whose email was filed (Settings → Connections → connect the test mailbox first) → Emails → open the thread → Reply → write → Send. On a copy without Gmail the reply stays on its way until R1.52-F1 (QA-925) merges.

## Cost and context
US$0: no model call, live AI off. Context: about 40% of this lane's window.

## Review
- Round 1 (fresh screen-reviewer, 2ff7b8d907ca0bcf1613f1bb11f94125e3ef6ab3): Changes, 1 Important, 3 Nit (`screens/R1.52/review-f2.md`); journey score 8/10.
  - I1: the greyed Reply did not look greyed (the outline variant has no aria-disabled style). Fixed: `aria-disabled:opacity-60` and a not-allowed cursor. The check now reads the computed opacity and fails without it.
  - Nit 2: a repeat that answers FAILED, BOUNCED or SENT was called "on its way". Fixed: each state has its own words.
  - Nit 3: Escape or Cancel threw the draft away. Fixed: the draft stays for the next Reply, and a check covers it.
  - Nit 4: the Read-only step could pass on a fallback branch. Fixed: it fails unless the person can read the thread.
  - The hint now says "the client on this email" (the reviewer's note on the wording).
- Breaker (screen-breaker, 2ff7b8d): 1 Major, 6 Minor, no Blocker (`screens/R1.52/break-report-f2.md`).
  - M1: a retry could post to a newer email in the thread, which means a new server key, so a second send. Fixed: the email and the key are pinned when the reply is started and kept until the server has answered it. Check step "break M1" (rewritten after review round 2's I5): the first answer is lost after the server wrote the row, the list is read again and shows a newer message in the thread, and the retry still answers the first email with the same key, giving one row. Mutation: posting to the newest message instead (`last.id`) fails that step, 18/22.
  - m1 and m2: the same as review I1 and nit 3, already fixed.
  - m3: focus is back in the box after a failed send (check step).
  - m4: zero-width characters alone are refused on the page (check step).
  - m5: past 100,000 characters the page says so, never cuts silently.
  - m6: the status line stays mounted, so its words are announced; the hint wording is fixed.

- Round 2 (fresh screen-reviewer, diff 2ff7b8d..35e94a0): Block, 1 Important, 2 Nit; journey score 9.5/10. Every round-1 and breaker finding was confirmed fixed.
  - I5: the "break M1" step passed without the fix. Fixed: the re-read step above, which fails on the mutation.
  - Nit 6: a stopped or failed answer emptied the box. Fixed: the words are kept.
  - Nit 7: the email was pinned at Reply, not at the first Send. Fixed: it is now pinned at the first Send.
  - Also fixed: after Send, focus sometimes stayed on the page instead of Reply. A frame callback ran before Reply was back on screen; an effect now moves focus after the change. Two runs at 20/22, the QA-925 steps only.

- Round 3 (fresh Opus reviewer, whole head 07c4e15; Lead 86's go): Changes, 1 Important, 0 Nit; journey score 9.5/10. The merge with R1.52-F3 was found correct, and every earlier finding stays fixed.
  - Finding 8: a reply edited after a lost answer was called "on its way", but the client got the first words (the server answers a repeat with its first row). Fixed: the page remembers the words of the first Send. A repeat of edited words now says "Your first Send had already gone, as first written. The changes after it were not sent. …", keeps the edit in the open box, and writes no second row.
  - Check step "break 8": 23/23 with the fix; 22/23 on the old page, with that step failing.

- Round 4 (fresh Opus reviewer, whole head 1f901ef): Changes, 2 Important; journey score 9/10. The merge and findings 1 to 8 still hold.
  - Finding 9: a failed Send that never reached the server kept the reply's key, so an edit and resend could go twice. Fixed at the root:
    - A refusal (4xx) wrote nothing, so the box stays editable and the next Send is a new reply with a new key.
    - Any other failure (no answer, 5xx) leaves the outcome unknown, so the words are locked, with a sentence saying why, until a retry is answered. A retry therefore sends the same words at most once.
    - Two check steps cover this, and both fail on the old page (21/24).
  - Finding 10: the main pass step accepted only "on its way", but that Send retries a written row, so the worker may already have sent it. It now accepts "on its way" or "sent".
  - The test's route teardown now waits for an in-flight re-read, which fixed one crash ("Route is already handled").
- Round 5 (fresh Opus reviewer, whole head 474bb7e): Changes, 2 Important; journey score 9/10. Fixed with Lead 86's go:
  - Finding 11: words could be typed while a Send was on its way, then sent stale under the same key or wiped on success. The box is now read-only while a Send is busy, and a success empties it only if the words are still the ones sent.
  - Finding 12: a 4xx answer to a retry dropped the key, though the server checks mailbox, rights and recipients before the key. A refusal now clears the key only on a first Send; after an unknown outcome the key and the lock stay.
  - Two check steps cover these, and both fail on the old page (24/26).

## Questions
- Question for the tech lead (from the reviewer): the server accepts `removeCc` (AG-10-9 lets staff remove any Cc), but no screen offers it yet. BR-8 does not ask for it. My recommendation is a follow-up row with Forward.
- Question for the tech lead: R2, the reply joining the thread on a local copy, needs QA-925's fix from R1.52-F1. My recommendation is that this PR waits for R1.52-F1 to merge, then merges main in and re-runs (expected 16/16, as in the local simulation). Marking R2 as known-failing would hide the Done when. If F1 is far off, the other option is to split R2 into F1's PR as its walk.

Card unchanged: web/src/MODULE.md, with the row's items in `web/src/MODULE.rows/R1.52-F2.md`.

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd26vBQYKYMxV1tiA
