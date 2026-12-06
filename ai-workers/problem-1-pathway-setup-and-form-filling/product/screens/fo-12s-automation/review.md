# FO-12s review, round 1 (R1.36 "Simple automation, message many with consent"; screens)

Head reviewed: `23491a95b922226348ed3e275e2b42ae639df25c` on `claude/eager-cannon-yddn5n`, diff against origin/main `5b02ea8fa7`. Fresh reviewer (did not build or challenge it). Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, concept r2, challenge, PR body, every file in the diff, and the server routes they call.

**Summary: 2 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes). Not a risky PR (no money, permission, schema, CI or merge-rule change), so REVIEW.md §5 does not apply.

## What I ran (own isolated copies, :4681 and :4682; never :4400, 4436 or 4673)
* `tests/journeys/j_36.ts rev12s 4681`: **27/27, twice** (two fresh copies).
* `tests/check_fo12s_automation_browser.ts 4681 xr_studio_rev12s` with `JOURNEY_STRICT=1`: **45/45**.
* My own Playwright probe (scratchpad, not committed): stale preview across Cancel, a saved view the page cannot apply, 200 % zoom, keyboard-only Message many, prospect page, wrong role by URL, hostile subject. Results are quoted in the findings and in `journey-test-reviewer-2026-12-05.md`.

## Findings
**1. Important: Message many sends to a list wider than the one on screen when a saved view shows nothing** (bug class: wrong audience / filter not applied). `web/src/modules/front-office/sales/leads-page.tsx:73`. `mmBlocked` checks only the search box and `saved.qs`. It does not check `saved.nothing` (the page shows "no leads are shown", line 118), `blocked` (sources could not be loaded) or `!ready`. Repro (probe): a personal view `{view: mine, owner: <someone else>}` opened from the address. The list reads "This view filters by the owner in a way you cannot use here, so no leads are shown". Message many is still on, and its preview reads "Will send to 1, skipped 1: no consent 1." with two names, because `mmFilter` drops the owner. This breaks BR-5 and AG-2-90 rule 1 (the list as the sender sees it), and it is the case challenge M1 was written to close. *Fix:* add `saved.nothing || blocked || !ready` to `mmBlocked`, each with its own words ("Message many uses the list shown here. Choose No view, or let the list load."). Add a fail line in `check_fo12s_automation_browser.ts` (a view that shows nothing means the button is off).

**2. Important: after Cancel and reopen, the old preview still counts as fresh, and Send goes to a different number than it says** (bug class: dead reset branch / stale state). `automation/message-many-dialog.tsx:37` resets only on `onOpenChange(true)`. The Dialog (Radix, `components/ui/controls.tsx:84-86`) only ever calls it with `false`, and the page opens the dialog with `setMessaging(true)` (`leads-page.tsx:86`). So subject, body, preview and requestId all survive a Cancel. `preview.words === wordsKey` still holds, so Send stays on, under the old label. Repro (probe): preview reads "Will send to 2", then Cancel; a new consenting lead arrives; reopen shows the same preview with **"Send to 2"** enabled; Send creates `recipientCount: 3` underneath. The server reads the list again at send time (see P1), so a preview from any time earlier sends to whoever is on the list now. This breaks BR-6 ("Send needs a fresh one"). *Fix:* clear the state whenever `open` becomes true (a `useEffect` on `open`, or a `key` bumped on each open, as `AddLeadPanel` does with `addKey`). Add a test: preview, Cancel, reopen means no preview is shown and Send is off.

**N1. Nit: raw permission key on a direct visit** (plain words, rule 99). `automation/message-many-results-page.tsx:17,76`. A Case Officer opening `/front-office/message-many` reads "Your roles do not include the permission this needs (agent/communication:bulk-send)." with a Try again that cannot help. *Fix:* on 403 say "Message many is for roles that send to many leads." and drop the retry (the same on `:id`, line 35).

