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

## Round 2

Head: 35e94a03a7c162b69a08b11bb0d26feaada0b2ea · diff only, `git diff 2ff7b8d907..35e94a03a7` (REVIEW.md §6, P-277: diff-only round 2): `thread-panel.tsx`, `contract.ts`, `tests/check_pf19ms_reply_browser.ts`, plus records. Answers read from the PR body's "Review" section (`qa/reviews/claude-exciting-cray-od95n0.pr-body.md`).
Ran: `tests/check_pf19ms_reply_browser.ts` on isolated copy `rvf2b` :4443 (AI off, PLATFORM_IDENTITY=local, US$0): **19/21**. The two failures are the R2 steps (outbox row stays QUEUED, no OUTBOUND copy filed): QA-925, owned by R1.52-F1, accepted by the brief and not a finding here. Plus my own probes (scratch, not committed: `/tmp/claude-0/s/251997037847/scratchpad/rv2/p.mts`, `/tmp/claude-0/s/251997037847/scratchpad/rv2/p2.mts`). Copy stopped after.
Not a risky PR (no money, permissions model, schema, migration or CI change).

**Summary: 1 Important, 2 Nit, 0 Pre-existing.**

### Round-1 findings and breaker findings: status
| Finding | Status | Evidence |
|---|---|---|
| 1 (Important) greyed Reply not greyed | **Fixed, root cause** | `thread-panel.tsx:83` adds `aria-disabled:opacity-60`, a not-allowed cursor and no hover fill. The check reads the computed opacity (`0.6`) on both BR-9 steps (Read-only, colleague's mailbox), and `< 0.9` would fail without the class. |
| 2 (Nit) "on its way" for every state | Fixed | `:53-56`: SUPPRESSED, FAILED/BOUNCED, SENT/DELIVERED and QUEUED each have their own words (`contract.ts` `replySent`, `replyFailed`). Probe: a mocked FAILED answer shows "Not sent: the mailbox could not send this reply…" in the warn tone. |
| 3 (Nit) Escape threw the draft away | Fixed | `:41` keeps text, key and email across Escape. Check step "a draft closed by Escape is still there on the next Reply" passes. |
| 4 (Nit) Read-only step could pass on a fallback | Fixed | The `else` branch is gone. The set-up step now fails unless the Read-only person reads the lead's email (200 on this run). |
| Breaker M1, retry to a newer email = second send | **Code fixed, root cause; test does not prove it**, see finding 5 | `:41`, `:51`: the email id and key are pinned at Reply and cleared only after the server answers (`:57`). My probe `p2.mts`: the first answer is lost after the row is written. A successful reply in a second open thread then re-reads the list, and I add a newer email (E2) to the first thread. The draft survives, and the retry posts to E1 with the same key, so it is answered from the first row (no second row for that reply). |
| Breaker m1, m2 | Same as 1 and 3 | — |
| Breaker m3, focus after a failed send | Fixed | `:62`. Check step "break m3" passes. |
| Breaker m4, zero-width text sent | Fixed on the page | `:47`. Check step passes, and nothing is written. The server's own `Text` rule (`reply.ts:49`, unchanged) still accepts it through the API. That is outside this diff and the server decides again, so it is not raised. |
| Breaker m5, silent cut past 100,000 | Fixed | `maxLength` removed, and `:48` says so on Send. Probe: 100,050 characters kept in the box, "This reply is longer than 100,000 characters. Shorten it, then send." as an alert, focus in the box, 0 rows. |
| Breaker m6, status not announced; hint | Fixed | `:68`: the `role="status"` paragraph stays mounted (`sr-only` while empty). The hint now says "Goes to the client on this email…", which also answers my round-1 wording note. |

### New findings (all in the diff)

**5. Important: the "break M1" check step passes without the M1 fix.** Bug class: test proves nothing. `tests/check_pf19ms_reply_browser.ts:142-175`. The step loses the first answer and retries, but nothing re-reads the thread in between. QA-925 keeps the sent copy out, and no new email is delivered. So `t.messages.at(-1)` is still E1 on the retry. On 2ff7b8d the key already survived a retry (round 1 confirmed this), so `posts[0] === posts[1]` held there too. Put back `last.id` in place of `target.current` at `thread-panel.tsx:51` and the step still passes. The PR body states this step as the proof for M1, and M1 is a second email to a client. The fix itself is right (see the table), so this is about the proof only.
Fix: before the retry, make the thread re-read with a newer email in it, then assert the retry still posts to E1 with the first key. My `p2.mts` does this in about 10 lines. It opens a second thread with a draft, routes `**/api/platform/emails?kind=*` to add a second real email id to the first thread's `messages`, and sends the second thread's draft, which calls `invalidateQueries` and re-reads the list. Then it retries. It checks that the newer message is on the page before the retry, and that only one row was written for that reply. With `last.id` back in place, that step fails.

**6. Nit: a "Not sent" answer throws the draft away.** Bug class: typed work lost. `thread-panel.tsx:57` clears the text (`setText("")`) after every answer. That includes FAILED, BOUNCED and SUPPRESSED, whose words ask the person to "reply again". Probe: after a mocked FAILED answer, the next Reply opened an empty box. Fix: keep the text (and start a fresh key) when the answer is FAILED, BOUNCED or SUPPRESSED. Clear it only for QUEUED, SENT or DELIVERED.

**7. Nit: a kept draft stays pinned to the email that was newest when Reply was first pressed.** Bug class: stale target. `thread-panel.tsx:41` sets `target` at `start()`, and Escape keeps it. Say a new client email joins the thread after Escape and before any Send. The person reopens the draft under the newer message, but it replies to (and picks its To from) the older one. Fix: pin `target` at the first Send attempt (`if (!target.current) target.current = last.id` in `send`), not at `start()`. M1's guarantee stays, because the pin still holds from the first post.

### Journey test (reviewer, round 2: the changed behaviour only)
I walked the changed parts with the check and my probes: the greyed look on both BR-9 cases (opacity 0.6), the draft kept across Escape, zero-width and over-long text refused with focus in the box, focus back in the box after a lost answer, the retry after a re-read going to the first email once, and the FAILED words. axe is clean at 1440 and 1024, with no sideways scroll at 1024 (check). Not rerun by me: 400 px and 200 % zoom, and a real screen reader for the mounted status line.

| Criterion | R1 | R2 | Why |
|---|---|---|---|
| Task completed | ½ | ½ | The reply still does not join the thread on a local copy (QA-925, R1.52-F1) |
| Next step obvious | 1 | 1 | — |
| Plain words | 1 | 1 | New words are plain; the hint is fixed |
| Feedback and state | ½ | 1 | Greyed looks greyed; each answer state has its own words |
| Correct data | 1 | 1 | One row per reply, including the re-read retry |
| Error recovery | 1 | 1 | The draft is kept on Escape and on errors. It is lost after a "Not sent" answer (Nit 6) |
| Accessibility and screen sizes | ½ | 1 | Visible greyed state, focus kept after failure, status region mounted |
| Speed | 1 | 1 | No wait over 1 s seen |
| Visual quality | 1 | 1 | — |
| Trust and sources | 1 | 1 | "Sent" only for SENT/DELIVERED |

**Journey score: 9.5/10, no 0: pass.**

### Questions (left-out work, P-582)
* My round-1 questions (merge order with R1.52-F1; Cc removal) are answered in the PR body as questions for the tech lead. Nothing new.

### Verdict
Round 2 is the last round (REVIEW.md §6). Finding 5 is still open, so the verdict is Block, and the tech lead decides. To fix: one check step that re-reads the thread before the retry and fails with `last.id` put back. Nits 6 and 7 do not block.

Reviewer: Block 35e94a03a7c162b69a08b11bb0d26feaada0b2ea

## Round 3 (fresh reviewer, whole head)

Head: 07c4e15948591b67c40d0cd653b98d57ccf52533 · whole change, `git diff origin/main...07c4e15948` (merge base 83692978c5; main has not touched `mailbox/` since it). A fresh reviewer context, under REVIEW.md §6 (Lead 86, 9 Dec: "a fresh Opus 5.5 medium reviewer reviews the whole branch"). Code read: `thread-panel.tsx`, `contract.ts`, `tests/check_pf19ms_reply_browser.ts`, the module row. Context read: `refile.tsx`, the server's `reply.ts` (not changed), concept BR-8 and BR-9.
Ran, all with AI off, US$0, each copy stopped after:
* `check_pf19ms_reply_browser.ts` on `rvf3` :4444: **22/22, exit 0**. R2 now passes, so the reply joins the thread and QA-925 is closed by R1.52-F1.
* `check_r152f3_refile_browser.ts` on `rvf3b` :4445: **19/19, exit 0**.
* My own probe on `rvf3c` :4446 (scratch, not committed: `/tmp/claude-0/s/251997037847/scratchpad/rv3/probe.mts`).
Not a risky PR: no money, permissions model, schema, migration or CI change, and the server still decides who may send.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

### The merge with R1.52-F3 (Move/Un-file), Lead 86's ruling
Both sides are kept, and the merge breaks neither:
* Each open message still carries F3's `actions?.(m)`, at `thread-panel.tsx:127`. The check finds 2 refile groups on a 2-message thread.
* `heading` ref, `useRefile(..., () => heading.current)` and `{refile.overlays}` are all kept (`:142-143`, `:150`, `:160`).
* `ReplyBox` sits after the `<ol>`, inside the `id` that the disclosure's `aria-controls` points to (`:121-132`).
* The Thread key is still `messages[0].id` (`:157`).
* F3's refresh invalidates the `["pf","emails"]` prefix (`refile.tsx:158`), so it also covers Reply's `queryKey`.
* Probe: with a draft open, Move… opens its dialog. Escape closes it, focus returns to Move…, and the draft ("Draft during Move.") is still in the box.
* F3's own check passes 19/19 on this head.

### Earlier findings: still fixed on this head
| Finding | Status on 07c4e159 | Evidence |
|---|---|---|
| 1 (Important) greyed Reply not greyed | Fixed | `:98` `aria-disabled:opacity-60` …; check measures opacity 0.6 on both BR-9 cases |
| 2 (Nit) words per state | Fixed | `:65-68` |
| 3 (Nit) draft lost on Escape | Fixed | `:52-53`; check step passes |
| 4 (Nit) Read-only fallback | Fixed | `tests/…:236` requires 200 |
| 5 (Important) M1 step proved nothing | **Fixed** | `tests/…:194-230`. A second open thread's send re-reads the list, and a routed list adds a newer real email id (EM2) to the first thread. Then the step retries. If `last.id` is put back at `:60`, the retry posts to EM2, so `mPosts.length` would be 1 and EM2's rows would be 2, and the step fails. On this head it passes, with both posts showing the same email and the same key. |
| 6 (Nit) "Not sent" throws the draft away | Fixed | `:72-73` clears only for QUEUED, SENT or DELIVERED |
| 7 (Nit) target pinned at Reply | Fixed | `:60` pins at the first Send |
| Breaker M1, m3–m6 | Fixed | `:60`, `:77`, `:58`, `:59`, `:83` |

### New finding

**8. Important: after a lost answer, an edited reply is answered as sent, but the client gets the earlier text.** Bug class: stale idempotent payload (the shown state does not match the data). `thread-panel.tsx:60` keeps the key and target across edits until an answer arrives. The server's key (`reply.ts:124`) covers the email and key but not the text, so a retry after the first row was written answers that row (`repeated: true`), with the first text. The page then shows "Reply on its way … to client-p@sample.example" (`:68`) and empties the box (`:73`). Nothing tells the person that their changes were not sent.
Probe on :4446:
1. Write "Version A of the reply." and press Send. The first answer is lost after the row is written (route `fetch` then 503).
2. Edit the text to "Version B, corrected: send the passport only." and press Send again.
3. Result: 1 outbox row, the "on its way" line, and an empty box. After the sync, the thread's OUTBOUND message reads **"Version A of the reply."**
So the person believes the corrected words went to the client, and they did not. This is a bug the change adds (§3), not wording, so it is Important. Keeping the key is right, because it stops a second email (M1). Only the claim and the lost edit need fixing.
Fix: at the pin on `:60`, also keep the text that was posted (`sentText.current = text`). When the answer has `a.repeated && text !== sentText.current`, show a warn line such as "Your first Send had already gone, as first written. The changes after it were not sent." and keep the box's text, so the person can send it as a new reply. Add a check step for my probe's flow: lose the answer, edit, retry. The step asserts the warn words, the kept text and one row, and it fails on this head.

### Journey test (reviewer, whole head)
Journeys:
* Owner, keyboard only: open the lead's thread, Reply, check From, blank refused, Escape keeps the draft, Send, the reply joins the thread.
* Lost answer, then retry (same text, and edited).
* Re-read before the retry (M1).
* Read-only person: greyed Reply with the reason.
* A colleague's own mailbox: greyed, and its owner may reply.
* A draft open while Move… is used (the step across to F3).
* 400, 1024 and 1440 px.

The check covers most of these, and my probe covers the rest. axe is clean at 1440 and 1024. No sideways scroll at 1024, or at 400 px with a 300-character word. The only console error in the probe was my own mocked 503.

| Criterion | Score | Why |
|---|---|---|
| Task completed | 1 | R2 passes: the reply is sent and joins the lead's thread |
| Next step obvious | 1 | Reply under the thread; From shown before Send |
| Plain words | 1 | — |
| Feedback and state | 1 | Words per outbox state; status line kept mounted |
| Correct data | ½ | One row per reply. An edit after a lost answer is dropped while the page says the reply is on its way (finding 8) |
| Error recovery | 1 | The draft is kept on Escape, on errors and on "Not sent". Focus returns to the box |
| Accessibility and screen sizes | 1 | Greyed look plus aria-disabled with a reason; keyboard path; 400/1024/1440 |
| Speed | 1 | No wait over 1 s seen |
| Visual quality | 1 | — |
| Trust and sources | 1 | "Sent" only for SENT/DELIVERED; the masked From |

**Journey score: 9.5/10, no 0: pass.**

### Questions (left-out work, P-582)
* None new. Cc removal (AG-10-9) and Forward (Lead 42, answer 3) are left out as before. The PR body asks the tech lead about them.

### Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). The `JOURNEY_STRICT=1` run, because the check does not use `acceptance/lib/browser.ts`.

### Verdict
Finding 8 is open, and its fix is clear (a few lines plus one check step), so the verdict is Changes, not Block. Everything else holds, including the merge with R1.52-F3.

Fresh reviewer: Changes 07c4e15948591b67c40d0cd653b98d57ccf52533

## Round 4 (fresh reviewer, whole head 1f901ef)

Head: 1f901efedf8d9a86afe64df80108d0197efbf064. I reviewed the whole change, `git diff origin/main...1f901ef`, as a new reviewer context under REVIEW.md §6 (Lead 86, 9 Dec). I had no earlier round on this PR. I read earlier rounds only to confirm their findings are still fixed.
* Code read: `thread-panel.tsx`, `contract.ts`, `tests/check_pf19ms_reply_browser.ts` and the module row.
* Context read: the server's `reply.ts` and `Messages.dispatch` (neither changed), concept BR-8 and BR-9, and Lead 42 on #5482 (Reply only, no Forward).

Ran with AI off and US$0. Each copy was stopped afterwards.
* `check_pf19ms_reply_browser.ts` on `rvf4` :4444, three runs:
  * Run 1: **22/23, exit 1**.
  * Runs 2 and 3: **23/23, exit 0**.
* `check_r152f3_refile_browser.ts` on `rvf4b` :4445: **19/19, exit 0**.
* My own probe on `rvf4c` :4446 (scratch, not committed: `/tmp/claude-0/s/251997037847/scratchpad/rv4/probe.mts`).

This is not a risky PR. It does not touch money, the permissions model, the schema, a migration or CI, and the server still decides who may send.

**Summary: 2 Important, 0 Nit, 0 Pre-existing.**

### The merge with R1.52-F3 (Move/Un-file)
Both sides are kept, and the merge breaks neither:
* Each message still carries F3's `actions?.(m)`.
* The `heading` ref, `useRefile` and `refile.overlays` are kept.
* `ReplyBox` sits inside the disclosure's `aria-controls` target.
* The Thread key is still `messages[0].id`.
* F3's check passes 19/19 on this head.

### Earlier findings: still fixed on this head
Findings 1–7 and breaker M1 and m3–m6 still hold. Evidence: the check's steps for each pass on runs 2 and 3, and the code is unchanged since round 3 except at `:42-44`, `:62` and `:66-72`.

**Finding 8** (an edit after a lost answer reported as sent) is fixed for the case it named. The check step "break 8" passes. My probe below shows a neighbouring path that the fix gets wrong: see finding 9.

### New findings

**9. Important: after a Send that never reached the server, an edit and then a lost answer, the reply is said not to have gone. "Send again" then sends it to the client a second time.**
* Bug class: stale idempotent payload (wrong claim about what was sent). This is the root cause of finding 8, not fully fixed.
* `thread-panel.tsx:62` sets `sentText` only when the key is first pinned. The key stays pinned after any failed Send (`:84-85`), including one that wrote nothing.
* So `sentText` holds the words of the first *attempt*, not the words of the attempt the server *wrote*. `:69` then compares the box's words against the wrong text.

Probe on :4446, Owner, a lead's firm-mailbox thread:
1. Write "Version A." and Send while offline (route aborted). The page shows "Could not send. Please try again." There are 0 outbox rows.
2. Edit the text to "Version B." and Send. The server writes the row, but the answer is lost (503). There is 1 row, holding B.
3. Send again without any edit. The answer is `repeated`, and since "Version B." !== "Version A.", the page says **"Your first Send had already gone, as first written. The changes after it were not sent. Send again to send this version as a new reply."** The box keeps "Version B.". There is still 1 row.
4. Do what the page says and press Send. The page shows "Reply on its way …". There are now **2 rows, both "Version B."**: the client gets the same reply twice.

Posts seen: `K|Version A.`, `K|Version B.`, `K|Version B.`, `K2|Version B.`.

Fix:
* (a) A refusal that the server answered (`StaffApiError` with status < 500: 403, 404, 409 or 422, all thrown before or inside a rolled-back transaction in `reply.ts`) wrote nothing. In that case, clear `key`, `target` and `sentText` in the `catch`, so the next Send pins afresh with its own words.
* (b) After an unknown outcome (a network error, or 5xx), the page cannot know which words went. Choose one:
  * make the box read-only until a retry is answered (one line: "Send again to finish sending this reply; you can change it once it has gone"), or
  * keep every text posted under the key, and when they differ, say that an earlier version went without claiming which one.
* Add a check step for this probe's flow (offline, edit, lost answer, retry, then the page's own advice). The step asserts one row and no "not sent" claim, and it fails on this head.

