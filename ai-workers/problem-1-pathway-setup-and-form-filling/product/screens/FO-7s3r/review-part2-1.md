2 Important, 3 Nit, 2 Pre-existing

# FO-7s3r part 2, round 1: review of dc5f87a63 (R1.60, deposit request on signing; j_60 W4)

Reviewer in a fresh context; not the builder. Scope: `git diff 3e848fb3a dc5f87a63` (party.tsx, requests/detail.tsx,
requests/contract.ts, new requests/prepared-actions.tsx, new tests/check_fo7s3r_trust_request_list_browser.ts). HEAD
79927d488 differs from dc5f87a63 only in the PR body file. **Risky PR (money screens, REVIEW.md §5).**
Screen-review verdict: **Ship after fixes**.

## What I ran (isolated copy rev7s3r on :4563, AI_LIVE=off, local sign-in, US$0; stopped afterwards)
* `check_fo7s3r_trust_request_list_browser.ts 4563 xr_studio_rev7s3r`: **14/14, four runs** (no flake).
* `journeys/j_60.ts rev7s3r 4563`: **23/23**.
* My own Playwright probe (scratchpad, not committed) on prepared requests the check left behind: double-click Send,
  Send and Don't send on the party page and the request page, focus after each answer, Escape on a dialog, widths
  400/1024/1440 and 200 % zoom, and the Getting paid link's target.

## Key questions, answered
* **Key gate vs routes:** matches. Send `POST …/send`, Edit `PATCH …/:id`, Don't send `POST …/cancel` all carry
  `@PermissionKeys("agent/payment:record")` (api/src/client-money/trust/routes.ts:28-36); the screen gates on
  `REQUEST_KEY = "agent/payment:record"` (party.tsx:82, detail.tsx:37). The Case Officer (no key) reads the row with no actions (L fail, P fail).
* **Double click:** safe. `once()` holds a ref (prepared-actions.tsx:32-36) and the buttons disable while busy; probe:
  `dblclick` on Send made **1** `POST /send`, one DR- number. The API also refuses a second Send (heldPrepared).
* **Words are the API's:** refusals show `StaffApiError.message` as given (NO_TRUST_DETAILS, RETAINER_NOT_SIGNED, field
  errors). The success lines are composed on the screen (see N2); no new money rule: total = amount + estimated tax is
  Lead 3's rule, the same arithmetic the API does (service.ts editAmount/send).
* **Focus on dialogs:** good. Focus moves into each dialog; Escape returns it to the opener (probe: `DONT_SEND`).
  **Focus after each answer:** good after Edit amount and after a refusal; **lost after Send and Don't send** (I1).
* **Each Done-when line a pass and a fail:** yes for L, B7, E, D, P. K's "fail" is an axe/width check, not a keyboard
  failure case (N3). R17 (retainer no longer signed) is claimed but untested (I2).
* **Getting paid link:** opens the app's "Page not found" ("Back to Immigration programs"); no screen on main sets the
  trust details at all (P1). Acceptable for this PR because the row's Done-when asks for exactly this link and the PR
  names the gap to the tech lead; the tech lead decides keep-or-hide (Questions).

## Findings

