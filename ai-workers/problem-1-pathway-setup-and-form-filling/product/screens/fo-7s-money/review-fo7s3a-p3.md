# Review: FO-7s3a part 3 (R1.58, trust money in by screens): New trust request, the trust request page, Record trust deposit, Record payment's round-2 fixes

Independent reviewer (Opus 5.5, did not build it), 1 Dec 2026, round 1. Commit reviewed: **`6c4cff9a395cdcb71d5a603bb043d787f904c308`** on `claude/gracious-clarke-1niips`, PR #4498, diff `origin/main...6c4cff9a3`. **Risky PR (money):** REVIEW.md §5 applies. Journey report: `journey-test-reviewer-fo7s3a-p3-2026-12-01.md` (score **8/10, pass**).

**Summary: 1 Important, 2 Nit, 0 Pre-existing.**

During the review the branch moved to `0049efaf8` (04:30 UTC). That commit changes one line in `web/src/MODULE.rows/FO-7s3a-3.md`, the file paths of the module card row, and no code. It changes none of the findings below. Round 2 reads `git diff 6c4cff9a3..HEAD`.

Verdict (screen skill): **Ship after fixes**, which is Changes.

## Suites on my own copy (fo7s3a3rv :4765, never :4400; AI_LIVE=off, PLATFORM_IDENTITY=local)
* `check_fo7s3a_p3_trust_requests_browser.ts 4765 xr_studio_fo7s3a3rv`: **28/28, exit 0**. This matches the builder.
* My own probe walk (a scratch script, not committed) covered: Yes → No while Record payment is open, a Paid request, a Case Officer, 1024 px, 1440 px at 200 % (512 CSS px at 2x), the case read failing, a deposit after No with money held, a too-large amount, and a 260-character non-English purpose. The copy is stopped and the tree is clean.
* `graph.mjs --check`: exit 0. G3 still lists the four trust routes as "no page uses it". The graph does the same for every money route on main (it does not resolve `staffApi` paths), so this is not a finding here.

## Concept fit: concept-trust.md walk steps 3-4, (e) "Actions"; backlog row FO-7s3a
* **Step 3, New trust request → "DR-0001 sent": met.** The dialog asks for amount, currency, purpose and an optional case. It answers "DR-… sent · CAD 1,130.00 requested · Emailed to <client> with your trust account's details" and offers no card or pay link (BR-5, AG-6-62 §6). With the trust details empty it shows the API's "saved but not sent" words (AG-6-71 r4, Q4).
* **Step 4, Record trust deposit → "R-0015 (trust receipt) · DR-0001 Paid": met.** It offers six offline methods and never Card or Card terminal (P-567 (3); the API refuses them too, `service.ts:47`). It makes one TRUST payment, one DEPOSIT entry and one TRUST receipt (D1). The panel names the receipt, and the page behind turns Paid.
* **(e): with No and money held, New trust request and Record trust deposit go and the trust section stays: met** (Q5). An open panel that meets No gets the API's 409 words, "This firm no longer takes money into trust… Nothing was saved." (probe).
* **Cancel needs a reason, only while nothing is paid: met** (Q3, Q2). C5 (the caller sees only clients and cases in their view): "Trust request not found" for a Case Officer outside the view, with no amount shown (Q6).
* **Declared departures, accepted:** no idempotency key on new requests (G20, a route change), no requests list (G5) and no evidence upload (G14). Each is honest on screen. After no answer, the dialog says to check before sending again.