**10. Important: the Done-when check is flaky. Its main pass step races the send worker.**
* Bug class: test races a background job.
* `tests/check_pf19ms_reply_browser.ts:166` requires the exact "Reply on its way … It joins this thread once the mailbox has sent it." wording.
* That Send is the retry after a lost answer (`:145-150`). The first post already wrote the row and queued its job (`Messages.dispatch`, `messages.ts:235-242`). If the worker sends it before the retry, the repeat answers `state: SENT`, and the page then (correctly) says "Reply sent from ••••@firm.example to client-r@sample.example."

My run 1 failed exactly so: `{"doneText":"Reply sent from ••••@firm.example to client-r@sample.example.", …}`, 22/23. Runs 2 and 3 passed. The page behaves correctly here, but a check that passes on a re-run hides real breaks, so the PR's "23/23" is not reliable proof.

Fix: in that step, accept either the queued or the sent wording, since both are true for a repeat. Alternatively, assert the queued wording on a first Send with no lost answer, and keep the lost-answer retry as its own step that accepts either.

### Journey test (reviewer, whole head; `.claude/skills/journey-test`, reviewer role)
Journeys:
* Owner, keyboard only: open the lead's thread, Reply, check the From line, a blank Send refused, Escape keeps the draft, Send, the reply joins the thread.
* Lost answer, then retry: the same text, then edited text.
* Offline, then edit, then lost answer, then retry (finding 9).
* Re-read before the retry (M1).
* Read-only person: Reply greyed with the reason.
* A colleague's own mailbox: Reply greyed, while its owner may reply.
* 1440 and 1024 px.