**N2. Nit: the prospect page's Follow-ups section has no test** (untested mount). `sales/prospect-page.tsx:156`. Neither suite opens a prospect. My probe found it works: shown, Add to follow-up offered, and an off follow-up refused in the server's words. *Fix:* one pass line in `check_fo12s_automation_browser.ts`.

**N3. Nit: due times are in the browser's time zone, not the firm's** (concept mismatch, BR-4). `automation/follow-ups.tsx:129` (`Intl.DateTimeFormat` with no `timeZone`). The Tasks panel on the same page says "Times in Toronto time"; Follow-ups names no zone. *Fix:* format with the firm's zone, as the Tasks panel does, or name the zone.

**P1. Pre-existing: the preview key does not bind the people** (FO-12c; bug class: check-then-act gap). `api/src/front-office/automation/bulk/service.ts:93-95,136-137` hashes only the words and the filter. A lead who arrives between preview and Send is sent to without having been named in the preview. Log it for a later FO-12c row (for example, include the eligible person ids, or a count bound, in the key). Finding 2 makes this gap reachable for an unbounded time.

## Concept fit (§3 BRs; only "What gets built")
BR-3 met (three follow-ups, server words, no On/Off; closed lead says why). BR-4 met except N3. BR-5 not met (finding 1). BR-6 not met across a reopen (finding 2), met within one opening (j_36 C2). BR-7 met. BR-8 met (totals, each person, 5 s re-read, Cancel confirms). BR-9 met (catch-all read-only first row, the dialog never offers any+any, round robin needs a tick, Switch off). BR-10 met (menu follows keys, stacked cards below 640 px, status in words). Recipe on/off and step modes live on PF-20s's page (#5118), as settled by Q1: no second switch. Deviations are named in the PR (Add to follow-up is the section's button; no service picker).

## D1-D20 (one line each)
D1 job fit: yes, three clauses walked · D2 concept fit: Partly (1, 2) · D3 data correctness: Partly (2: "Send to 2" sent 3) · D4 rules: Partly (BR-5, BR-6) · D5 permissions: met (403 and hidden entries, CO checked) · D6 errors: server words shown at the field/dialog · D7 states: loading skeletons, empty, error with retry, stale notice · D8 words: plain except N1 · D9 layout: team patterns, one primary per panel · D10 menu: Sales › Message many, Settings › Lead assignment · D11 keyboard: Message many and Add to follow-up done by keys, focus returns · D12 a11y: axe clean at 375/1024/1440 (suite) · D13 sizes: 0 px sideways at 200 % zoom (512 px) on the lead, the Message many list and dialog, and assignment · D14 speed: list 438 ms, preview 153 ms · D15 tests: strong, but neither important bug is covered · D16 code: no per-row requests, idempotent requestId, double click guarded · D17 founder walk: simulated only · D18 AI: none, AI off identical · D19 Sample labels: yes · D20 intended user: simulated only.

## BIC scorecard (EXPERIENCE §6; sales screens, so the case-only checks are N/A)
BIC-11 Met (one primary per panel: Send to N, Save rule, Add) · BIC-13 Met (field errors in server words; typed words kept) · BIC-14 Partly (no chip needs a tooltip; the status pills are words) · BIC-18 Partly (states drawn; the stale preview after a reopen is shown as fresh, finding 2) · BIC-19 Met (1440 and 1024 screenshots in `screenshots/`) · BIC-20 Met (keyboard and 200 % zoom above). BIC-01 to 10, 12, 15, 16 and 17: N/A (no case facts, forms, filing or review step).

