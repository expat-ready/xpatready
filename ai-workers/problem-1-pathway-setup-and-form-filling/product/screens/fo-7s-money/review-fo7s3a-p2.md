# Review: FO-7s3a part 2 (R1.58: trust or operating on every payment): the Owner's trust question, Received into, Download receipt

Independent reviewer (Opus 5.5, did not build it), 1 Dec 2026, round 1. Commit reviewed: **`ce187debb793613a7717d7796960212d09acba4c`** on `claude/gracious-clarke-1niips`, PR #4482, diff `origin/main...ce187debb`. **Risky PR (money):** REVIEW.md §5 applies. Journey report: `journey-test-reviewer-fo7s3a-p2-2026-12-01.md` (score **8/10, pass**).

**Summary: 1 Important, 2 Nit, 0 Pre-existing.**

## Suites on my own copy (fo7s3arv :4761, never :4400; AI_LIVE=off, PLATFORM_IDENTITY=local)
* `check_fo7s3a_p2_trust_browser.ts 4761 xr_studio_fo7s3arv`: **30/30, exit 0** (matches the builder).
* `check_fo7s1_invoices_browser.ts` on the same database afterwards: **36/36**. The DW9 change is not weaker: the question's section is cut from the scan only when it holds exactly AG-6-59 r2's two lines, and a planted trust word still fails.
* My own probe walk (scratch script, not committed): fail-open read (I1), 1024 px and 720 px panels (1440 at 200 %), receipt download failure (N1). The copy is stopped and the tree is clean.

## Concept fit: concept-trust.md (f), concept-payments.md (c)
* **Question wording (AG-6-59 r2): met.** The words are exact, with Yes · No and no regulator named. It shows inline at the top of Invoices and Payments for the Owner only while Unanswered (Q1, Q2). A Billing person sees nothing, and the PUT gives 403.
* **Yes, then Trust appears in the menu: met.** The menu appears without a reload, because the answer key and the shortfall probe both sit under `["fo","money"]`. The question is not asked again, and there is one audit line.
* **"Last changed … by <Owner>" (walk step 1, r8): not shown.** The inline notice says "Saved" with no who or when. The answer display is on Getting paid, which is not built yet (a declared departure), so this goes under Questions, not findings.
* **Received into, only while Yes: met when the answer read works.** It is a required pick with no default, and card terminal is Operating only, with the reason in words. A cheque into trust shows the API's UNCLEARED question. Any extra "stays in <client>'s trust balance", with no Keep as credit. **Not met when the read fails or is stale: see I1.**
* **"Trust first" setting:** that setting is not on main, so the pick shows whenever the answer is Yes. This is a declared departure (PR §Departures) and is accepted.
* **Payment detail:** Received into shows while trust shows (part 1). Download receipt is added. Resend receipt is absent because it needs gap G3's route, and it is asked under Questions.
* **BR-1 (no trust word until Yes): met.** Q1 and Q3 scan the pages, and the question's two lines are the declared exception (Q3).

## Findings
**I1. Important: the Received into gate fails open, so a payment can go to operating with no pick while the firm's answer is Yes.** Bug class: **fail-open guard** (money). `web/src/modules/client-money/payments/record-payment.tsx:37`, where `trustOn = useTrustAnswer(open).data?.answer === "YES"`, and `:63`, which sends `receivedInto` only when `trustOn`.
* While the answer read is loading, has failed (`retry: false`, `trust/question.tsx:322`) or is stale (`staleTime: 30_000`, for example after the Owner said Yes in another tab), the fieldset is hidden. The `bad.into` check is skipped, and the body carries no `receivedInto`.
* FO-7b then defaults to operating: `api/src/client-money/invoices/money.ts:91`, `into = p.receivedInto ?? "OPERATING"`.
* **Reproduced:** with the firm at YES, I made `GET …/trust/answer` answer 500 and recorded Bank transfer CAD 100.00. The payment was written with `received_into = OPERATING`, and its page says "Received into: Operating account". No pick was asked.
* The PR's line "a payment recorded into the wrong account (no default; the API checks again)" holds only for card terminal. The API never checks for a missing pick.
* **Fix:**
  * In the panel, treat an unknown answer (`isPending` or `isError`) as "cannot record yet". Show the read's problem in words where the field goes, and refuse Record.
  * Read the answer fresh on every opening, for example with `refetchOnMount: "always"` or `staleTime: 0` for this read, and wait for it before Record.
  * Add a test line that fails first: route the answer read to 500 while the firm is at YES, then assert there is no payment and the panel shows a message.
