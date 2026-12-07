# qa capability R1.22 — 7 Dec 2026 IST: after #5600 (PF-11x-p2, the export schema)

**Run.** Ordered by Lead 46 after #5600 merged (05:12 UTC, 7 Dec). Cloud qa lane, Opus 5.5 medium. Main **aa8cca580d** (fresh fetch, 06:03 UTC). Isolated copies only: qa122 :4475, qa122c and j22 :4476. Never :4400. Live AI off, US$0, no priced button, no Stripe call. Brief: `screens/R1.22/qa-rewalk-brief.md`. Done when: P-916 text, with Lead 43's answers in `screens/R1.22/challenge.md` (Q1 yes: full data = every firm table or a stated reason, plus files; Q2 PF-11x-f2 does not block; Q3 R1.105's close follows P-916 to later).

## Verdict
**R1.22: Partial. All four clauses are confirmed on screen, twice, on aa8cca580. Works is held for P-339.**
* Every part named missing on 5 Dec is merged: PF-5s-p3 #5334, PF-11 part 2b #5220, PF-11s #5221, PF-11x #5328, PF-11x-p2 #5600. So the row is scored (P-606).
* **Why not Works yet (P-339):** no GitHub run of R1.22 exists on main.
  * There was no `j_22`. The walks run on #5600's merge (47754590303) walked nothing: plan only, `walk` skipped.
  * item-proof 47754590231 detected no items.
  * This PR adds `tests/journeys/j_22.ts`. walks.yml runs a journey the merged PR adds, so after this merges qa reads that run and moves the row to Works if it is green. This is the R1.120 route.
* No new bug. **QA-886 is closed** (the hold banner; moved to `history/qa-bugs-closed-2026-12-07-r122.md`).

## Clauses
| # | Clause (P-916) | Result | Evidence (each run twice, exit 0 unless said) |
|---|---|---|---|
| — | j_22 headed (`HEADED=1 xvfb-run`) | 12/12 once | `j22.headed.txt` |
| 1 | A failed test payment puts the firm on read-only hold with a banner | **confirmed** | `tests/qa/check_r122_hold_banner` 2/2 (was 1/2 on 5 Dec) · `check_pf5sp3_hold_banner_browser` 13/13 (banner on Home and Tasks for Owner and Case Officer, Home loads, a paused route answers 402 PAYMENT_HOLD, 1024/1440 axe clean) · `check_pf5_signup_billing` 107/107 (Stripe pause → PAYMENT_HOLD with its audit line and event) · j_22 W1 |
| 2 | Cancel keeps use to the period end | **confirmed** | `check_pf5s2_billing_browser` 55/55 ("Cancels on" its period end, still Active) · `check_pf16_billing_emails` 47/47 (one line and one email per cancel) · `check_pf16_billing_rules` 58/58 · j_22 W4 |
| 3 | The Owner of a firm on hold or cancelling downloads its full data | **confirmed** | **On hold:** the panel shows the deletion date, then Export → Ready → zip → Downloaded, by keyboard (`check_pf11s_export_browser` 32/32, j_22 W2). **Cancelling:** an Active firm set to cancel shows the panel with no deletion date and the Owner downloads (new `tests/qa/check_r122_cancel_download` 6/6, j_22 W4; challenge M1). **The wall:** the Admin sees "Only the firm's Owner can request a download…", no link, and the request gets 403 (j_22 W3, CX3). **Full data:** see "What the zip holds" below |
| 4 | Every change audited | **confirmed** | Hold: PF-5 part 2's audit line in its transaction (`check_pf5_signup_billing`). Cancel: the R1.91-3 cancel line (`check_pf16_billing_emails`). Export: one `platform.firm_export.requested`, `.ready` and `.downloaded` line per download for the firm, read in `audit_event` (CX4 0→1, j_22 W5 0→2) |

## What the zip holds (challenge M2)
I downloaded the zip through the screens: sample-solo, cancelling path. Listing: `2026-12-07-qaR122/cx2-zip-listing.txt`.
* **Top level:** `README.txt`, `platform/`, `front-office/`, `client-money/`, `case-side/`. 177 files: 176 CSVs plus the README.
* **The README:**
  * It says "Nothing in this download is masked".
  * It lists every CSV with its row count.
  * Each module states what it leaves out: secrets (a link's token, a signer's one-time code, a pay link, a retry key), server paths, and template versions older than the current one.
