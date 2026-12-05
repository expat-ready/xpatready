1 Important, 2 Nit, 2 Pre-existing

# FO-7s3r part 2: fresh reviewer (REVIEW.md §6), PR #4837 at 5671d86dfb651cf41a235158b8810bbc6a342ca7

Scope: `git diff 3e848fb3a 5671d86df`, part 2's files only (party.tsx, requests/detail.tsx, requests/contract.ts,
requests/prepared-actions.tsx, tests/check_fo7s3r_trust_request_list_browser.ts). Part 1's files were not reviewed. Rules:
R1.60 (deposit request on signing) rules.md R6, R7, R9-R11, R17, B7, with Lead 10's ruling (7382866029): Getting paid is
named in plain text, no link. I read the code myself and did not use earlier rounds' reports. This is a money screen, so a
risky PR: every Important must be fixed or resolved first.

## Runs (isolated copy rev7s3f on :4569, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped afterwards; US$0)
* `check_fo7s3r_trust_request_list_browser.ts 4569 xr_studio_rev7s3f`: **19/19** (L, B7, E, D, R17, P, A, K, axe at 1024/1440, no script error).
* `journeys/j_60.ts rev7s3f 4569`: **23/23** (W4 passes on the screen).
* My own probe (Playwright, Chrome, 400 px, deleted afterwards): I opened the Money page of firm B's Dee, then a colleague
  changed the amount underneath (SQL: 2,500.00 + 325.00). I double-clicked Send. The database then held one `request_sent`
  audit line, "DR-0001 sent: CAD 2,825.00 (2,500.00 + 325.00 estimated tax)", so the double click sent only once.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (no new orphan).

## Findings
1. **Important: the "Sent" answer shows the screen's old total, not the amount the server sent.** Bug class: stale client
   figure in a money confirmation. `web/src/modules/client-money/trust/requests/prepared-actions.tsx:31` computes `total`
   from the row as last read, and `:45` says `Sent as ${a.number}: ${total}`. The send answer already holds the server's
   `amountMinor`, `estimatedTaxMinor` and `totalMinor` (`api/src/client-money/trust/service.ts:212`), but the screen types
   it as `{ number, email }` and throws them away. In my probe a colleague's edit landed after the page read. The client was
   emailed CAD 2,825.00, but the screen's closure total was CAD 1,130.00, so the answer reads "Sent as DR-0001: CAD 1,130.00",
   a money figure that disagrees with the email and the audit line. This also breaks the file's own claim that "its words
   and figures are the server's" (party.tsx:80). **Fix:** type the answer as `{ number; email; totalMinor; currency }` and
   say `money(a.totalMinor, a.currency)`. Add a check line: change the amount by SQL after the page has loaded, Send, and
   expect the answer to show the new total (it fails today). Edit amount's answer (`:61`) already uses the server's
   `totalMinor`, so only Send is wrong.
2. **Nit: the PR body lists something that is not in the diff.** Bug class: record does not match the code. The body's
   Contract bullet lists `GETTING_PAID_PATH`, but `contract.ts` has no such export (grep finds it nowhere in `web/src`). It
   was taken out with Lead 10's no-link ruling. **Fix:** drop it from the body.
3. **Nit: at 400 px, Edit amount… and Don't send… are clipped inside the table.** Bug class: hidden action at a narrow
   width. The table scrolls on its own and the page does not (screenshot taken at 400 px). This is the house `Table`
   pattern, and round 2 already sent it to the tech lead as a question, so it is noted here only and is not a blocker.
4. **Pre-existing: Send does not check the amount the person saw.** Bug class: no stale-write guard. `POST …/send` takes
   `{}`, so a person who reads "Send … (CAD 1,130)" in the aria-label can send CAD 2,825 after a colleague's edit (my
   probe). The API belongs to part a2 (#4480). This is logged for a later row (an `expectedTotalMinor` or a version on
   Send), not this PR.
5. **Pre-existing: the request page's headline shows the amount without tax.** Bug class: partial money figure in a
   headline. `requests/detail.tsx:60` reads "CAD 1,000.00 requested from …" for a deposit request whose total due is
   CAD 1,130.00. Total due is on the same page (line 76, added here), but the headline line is untouched and dates from part
   a1/FO-7s3a. The purpose "Deposit on signing: Deposit on signing" is also part a1's words (raised before; not repeated).

Rules checked, met: R6 (the row reads "Prepared, waiting for you", nothing sends by itself). R7/B7 (the API's words; Getting
paid named, no link, per Lead 10; stays PREPARED). R9 (the key gates the column and the page actions, and the server refuses
with 403, j_60 W6). R10 (amount and tax re-entered; "abc" and an empty amount are refused on the field; tax 0 is allowed).
R11 (reason required, in the API's words; no number). R17 (refusal words, and Don't send is offered from the refusal).
Double click sends once (a `sending` ref, and the server's one-Send rule). Hooks stay above the early returns in detail.tsx.
No per-row requests: one paged list, 50 a page.

## Scorecard (EXPERIENCE.md §6, case-side BIC checks only where this diff touches them)
BIC checks on status words, refusals in words, field errors, focus after action, keyboard and axe: Met (check lines B7, E,
D, A, K). Width 400 px: Partly (finding 3). Money figures agree everywhere: Partly (finding 1). Other BIC checks: N/A for
this diff. D17/D20 are simulated only: no intended user walked it.

## Journey test (reviewer role): 8.5/10, pass
Journeys: the Owner sends Ada's deposit request from her Money page (main path). Send is refused for empty trust details,
then sent after the details are filled. The amount is edited, including a bad amount. Don't send without a reason, then with
one. A retainer no longer signed. A Case Officer (wrong role) by the page and by the request URL. A double click. A
colleague's edit before Send. 400 px.
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | j_60 W4-W9 23/23; check 19/19 |
| next step obvious | 1 | three actions on the row; the R17 refusal offers Don't send |
| plain words | 1 | "Prepared, waiting for you"; the API's refusal words |
| feedback and state | 1 | answer kept, focus moved (A lines) |
| correct data | ½ | finding 1: the Send answer can name a stale total |
| error recovery | 1 | field errors; the request stays PREPARED on every refusal |
| accessibility and screen sizes | ½ | axe clean at 1024/1440; 400 px clips two actions (finding 3) |
| speed | 1 | no wait over 1 s seen in the runs |
| visual quality | 1 | house table and dialogs |
| trust and sources | 1 | Sample tax marked in the setup; no AI on this screen |
Could not test: a real screen reader; an intended user's unaided walk.

## Questions for the tech lead
* Finding 4 needs a row: Send carrying the total the person agreed to (API, part a2's route).
* Finding 3 (house table at 400 px) is still open from round 2.

**Verdict: Block** (risky money PR, one open Important; in REVIEW.md §4 terms "Changes": the fix is clear). To fix: finding 1, with its failing check line first.

Fresh reviewer: Changes 5671d86dfb651cf41a235158b8810bbc6a342ca7