**I1. Important — Send and Don't send lose their confirmation and drop focus to the page body.** Bug class: state lost on
unmount. prepared-actions.tsx:34 `tell()` writes the answer into the component's own live region and focuses `box`, then
`once()`'s `finally` (prepared-actions.tsx:36) refreshes the Money queries; the row turns Sent/Cancelled and the parent
stops rendering the component (party.tsx:105 `r.status === "Prepared" ? <PreparedActions …/> : null`; detail.tsx:64
the same). The said line and its focus target unmount with it; the Don't send dialog's `returnFocus` (stopOpener, box)
is gone too. Probe: party page Send showed "Sent as DR-0004: CAD 1,230.00. Emailed to … with your trust account's
details." for a moment, then `[data-prepared-said]` count 0 and `document.activeElement` = BODY; request page Send and
Don't send: said 0, focus BODY. So the person never reliably reads whether the client was emailed (`emailWords`:
"No email address on file … it was not emailed" also vanishes) and a keyboard or screen-reader user is thrown to the top
(EXPERIENCE BIC-18 saved state visible, BIC-20, D11). The check does not catch it: B7 pass and D pass assert the actions
are gone, not that the answer is shown. **Fix:** keep the answer above the status switch: e.g. the parent
(TrustRequests, detail Body) owns one polite live region and the last answer per request id, and after Send/Don't send
focus goes to that message (or the row's request link / the page h1); or keep `PreparedActions` mounted while it holds
a `said`. Add check lines: after Send the "Sent as DR-…" and email words are visible after the refresh and focus is not
BODY (fails on dc5f87a63), and the same for Don't send.

**I2. Important — the R17 refusal (retainer no longer signed) and its Don't send offer are claimed and untested.** Bug
class: claim without test. PR body ("a retainer no longer signed (R17, `RETAINER_NOT_SIGNED`) shows its words and
offers Don't send") and the row's What ("shows its words and offers Cancel"); code prepared-actions.tsx:90. No check
line reaches `RETAINER_NOT_SIGNED` in the browser; j_60 has no screen step for it. **Fix:** one line pair in the browser
check: make a Prepared request's retainer version not signed (the G5 reader answers from the version's signed state, as
the a2 tests do), click Send: pass = the API's "This retainer is no longer signed…" words and a `[data-refused-dont-send]`
button that opens the Don't send dialog; fail = still PREPARED, no number.

**N1. Nit — request page words disagree with the list.** detail.tsx:79 the "Status" fact shows raw `r.status`
("Prepared") under a pill reading "Prepared, waiting for you"; detail.tsx:58 the heading says "Trust request (not sent)"
where the list says "Deposit request (not sent)" for the same request. Fix: `statusWords(r.status)` in the fact, and the
list's kind words in the heading. Bug class: inconsistent words.

**N2. Nit — the file's own claim "No rule lives here … a bad amount is sent and the API's words come back on the
field" is not what the code does.** prepared-actions.tsx:6-7 vs :52-53: `edit()` parses with `centsOf` and stops on the
screen (its words, including "Enter an amount above 0.00"), so E fail proves the shared client helper, not the API.
Parsing typed text is unavoidable; also "Saved: …" is shown when the API answers `changed: false`. Fix: correct the
comment (or send unparseable text as a field error from the API), and say "Nothing changed" on `changed: false`.
Bug class: stale comment.

**N3. Nit — K's "fail" line is not a failure case.** check_fo7s3r_trust_request_list_browser.ts K fail is the axe/width
assertion; no line proves the keyboard path fails when it should. Fix: rename it "K pass (axe, widths)". Bug class:
mislabelled test.

**P1. Pre-existing — no screen sets the trust payment details.** Getting paid (`/money/settings/getting-paid`,
FO-7s1 part 3) is not built; the B7 link (contract.ts:42, prepared-actions.tsx:89) opens "Page not found", and nothing
in the app lets a person fix B7 (the checks set `trust_details` by SQL). For FO-7s1 part 3.

**P2. Pre-existing — the purpose reads "Deposit on signing: Deposit on signing".** The list shows the API's `purpose`
(part a1's prefix plus the row label, break a2 m4). Seen in the list's second line at every width. For part a1's owner.

## Journey test (reviewer role, the one journey score for this check)
Journeys (client's Money page, the Owner and a Case Officer): J1 main: open Ada's page, read the Prepared row, Send
refused for no details, Edit amount, Send → DR-; J2 Don't send without/with reason; J3 wrong role (Case Officer, row
and request page); J4 recovery: double click Send, Escape on dialogs; J5 the request page's three actions; J6 boundary:
the Getting paid link; J7 widths 400/1024/1440, 200 % zoom. Walked by Playwright (headless; no visible browser here).
Data underneath: one request changed per action, amount/tax exactly as typed, one DR- number, Cancelled with no number.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Send, Edit, Don't send all complete; j_60 23/23 |
| Next step obvious | ½ | Row shows its three actions; after Send/Don't send the page gives no answer (I1) |
| Plain words | 1 | "Prepared, waiting for you", API refusals as given; N1 small mismatch |
| Feedback and state | 0 | Send/Don't send confirmation and email outcome vanish on refresh (I1) |
| Correct data | 1 | DB matches each action; one POST on double click |
| Error recovery | ½ | B7 refusal clear, but its link is a dead end (P1); R17 path unproven (I2) |
| Accessibility and screen sizes | ½ | axe clean, dialogs trap/return focus, no page sideways scroll at 400/1024/1440/200 %; focus to BODY after Send/Don't send (I1); at 400 px the table scrolls inside its region and Actions is cut |
| Speed | 1 | List and actions answer well under 1 s locally |
| Visual quality | 1 | Team table, aligned figures, one filled Send per row |
| Trust and sources | 1 | Sample figures, server's totals, no AI |

**Journey score: 7.5 / 10, one criterion at 0 → not a pass.** Most valuable fix: I1 (raises feedback, next step and
accessibility to 1 each → 9.5).

## D1–D20 (short)
D1 ½ (R17 untested, I2) · D2 1 (server keys, one Send) · D3 1 (one PreparedActions on both pages) · D4 N/A · D5 ½ (double
click safe; answer lost on refresh) · D6 N/A · D7 N/A · D8 1 (Money › client › Trust) · D9 ½ (I1) · D10 1 · D11 0 (I1) ·
D12 1 · D13 ½ (I1 focus) · D14 1 · D15 1 (one list request, paged 50) · D16 ½ (I2, N3) · D17/D20 simulated only · D18 1
(server's figures) · D19 ½ (B7 has no fix screen, P1).

## BIC (case-side, §6 scope)
Met: BIC-11 (one filled Send per row, named), BIC-13 (field errors with the API's words, input kept), BIC-19.
Partly: BIC-18 (empty and loading drawn; answer to Send/Don't send not kept, I1; read-only says nothing about why),
BIC-20 (keyboard path and zoom fine; focus lost, I1), BIC-14 (no tooltip on "Prepared, waiting for you"; words carry it).
N/A: BIC-01–10, 12, 15–17 (no facts, AI, roles, filing or review on this screen).

## Questions for the tech lead (left out, P-582)
* Keep the Getting paid link to a page not yet built, or hide it until FO-7s1 part 3? (P1; I accept either.)
* At 400 px the Actions column needs a sideways scroll inside the table; a stacked row layout is not in this row.

## Could not check
A visible headed walk and a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder);
`graph.mjs` was not rerun (PR reports `--check` exit 0).

**Verdict: Block** (screen-review wording; REVIEW.md: Changes). Fix list: I1, I2, each with a failing check first.

Reviewer: Changes dc5f87a633cf0ee330df643a24d74dc89854d58b
