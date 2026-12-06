# R1.36 clause 2 concept (r1, before the challenge): Message many sends only to the people its preview named (the screen half of FO-12s-f1; QA-895)

Item: R1.36 "Simple automation, message many with consent". Design only, Track T (P-931); no app code. Screens lane, 6 Dec. Board: `design/board.html` (the dialog's states, self-contained).
Duplicate check: fresh fetch, origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac at 06 Dec 21:56 IST. Searched BACKLOG*.md and `history/BACKLOG-done-*.md` (FO-12s, FO-12s-f1, J-36, PF-20f: none holds the screen half), the 26 open PRs (titles: FO-12s, message many, R1.36, preview, QA-894/895, going cold, j_36; files: `automation/`, `bulk/`, `going-cold`, `j_36`, `sales/leads-page`): only #5420 (qa records and `tests/qa/` checks, no app file) and none touching these files; main's `web/src/modules/front-office/automation/` and `api/src/front-office/automation/bulk/` (read below); `qa/BUGS.md` on main (QA-895 is only in #5420). None.

## 0. What is still missing (read first: CAPABILITIES R1.36, BACKLOG FO-12s and FO-12s-f1, #5278's body, #5420)
* FO-12s merged (#5278). qa #5420 (open): **Partial, 2 of 3 clauses.** c1 (sends at its time only with consent) and c3 (switch off cancels queued sends) are confirmed by screens and underneath.
* **c2 "message-many skips and counts those without" is `not`, held by QA-895 (Gap · Major):** preview "Will send to 2", a lead joins the list, Send goes to 3 (202, recipientCount 3). Cause on main: the preview key is a hash of the words and the filter only (`bulk/service.ts:93-94`), and `send()` re-reads the list at the click (`:137`). The dialog even promises it: "The list is read again when you press Send: anyone who joined it since is checked for consent the same way." (`message-many-dialog.tsx`, `data-mm-reread`).
* Owner of the fix: runtime row **FO-12s-f1** (BACKLOG l.929): the key covers the people; a repeat says so with the first send's counts; a send shows on the list the moment it is saved. Its screen half has no row: this concept is it, proposed as **FO-12s-f2** (screens), waiting on FO-12s-f1.
* Not in this concept: QA-894 (Minor, "No activity for 7 open days"; waits on the Lead's answer to #5420 Q2; fails no clause); a second tab sending the same words twice (break R4-m1: another click, another request id; not an R1.36 clause).

## 1. Job and journey
A Case Manager sends one email to a filtered lead list, and exactly the people the preview named as "will get it" can get it; if the list changed, they are told and see who joined or left before sending. Persona: Case Manager (also Owner, Admin; key `agent/communication:bulk-send`). Sources: AG-2-90 rules 4 ("Nothing sends until a person clicks Send after seeing the preview"), 10, §12 edge cases; AG-2-91 rules 5, 7 ("At send time the worker checks again, so the final number can be lower. The results show the difference."). Journey J2 of the FO-12s concept; j_36 C2.

## 2. Ten layers
* **Data:** none new if FO-12s-f1 takes the recommended mechanism (BR-1); a stored preview row is f1's other choice (a migration, its call). **Rules and engine:** unchanged; the worker's send-time checks stay (AG-10-23).
* **API (f1):** `POST /api/front-office/message-many` keeps 409 `PREVIEW_AGAIN` (code unchanged) and its 202 already carries `repeated: true|false` with the first send's counts (`service.ts:167,176`). No new route.
* **Contract (web, f2):** `Sent` in `automation/contract.ts` gains `repeated: z.boolean()`; `Preview.people[].partyId` already exists, so the join/leave diff is the client's (BR-4).
* **UI (f2):** `message-many-dialog.tsx` (BR-3..BR-5), `message-many-results-page.tsx` (BR-6). No new screen, route or menu entry.

## 3. Business rules
* **BR-1 (f1, server)** Send is accepted only if the people on the list now are the people the preview listed (the same party ids, joined or left both count); otherwise 409 PREVIEW_AGAIN, nothing written, nothing sent. Recommended mechanism: the preview key hashes the words, the filter and the sorted party ids with their preview eligibility; Send echoes nothing new, the server recomputes. Source: AG-2-90 rule 4; QA-895.
* **BR-2 (f1, server; Q1)** Nobody gets it whom the preview showed as skipped: at Send the recipients are the preview's "will get it" people who are still eligible. Lower is allowed (consent withdrawn after the preview is skipped and counted: AG-2-90 §12, AG-2-91 rule 7); higher is not. With BR-1's key a changed eligibility alone also changes the key, so f1 must recompute the key on the preview-time eligibility or keep the preview (f1's choice; its test is the same).
* **BR-3 (f2)** A 409 PREVIEW_AGAIN when the words are unchanged since the preview reads **"The list changed since your preview. Preview again to see who gets it now."** (role status), the old preview is dimmed, Send is off, focus moves to Preview. Words changed (local) keep today's line "The message or the list changed since the preview. Preview again before you send."
* **BR-4 (f2; Q2)** The preview after a list change says **"Since your last preview: 1 joined, 1 left."**; each joined person carries a "New" tag beside their reason; people who left are named under "Left the list" (no reason). Computed in the browser from the two previews' `partyId`s; gone after the dialog closes.
* **BR-5 (f2)** The promise under the counts line becomes: **"Send goes only to the people named here as getting it. If anyone joins or leaves the list first, you will be asked to preview again. Anyone whose consent ends before sending is skipped and counted on the results page."** (`data-mm-reread` replaced; AG-2-91 rule 7).
* **BR-6 (f2)** A Send answered `repeated: true` (Send again after a lost answer, same request id) opens the results page with an info notice: **"This send had already started at 21:40, so nothing was sent twice."**; the totals are that send's own. `repeated: false`: no notice.
* **BR-7 (f1; f2 test only)** The send appears on Sales › Message many as soon as the server has saved it: the list re-reads on opening (React Query refetch on mount, already so); f2 adds only its test line on "Close and check".

## 4. Layout (EXPERIENCE.md §3 dialog pattern; unchanged frame)
Same dialog as FO-12s (≤3 steps: words → Preview → Send). Changes: the status line above the preview (BR-3), the diff line and "New" tag and the "Left the list" group inside the preview box (BR-4), one promise line (BR-5); the results page's notice row (BR-6) sits where "Still sending" sits. States drawn in `design/board.html`: A fresh preview · B list changed (409) · C new preview with the diff · D results with "already started". Phone width: the diff line wraps; tags stay beside the name (BR-10 of FO-12s: status in words, never colour alone).

## 4b. Best in class
Mailchimp and Klaviyo recount the audience at send and say so; Stripe's idempotency keys answer a retried request with the first result. Beaten here: the person is stopped before a changed list goes out and sees by name who joined or left (not just a new total), and a retried click says in words that nothing went twice. (Not re-read tonight: from FO-12s concept §4b and general knowledge; the challenger may mark it Unverified.)
4c: N/A (Message many is front-office, not a case-side screen, EXPERIENCE.md §6 scope).

## 5. Copy
As in BR-3..BR-6. Counts follow the server's line ("Will send to 3, skipped 1: no consent 1."). "Left the list" names only; "New" is a tag, not a colour.

## 6. Contract and tests (one pass and one fail per rule)
* **f1** (`tests/check_fo12c_message_many.ts` or f1's own): BR-1 fail: a lead joins after the preview → 409 PREVIEW_AGAIN, no `auto_bulk_send` row; pass: same list → 202. Left: a lead closed after the preview → 409. BR-2 fail: a skipped lead given consent after the preview is not sent; pass: a consent withdrawn after the preview is skipped and counted. qa's `tests/qa/probe_r1_36_preview_people.ts` (#5420) passes its QA-895 line.
* **f2** (`tests/check_fo12s_automation_browser.ts`, new lines): BR-3 pass: join a lead after the preview, Send → the list-changed line, focus on Preview, Send off; fail: words changed → today's line, not the list one. BR-4 pass: "Since your last preview: 1 joined, 0 left." and "New" on the joined name; fail: a second preview with no change shows no diff line. BR-5: the old "read again" sentence is gone (fail if present). BR-6 pass: lost answer, Send again → results with the "already started" notice; fail: a first send shows no notice. BR-7: Close and check lists the send. Keyboard only; axe at 375/1024/1440 on states B-D.
* **j_36 C2** gains: a lead joins after the preview → Send refused in the list-changed words; preview again → "Will send to 2…" with "New"; Send → only the consented got it, the joined lead included only if eligible.

## 6b. Capability or scaffolding
All capability; no scaffolding. Needed for the proof (R1.36 c2): BR-1, BR-3, BR-5, j_36 C2's new lines. Also built (row text of FO-12s-f1): BR-2, BR-6, BR-7. Nice, small: BR-4 (Q2).

## 7. Questions (founder ≤3, recommendation first)
1. **Founder: a person the preview showed as skipped who agrees before Send.** **Recommend** not sent this time (the preview is the promise; AG-2-91 rule 7 says the number can only be lower); else: sent, and the results show the higher count.
2. **Founder: after a list change, show who joined and left.** **Recommend** yes, names with a "New" tag and "Left the list" (no server change, catches the wrong person before sending); else: counts only.
3. **Tech lead: split.** **Recommend** two PRs: FO-12s-f1 (runtime: BR-1, BR-2, BR-7's server side, then qa's probe passes) and FO-12s-f2 (screens: BR-3..BR-6, j_36 C2's lines), f2 after f1; `Completes: R1.36` on f2 only if qa's walk then confirms c2, else J-36's. One PR across both lanes is the other choice.

## Definition of ready
Acceptance tests named (§6); row text: FO-12s-f1 as written plus BR-2, and a new screens row FO-12s-f2 (`brief.md`); decisions: Q1, Q2 founder; Q3 Lead; the Lead approves this concept after `challenge.md` (P-223 (4)). App code waits for that approval.