* Risky PR: this must be fixed, or resolved with a one-line reason, before Approve.

**N1. Nit: a failed receipt download is titled "Not saved".** Bug class: **wrong state word**. `payments/detail.tsx:125` and `:142` reuse the Keep-as-credit notice, so a failed download says "Not saved", but nothing was being saved. The invoice page says "No PDF" (`invoices/detail.tsx:47`). Fix: title it "No receipt" for this failure.

**N2. Nit: Download receipt does not come from `allowedActions`.** Bug class: **undeclared rule departure**. `payments/detail.tsx:137` shows the button from data (`invoiceId && receiptNumber`). The API answers `allowedActions: ["REFUND"]`, while the file's own header says actions come only from `allowedActions` (BR-10). Nothing leaks, because the page and the PDF need the same key (`agent/invoice:show`). Fix: name the departure in the header comment and the PR, or ask FO-7q to add `DOWNLOAD_RECEIPT`.

## Standards and code (summary)
* **Server authorisation:** the PUT is checked as Owner-only on the server (Q1 fail line). Card terminal into trust and TRUST while not Yes are both refused by the API (R2 fail line, and `money.ts:105-108` read).
* **Idempotency and double submit:** unchanged from part 1, with one key per opening. `into` is reset on each opening (`:46`).
* **No per-row requests:** the answer is one cached read.
* **No schema or migration, no API change.**
* **Mutations:** the four claimed mutations each map to a test line that would fail without the rule. There is no test of an unknown answer (I1).
* **Rules (§9):** 12 is met (every file in `diff --stat` belongs to the row, including `MODULE.rows/FO-7s3a-2.md`). 80 is met (no account or key). 99: the words are plain.
* **Graph (P-86):** I did not run `graph.mjs` here because it rewrites `GRAPH.md`. The builder reports `graph.mjs --check` exit 0.

## D1-D20 (one line each)
D1 7 (concept met but I1) · D2 6 (I1: a wrong account is possible) · D3 9 (`downloadPdf` shared) · D4 8 · D5 7 (fail path of the read, I1) · D6 8 (audit line for the answer) · D7 N/A (no AI) · D8 9 · D9 8 · D10 8 (N1) · D11 8 · D12 9 (team look, 1024 screenshot) · D13 9 (axe 0 serious, keyboard radio group, 390, 720 and 1024 px with no sideways scroll) · D14 9 · D15 9 · D16 7 (no unknown-answer test) · D17 simulated only · D18 8 · D19 7 (W0-W1 by screens; requests and deposits are part 3) · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6, money screens)
BIC-01 Met (asked once, not again) · 02 Met (the reason is under the question) · 03 Partly (a stale answer hides the pick, I1) · 04 Met (no pick refused on the field) · 05-10 N/A · 11 Met (one primary per panel) · 12 N/A · 13 Met (field error, focus moves to it) · 14 Met (hint under the pick, card terminal reason) · 15-17 N/A · 18 Partly (a failed answer read shows nothing, I1) · 19 Met (1024 screenshot) · 20 Met (keyboard Yes, arrow keys in the radio group, axe 0, 200 %).