The check covers these, plus my probe. axe is clean at 1440 and 1024, with no sideways scroll at 1024.

| Criterion | Score | Why |
|---|---|---|
| Task completed | 1 | R2 passes: the reply is sent and joins the lead's thread |
| Next step obvious | 1 | Reply under the thread; From shown before Send |
| Plain words | 1 | — |
| Feedback and state | 1 | Words per outbox state; the status line is kept mounted |
| Correct data | ½ | One row per reply, except finding 9's path, which sends the same reply twice |
| Error recovery | 1 | The draft is kept on Escape, on errors and on "Not sent"; focus returns to the box |
| Accessibility and screen sizes | 1 | Greyed look plus `aria-disabled` with a reason; keyboard path; 1024/1440 |
| Speed | 1 | No wait over 1 s |
| Visual quality | 1 | — |
| Trust and sources | ½ | In finding 9's path the page says a reply did not go when it did |

**Journey score: 9/10, no 0: pass.**

### Questions (left-out work, P-582)
Nothing new. Cc removal (AG-10-9) and Forward (Lead 42, answer 3) are still left out. The PR body asks the tech lead about them.

### Could not check
* A real screen reader.
* An unaided walk by an intended user (D17 and D20 stay with the founder).
* `JOURNEY_STRICT=1`, because the check does not use `acceptance/lib/browser.ts`.

