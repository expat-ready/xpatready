# What we missed, why, and how we stop it (Founder desk 6, 8 Dec ~06:50 IST)
Asked by the founder: "find other work like this … would we have missed this if I had not prompted … how to avoid it … what else are we forgetting".
Method: 4 read-only audits of origin/main 8dcbd81389 (8 Dec 00:32 UTC): requirements coverage, founder decisions without delivered rows, the forms/PDF track, orphaned finished work (still running at writing). Lead 60 commits this file to the repo (desk does no repo edits).

## 1. Straight answer
Yes, most of this would have been missed. Our tracking measures **the 110 R1 rows** very well, and almost nothing outside them. Anything the founder decided that never became a row, a row that was scored Works against a narrower test than the requirement, or a feature that is built but switched off, is invisible to every check, board and forecast we run.

## 2. What we found (most important first)
### A. Scored "Works" but does not work for a real customer
1. **Client portal sign-in (R1.62, Works 7 Dec)**: outside a local copy it refuses every client: "Client sign-in is not set up on this server yet" (api/src/platform/client-identity/service.ts:31-35). No row builds the cloud client pool (PF-4p has only local parts). On staging/production no client can log in.
2. **IRCC forms (C7.1, C7.2, R1.80 Works)**: true only for our own writer, proven in Adobe on **one form (IMM 5257)**. The team's XFA engine is copied in with **all 5 switches off** (engine/xfa/index.ts:25-36: viewForm, barcodeCheck, formCheck, validateInApp, engineWriter); "nothing in the app calls this file yet". 11 forms our pathways use are refused by that engine. Adobe proof per form (P-535 L2) is done for 1 of 18 editions.
3. **In-browser PDF editor**: the requirement AG-7-109 (edit the real form in a viewer, autosave, Check form, Approve & download, edits recorded) has **no row**. P-246/P-466 said "not now", yet R1.80 cites AG-7-109 and is scored Works. "View form" read-only (B170d) was approved in P-466 but never became a BACKLOG row.
### B. Founder decisions with no row, or a row never built
4. **P-841 (IJ-4..IJ-6, PF-32/33, FD-1..11)**: Studio on real sign-in and every persona walked on staging: entirely unbuilt since 25 Nov; "Acting as" picker still in frame.tsx:185.
5. **P-938 production deploy (PF-PRD1)**: not started; waits on the founder's cost OK, the Cloudflare NS record, production keys, and how the first firm is created.
6. **P-927 qa re-read of the 33 checklist items**: never ran; C5 pen test, C17, C23 counsel, C25 privacy officer, C31 trust review: undated.
7. **P-773 FO-10c lead assignment behaviours** ("Both"): row only, never built.
8. **P-925 AG-11 escalation routing**: the Escalation switch has no effect; no row.
9. **P-916 "-later" table**: no owners, stale (some done, PF-120 part 2 and Microsoft calendar untouched).
10. **P-473 / B179 UX style "Why we ask"**: parked as M4; only partly back through PL-16/PL-17.
11. Smaller: P-830 mailbox permission test owed; P-940(3) row missing; P-914(2) FO-12q not built; P-897/899 seats-until-renewal unscheduled; P-921 GuardDuty live step (founder AWS).
### C. Charter vs backlog conflicts (founder must rule)
12. **AG-17 employer/LMIA + CP-9 corporate portal**: the Program Charter V2 puts them in Release 1; BACKLOG parks them (X-13, X-20, P-568 "after the first five firms").
13. **Several applications per case (RQ-01)**: "after launch" unless P-492(3) is reversed; P-952 (today) covers the case rule (RQ-02 building), not several applications per case.
### D. Requirements nobody counts
14. Only **577 of 2,399 team requirement ids (24%) are cited** by any R1 row (trace-requirements.py --gaps, run today). Thin modules: AG-11 automation 2/127, AG-14 reporting 0/39, AG-18 import (contacts only), AG-19 PDF studio 0/20, SA-10 support 0/28. Quebec/French (X-3) cuts off Quebec firms. The trace's saved block in MVP-CHECKLIST §A is stale (2 Dec). RQ-09..RQ-26 ("beyond the 101") live only in private notes; the merged list is still owed by the Lead.
### E. Go-to-market items with no row (sent to Lead 60 at 06:3x)
Production estate in its own AWS account, pen test, counsel (terms, privacy, DPA, CICC), MSA, privacy officer + incident plan, on-call/support/SLA, SOC 2 GOV-1..4, insurance, private repo (C11), budget alarm, launch scope (C33).

