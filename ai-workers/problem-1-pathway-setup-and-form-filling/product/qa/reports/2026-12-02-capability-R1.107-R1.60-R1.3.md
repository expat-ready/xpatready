# qa capability R1.107 · R1.60 · R1.3 — 2 Dec 2026

**Run:** `/qa capability R1.107 R1.60 R1.3`, cloud qa lane B (founder "go full power", ~12:0x IST 2 Dec; for Lead 18). Opus 5.5 medium. Main **e298580f5** (tested on a branch = main + the qa records commit 8872819e6 of open #4608, no app code). Isolated copies :4470-:4477 only, started and stopped in the same command, PLATFORM_IDENTITY=local, live AI off, US$0. Shared demo :4400 not used (no demo on a cloud container). Logs: `2026-12-02-capability-R1.107-R1.60-R1.3/` (every run twice; screenshots git-ignored, kept in the session, described below).

## Verdict
| Row | Was | Now | Why |
|---|---|---|---|
| R1.60 Deposit request prepared on signature | Not built | **Partial** (all listed parts merged: a1 #3681, a2 #4480, b #4559; P-606 allows a verdict) | The API does the whole capability; a **person** cannot do "Ask me first": the bell says "Something needs you · This item can no longer be opened" and the client's Money page says "No trust entries" while a Prepared request exists. Gaps: **FO-7s3n** (bell label and link, j_60 W3b) and **FO-7s3r** (the trust-request list with Send / Edit amount / Don't send, j_60 W4), both already BACKLOG rows. |
| R1.107 AS-2 provincial streams, client copy | Not built | **Partial**, parts missing: AS-2d2, FO-15a, FO-15b, AS-2c, AS-2cs; no verdict (P-606) | AS-2d1 (#4568) delivers Ontario, BC, Saskatchewan: each says Likely eligible / Not eligible with its cited rule; Alberta and Manitoba are not on main; no client copy. |
| R1.3 Walls between firms | Partial | **Partial** (unchanged), parts missing: CS-W2 part cases 3b and later, CS-W3 later parts, CS-W4; no verdict (P-606) | PF/FO wall holds (110/110). Case side: 32 of 39 case tables carry `firm_id`, **none** has FORCE row-level security; no merge-queue gate for the case side. |

Not ready for Works on any of the three. No Blocker or Critical. No new bug rows (both R1.60 gaps already have BACKLOG rows; one piece of evidence added to QA-613).

## R1.60 — evidence
* **Journey j_60** on fresh copies: **21/23 twice** (`j60_run1.txt`, `j60_run2.txt`). Same 21/23 on GitHub: item-proof [46806292213](https://github.com/expat-ready/xpatready/actions/runs/46806292213) `prove (R1.60)` job 143205153702 on the merge commit d8427562a = **FAIL** (`qa/verdicts/auto/R1.60-d8427562….json`, "verdict FAIL: tests/journeys/j_60.ts"); walks [46806292202](https://github.com/expat-ready/xpatready/actions/runs/46806292202) job 143205174777 recorded the walk (artifact `proof-R1.60-d8427562…`, video + trace + 20 step shots).
* Packs: `check_r160_deposit_prepare` **52/52**, `check_r160_deposit_send` **50/50**, `check_r160_deposit_catch_up` **56/56**, each twice. Merge-queue ci [46802451347](https://github.com/expat-ready/xpatready/actions/runs/46802451347) (#4559's batch) green.
* What works (by screen and underneath): Owner records the retainer "Signed on paper" on its page (screen); underneath exactly one request, CAD 1,000.00 + CAD 130.00 estimated tax (Ontario 13 %, Sample), PREPARED, no DR- number, no invoice row; a second signature 409 and still one request and one audit line; one NEEDS_YOU notification row; Send refused while trust details are empty ("Add your trust payment details"); a colleague without `agent/payment:record` 403 on Send/Edit/Don't send; firm B reads firm A's request as 404; Don't send needs a reason (422) and keeps no number; no deposit row → nothing; trust Unanswered → nothing, then Yes → one request, Yes again → none (part b); gate A's next step: the client's e-Transfer recorded against the sent request (201), request reads Paid.
* **What a person sees (screenshots, 1440 px, and Money page at 1024 and 400 px):**
  * Bell (`r160_w3b_bell.png`): one unread line "Something needs you · 2 Dec, 01:46 · Unread · **This item can no longer be opened**". A brand-new item is described as gone; nothing says deposit, client or amount. Cause: no labeller for item kind `trust-request`, so `link: null` falls through to `contract.ts:76` `gone`. FO-7s3n part 1 fixes it.
  * Money › Client (`r160_w4_money_{1440,1024,400}.png`): "Summary: No issued invoices or trust money for this client yet … **No trust entries for this client yet.**" while a Prepared CAD 1,130.00 request exists. No Send, Edit amount or Don't send anywhere on screen. FO-7s3r.
  * Same screen pair: the retainer page shows "Sent Dec 2, 2026, 6:46 a.m." while the bell shows "01:46, Times in America/Toronto" for the same moment (`retainer-page.tsx:26` formats in the browser's zone). Added to **QA-613** (same cause, another screen).
* Clauses: c1 "prepares one trust deposit request (Ask me first, no invoice)": **not** (prepared and no invoice met underneath; "Ask me first" has no screen a person can use). c2 "the same signature event again makes none": **confirmed** (W2 + check_r160_deposit_prepare case 2, the replayed vendor completion).

## R1.107 — evidence
* **Journey j_107**: **14 pass, 7 fail, twice** (`j107_run1.txt`, `j107_run2.txt`). All 7 fails name missing parts: Alberta W1-W3 and Manitoba W1-W3 ("missing samples/provincial-streams/ab.json / mb.json (AS-2d2)"), W5 client copy (FO-15a, FO-15b, AS-2c, AS-2cs). walks [46808882812](https://github.com/expat-ready/xpatready/actions/runs/46808882812) job 143213876665 recorded j_107 on merge ded379859; item-proof [46808882766](https://github.com/expat-ready/xpatready/actions/runs/46808882766) `prove` skipped (no `Completes:`).
* What works: Ontario (Workforce Priority, OINP), BC (Skills Immigration Skilled Worker) and Saskatchewan (Occupation In-Demand) load and release through the routes; each is listed "assessment only"; the eligible profile is Likely eligible with every rule met and each rule carrying its official page, quote and date; the "not" profile is Not eligible naming the failed rule in its quote (e.g. `on.language_teer_0_3`, `bc.ineligible_occupations`, `sk.points`); Open a case on a provincial release → 409 "Not ready for cases" / "Assessment only: no forms".
* `check_as2d1_pnp_cited` **56/56** twice; merge-queue ci [46804969374](https://github.com/expat-ready/xpatready/actions/runs/46804969374) green.
* Not walked by screens: there is no assessment screen for a person yet (FO-15 / AS-2cs); the journey is API + database by design until then.
* Clauses: c1 "Each stream says eligible or not with its cited rule": **not** (3 of 5 streams). c2 "a client copy can be sent": **not** (not built).

## R1.3 — evidence
* `check_pf12_walls` **110/110**, `check_csw2_cases` **21/21**, `check_csw3_firm_scope` **48/48**, each twice on main e298580f5's app code (`check_*_run{1,2}.txt`). Merge-queue ci [46811603986](https://github.com/expat-ready/xpatready/actions/runs/46811603986) (#4590's batch) green; lane A scored #4590 on 1f2fbe225 (#4608); the only app merge since is #4556 (FO-6j), which touches no wall.
* Probe on a fresh copy (`r13_rls_probe.txt`): of 39 public tables with a `case_id` column, 32 have `firm_id`; 7 still have none (`answer_check answer_snapshot checklist_line document_review entered_section form_instance read_value`); FORCE row-level security on 6 of them, all front-office/money (`fo_client_update fo_portal_activity_event money_credit_entry money_invoice money_trust_entry money_trust_request`), **none on a case-side table**. 129 public tables forced in all.
* Clauses: c1 **not** (case side unwalled), c2 **not** (CS-W4's gate not built).

## Not tested / limits
* Headed walk by a person on a visible browser: not possible on a cloud container; the screens were driven by Playwright (headless) and looked at as screenshots. Headless replay at 400/1024/1440 done only for R1.60's Money page (the other two rows have no screen).
* Keyboard-only, 200 % zoom and axe: not run (R1.60's screens under test do not exist yet; nothing to score).
* Coverage (c8) and the graph: not rerun (records-only round; three rows; no Works claim).
* Shared demo :4400: none on this container.
* `bash P/tools/decision-impact.sh`: not run this round.

## Questions for the Lead
1. R1.60's checklist row (MVP-CHECKLIST row 60) names only FO-7b, and `qa/built/R1.60.md` lists a1, a2, b as the whole row; j_60 W3b and W4 need FO-7s3n and FO-7s3r. Should those two be added to row 60's parts, so the row reads "parts missing" rather than Partial-with-all-parts-merged? (I scored Partial with the gap, not Works.)
2. MVP-CHECKLIST row 60 still says "Deposit invoice prepared on signature"; P-829 says a trust request, never an invoice. Rename the checklist row?

## Suggestions
* *Needed for the proof · Capability:* FO-7s3n before FO-7s3r: the bell currently tells the file owner a new item "can no longer be opened" — misleading words, not just missing ones.
* *Later · Scaffolding:* the bell's fallback for an item kind with no labeller should say "Opens soon" (or show no link line) rather than `gone`, so the next unlabelled kind does not repeat this.