### Verdict
Two Important findings are open (9 and 10). Each has a clear fix of a few lines plus one check change, so the verdict is Changes, not Block. The merge with R1.52-F3 and findings 1–8 hold.

Fresh reviewer: Changes 1f901efedf8d9a86afe64df80108d0197efbf064

## Round 5 (fresh reviewer, whole head 474bb7e)

Head: 474bb7e3e7513d0c7a24fd1a6a843e86957a619f. I reviewed the whole change, `git diff origin/main...474bb7e`, as a new reviewer context under REVIEW.md §6 (Lead 86, 9 Dec). I had no earlier round on this PR, and I read earlier rounds only to confirm their findings stay fixed.
* Code read: `thread-panel.tsx`, `contract.ts`, `tests/check_pf19ms_reply_browser.ts` and the module row.
* Context read: the server's `reply.ts` (not changed), concept BR-8 and BR-9, and Lead 42 on #5482 (Reply only, no Forward).

I ran everything with live AI off, at US$0, on ports 4444-4446 only. Each copy was stopped afterwards.
* `check_pf19ms_reply_browser.ts` on `rvf5` :4444, three runs, each on a fresh copy: **24/24, 24/24, 24/24**, exit 0 each time. The check refuses to run on a copy that already holds a mailbox, so a second run on the same copy exits 2 by design.
* `check_r152f3_refile_browser.ts` on `rvf5b` :4445: **19/19**, exit 0.
* My own probe on `rvf5c` :4446 (scratch, not committed): `/tmp/claude-0/s/251997037847/scratchpad/rv5/probe.mts`.