## Findings
**I1. Important: Record payment now quietly drops a "Trust account" pick and records the money into operating when the firm's answer changed Yes → No while the panel was open.** Bug class: **silent fallback** (money in the wrong account). The m5 fix causes this, so the PR causes it.
* Where: `web/src/modules/client-money/payments/record-payment.tsx:91`, `intoNow = … yesNow && sentInto ? sentInto : null`. The fresh read at `:86-88` makes `yesNow` false, so a TRUST pick is replaced by nothing. FO-7b then defaults to operating (`api/src/client-money/invoices/money.ts:91`). The done view says nothing about where the money went: `:145` shows "Received into" only while `trustOn`, which the fresh No has also turned off.
* **Reproduced:** with Yes, I opened Record payment, chose Wire, CAD 50.00 and **Trust account**, then set the answer to No and pressed Record. The answer was "Payment recorded · R-0005", and `money_payment.received_into = OPERATING`. No word said trust was refused.
* **Before this PR**, the panel sent `receivedInto: TRUST`, and FO-7b refused it with TRUST_OFF ("…can't be received into trust. Nothing was saved.", `money.ts:109`). Now the person who said the money is in the trust bank account gets an operating-account ledger line and receipt. This is the reverse of #4482's I1 (a fail-open guard).
* The check proves only No → Yes (`check_fo7s3a_p3…:214-225`). No line covers Yes → No.
* **Fix:** when the fresh answer differs from what the panel showed (the person picked TRUST, the fresh answer is not Yes), stop before sending. Say it in words ("This firm no longer takes money into trust: choose again"), re-render without the pick, and write nothing. Or send the pick as chosen and show FO-7b's TRUST_OFF words. Add a check line that fails first: Yes with TRUST picked, set No, press Record, then no payment and the words shown.
* Risky PR: this must be fixed, or resolved with a one-line reason, before Approve.

**N1. Nit: if the case read fails, New trust request shows "Loading cases…" for good, and Send makes the request "before a case".** Bug class: **missing error state**. At `trust/requests/new-request.tsx:121`, a failed `cases` query (`retry: false`, `:82`) leaves the select disabled on "Loading cases…". The person cannot pick the case they meant, and the request goes out without one (probe: cases read routed to 500). Fix: on `cases.isError`, say "Cases could not be loaded: this request will be before a case" with Try again.

**N2. Nit: the request page's "not found" link goes to Invoices, not Trust.** Bug class: **wrong destination**. At `trust/requests/detail.tsx:31`, "Back to Money" goes to `/money/invoices`, while the request belongs to Trust, and with G5 there is no list. Fix: link to `/money/trust`, the Trust menu item this page already highlights.

