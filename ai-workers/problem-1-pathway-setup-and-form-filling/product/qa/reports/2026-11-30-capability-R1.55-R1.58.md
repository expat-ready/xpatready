# qa capability R1.55 and R1.58, 30 Nov 2026 ~17:1x IST

**Run.** Cloud qa lane (Opus 5.5, medium), for Lead 6. Proof run: **walks [46405291822](https://github.com/expat-ready/xpatready/actions/runs/46405291822)** on main **7d129dff9**, dispatched by the Lead at 16:30 IST after #4423 (j_55 W3 wait + R1.55 Partial) and #4373 (FO-7tm) merged. Jobs: walk j_55 141802080420, walk j_58 141802080555. Main's head when this was written: 3560308e8; `7d129dff9..3560308e8` changes only qa records (7 files under `product/qa/`), no app code. GitHub's runners, live AI off, US$0.

## R1.55 Withdraw, re-issue, decline, signed offline: **Partial, all parts merged; not Works yet**

**Corrected ~17:3x IST after a fresh reviewer's Request changes.** An earlier draft of this report gave Works. It was wrong on two counts:
1. j_55 filed Withdraw (W1) and Signed offline (W4) through the API and only counted the buttons on screen. Gate A is walked by screens only (P-348c), and this report holds R1.58 to that same standard.
2. The browser check that stood in for those panels ran on edc4854cc. That commit does not include FO-5sd (d2f16701c), and `retainer-page.tsx`, `retainer-card.tsx` and `declined.tsx` changed after it, so it is not "the same retainer app code" as 7d129dff9.

**Fix:** j_55 now drives both panels: the Withdraw panel, with "Give a reason" refused on its field, and the Signed offline panel, with "Upload the signed PDF." refused on its field, then the PDF and the filing. The API refusals stay as checks underneath. Works needs that change merged and walks j_55 green on main's head.
Works wording: "Withdraw stops the link; re-issue makes a new version; a decline kept with its reason; Signed offline needs the uploaded file and moves the prospect as a signature does".

**walk j_55: 34 PASS, 0 FAIL** (5 videos, 2 traces, 32 step screenshots).
| Clause | Walk steps (j_55) | By screens |
|---|---|---|
| Withdraw stops the link | W1: Withdraw offered on the sent retainer; blank reason 422 on its field; stale version 409; withdrawn with the reason kept, version 2's request ended (WITHDRAWN), the client's signing request CANCELLED:WITHDRAWN; not withdrawn twice; the page says to prepare a new one | The panel itself: `check_fo5s3_end_panels_browser.ts` (FO-5s part 3a) drives Withdraw in a browser against the real routes: no reason refused on the field, withdrawn with the reason, the signing request ended (QA-770), keyboard only, a read-only person offered neither |
| re-issue makes a new version | W2: a new retainer for client A from the card (Prepare, by screens), sent as version 2, the withdrawn one kept; from Declined, Edit and resend makes version 3 in Draft, then sent | Yes (j_55) |
| a decline kept with its reason | W3: both "Please sign" emails arrive; the client opens version 3's link and declines on FO-6cs's signing page with their own reason (`declinedVia: door`, kept word for word, DECLINED); the retainer page shows "declined version 3 on <date>" and the reason word for word (FO-5sd) | Yes (j_55: the client's page and the firm's page) |
| Signed offline needs the uploaded file and moves the prospect as a signature does | W4 on client A's own sent version 2: offered on screen; no file 422 "Upload the signed PDF."; not a PDF 422; no reason 422; with the PDF and a reason SIGNED_OFFLINE with the file's sha256; the prospect Won via SIGNED_OFFLINE once (one prospect.won line, one event each, as a signature does); a second filing 409; cannot be withdrawn; the card says signed on paper | The panel itself: `check_fo5s3_end_panels_browser.ts` files Signed offline in a browser: no file and a non-PDF refused on the file field, no reason on its field, then "Signed on paper" and the prospect Won |

`check_fo5s3_end_panels_browser.ts` on GitHub's runners: **23/23 PASS** in full run [46366918950](https://github.com/expat-ready/xpatready/actions/runs/46366918950), job 141680053915, 30 Nov 12:42 IST. That run was on edc4854cc plus #4377. It does not include FO-5sd, so it is not proof on 7d129dff9 (see the correction above).

W5: with no session both actions are 401 and neither retainer changes. **W6 ends at R1.56's first step**: an invoice draft for the won client is accepted (201); no sideways scroll at 400 and 1024 px; no page error.
**Gate A (P-317, P-348 (3)): not met yet.** W1 and W4 used the API for their actions (see the correction above). The rest holds: The walk reaches the next capability's first step, and its output (a won client) is what R1.56 starts from. Data checked underneath in the walk (the database and audit lines).
**Open findings:** no Major. QA-753 (Minor, FO-8 prospect won, R1.55 nearest; passed on retry, unreproduced) stays open.
**Clauses:** 2 and 3 confirmed (re-issue by screens; the decline and its reason on both pages). Clauses 1 and 4 wait on the walk by screens.

## R1.58 Trust or operating; per-client ledger; "to move": **Partial, parts missing; no verdict (P-606)**
**walk j_58: 24 PASS, 0 FAIL** (1 video, 1 trace, 1 step screenshot). This matches item-proof 46402997728 at FO-7tm's merge.
The walk proves the rules **through the API and the database**:
- the database refuses a payment into neither account;
- a payment out, a refund, a move to a case or a pick of another payer's money of 0.01 more than held is refused in words, and the database refuses the same;
- a hand-recorded reversal is accepted below zero (−200.00) and lists the client on the shortfall list;
- the earned 300.00 is on the To move list until "I moved these".

Only one step uses a screen: W5, where Money › Trust shows the client at −200.00 in red.

**Gate A by screens stops at W1.** On main a person cannot do these on screen:
- record a trust deposit, or choose "Received into: Trust" (`record-payment.tsx`: trust off until FO-7s3a part 2);
- answer the trust question, or send trust requests (FO-7s3a);
- Pay from trust (FO-7s3b after part 1a);
- see the To move list or press "I moved these" (FO-7s3b after part 1a);
- run the monthly trust check (FO-7m).

`MVP-CHECKLIST.md` row 58 names FO-7a, FO-7t, FO-7s3a, FO-7s3b and FO-7m. Merged so far: FO-7s3a part 1 (0f68e5283) and FO-7s3b part 1a (33c636fba). No FO-7m pull request has merged.

So Works cannot be given yet: P-606 scores a row only when all its parts have merged, and gate A is walked by screens (P-348c).
**Clauses:** 1-3 confirmed **underneath** (the database and API, j_58 W1-W3, W5). Clause 3's red on the shortfall list is also on screen. Clause 4 ("to move") stays `not`: it holds through the API (W4), but no person can see the list yet.
**Open findings:** no Major. The j_58 step names lag: W4's three steps still say "part missing: FO-7t part 3" (merged in 044c86389, #3493), and W5's screen step still says "parts missing: FO-7s3b" although it passes. This is a journey nit and blocks nothing.

## Questions for the Lead
1. **Neither row is Works today.** R1.55 needs the j_55 panel change merged, then walks j_55 on main's head (please dispatch). **R1.58 is not a Works candidate yet:** It has three parts unmerged (FO-7s3a later parts, FO-7s3b after 1a, FO-7m) and only one screen step. If the tech lead rules that R1.58's Works means the rules underneath, so its screens belong to other rows, then the Done when or the checklist row should say so first (P-606, P-348c). Until then it stays Partial.

## Suggestions
- *Needed for the proof · Capability*: when FO-7s3a part 2 and FO-7s3b's Pay from trust and To move parts land, j_58's W1, W4 and W5 should drive those screens rather than the API, so the walk is gate A by itself.