This is not a risky PR: it touches no money, permission model, schema, migration or CI, and the server still decides who may send.

**Summary: 2 Important, 0 Nit, 0 Pre-existing.**

### The merge with R1.52-F3 (Move/Un-file)
Both sides are kept, and the merge breaks neither:
* Each message still carries `actions?.(m)`.
* `heading`, `useRefile` and `refile.overlays` are kept.
* `ReplyBox` sits inside the disclosure's `aria-controls` target.
* The Thread key is still `messages[0].id`.
* F3's check passes 19/19 on this head.

### Earlier findings on this head
* Findings 1-8, breaker M1 and m3-m6 still hold. Their check steps pass in all three runs.
* **Finding 10** (the flaky pass step) is fixed. `:166` now accepts "on its way" or "sent", and three runs in a row passed.
* **Finding 9** is fixed for the path it named. The words lock after an unknown outcome (`thread-panel.tsx:91`, `:104`), so an edit after a failed Send is no longer possible, and the "break 9" steps prove it. Two neighbouring paths still send the same reply twice (findings 11 and 12). Finding 9's fix treats the symptom: it locks the words *after* a failure, but the key and words can still drift apart *during* a Send and *after* a refusal.

### New findings

**11. Important: an edit typed while a Send is in flight brings finding 9 back. The page says the reply did not go, and "Send again" sends it to the client a second time.**
* Bug class: stale idempotent payload (the lock is missing while the request is in flight).
* `thread-panel.tsx:104` sets `readOnly={unsure}`, and `unsure` is false during the first Send. While the spinner shows, the person can still type.
* `:65` pins `sentText` to the words at the first click. A later post then carries the edited words under the same key, and `:72` compares those words against the wrong text.

