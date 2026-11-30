# qa capability R1.55: withdraw, re-issue, decline, signed offline (1 Dec ~04:1x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head cf59783a9, the merge of #4441, which made j_55 drive the Withdraw and Signed offline panels. GitHub's runners, live AI off, no model call, US$0.

## Verdict: Works

The 30 Nov verdict (Partial, `reports/2026-11-30-capability-R1.55-R1.58.md`) said all parts were merged. Works was waiting on a walk by screens of W1 (Withdraw) and W4 (Signed offline) on main's head. That walk is now green.

## Evidence

| Run | sha | Job | Result |
|---|---|---|---|
| walks [46527952247](https://github.com/expat-ready/xpatready/actions/runs/46527952247) (push to main) | cf59783a9 (main's head at scoring) | walk j_55 142234107702 | 36 PASS, 0 FAIL; 5 videos, 2 traces, 34 step screenshots |

The count is from the job log ("walk j_55: 36 PASS, 0 FAIL"). A push walk job is green even with FAIL lines, so the log was read, not just the job colour.

### By screens
- **W1 Withdraw (clause 1):**
  - The retainer page offers Withdraw on a sent retainer.
  - On the panel, a blank reason is refused on the Reason field ("Give a reason for withdrawing."), and the retainer stays Sent.
  - With a reason, the page reads Withdrawn. Underneath, the retainer is WITHDRAWN, the reason is kept, there is one audit line, and version 2's signing request is CANCELLED:WITHDRAWN, so the link is stopped.
  - A second withdraw is refused (409). axe is clean.
- **W2 re-issue (clause 2):**
  - After the withdraw, client A's new retainer is prepared from the card and sent as version 2.
  - From Declined, Edit and resend makes version 3 in Draft, and it is sent. Version 2 keeps its fee and is ended.
- **W3 decline (clause 3):**
  - The client declines on the signing page with their own reason (`declinedVia: door`).
  - The firm's retainer page shows Declined with that reason word for word.
- **W4 Signed offline (clause 4):**
  - On the panel, no file is refused in words ("Upload the signed PDF."), and the retainer stays Sent.
  - With the PDF and a reason, the page reads Signed on paper. The retainer is SIGNED_OFFLINE, with the file's sha256 kept.
  - The prospect moves to Won once (one prospect.won audit line, and one outbox event as a signature makes). The card says "Retainer Signed on paper".
  - A second Signed offline is refused (409), and so is a withdraw after it. axe is clean.
- **Gate A (P-348c):**
  - W6 ends at R1.56's first step: an invoice draft for the won client is accepted (FO-7b, 201). This check goes through the API; the output is usable by the next capability.
  - The signed retainer page has no sideways scroll at 400 px or 1024 px, and there is no page error during the walk.

### Underneath (API)
- **W1 and W4:** blank reason → 422; stale version → 409; no file → 422 "Upload the signed PDF."; a non-PDF named .pdf → 422; no reason → 422.
- **W5:** with no session, both actions are refused (401).

## Clauses (qa/clauses.tsv)
All four are confirmed:
- 1 (Withdraw stops the link) and 4 (Signed offline needs the file and moves the prospect) on this run.
- 2 and 3 were confirmed on 30 Nov, and this run holds them again.

## Bugs
- No open Major. QA-753 (Minor) stays open.
- nit, not logged: several j_55 step labels still read "(parts missing: FO-6 …)" from before FO-6 merged. Each step passes, so the labels are stale, not the product. A journey tidy can drop the words.

## Not tested
No headed walk by hand (no Postgres in this copy; the recorded walk has video, traces and steps). The shared demo :4400 was not opened from the cloud.