* **Every firm table is placed** (`check_pf11x_p2_export_schema` 16/16 ×2). The schema has 188 firm tables: 176 exported and 12 left out, each with its reason. The check also mutates itself (a table taken out is named unplaced). The 12:
  * Secrets: booking token, link session, portal credential, stand-in link emails.
  * Plumbing: case counter, pack pin, signing receipts, send counter, webhook receipts, module events.
  * Derived: the case search index.
  * Plus 2 our staff's tables the app cannot read by design: `plat_data_request` and `plat_support_session` (question 1).
* **Files:**
  * Signed scans, fee receipts, filled forms and validated copies are included once their bytes match their sha256.
  * A file whose bytes changed, or whose path is in another case's folder, is never read; it is named missing instead.
  * Firm B's rows and files never reach firm A's zip (`check_pf11x_p2` and `check_pf11x_case_firm_export` 18/18 ×2).
* PF-11x-f2 (content hashes dropped) is noted, not scored (Lead 43 Q2).

## R1.105 regression (no score change)
* `j_105` gives **20/22 twice**, the same as the 7 Dec R1.105 round:
  * W2 fails: QA-801.
  * W5 fails: the 90-day close, R1.22-later.
* I did not relabel W5's stale "the case side's sections" text, as the brief asked. Open PR #5609 (PF-11c part 2, R1.105's owner) edits `j_105.ts`, so a label edit here would conflict. It is noted for that PR.

## Journey score (journey-test, the R1.22 screens: Plan and billing panel, Export, hold banner)
**8.5/10, pass.** By scored criterion:
* Task completes on both paths: 2/2.
* Validation and wall messages in plain words: 2/2.
* Next step obvious (panel link → Export; banner → Plan and billing): 1.5/2. The cancelling panel never says when use ends; that line sits in Dates above it.
* Data and audit underneath as entered: 2/2.
* Keyboard, axe and sizes: 1/2. 1024/1440 and axe come from the PF-11s and PF-5s-p3 suites. I did not run 400 px or 200% zoom on Export.

D17 and D20 are not awarded (no intended user).

## Not tested, and why
* **Read-only main path on the shared demo :4400:** not reachable from a cloud copy (QA-13).
* **Case-side rows through the screens:** a fresh copy has no case, and making one is outside R1.22. Covered underneath by `check_pf11x*` on seeded firms A and B.
* **Not run in this capability round:** c8 coverage, `graph.mjs`, `decision-impact.sh`, run-suites on the commit. The suites R1.22 names were run directly, twice.
* **j_22 try 1:** it failed W4 (`dates4: null`) because the Sample subscription has no period end, which is a setup issue, not a bug. j_22 now sets a paid period, as `check_pf5s2` does. Then 12/12 twice.

## Questions for the tech lead
1. **Do `plat_data_request` and `plat_support_session` belong in "full data"?** They are left out because `xr_app` cannot read them (#5600's question 1). I scored clause 3 confirmed on Lead 43's rule ("or left out with a stated reason"). Recommendation: keep it confirmed; the read-only definer row stays a follow-up needing the breaker and the founder's yes.
2. **Will you dispatch walks for j_22 on main after this merges, if the push plan does not pick it up?** (`gh workflow run walks.yml --ref main -f journeys="j_22"`; this cloud lane cannot dispatch.) A green run moves R1.22 to Works.

## Suggestions
* *Later · Capability:* the cancelling panel could say the date use ends, next to "Download your data" (today it is only in Dates).
* *Later · Scaffolding:* a test copy cannot set "set to cancel" without Stripe, because the fake BillingPort's subscriptions live in memory and no route sets cancelAtPeriodEnd. A stand-in route like `stand-in/invoice` would let journeys set it without a browser rewrite.

## Evidence
`2026-12-07-qaR122/`: every log (`*.1.txt`, `*.2.txt`), `j22.run{1,2}.txt`, `j22.headed.txt`, `cancel.{1,2}.txt`, `cx2-zip-listing.txt`. The screenshots (`w1`–`w4` from j_22, `cx1`–`cx3` from the cancelling path) were looked at but are not committed: `.gitignore` keeps PNGs out of `qa/`. The walks artifact of j_22 on main will keep its shots.