Probe on :4446, Owner, a lead's firm-mailbox thread:
1. Write "Version A." and press Send. The request hangs for 2 s and then fails without reaching the server. During the wait I typed " B". Read-only during the wait: `false`.
2. The page says "Could not send" and locks the box, now holding "Version A. B".
3. Send again. The server writes "Version A. B" under the key, but the answer is lost (503).
4. Send again. The answer is `repeated`, and the page says **"Your first Send had already gone, as first written. The changes after it were not sent. Send again to send this version as a new reply."** That is false: the changed words are what went.
5. I followed the page's advice. Posts: `17787a|Version A.`, `17787a|Version A. B`, `17787a|Version A. B`, `de0fb1|Version A. B`. Result: **2 outbox rows, the same reply twice.**

A second symptom from the same line: on a successful Send, `:85` `setText("")` wipes any words typed during the wait, and those words were never sent.

Fix:
* Lock the words while a Send is in flight as well: `readOnly={unsure || busy}` at `:104`. With that, `text` always equals `sentText` while a key is pinned.
* Add a check step that types during a delayed, aborted Send. It should assert that the box did not change and that the end result is one row.

**12. Important: a refusal (4xx) to a *retry* clears the key, though the earlier attempt under that key may already have been written. The next Send then writes the reply a second time.**
* Bug class: idempotency key dropped on a misread error.
* The claim at `thread-panel.tsx:88-91` ("A refusal (4xx) wrote nothing") holds for the request that was refused, not for the key. `reply.ts` checks `mayUse` (403 or 409), visibility (404) and recipients (422) *before* the outbox's idempotency lookup. So after an unknown outcome, a retry can be refused while the first attempt is already queued.