## Questions for the tech lead (left-out work, P-582)
1. Resend receipt needs a route (gap G3). I agree with the PR: a small runtime row, then one button here.
2. "Last changed … by <Owner>" (concept-trust.md walk step 1, r8) is not on screen. It rides with Getting paid (FO-7s1 part 3).
3. Trust requests (`DR-`) and Record trust deposit should be part 3 of FO-7s3a. R1.58 is not complete with this PR.
4. The PR's own question 2 (FO-7q visibility mismatch on a Case Officer's payment page): I did not verify it. It is for a qa note.

## What I could not check
A real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder). Live receipt email does not apply (US$0, no mail).

**Verdict: Block** until I1 is fixed (risky PR). To fix: I1. In REVIEW.md §4 words, this is Changes: an open Important with a clear fix.

Reviewer: Changes ce187debb793613a7717d7796960212d09acba4c

---

## Round 2 (diff only): `git diff ce187debb..20246370f`, head `20246370f38c96fa55b06e7b557192944a907ef7`
Same reviewer, 1 Dec 2026. I read only the commits since `ce187debb`, under REVIEW.md §6.2.

**Summary: 0 Important, 1 Nit, 0 Pre-existing** (new in this round; round 1's items are referred to by number).

**Suites on my own copy** (fo7s3arv2 :4763, never :4400; live AI off):
* `check_fo7s3a_p2_trust_browser.ts`: **34/34, exit 0**.
* My round-1 probe, re-run on this head, now gives:
  * **The answer read fails (500) with the firm at Yes:** the pick is hidden and Record is disabled. Enter in the form does not submit, and **no payment is written** (before, it was OPERATING). The panel says "This firm's payment settings could not be loaded, so this payment can't be recorded yet. Nothing was saved." with Try again.
  * **Stale answer:** the page was loaded while the answer was No and the firm was then set to Yes. On reopening, the panel reads the answer again and shows the pick.
* The copy is stopped.

### Round-1 items
* **I1: fixed, at the root cause.** `record-payment.tsx` now treats an answer that is loading, refreshing or failed as unknown (`answerKnown = isSuccess && !isFetching`, about line 39).
  * The answer is read again on every opening (`:40`).
  * `trustOn` needs a known answer, and both `send()` (`:66`) and Record (`:112`) refuse while it is unknown.
  * New line R5 proves it. Without the fix, the walk stops at the missing `[data-pay-settings-error]`, so the line fails.
  * A refetch that fails after an earlier success flips the query to error, so the guard closes, not opens.
  * This was a risky-PR Important, and it is now fixed.
* **N1: fixed.** The download failure is titled "No receipt" (`payments/detail.tsx:47` and `:63`).
* **N2: resolved.** The BR-10 departure is named in the header of `payments/detail.tsx` (lines 7-9) and in PR comment 7298542832.

### Breaker fixes in the same diff (checked, no finding)
* **M2:** `question.tsx` reads the answer again before the PUT. An answer already given elsewhere shows "Already answered" and changes nothing (new Q2 fail line). The API's held-money words show after No (Q3).
* **m1:** a retry after "No answer yet" sends `sentIntoRef` again. KEY_USED in that state says the payment "may already be recorded".
* **n1:** choosing Card terminal clears a Trust pick (R2 fail line). A ref guard stops a double Yes or No.

### New in round 2
**N3. Nit: two notices that contradict each other after "No answer yet".** Bug class: **contradictory state message**. `record-payment.tsx:93` sets `unsure`, then invalidates `["fo","money"]`. If the network is still down, the answer read fails, and the new notice at `:143` ("… can't be recorded yet. Nothing was saved.") shows above the `:144` warning ("this payment may already be recorded"). Record also stays off until the answer read works, although the retry only needs `sentIntoRef`. Money is not at risk: the retry uses the same key, so the API answers it once at most.
* Fix: while `unsure`, drop "Nothing was saved" from the settings notice, or let the unsure retry skip the `answerKnown` check.

**Verdict: Approve** on `20246370f38c96fa55b06e7b557192944a907ef7`. No Important is open, and the one risky-PR Important (I1) is fixed and verified. N3 is a Nit.

Reviewer: Approve 20246370f38c96fa55b06e7b557192944a907ef7