## Standards and code (summary)
* **Server authorisation:** all four routes check the key and C5 on the server (`service.ts`). The page hides its actions without `agent/payment:record`: a Case Officer sees the facts and no buttons.
* **Idempotency and double submit:** the deposit key is taken once per opening, while rendering (`record-deposit.tsx:123-131`). A lost answer resends the same body on the same key (fields locked), and the API replays it. Two fast clicks make one deposit (D2). The Paid re-read no longer resets the panel (Q2 fail line, which fails without the fix).
* **m5, m7, n2, N3 (#4482 round 2):** m7, n2 and N3 are met with pass and fail lines. m5 is met for No → Yes, but I1 is open on its other direction.
* **Mutation lines in the PR:** each names a check line that fails when the rule is removed. I did not re-run the mutations. The lines exist and read as stated.
* **No per-row requests.** The request page makes three reads (request, answer, party name). No migration and no API change.

## BIC scorecard (EXPERIENCE.md §6; staff money screens; evidence = probe or check line)
| Check | Result | Evidence |
|---|---|---|
| BIC-01..03, 05..10, 12, 15..17 | N/A | No case facts, AI values, roles, tasks, signing or review on these screens |
| BIC-04 Incomplete / invalid | Met | Case and Reference say "(optional)". No purpose and no reason are refused at the field (Q1, Q3). A too-large amount is refused at the field (probe). |
| BIC-11 One primary per panel | Met | The request page has Record trust deposit (filled) and Cancel (outline). The dialog has Send request, and the panel has Record. |
| BIC-13 Errors say what and how | Met | "Say what the money is for, for example: …", the API's words on refusal, and fields kept |
| BIC-14 Help in place | Met | The method hint "Offline methods only: card money goes to the operating account", the amount read-back "Requested as CAD …" |
| BIC-18 States drawn | Partly | Skeleton while loading, a clear not-found page, "No answer yet" held. The case read failing has no failed state (N1). |
| BIC-19 Layout | Met | Screenshots at 1440 and 1024 px: one heading per section, one primary, status as a chip with a word |
| BIC-20 Accessible | Met | Keyboard path (K). axe-core 0 serious at 1440 and 390 px (K). No sideways scroll at 1024 px or at 200 % (probe). |

## D1-D20 (QUALITY.md), one line each
D1 correct data: Partly (I1). D2 states: Partly (N1). D3 words: met (API's words, no jargon). D4 menu and chrome: met (Money › Trust highlighted, demo chrome separate). D5 errors: met. D6 keyboard: met (K). D7 sizes: met (390, 1024, 1440, 200 %). D8 a11y: met (axe 0 serious). D9 speed: no wait over 1 s seen. D10 visual: team controls, tabular figures. D11 idempotency: met (D2). D12 server rules: met. D13 tests prove rules: met, except I1's missing direction. D14 departures named: met. D15 sources cited: AG/P/BR rows in the headers. D16 no scaffolding: the demo path uses only screens. D17 and D20: simulated only (no intended user walked it). D18 retrofit: the card row is in `MODULE.rows/FO-7s3a-3.md`. D19 scope: matches the row, nothing extra.

## Questions for the tech lead (left-out work, P-582)
1. **A Paid request still offers Record trust deposit…** as its one primary action, with an empty amount (probe: DR-0003 Paid). The API accepts more money on it, and the concept is silent. Should a Paid request keep taking deposits, or should its primary action go? I raise this because a second opening is a new key, so recording the same money twice relies only on the reference check.
2. G20 and G5 (key on new requests, a requests list), the resend-receipt route (G3) and the answer's version check: these are the builder's own questions 1-2. I agree they need rows.
3. The success line says "R-… (trust receipt) recorded". The concept's "· DR-0001 Paid" appears on the page behind, not in the panel. I accept this as it is.

## What I could not check
A real screen reader. An intended user's unaided walk (D17, D20 stay with the founder). Live email delivery (mail is logged on the isolated copy).

Reviewer: Changes 6c4cff9a395cdcb71d5a603bb043d787f904c308

## Round 2 (diff only: `git diff 6c4cff9a3..293b7b191`), 1 Dec 2026

**Summary: 0 Important, 1 Nit, 0 Pre-existing** (new in this diff). Head reviewed: **`293b7b1918d3293d553cc0ecb3029ab467a292ea`**. My own copy fo7s3a3rv2 on :4767 (never :4400): `check_fo7s3a_p3_trust_requests_browser.ts` **33/33, exit 0**. A probe re-walked I1. The copy is stopped and the tree is clean.

**Earlier findings:**
* **I1: fixed (root cause).** `payments/record-payment.tsx:93` now sends an explicit Trust pick even when the fresh answer is No, so FO-7b refuses it with TRUST_OFF. Probe: Wire CAD 50.00 with Trust picked, answer set to No, then Record. The result is "This firm doesn't hold client money in trust… Nothing was saved." and **0 payments written** (before: R-0005 into OPERATING). New line "P I1 fail" (`check_fo7s3a_p3…:256`).
* **N1: fixed.** `new-request.tsx:65` says the cases could not be loaded, that the request would be before a case, and offers Try again.
* **N2: fixed.** `detail.tsx:31` now reads "Back to Trust" and links to `/money/trust`.
* **Question 1 (a Paid request takes deposits): answered.** `contract.ts:29`: `takesMoney` is now Sent or Part paid only.
* **Breaker changes in the diff, read:** M2's cancel re-reads the request first and refuses once anything is paid (`detail.tsx:42-44`, line "Q3 fail (break M2)"). A window remains between the read and the POST, so the route-level fix is rightly with the tech lead. m1 keeps an open deposit panel mounted after No (`actions.tsx:17`). m3 moves focus to the saved notice. Nothing new to raise in these.

**N3. Nit (new, in this diff): after the TRUST_OFF refusal the panel is stuck.** Bug class: **dead-end after refusal**. The pick group is hidden (the answer is No), but `into` stays TRUST, so every further Record is refused the same way (probe: a second press gives the same refusal, still 0 payments). The money is safe. The person recovers by closing and reopening the panel, but nothing tells them to. Fix: on TRUST_OFF, clear `into` (`setInto("")`) so the next Record goes to operating as the person now chooses. Or add "Close and record it again" to the words.

Round 2 verdict: no open Important, and this risky PR's one Important is fixed with a failing-first test line. **Approve.**

Reviewer: Approve 293b7b1918d3293d553cc0ecb3029ab467a292ea