Probe on :4446:
1. Send "Only once." The row is written and the answer is lost (503). The words lock.
2. The firm mailbox lapses (status FAILED).
3. Retry. The server answers a real 409: "The mailbox this goes out from is not connected. Connect it again …, then send." The page clears the key and unlocks the box.
4. The mailbox is connected again. Send.
5. Result: "Reply on its way …" and **2 outbox rows, both QUEUED**, for one reply.

A 403 after a role change or a 404 after a re-file does the same.

Fix:
* Clear the key on a 4xx only when this key has no earlier unknown outcome. Read `const wasUnsure = unsure` before the post, then use `if (refused && !wasUnsure) …`.
* Otherwise keep the key and the lock. The server's own words already say what to do (connect again, then send), and the retry after that answers `repeated`, so the reply goes once.
* Add a check step: lost answer, then a real 409, then reconnect, then Send. It should assert one row.

### Journey test (reviewer, whole head; `.claude/skills/journey-test`, reviewer role)
Journeys:
* Owner, keyboard only: open the lead's thread, Reply, check the From line, a blank Send refused, Escape keeps the draft, Send, the reply joins the thread.
* Lost answer, then retry.
* A refusal, then an edit and Send.
* Re-read with a newer message, then retry (M1).
* An edit during the Send (finding 11).
* Lost answer, then the mailbox lapses, then retry (finding 12).
* Read-only person: Reply greyed with the reason.
* A colleague's own mailbox: Reply greyed.
* 1440 and 1024 px.

The check covers all of these except findings 11 and 12, which my probe covers. axe is clean at 1440 and 1024, with no sideways scroll at 1024.

| Criterion | Score | Why |
|---|---|---|
| Task completed | 1 | R2 passes: the reply is sent and joins the lead's thread |
| Next step obvious | 1 | Reply under the thread; From shown before Send; the locked box says why |
| Plain words | 1 | — |
| Feedback and state | 1 | Words per outbox state; the status line stays mounted |
| Correct data | ½ | One row per reply, except on the paths in findings 11 and 12, which send the same reply twice |
| Error recovery | 1 | The draft is kept on Escape, on errors and on "Not sent"; focus returns to the box |
| Accessibility and screen sizes | 1 | Greyed look plus `aria-disabled` with a reason; keyboard path; 1024/1440 |
| Speed | 1 | No wait over 1 s |
| Visual quality | 1 | — |
| Trust and sources | ½ | On finding 11's path, the page says the changed words did not go when they did |

**Journey score: 9/10, no 0: pass.**

### Questions (left-out work, P-582)
Nothing new. Cc removal (AG-10-9) and Forward (Lead 42, answer 3) are still left out, and the PR body asks the tech lead about them.

### Could not check
* A real screen reader.
* An unaided walk by an intended user (D17 and D20 stay with the founder).
* `JOURNEY_STRICT=1`, because the check does not use `acceptance/lib/browser.ts`.

### Verdict
Two Important findings are open: 11 (lock the words while busy) and 12 (keep the key on a refusal after an unknown outcome). Each fix is a line or two plus one check step, so the verdict is Changes, not Block. Findings 1-8 and 10 hold, finding 9 holds for its named path, and the merge with R1.52-F3 holds.

