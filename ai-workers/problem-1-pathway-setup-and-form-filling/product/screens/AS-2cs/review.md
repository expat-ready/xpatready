# AS-2cs review: the "Share with client" dialog (R1.107), round 1

Reviewer: independent context, 5 Dec. Commit `badaa7dd0f95a805922bc971647e1a0d1768e054`, diff `f17faf2b1a..badaa7dd0f` only (stacked on FO-15s, #5263).
Copy: `isolated.sh rev_as2cs 4571` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use. Never :4400.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship after fixes (one line in `share.ts` plus a test step).

## Evidence run
* `check_as2cs_share_browser.ts 4571 xr_studio_rev_as2cs`: **37/37** on a fresh copy (incl. axe on 7 states, keyboard at 1024 and 1440, 375/1024/1440 no sideways scroll, no page error).
* Own probe (API, setting "Review before sharing" off, unreviewed engaged run): preview PDF vs the stored PDF, line by line. **They differ** (I1).
  Bad and unknown `sid` give 404; the preview writes one `assessment.previewed` line; the preview answer carries `sandbox; default-src 'none'` (harmless: the screen reads bytes into an object URL, M3).

## Findings
1. **Important: the preview is not the copy that gets stored** (bug class: divergent render path). `api/src/front-office/assessment/share.ts:198`:
   with no review, the preview prints "Reviewed by not reviewed yet." while the stored copy prints "Reviewed by not reviewed (the firm's setting
   allows sharing before review)." With the setting off this is exactly the case the consultant shares from, and the dialog itself promises
   "the copy says so" (`share-dialog.tsx:84`) while the preview does not say so. Breaks the concept ("the exact copy the server would store", §Preview)
   and the reason for challenge M2. Fix: choose the line by the firm setting, not by `forShare` (setting off → the share's words in both; setting on →
   "not reviewed yet" in the preview only, since Share is refused then). Test: S6 compares the preview's text with the stored copy's text (fails today).
2. **Nit: B1's other two cases are not tested** (test gap). `tests/check_as2cs_share_browser.ts:222` proves person X's `sid` under person Y's path → 404;
   the challenge also asked firm B's `sid` → 404 and a lead hidden from the reader → 404 on all three routes. The code is right (all three go through
   `Assessments.person`, `share.ts:96-111`; `service.ts:151-162`), and the check runs with "everyone sees all" on (l.61), so visibility is never exercised here.
   Add the two steps when the file is next touched.
3. **Nit: two filled buttons in the Assessment panel** (BIC-11 one primary per panel). `assessment-panel.tsx:129`: "Share with client" is filled beside the
   header's filled "Assess" (and one per card when several programs show). Make it `variant="outline"` as Override and Mark reviewed, or record why it is the panel's next step.
4. **Pre-existing (AS-2c's template): the client copy reads "Reviewed by not reviewed (…)"**. Plain-words slip in the client-facing PDF (template line
   "Reviewed by {reviewed}"); the copy should read "Not reviewed by a consultant (…)" when there is no review. Log for AS-2c's template; not this PR.

## Questions for the tech lead (left-out work, REVIEW §1, P-582)
* **M5** (AG-3-38 "shall not be shown to a lead or prospect" vs sharing after Engage): open; the screen keeps `can_share` from the server, so the answer changes the server only. Founder question per AGENTS rule 2.
* **M6** three API routes outside the row's Touch list (`share.ts`): needs the Lead's recorded addition (challenge "Agreement" is still empty).
* **M4 small-screen half**: at 375 px the PDF frame is still drawn (`share-dialog.tsx:96`, screenshot `dialog-375.png`); mobile browsers do not draw a PDF in a frame. Word → download link is done.
* **m3** (a lost prospect sees "Engage the lead…") and **m4** (Open on an erased run's copy, listed as "Erased assessment (copy kept)") partly done; m7 not taken.
* Residual race after M2: the basis is re-read, then POST; an override in that gap still stores an unseen outcome. A server-side expected-basis check would close it (later row).

## D1–D20 (one line each; D17 and D20 simulated only)
D1 job fit: review, preview, share, find again — met. D2 concept elements: all drawn; "Send by email" rightly undrawn (waits on PF-19s). D3 states: loading skeleton
with aria-busy, error with Try again, held, reviewed, unreviewed, moved — met. D4 words: plain, server refusals in their words; I1 aside. D5 data correctness: I1.
D6 audit: share and preview audited, ids only (AG-3-41) — met. D7 authorisation: keys on the server (403 for Case Officer), person scope via `Assessments.person` — met.
D8 duplicates: double click → one copy (S6) — met. D9 concurrency: M2 basis check — met with the residual race above. D10 keyboard: open, review, share, focus back — met.
D11 axe: clean on every state. D12 widths: no sideways scroll at 375/1024/1440. D13 focus: returns to the card's button. D14 feedback: toast "Nothing was sent." D15 speed:
not measured against STANDARDS §9 budgets (preview renders a PDF per open). D16 visual: team look, right panel as Override. D17 simulated only. D18 no new library. D19 scope: Touch list exceeded (M6, question). D20 simulated only.

## BIC scorecard (EXPERIENCE §6; evidence = the builder's screenshots, re-read, and the check steps)
| Check | Result | Evidence |
|---|---|---|
| BIC-11 one primary | Partly | Nit 3; in the dialog only Share is filled (m8) |
| BIC-13 states | Met | skeleton, error, held, moved notices |
| BIC-18 loading | Met | `aria-busy` skeleton, `share-dialog.tsx:92` |
| BIC-20 trust | Met | disclaimer and sources in the PDF; "Nothing is sent" in title, toast |
| Others | N/A or Met | no case-side scope in this dialog |

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); PDF frame on a real phone; Word path (no converter-off copy); graph.mjs not run (no GRAPH.md change in this diff).

**Verdict: Block** (REVIEW.md: Changes) — fix I1 with its test, then round 2 on the diff only.

Reviewer: Changes badaa7dd0f95a805922bc971647e1a0d1768e054
