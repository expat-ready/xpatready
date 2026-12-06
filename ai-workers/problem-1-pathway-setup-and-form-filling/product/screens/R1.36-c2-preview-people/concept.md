# R1.36 clause 2 concept (r2, after the fresh challenge: M1-M3, m1-m6 taken): Message many sends only to the people its preview named (the screen half of FO-12s-f1; QA-895)

Item: R1.36 "Simple automation, message many with consent". Design only, Track T (P-931); no app code. Screens lane, 6 Dec. Board: `design/board.html` (the dialog's states, self-contained). Challenge: `challenge.md` (Build after these changes).
Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac at 06 Dec 21:56 IST. Searched BACKLOG*.md and `history/BACKLOG-done-*.md` (FO-12s, FO-12s-f1, J-36, PF-20f: none holds the screen half), the 26 open PRs (titles: FO-12s, message many, R1.36, preview, QA-894/895, going cold, j_36; files: `automation/`, `bulk/`, `going-cold`, `j_36`, `sales/leads-page`): only #5420 (qa records and `tests/qa/` checks, no app file) and none touching these files; main's `web/src/modules/front-office/automation/` and `api/src/front-office/automation/bulk/` (read below); `qa/BUGS.md` on main (QA-895 is only in #5420). None.

## 0. What is still missing (read first: CAPABILITIES R1.36, BACKLOG FO-12s and FO-12s-f1, #5278's body, #5420)
* FO-12s merged (#5278). qa #5420 (open): **Partial, 2 of 3 clauses.** c1 (sends at its time only with consent) and c3 (switch off cancels queued sends) are confirmed by screens and underneath.
* **c2 "message-many skips and counts those without" is `not`, held by QA-895 (Gap · Major):** preview "Will send to 2", a lead joins the list, Send goes to 3 (202, recipientCount 3). Cause on main: the preview key is a hash of the words and the filter only (`bulk/service.ts:93-94`), and `send()` re-reads the list at the click (`:137`). The dialog even promises it: "The list is read again when you press Send: anyone who joined it since is checked for consent the same way." (`message-many-dialog.tsx`, `data-mm-reread`).
* Owner of the fix: runtime row **FO-12s-f1** (BACKLOG l.929): the key covers the people; a repeat says so with the first send's counts; a send shows on the list the moment it is saved. Its screen half (two dialog lines) has no row: this concept puts it into FO-12s-f1 (Q1).
* Not in this concept: QA-894 (Minor, "No activity for 7 open days"; waits on the Lead's answer to #5420 Q2; fails no clause); a second tab sending the same words twice (break R4-m1: another click, another request id; not an R1.36 clause).

## 1. Job and journey
A Case Manager sends one email to a filtered lead list, and exactly the people the preview named as "will get it" can get it; if the list changed, Send is refused and they preview again. Persona: Case Manager (also Owner, Admin; key `agent/communication:bulk-send`). Sources: AG-2-90 rules 4 ("Nothing sends until a person clicks Send after seeing the preview"), 10, §12 edge cases; AG-2-91 rules 5, 7 ("At send time the worker checks again, so the final number can be lower. The results show the difference."). Journey J2 of the FO-12s concept; j_36 C2.

## 2. Ten layers
* **Data:** none new (BR-1's mechanism needs no migration; challenge M1). **Rules and engine:** unchanged; the worker's send-time checks stay (AG-10-23).
* **API (f1):** `POST /api/front-office/message-many` keeps 409 `PREVIEW_AGAIN` (code unchanged) and its 202 already carries `repeated: true|false` with the first send's counts (`service.ts:167,176`). No new route.
* **Contract (f1):** Send's body gains `willSendIds` (the ids the preview showed as getting it), checked by the key; the web contract's `Preview` already carries every `partyId` (the full list, capped at 5,000, 409 above).
* **UI:** `message-many-dialog.tsx` only (BR-3, BR-4), plus Send echoing `willSendIds`. No new screen, route or menu entry.

## 3. Business rules
* **BR-1 (f1, server; challenge M1)** Send is accepted only if the people on the list now are the people the preview listed (joined or left both count); otherwise 409 PREVIEW_AGAIN, nothing written, nothing sent. Mechanism (no migration): the preview key hashes the words, the filter, every id on the list and the ids shown as getting it; Send echoes those `willSendIds`; the server re-reads the list, checks the key over the current ids and the echoed ones (the key check moves after the re-read, today `service.ts:136-137`). 5,000 ids is about 190 KB, under the 5 MB body limit (`main.ts:251`). Source: AG-2-90 rule 4; QA-895.
* **BR-2 (f1, server)** The recipients are the echoed `willSendIds` still eligible at the click; the worker re-checks at send time as today. Lower is allowed and counted (consent withdrawn, quiet, frequency limit: AG-2-90 §12, AG-2-91 rule 7 "the final number can be lower"); higher is not (a person shown as skipped is not sent). Settled by that citation (challenge m4), no founder question.
* **BR-3 (screen)** A 409 PREVIEW_AGAIN when the words are unchanged since the preview reads **"The list changed since your preview. Preview again to see who gets it now."** (role status), the old preview is dimmed, Send is off, focus moves to Preview. Words changed (local) keep today's line. While a lost answer keeps the dialog in doubt (Preview off, `message-many-dialog.tsx:51,69`), today's doubt words and Close and check stay as they are (challenge m1; after a lost answer the server answers the same click as `repeated`, never 409).
* **BR-4 (screen; challenge m2)** The promise under the counts line (`data-mm-reread`) becomes: **"Send goes only to the people named here as getting it. If anyone joins or leaves the list first, you will be asked to preview again. Anyone who stops being reachable before sending (consent, quiet, frequency limit) is skipped and counted on the results page."**
* **BR-5 (f1, server)** A repeat of the same click answers `repeated: true` with that send's counts (on main, `service.ts:134,176`); the dialog opens that send's own results (challenge m3: no new notice). A new click to a changed list is refused (BR-1), while a retry of the same click still gets its own send back (challenge m6).
* **BR-6 (f1)** The send appears on Sales › Message many as soon as the server has saved it; the list re-reads on opening (React Query refetch on mount, already so).
Dropped after the challenge: the "joined / left" diff and "New" tag (M2: outside clause 2 and FO-12s-f1's row; gold-plating), the "already started" notice (m3).

## 4. Layout (EXPERIENCE.md §3 dialog pattern; unchanged frame)
Same dialog as FO-12s (≤3 steps: words → Preview → Send). Changes: the status line above the preview (BR-3) and one promise line (BR-4). States drawn in `design/board.html`: A fresh preview · B list changed (409) · C new preview (plain, as today). The board's D state and C's diff were dropped at the challenge. Status in words, never colour alone (FO-12s BR-10).

## 4b. Best in class
Mailchimp and Klaviyo recount the audience at send and say so; Stripe's idempotency keys answer a retried request with the first result. Beaten here: the person is stopped before a changed list goes out and previews it again, and a retried click answers its own first send. (Not re-read tonight: from FO-12s concept §4b and general knowledge; the challenger may mark it Unverified.)
4c: N/A (Message many is front-office, not a case-side screen, EXPERIENCE.md §6 scope).

## 5. Copy
As in BR-3 and BR-4. Counts follow the server's line ("Will send to 3, skipped 1: no consent 1."). 

## 6. Contract and tests (one pass and one fail per rule)
* **f1** (its own check): BR-1 fail: a lead joins after the preview → 409 PREVIEW_AGAIN, no `auto_bulk_send` row; a lead closed after the preview → 409; pass: same list → 202. BR-2 fail: a lead shown as skipped and given consent before Send is not sent; pass: consent withdrawn after the preview is skipped and counted; a forged `willSendIds` (an id not in the preview) → 409. BR-5: a retry of the same click → `repeated: true`, the first send's counts; a new click to a changed list → 409. qa's `tests/qa/probe_r1_36_preview_people.ts` (#5420) passes its QA-895 line.
* **Screen** (`tests/check_fo12s_automation_browser.ts`, new lines): BR-3 pass: a lead joins after the preview, Send → the list-changed line, focus on Preview, Send off; fail: words changed → today's line, not the list one; in doubt → the doubt words, not the list line. BR-4: the new promise line present, the old "read again" sentence gone (fail if present). BR-6: Close and check lists the send. Keyboard only; axe at 375/1024/1440 on state B.
* **j_36 C2** gains: a lead joins after the preview → Send refused in the list-changed words; preview again → the new counts; Send → only the consented got it.

## 6b. Capability or scaffolding
All capability; no scaffolding. Needed for the proof (R1.36 c2): BR-1, BR-2, BR-3, BR-4, j_36 C2's new lines. Also built (FO-12s-f1's row text): BR-5's test, BR-6.

## 7. Questions
Founder: none (r1's Q1 settled by AG-2-91 rule 7, challenge m4; r1's Q2 dropped with the diff, challenge M2).
1. **Question for the tech lead: one PR or two (challenge M3).** If the screen lines merge after the server, main says "the list is read again… anyone who joined… is checked" while the server refuses: false in between. **Recommend** one PR, FO-12s-f1, carrying BR-1, BR-2, BR-5, BR-6 and the dialog's two lines (BR-3, BR-4) and `willSendIds`, about 150 lines, owned by whichever lane the Lead names; `brief.md` is written for it. Else: two PRs, the screen one merged straight after the server one.
2. **Question for the tech lead: the focus list.** R1.36, FO-12s-f1 (and FO-12s) are not on `focus-list.md`, so `focus-check.py` refuses the brief (quoted in the PR body). **Recommend** adding them: R1.36 is one clause from Works.

## Definition of ready
Acceptance tests named (§6); row text: FO-12s-f1 as written plus BR-2 and the dialog's two lines (`brief.md`); decisions: the Lead's Q1 and Q2; the Lead approves this concept after `challenge.md` (P-223 (4)). App code waits for that approval.