Fresh reviewer: Changes 474bb7e3e7513d0c7a24fd1a6a843e86957a619f

## Round 6 (fresh reviewer, diff-only 474bb7e..92017d6, findings 11-12)

Head: 92017d6b0c500047d52e5c0b6d50c128705be7f0. The tech lead asked for a diff-only review of `git diff 474bb7e 92017d6 -- …/prototype/studio`, limited to findings 11 and 12 (P-277, P-293). Everything else stays accepted at journey 9/10 from round 5. I read only the diff (`web/src/modules/platform/mailbox/thread-panel.tsx`, `tests/check_pf19ms_reply_browser.ts`). I also read the server's `reply.ts:124` to confirm what the key is made of: staff, email and client key.

I ran with live AI off, at US$0, on ports 4444-4446 only. Each run used a fresh isolated copy (`rv64`, `rv65`, `rv66`), and all three were stopped afterwards.
* `check_pf19ms_reply_browser.ts`: **26/26, 26/26, 26/26**, exit 0 each time. Both new steps passed in every run.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### Finding 11: fixed (root cause)
* `thread-panel.tsx:109` is now `readOnly={unsure || busy}`. The words cannot change between the first click and the answer, so while a key is pinned, `text` always equals `sentText`. That closes the path from round 5: edit during the wait, unknown outcome, then a second row.
* `:68` captures `sending` and posts it (`:71`). `:88` empties the box only if the words still equal `sending`. With the lock in place, that second guard is a backstop and cannot misfire.
* No new path opens:
  * Cancel and Escape are already disabled while busy (`:114`, `:110`).
  * A first-Send 4xx still unlocks the box with a new key, which is correct because nothing was written.
  * The `replyEditNotSent` branch (`:75`) is now effectively unreachable. It is harmless.
* Check step "fresh review 11":
  * It holds the first post for 1.5 s, then aborts it.
  * It reads `readOnly` during the wait, types into the box and asserts the words did not change.
  * It then retries and asserts the same key on both posts and one outbox row.
  * On the old page `lockedWhileBusy` is false, so the step fails there. It proves the fix.

### Finding 12: fixed (root cause)
* `:96` clears the key on a 4xx only when `!wasUnsure`. `wasUnsure` is read before the post (`:68`), so it reflects the state that the refused request inherited. After an unknown outcome, every later answer keeps the key until a 2xx arrives. This matches the server's order: refusals come before the outbox's key lookup.
* Check step "fresh review 12":
  * The first post really reaches the server, through `r.fetch()`, and its answer is replaced with a 503.
  * The second post gets a 409.
  * The step asserts the box is still locked, then lets the third post through.
  * It asserts one key across all three posts and one row. On the old page the third post would carry a new key, giving 2 keys and 2 rows, so the step fails there. It proves the fix.
  * The 409 is made up in the browser route; the mailbox does not really lapse. That is enough for a rule that lives in the browser. My round-5 probe showed the real lapse path.

### Can a person be stuck locked?
Yes, on purpose, and I accept it. After an unknown outcome, a lasting refusal keeps the box locked: a 403 after a role change, or a 422 on recipients. Every further Send gets the same refusal. The draft survives Cancel and Escape (round 5 journey), and nothing is sent twice. A person who cannot send gets no reply out either way, so the lock costs them nothing except the right to edit words that may already have gone. That is the trade the tech lead chose. A 404 after a re-file moves the thread off this record, so the locked box goes with it.

**N1. Nit: under a lasting refusal, the hint reads "Send again to check; it goes once."** This is in `contract.ts:89`, shown through `:108`, and the bug class is misleading recovery words. In the stuck case above, Send again only repeats the same refusal. The server's own message, shown first, already says what to fix, so this is a Nit and does not block. Possible fix: on a refusal while unsure, show the server's words plus "Your earlier Send may already have gone, so the words stay locked; fix this, then Send again." Leaving it as is would also be fine.

### Journey
Not re-scored. The round-5 score was 9/10, with ½ on "Correct data" and ½ on "Trust and sources" for findings 11 and 12. On this head those two paths now give one row and no false words, so nothing lowers the score.

Fresh reviewer: Approve 92017d6b0c500047d52e5c0b6d50c128705be7f0