## 3. Why it happened (root causes)
1. **One scoreboard**: every check, forecast and the Flow Check page count R1 rows. Work outside the 110 has no number, so nobody sees it slip.
2. **Decisions don't create rows automatically**: a founder "Yes" lands in DECISIONS.md; turning it into a BACKLOG row depends on a Lead remembering, across 60 Lead hand-overs.
3. **"Works" is scored against the row's test, not the requirement**: R1.62 passes locally; R1.80 passes on one form; neither test says "on staging" or "every form".
4. **Switched-off features look done**: code merged + switches off = no red anywhere.
5. **"Not now" has no review date**: parked items (X-rows, P-246, P-466, P-568) never come back for a decision.
6. **Records drift**: the trace block, the P-916 table and B170 ("Not started" though 3 parts merged) are stale; nothing fails when they are.

## 4. How we stop it (each one enforced by a check, not by memory: P-787 "enforce rules, not text")
1. **Decision → row check**: a script lists every founder decision (P-row with the founder's words) with no BACKLOG row citing it and no "no row needed" note. Red in lead-watch and the Enforcer.
2. **Switched-off register**: a script finds every feature switch that is off and every "Coming soon"/"not set up"/"later row" message in code, and requires a BACKLOG row id beside each. Red if missing.
3. **"Works on staging" rule**: a capability is Works only when its walk passes on staging (P-951 makes staging the one test place). R1.62 and R1.1-type gaps then show up by themselves.
4. **Requirement coverage number on the Flow Check**: trace-requirements.py --gaps runs nightly, saves its report, and the Flow Check shows "requirements cited: 577 / 2,399" and a per-module table, so everything outside the 110 has a number.
5. **Parked with a date**: every X-row and "not now" decision gets a review date; a check reds when the date passes.
6. **Approved-but-unlanded check**: a script lists branches/drafts with a staged reviewer Approve and no merge (the 4th audit, below, feeds it).
7. **Weekly "what are we forgetting" sweep**: these 4 audits become a Monday skill run (cheap model, read-only), the result goes to the founder.

## 5. Way forward (proposal: the founder decides; Lead 60 makes rows)
- **Today**: rows for R1.62 cloud client pool (blocks R1 for real customers), B170d "View form" (read-only), Adobe proof for the next forms our pathways use, and the 7 enforcement checks above as pipeline rows. R1.62 goes back to Partial until it passes on staging.
- **Founder rulings needed** (one at a time): (1) AG-17/CP-9 in R1 or not (charter vs backlog); (2) AG-7-109 in-browser form editing: in R1, later, or never; (3) several applications per case (RQ-01) before launch or after; (4) P-938 production inputs; (5) launch scope C33.
- **This week**: P-841 IJ-4..6 / PF-33, P-927 qa re-read, FO-10c, AG-11 routing row, P-916 owners, Quebec/French decision.

## 6. Finished work that never landed (orphan audit, 1,259 claude/* branches since 17 Nov; 230 unmerged, 98 never had a PR)
PR-body files live at repo root qa/reviews/claude-<branch>.pr-body.md (not product/qa/reviews/).
**Land today (top 10):**
1. PL-1 case page under 2 s: claude/ecstatic-wright-ds3t1d 54131fd2b4 (opener missed it).
2. PL-15 one name: claude/determined-cannon-b34az1, Approve on a20792dcf1.
3. QA-flaky r1d: claude/clever-einstein-yb93wb 7481a73d08, Approve, 20/20 (cuts CI reruns).
4. UX audit round 2 evidence (293 files) from closed #5142: reopen as a records-only PR (source of PL-15..19).
5. Clean-up stage 5, 6 branches claude/nice-archimedes-fnd6pg-s5-*: held by Lead 51 "until 110 lands".
6. AUD-1c parts 5-6 (runtime-aud1c-rename 7b9b28e9, deploy-aud1c-heartbeat 55dcc7d5, both approved, 25 Nov): still wanted?
7. MVP-CHECKLIST section C qa refresh: claude/inspiring-pasteur-na6cs5 f18cbb5317 (this is the P-927 qa re-read, partly).
8. PF-19e sealed message bodies (#3406 closed, row still open).
9. FO-5cr retainer from consult record (#3424) and PF-19c part 2 lead starters (#3219): closed, never rebuilt.
10. Enforcer C05 founder waits (claude/enforcer-founder-waits db2a8e6fb0) or LR-061 CODEOWNERS (#4272).
Also: J-97 (claude/runtime-j97), LR-098 parts 3-4, FO-7c part 3 (probably superseded), lead-o CI fixes (23 Nov); pipeline PRs closed around the 3 Dec switch (likely superseded, not verified).
Idle drafts over 24 h: #5481 (R1.36 c2), #5568 (MIGRATION-SLOTS); near 24 h: #5635, #5685, #5694, #5681.
Root cause (adds to §3): the qa PR opener misses pushes and nothing reds on "Approve staged, no PR". Prevention §4 item 6 covers it.
Full classification: scratchpad class2.tsv, closedun.tsv (desk 6 session scratchpad).

## Appendix A. Founder feedback trace (desk 6, 8 Dec ~07:10 IST, copied word for word)

# Founder feedback trace (desk 6, 8 Dec 07:1x IST; read-only sweep of origin/main 8dcbd81389)
## 1. Two or more applications in one case (P-814, 23 Nov; narrows P-492/P-493 of 12 Nov)
- Recorded: DECISIONS.md:144 (P-814); BACKLOG.md:1404-1416 RQ-01..RQ-08 (DRAFT, not ready); design/rq-rows-shape-2026-11-24.md; old B7 (BACKLOG-requirements.md:14, unscheduled).
- Status: NOT delivered. The schema ties a case to one combination (prisma/schema/cases.prisma:10-14). What works today: several filings per family member in one case on one combination (C6.12, C6.13); sequential stages (C6.17).
- RQ-01 (two combinations in one case, 45-60 h) waits on: the founder confirming the P-814 reading (same Program = basket: TR / PR / Citizenship); the tech-lead questions 2-5; RQ-02..RQ-08 first. RQ-02..08: founder put them first (P-814 (2)), no code on main. RQ-02 and RQ-04 can start once a Lead writes them Ready.
- Edge (section 4 of the shape note): the spouse's open work permit (TR) beside a PR sponsorship case. IRCC puts it on the sponsorship's own path (guide 5289), so a same-basket rule must not block it; the proposed RQ-07 RELATED link answers this.
## 2. XFA (P-464, 465, 467, 469, 470, 474, 475, 531; 11-13 Nov)
- Delivered: our filler C7.1, C7.2, C7.6 Works; the team engine's source is in packages/xfa-engine (B170a) with CI; the adapter B170c Works.
- NOT delivered: every engine feature is switched off (prototype/studio/engine/xfa/index.ts:25-35: formCheck B170f, barcodeCheck B170e, viewForm B170d, validateInApp B170h, engineWriter B170i). Not found: the reuse report, the B170j sizing of 18 refused forms (P-474), the B186 decision record, the B188 nightly two-writer check (P-531), the P-475 Validate trial. B170's status "Not started" is stale.
## 3. UX/UI (P-922, P-926, P-936, P-944, P-945)
- Merged: IR-2, 2a, 2c, 2d, 4, 6, 9, 12 (#5636), 13. Not merged: IR-1, 3, 5, 7, 8, 10, 11, 14, 15; PL-1..19; BK-384.
- P-926 "ExpatReady everywhere" is not yet on screen (web/src: "Product Studio" ×1, "Release 1 screens" ×5, "Acting as" ×5) → PL-15 started 07:0x. PL-18 removes "Release 1 screens".
- The round-2 audit file is not on main: only on branch claude/serene-galileo-ev43xq (PR #5142 closed unmerged).
## Other
- "Beyond the 101" RQ-09..RQ-26: in private notes only (BACKLOG.md:1424).