## Graph and scaffolding
`graph.mjs --check`: G1 0 · G2 0 · G5 0 (G3/G6 are repo-wide counts, not this PR's). Every element serves a capability of the row. No demo step relies on scaffolding: test setup (consent, leads) is said in the log, and the product path is screens.

## Questions (left-out work, REVIEW §1)
Named in the PR, for the Lead to row: a staff route listing services (rule by service); the AG-12 "Message many" template use; bulk Add to follow-up (AG-2-22); clients-list Message many; plus P1 above.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the 5 s SENDING refresh and Cancel under a long send (the local adapter finishes at once).

Reviewer: Changes 23491a95b922226348ed3e275e2b42ae639df25c

# FO-12s review, round 2 (diff only, REVIEW.md §4 and P-277)

Head reviewed: `7ecab87c79c40216c4401babc329d8e64216ace3`. Read only `git diff 23491a95b 7ecab87c79 -- …/prototype` (the merge of main's `tests/qa/qa_r118_part2_walk.ts` skipped), and the builder's answers in `product/qa/reviews/claude-eager-cannon-yddn5n.pr-body.md`. Not a risky PR (no money, permission, schema, CI or merge-rule change).

**Summary: 0 Important, 2 Nit, 0 Pre-existing** (new in this round; P1 from round 1 stays logged, see below).

## What I ran (own isolated copies :4706 and :4707, stopped after; never :4400)
* `check_fo12s_automation_browser.ts 4706 xr_studio_r2fo12a` with `JOURNEY_STRICT=1`: **50/50**, exit 0 (45 before, plus the new I1, I2, N1, N2 and M2 lines).
* `tests/journeys/j_36.ts r2fo12b 4707`: **27/27**, exit 0.

## Round-1 findings: each one checked
* **1 (I1), fixed, root cause.** `sales/leads-page.tsx:76-78`: `mmBlocked` now covers `saved.nothing`, `blocked`, `!ready` and `!saved.ready`, each with its own words. The fail line (a personal view with someone else's owner, opened from the address) passes, and the builder's mutation run shows that line fails without the fix.
* **2 (I2), fixed, root cause.** `leads-page.tsx:92,155`: `key={mmRound}` is bumped on each open, so every opening mounts a fresh dialog (subject, body, preview and request id). This is the same pattern as `AddLeadPanel`'s `addKey`. The fail line (preview, Cancel, reopen: no preview, empty words, Send off) passes, and the mutation shows it fails without the fix.
* **N1, fixed.** `message-many-results-page.tsx:17-19,39,80`: a 403 gives role words and no Try again, on both the list and `:id`. Those roles match the server (`bulk/routes.ts:1`). The fail line passes.
* **N2, fixed.** There is now a prospect-page line (an engaged lead, then the Follow-ups section and Add to follow-up). It passes.
* **N3, resolved with a reason I accept.** `follow-ups.tsx:16-19,74`: the automation read carries no firm zone, so the section now says "Times in your computer's time zone (…)" and no longer implies the firm's zone. Showing the firm's zone needs a server field, which is out of scope for a screens row.
* **P1, accepted as out of this row's scope (the tech lead's call).** The preview key leaves out the people (`api/…/bulk/service.ts`, FO-12c), and this screens PR changes no server file. Finding 2 was what made the gap reachable for an unbounded time; with it fixed, the window shrinks to one opening of the dialog. The screens now say so in two places: "The list is read again when you press Send…" (`message-many-dialog.tsx:80`) and "When Send was pressed: …" (`message-many-results-page.tsx:48`). I agree with the builder's Question 1: a small FO-12c runtime row that adds the sorted recipient ids to `#previewKey`, with a pass and a fail test. That row should land before R1.36 is called done, but it need not hold this PR's label.

## Breaker fixes in the diff (checked so they add nothing new)
* **M2:** `message-many-dialog.tsx:30`: each fresh preview gets a new request id and `send.reset()`. A Send repeated after a lost answer keeps the same id, which is idempotent. A lost answer reads "We could not confirm the send…" and never "Not sent". The suite line (the first answer dropped by `route.abort`, then a second preview and Send) shows two different ids and two sends. The test widens the firm's frequency limit and then sets it back to the registered default (`library.ts:32`, 1 per 7 days). Correct.
* **m3** (`follow-ups.tsx:49,81`, a ref guard cleared in `onSettled`), **m4** (5xx detail hidden), **m6** (`wordsKey` trimmed, and field errors tied to `ask.variables === wordsKey`): correct, and nothing else changes.
* **m2 / m8:** see the two Nits below.

## Findings (new in this diff)
**N4. Nit: Cancel the send may still drop focus to the page body** (bug class: focus target not yet gone; WCAG 2.4.3; fixes the symptom only). `message-many-results-page.tsx:31,66`. `onSettled` closes the dialog and only starts the refetch. `onCloseAutoFocus` runs when the dialog closes, and at that moment the old Cancel button is still connected (the SENDING notice goes only when the refetch answers). So `returnFocus` picks the button, which is then removed, and focus falls to `<body>`. The comment on line 31 claims focus goes to the heading. There is no test, because the local adapter never stays SENDING. *Fix:* in `onSuccess`, `await qc.refetchQueries({ queryKey: key })` before `setAsking(false)`, or set a `done` ref on success so `returnFocus` picks `main h1`.

**N5. Nit: the dialog's "To:" line reads awkwardly** (plain words). `leads-page.tsx:79,155` builds "the leads in Mine, … as this page lists them (before the search box)" and "the leads in Unassigned leads". The search box always turns the button off, so "(before the search box)" can never apply and only adds doubt. *Fix:* drop the parenthesis, and give each chip its own phrase (for example "your open leads", "unassigned leads", "all open leads").

## Journey test (reviewer role)
The two suites above stand in for the walk on this diff. On the round-1 rubric (`journey-test-reviewer-2026-12-05.md`), plain words and feedback and state each move from ½ to 1. Correct data stays ½ until the FO-12c key row lands (P1): the count shown can still differ from the count sent if the list changes while the dialog is open, though the screen now says so. **Score: 9.5 / 10, Pass.**

## Could not check
Cancel during a long SENDING send (the local adapter finishes at once), so N4 comes from reading the code. A real screen reader. An intended user's unaided walk (D17/D20, which stay with the founder).

Reviewer: Approve 7ecab87c79c40216c4401babc329d8e64216ace3

Verdict: Approve 7ecab87c79c40216c4401babc329d8e64216ace3

# FO-12s review, round 3 (fresh reviewer, whole head; REVIEW.md §6)

Head reviewed: `b35250bd15f40d43bfe24002f678e7f350ff66a5`, whole change against main (`git diff origin/main...b35250bd15 -- …/prototype`, 13 files). I am a fresh reviewer: I took no part in rounds 1-2. Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, concept r2, the PR body with every earlier answer, every file in the diff, and the FO-12c send service (`api/…/bulk/service.ts`). Not a risky PR (no money, permission, schema, CI or merge-rule change).

**Summary: 1 Important, 1 Nit, 0 Pre-existing** (P1 from round 1 stays logged, as answered in the PR's Question 1).

## What I ran (my own isolated copy `fr3fo12` on :4741, stopped after; never :4400)
* `check_fo12s_automation_browser.ts 4741 xr_studio_fr3fo12` with `JOURNEY_STRICT=1`: **53/53**, exit 0. `j_36.ts fr3fo12 4741`: **27/27**, exit 0. `graph.mjs --check`: G1, G2, G4 and G5 are 0.
* My own Playwright probe of the newest fix, a654e2763 (scratchpad, not committed). The preview answer is patched to say at least 1 will get it, so Send is on, and the POST is shaped per case:
  * **503 with a problem body:** the "could not confirm" words are shown (not the server's detail). Preview is off, the words are read-only, and the button reads "Close and check". **Escape** opens Sales › Message many.
  * **500, then the dialog's X:** opens the list. **Connection reset, then an overlay click:** opens the list. **502 with an HTML body:** locked, as above.
  * **Held POST, then Escape while pending:** opens the list. The held send is written once. If the person has moved to another page when the answer lands, they stay there. If they are still on the list, they are taken to the send's results page.
  * **Browser Back while the dialog is open:** the chips replace the history entry, so Back leaves the page. The filter cannot change under an open dialog.
  * Every close path (Cancel, X, Escape, overlay) goes through `reset(false)`, via `Dialog`'s `change` (`components/ui/controls.tsx:84-95`).

## Findings
**R3-1. Important: closing while a Send is pending forgets the click, and the check page cannot show it, so the same email can go twice** (bug class: in-flight state lost on close; fix PR a654e2763 fixes the symptom within one dialog, not the root cause). This is the same cause as the round-3 breaker's R3-M1 (`break-report.md`, round 3, which proves two SENT sends on a real slow server); listed once here. Code:
* `message-many-dialog.tsx:43`: `reset(false)` while `unsure` closes the dialog and goes to `MM_PAGE`. The unconfirmed click (its request id) lives only in this dialog's state.
* `leads-page.tsx:92,157`: a reopen bumps `key={mmRound}`, so the new dialog gets a new `requestId`.
* `message-many-results-page.tsx:173-183`: the list has no "still being answered" state.

My probe: Send held, then "Close and check". The list shows no row for the send and says nothing about one on its way. Back on Leads, Message many is on again. A second Preview and Send therefore carries a new id. The only guard is the firm's frequency limit, a firm setting (Sample default 1 per 7 days). The fix's own claim is that a second send cannot happen, and it does not hold across a close.
*Fix:* keep the unconfirmed click above the dialog. For example:
* give the send mutation a `mutationKey` (`["fo", "message-many", "send"]`);
* on Leads, turn Message many off while `useIsMutating` for that key is above 0 or its last answer is unconfirmed, with words ("Your last send is still being answered. See Sales › Message many.");
* on the list, show the same notice until the answer lands (or reuse the kept request id on reopen).

Fail line in the browser suite: hold the POST, press Close and check. The list says a send is being answered, and Message many on Leads is off. Release the POST: one send.

**R3-N1. Nit: the suite does not prove the 5xx branch or the close paths of the lock** (bug class: test proves less than the fix). `tests/check_fo12s_automation_browser.ts:214-229` drops the connection and presses Send again, and nothing else. Two mutants would survive every line: `status < 500` changed to `< 600` (a 5xx treated as a final refusal, so Preview unlocks), and `go(MM_PAGE)` removed from `reset` (`message-many-dialog.tsx:42-43`). My probe shows the code is right today. *Fix:* one line that fulfills 503 with a problem body and expects Preview off, and one that presses Escape on the locked dialog and expects `/front-office/message-many`.

Breaker round-3 R3-m1 (focus after Close and check) and R3-m2 (a gateway 4xx to Send again unlocks) are theirs to track; I agree both are Minor and do not count them here.

## Concept fit and earlier rounds (whole head)
* BR-3 to BR-10 are met as round 2 recorded. I re-read I1, I2 and N1-N5 at this head, and each fix is still in place.
* BR-6 ("Send needs a fresh one; nothing sends twice") is not met across a close (R3-1).
* Out of scope, as the concept says: Recipe on/off (PF-20s), the template picker, bulk Add, and clients-list Message many.
* Journey score (reviewer role): **9 / 10, Pass** (`journey-test-reviewer-2026-12-06.md`).

## Could not check
* A real screen reader.
* An intended user's unaided walk (D17/D20 stay with the founder).
* The two SENT sends of R3-1 on a real slow server: the breaker proved it with a database lock. I checked its precondition (the list shows nothing) with a held request.

Fresh reviewer: Changes b35250bd15f40d43bfe24002f678e7f350ff66a5

Verdict: Block (to fix: R3-1; R3-N1 is optional)

# FO-12s review, round 4 (fresh reviewer round 2, diff only; REVIEW.md §6)

Head reviewed: `d7ffbed1455fc69cb2ca0ec579977d5910de1b0f`. Read only `git diff b35250bd15 d7ffbed145 -- …/prototype` (fixes in 165d949c2: `message-many-dialog.tsx`, `message-many-results-page.tsx`, the suite) and the PR body's round-3 answers. Not a risky PR.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What I ran (my own isolated copy `fr4fo12` on :4742, stopped after; never :4400)
* `check_fo12s_automation_browser.ts` with `JOURNEY_STRICT=1`: **56/56**, exit 0. `j_36.ts`: **27/27**, exit 0.
* Probe (scratchpad). The server saves the send but its answer is held:
  * **Reload while Sending:** the reload aborts the request, so `onError` keeps the id. Reopened with the same words, Send reuses it: one send underneath.
  * **Browser Back while Sending, then Leads:** the workspace keeps the Leads page mounted, so the same dialog shows again, still Sending, and its click is not lost. It does the same with no send at all, so that comes from the workspace, not this diff.

## Round-3 findings: each one checked
* **R3-1, fixed, root cause.** The unconfirmed click now lives above the dialog:
  * `message-many-dialog.tsx:58-60`: while the Send is pending, Cancel, Escape and the X only focus the Sending line. The suite line holds the dialog open through Escape and Cancel and makes one send.
  * `:46`: after an answer that is not confirmed, the id is kept in session storage, and `:21,40` reuse it when the same words and list are previewed again. The suite line goes Escape to the list, reopens and sends: the same id, one send.
  * `message-many-results-page.tsx:79-84`: the list says the send was not confirmed, and focus is on its heading.
  * The builder reports M11-M13 killed.
* **R3-N1, fixed.** New lines for a 503 with a body (locked, and the detail not shown) and for Escape on the locked dialog. The breaker's R3-m2 is covered too (`doubt` survives a later 429, in the suite), and so is R3-m1 (focus on the Sending line and on the list's heading).

## Finding (new in this diff)
**R4-N1. Nit: the kept request id is cleared only by a success inside a dialog** (bug class: stale idempotency key). `message-many-dialog.tsx:21,44,46`. After "Close and check" has shown the send as listed, the entry stays for the tab. Two effects in that tab:
* A later, deliberate send of the same words to the same list gets the old send back and sends nothing new.
* If another staff member signs in with the same words and list, the server answers 409 REQUEST_REUSED. Preview again reuses the same id, so they cannot send.

Both are rare, and neither can send twice. *Fix:* clear the entry on REQUEST_REUSED and on a change of signed-in staff (`onStaffChange`), or store it with the staff id and a time.

## Journey test (reviewer role)
The suites and the probe stand in for the walk on this diff. Error recovery moves from ½ to 1: a close, a reload or a Back while Sending all keep the click. Correct data stays ½ for P1 (the server's preview key leaves out the people, the PR's Question 1). **Score: 9.5 / 10, Pass.**

## Could not check
* A real screen reader.
* An intended user's unaided walk (D17/D20, founder).
* A long SENDING send on the real adapter.

Fresh reviewer: Approve d7ffbed1455fc69cb2ca0ec579977d5910de1b0f

Verdict: Approve d7ffbed1455fc69cb2ca0ec579977d5910de1b0f

# FO-12s review, round 5 (diff only, Lead 34's decision)

Head reviewed: `58cad649b31e35c25c9904643917193de7f52931`. Read only `git diff d7ffbed145 58cad649b3 -- …/prototype` (commit 88fe15427: `message-many-dialog.tsx`, `check_fo12s_automation_browser.ts`) and the PR body rows "Lead 34's answer" and "Owned by FO-12s-f1". Not a risky PR.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Lead 34 gave R4-M1, R4-m1 and Question 1 / P1 to runtime row FO-12s-f1 (Partial, P-305), so they are not counted here. Review R4-N1 (a stale kept id) is gone, because the kept id is gone.

## What I ran (my own isolated copy `fr5fo12` on :4743, stopped after; never :4400)
* `check_fo12s_automation_browser.ts` with `JOURNEY_STRICT=1`: **55/55**, exit 0. One line fewer than round 4: the line that reopened with the kept id is gone.
* `j_36.ts`: **27/27**, exit 0.

## Checks
* **The removal is clean.** `KEPT`, `kept`, `keep` and `idFor` are deleted, and no use remains. A grep of `web/src` and the suite finds no `xr-fo-mm-unconfirmed`, `idFor` or kept-id call. A fresh preview gets a new random id again (`message-many-dialog.tsx:34`). A `PREVIEW_AGAIN` keeps the id while in doubt (`:40`).
* **The lock still holds; the diff does not touch it.**
  * While the Send is pending, Cancel, Escape and the X only focus the Sending line.
  * After an unconfirmed answer, `doubt` keeps the words and Preview locked until a send is confirmed, a later 4xx included.
  * Send again repeats the same request id.
  * "Close and check" opens the list with the not-confirmed notice.
* **The tests still prove it.**
  * The Escape-to-list line now asserts one POST and one send underneath (`ids.length === 1`, `lost === 1`), plus the notice and focus on the heading.
  * The 503-then-429 line now asserts three POSTs with one request id (`new Set(gateIds).size === 1`) and one send. If the lock or the id reuse is removed, this line fails.
  * The "later send with new words" line was re-indexed to two ids, and it is correct.
* The list notice ("If it is listed here, it went out: do not send it again") is now the only guard across a new opening. That matches Lead 34's decision.

## Process
* REVIEW.md §6 counts this as the fresh reviewer's third round, a push after Approve. The PR body records Lead 34's decision but has no literal `Lead allows round 3:` line. Add one if `review-rounds.py` needs it.

Fresh reviewer: Approve 58cad649b31e35c25c9904643917193de7f52931

Verdict: Approve 58cad649b31e35c25c9904643917193de7f52931

# FO-12s review, round 6 (merge of main, diff only)

Head reviewed: `2e862839aac09df62c4a864b48c30910e5217bca`, a merge of origin/main `c94cd8adcb` into the branch at `8cf5b6209b`. Not a risky PR.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks
* **The conflict is resolved correctly.** `git show 2e862839aa -- …/sales/prospect-page.tsx` shows both imports kept: ours, `FollowUpsSection`, and main's, `CompanyContactsSection`. Both mounts sit in order: main's corporate `CompanyContactsSection` (FO-4c) before `CustomFieldsSection`, then our `FollowUpsSection`, then `ProspectActivity`. No conflict markers remain, and nothing is lost.
* **Against main, only the PR's own change.** `git diff c94cd8adcb 2e862839aa -- …/prototype` gives the same 13 files and the same changed lines as the PR's own diff (`git diff c94cd8adcb...8cf5b6209b`, +1194/-3).
* **Against the branch parent, exactly main's change.** `git diff 8cf5b6209b 2e862839aa -- …/prototype` gives the same changed lines as main's change since the merge base. Nothing was changed by hand.
* **The mounts are still placed right.**
  * `lead-page.tsx:207`: the Follow-ups section is still after the details section and before Owner history.
  * `routes.tsx:41-43`: our three routes are present, and none of the 25 paths is a duplicate.
* `tsc --noEmit -p web/tsconfig.json`: exit 0. I did not rerun the suites myself. The builder reports check_fo12s 55/55, j_36 27/27, check_qa860 pass and check_fo4p2b 30/30 on fresh copies of this head. The diff checks above show that this merge changes none of the PR's own code.

## Process
* REVIEW.md §6: a pure merge of main that touches none of the PR's files keeps the approval. This merge touched one PR file (a conflict). So this round was needed, and it found the resolution clean. The earlier note about the round counter's Lead line still applies.

Fresh reviewer: Approve 2e862839aac09df62c4a864b48c30910e5217bca

Verdict: Approve 2e862839aac09df62c4a864b48c30910e5217bca
