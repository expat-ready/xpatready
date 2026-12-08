# Work register, 8 Dec 2026, about 01:00 to 07:15 IST (TRK-8D-01..119)

Purpose: every topic discussed and every piece of research done in this window, one line per item, so nothing is lost and the work can be planned by bucket. Drafted by a read-only agent at about 07:15 IST on 8 Dec; committed by Lead 60 at about 07:3x IST (Mac clock) with the "(check)" lines settled against GitHub and origin/main at 07:2x IST (each settled line says "Lead 60, 07:2x:"). Roles only. The notes-only research it listed is now in the repository (section "Notes-only research" gives each file's path).

**Basis.** Notes folders read: desk 6/7/8 + Lead 59/60 notes (folder D4), desk 4/5 + Lead 55-57 notes (folder B0, files of 8 Dec), the Flow Check source (folder 9E, 8 Dec), the requirements triage status (folder D1). Repository: `origin/lead/2026-12-08` at 0cc2313cce (07:05 IST) for DECISIONS P-940..P-958 and the BACKLOG lines added since 7 Dec 23:30 IST. `origin/main` is the local copy at 8dcbd81389 (8 Dec ~06:02 IST); a fresh fetch was refused by the sandbox, so anything merged after 06:02 IST is "(check)". Folder 680151e8 has no file changed on 8 Dec. Lead 59/60 running notes sit in folder `local_69879bd8` (not in the read list): "(check)" there for anything this draft lacks.

**Path short forms used below**
- `[D4]` = `~/Library/Application Support/Claude/side-session-notes/local_d4c43f33-22b7-4126-bcf8-534575d99288/`
- `[B0]` = `…/side-session-notes/local_b0770825-3c97-41a8-864d-7b4f560c3a42/`
- `[9E]` = `…/side-session-notes/local_9e8b3baf-2ac5-4651-bc5a-318a15176bce/`
- `[D1]` = `…/side-session-notes/local_d1077582-f9eb-4adb-92bc-df5861b16b59/`
- `[L]` = repo branch `origin/lead/2026-12-08`, folder `ai-workers/problem-1-pathway-setup-and-form-filling/product/` (records PR https://github.com/expat-ready/xpatready/pull/5898 carries P-950..P-958)
- `[M]` = repo `origin/main`, same folder
- PR links are https://github.com/expat-ready/xpatready/pull/<n>

Status words: Ready / shaping / spike / parked / building / in review / queued / merged / done / open / blocked / AT RISK (notes only).

---

## 1. Product scope and requirements

| ID | Purpose (plain words) | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-01 | Employer (LMIA) work and the corporate portal are in Release 1, as the charter says; reverses "after the first five firms" | P-954; X-20, X-13; AG-17-*, AG-15-10..13/-46/-51, CP-9; R1.98 stays Works | ruled; shaping lane running (AG17-CP9-SHAPE, cloud session …wYTfAcVTAddrEXKvJ) | `[L]DECISIONS.md` P-954; brief `[D4]lead60-brief-ag17-cp9-shape-0710.md` | rows + sizes in `design/ag17-cp9-r1-rows-2026-12-08.md` and BACKLOG section "AG-17 and CP-9 in Release 1"; Lead 60 makes Ready in batches |
| TRK-8D-02 | Edit filled IRCC forms in the browser (view, edit, Check form, approve and download, every edit recorded) is in Release 1, against the desk's advice; risk to 28 Feb amber | P-955; AG-7-109; AG7109-0; B170d/f/h; reverses P-246/P-466 | ruled; spike lane running (session …xK2ntX8B94anwCbE8) | `[L]DECISIONS.md` P-955; BACKLOG AG7109-0; brief `[D4]lead60-brief-ag7109-spike-0720.md` | spike report `design/ag7109-spike-2026-12-08.md` sizes the build rows; Lead 60 |
| TRK-8D-03 | Several applications in one case (RQ-01) before launch; reverses P-492 (3) | P-956; RQ-01 | ruled; RQ-01 waits on RQ-02 + RQ-07 part 1 | `[L]DECISIONS.md` P-956; `[M]design/rq-rows-shape-2026-11-24.md` §5 | shape RQ-01 Ready after RQ-02/RQ-07; Lead 60 |
| TRK-8D-04 | "Same program level" means the same basket (temporary residence / permanent residence / citizenship); other baskets get a linked case, never a refusal; spouse open work permit linked to the PR sponsorship case | P-952 (answers P-814 (1)); RQ-02..RQ-08; Lead 60 rulings on §6 Q2-Q7 | ruled; RQ-02 building, RQ-04 Ready | `[L]DECISIONS.md` P-952; `[D4]lead60-briefs-rq02-rq04-0725.md` | none beyond the RQ rows (bucket 2) |
| TRK-8D-05 | Launch date 28 Feb 2027 holds; the Lead brings a cut list at least 3 weeks ahead (by 7 Feb 2027) if a slip is forecast | P-958; C33 | ruled | `[L]DECISIONS.md` P-958 | dated forecast once the AG-17/CP-9 shaping and AG7109-0 spike report land (today); weekly re-forecast Mondays; Lead 60 |
| TRK-8D-06 | Which forms, in what order: rank case types by share of cases from IRCC open data, online-only types get the portal answer sheet, phase P1 (~80% of cases) / P2 / P3 | P-953 (2); FORMS-80; AG-7-108; ADOBE-2 | research lane running (session …uMQ6XCfy3HFP8zXuW) | BACKLOG FORMS-80 `[L]`; brief `[D4]lead60-briefs-r1d-forms80-0700.md` | `design/forms-80-2026-12-08.md` with every figure cited (P-170); Lead 60 |
| TRK-8D-07 | Requirements coverage: only 577 of 2,399 team requirement ids (24%) are cited by any R1 row; thin modules AG-11 (2/127), AG-14 (0/39), AG-19 (0/20), SA-10 (0/28), AG-18 contacts only | trace-requirements.py --gaps; MVP-CHECKLIST §A (stale 2 Dec) | measured, no plan | `[D4]desk6-missed-work-audit-0650.md` §2D; `[L]design/missed-work-audit-2026-12-08.md` | put the number on the Flow Check and run it nightly (see TRK-8D-92); founder decides which modules matter for R1; Lead 60 |
| TRK-8D-08 | Re-read the newest requirements from Google Drive (new snapshot, sync, triage) | AGENTS rule 2/3; sync-requirements.sh | blocked: no Google Drive connector in the session | `[D1]requirements-triage-status.md` | founder connects Google Drive (TRK-8D-111); then the triage session snapshots and triages |
| TRK-8D-09 | "Beyond the 101" requirement rows RQ-09..RQ-26 live only in private notes; merged, de-duplicated list owed | P-814; BACKLOG line ~1424 | open | `[D4]desk6-founder-feedback-trace-0710.md`; `[D4]dd-and-rows-synthesis-0430.md` §C4 | Lead merges the two lists into the repo (private repo for private parts); Lead 60 |
| TRK-8D-10 | Quebec / French (X-3) is parked, which cuts off Quebec firms; PL-7 covers client pages only | X-3; PL-7 | parked; needs a founder call | `[D4]desk6-missed-work-audit-0650.md` §2D | founder decision (TRK-8D-116); Lead brings the facts |
| TRK-8D-11 | Founder decisions with no row or never built: P-841 identity join + front door (IJ-1..6, FD-*, PF-32/33) unbuilt since 25 Nov; P-773 FO-10c; P-925 AG-11 escalation routing (no row; the switch has no effect); P-914 (2) FO-12q; P-897/P-899 seats until renewal; P-940 (3) row missing; P-830 mailbox permission test; P-916 "-later" table has no owners | P-841, P-773, P-925, P-914, P-897, P-899, P-940, P-830, P-916 | open (rows missing or not scheduled) | `[D4]desk6-missed-work-audit-0650.md` §2B | Lead 60 writes or schedules a row for each "this week"; see bucket 2 |
| TRK-8D-12 | Round-2 UX audit (#5142, closed unmerged) report and score history come into the repo; screenshots stay on the branch | P-953 (1); P-945; PL-15..PL-19 | done on the Lead branch (`design/ux-2026-11-11/round-2-2026-12-05.md`) | `[L]`; https://github.com/expat-ready/xpatready/pull/5142 ; records PR https://github.com/expat-ready/xpatready/pull/5898 | merge #5898; Lead 60 |
| TRK-8D-13 | Production-look gaps become rows PL-1..PL-14; round-2 audit gaps become PL-15..PL-19; due-diligence track DD-1..DD-7 | P-944, P-945, P-947 | rows written (see bucket 2) | `[L]BACKLOG.md` third and fourth track | build per bucket 2 |
| TRK-8D-14 | IR-12 front door: hold lifted for 8 Dec | P-942; IR-12 | ruled | `[L]DECISIONS.md` P-942 | lane per bucket 2 |
| TRK-8D-15 | Small rulings recorded 8 Dec: PL-3 merges as is with one follow-up PR; WhatsApp STOP via ConsentPort follow-up; j_57 Stripe failures = missing Stripe test connected account (outside dependency C18), not a bug; P-940 IR-7 licence number final | P-950 (a)(d)(f), P-940 | recorded | `[L]DECISIONS.md` P-950, P-940 | follow-up PRs as rows; Lead 60 |

## 2. Product build: rows still to build

Release 1 board: 106 of 110 Works (flat since 22:04 IST 7 Dec).

| ID | Purpose (plain words) | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-16 | Hosting in Canada: production email sender, staging deploy, the founder's sign-up | R1.1; https://github.com/expat-ready/xpatready/pull/5684 ; PF-8cf | Partial; Lead 60, 07:2x: #5684 open, in the Mergify queue (label queued) | `[B0]e2e-plan-lead57-0530.md`; `[D4]lead60-plan-commit-0650.md` (Works ~13:00) | #5684 merges → desk deploys staging → founder sitting (TRK-8D-107) → qa; Lead 60 + founder |
| TRK-8D-17 | Walls between firms: case-side database walls part 3b, then a qa re-walk | R1.3; CS-W4 part 3b; QA-897; https://github.com/expat-ready/xpatready/pull/5865 | Partial; Lead 60, 07:2x: #5865 open, not labelled, merge state blocked | `[D4]desk6-handover-0652.md`; plan ~14:00 Works | #5865 merges → fresh R1.3 lane (hand-over `local_69879bd8/r13-handover-0515.md`) + RQ-04 start + qa walls re-walk; desk 7 + Lead 60 |
| TRK-8D-18 | Staff sign-in with passkeys: PR 1 list/remove, PR 2 Profile list with Remove, staging proof by a lane with a virtual authenticator | R1.5; PF-4bp part 4; L-4bp5; P-948 (3); https://github.com/expat-ready/xpatready/pull/5842 , https://github.com/expat-ready/xpatready/pull/5884 | Partial; #5842 dequeued 06:27 by the IR-6 date flake; #5884 (passkey wrong shape → 422) marked Ready 06:52 | `[D4]lead60-plan-commit-0650.md`; brief `[B0]lead56-briefs-0400.md` | requeue #5842 after QA-IR6-TZ merges; start L-4bp5 on merge; 110 committed by 09:00 9 Dec (stretch 20:00 today); Lead 60 + desk 7 |
| TRK-8D-19 | Mailbox and WhatsApp filing: four PRs, then the panel, then a qa walk | R1.52; PF-19mi parts 2-3; L-11u; https://github.com/expat-ready/xpatready/pull/5692 , https://github.com/expat-ready/xpatready/pull/5716 , https://github.com/expat-ready/xpatready/pull/5775 (#5715 merged 05:30) | building / queued; Lead 60, 07:2x: #5692 and #5716 in the Mergify queue; #5775 not labelled (red part 11, re-run after QA-IR6-TZ #5894 merges) | `[B0]desk5-notes.md` 05:41-06:41; plan ~16:00 Works | merges → L-11u panel → qa walk; Lead 60 |
| TRK-8D-20 | Client portal sign-in for real customers: verify client tokens against the cloud `clients` pool (today it refuses every client off a local copy) | PF-4pcog; R1.62 (Works only locally) | Ready (row written 8 Dec), not started | `[L]BACKLOG.md` PF-4pcog; `[L]design/missed-work-audit-2026-12-08.md` §2A1 | start after R1.1's staging deploy; qa moves R1.62 to Partial until it passes on staging (TRK-8D-45); Lead 60 |
| TRK-8D-21 | The case rule as data (join / new case / warn by basket and client kind) | RQ-02; P-952 | building (session …x5NGnFKoV1iyTgw1c) | `[D4]lead60-briefs-rq02-rq04-0725.md` | lane to green + exact-head Approve; Lead 60 |
| TRK-8D-22 | A case's client kind must match its pathway (API + database trigger) | RQ-04; P-952 | Ready; starts when #5865 merges | same brief | desk 7 starts the lane on #5865 merge; Lead reads the migration |
| TRK-8D-23 | Several applications in one case | RQ-01; P-956 | shaping (L, 45-60 h) | `[L]BACKLOG.md` RQ-01; P-956 | after RQ-02 + RQ-07 part 1; Lead 60 |
| TRK-8D-24 | The other case rows: new case for an existing client, one client per person, duplicate-case warning, linked cases, retainer on the case | RQ-03, RQ-05, RQ-06, RQ-07, RQ-08 | shaping (DRAFT rows; sizes M/L in the shape note) | `[M]design/rq-rows-shape-2026-11-24.md` | Lead writes each Ready in order; Lead 60 |
| TRK-8D-25 | Employer (LMIA) extras and corporate portal rows | AG17-n / CP9-n (to be numbered); X-20, X-13 | shaping (unsized; X-20 alone ~9 items) | `[D4]lead60-brief-ag17-cp9-shape-0710.md` | shaping lane delivers rows + lane-days; Lead 60 |
| TRK-8D-26 | In-browser form editing feasibility spike (IMM 5257 round trip, 18-edition table, sizes) | AG7109-0 | spike (running) | `[L]BACKLOG.md` AG7109-0 | report today; Lead 60 |
| TRK-8D-27 | "View form", read-only (switch `viewForm` on) | B170d-1 | Ready, 9 Dec | `[L]BACKLOG.md` B170d-1 | lane 9 Dec; Lead 60 |
| TRK-8D-28 | Edit, Check form, Approve & download, edit record rows for AG-7-109 | B170f, B170h (needs ruling with counsel), B170i (rows on main, Lead 60 07:2x) | unsized until the spike | P-955 | sized by TRK-8D-26; Lead 60 |
| TRK-8D-29 | Adobe proof for the next forms our pathways use (today 1 of 18 editions) | ADOBE-2; P-535 L2 | Ready, 9 Dec on (one edition per PR) | `[L]BACKLOG.md` ADOBE-2 | order from FORMS-80; Lead 60 |
| TRK-8D-30 | Identity join and front door (case side under real staff sign-in, every persona walked on staging; removes "Acting as") | P-841; IJ-1..IJ-6, FD-1/2/3/4/6/7/8/10/11, PF-32, PF-33 (17 rows; Lead 60, 07:2x: all 17 rows on main; P-841 (4) put IJ-4..IJ-6 "before Release 1" as the founder's choice, so the group is in Release 1) | parked in practice (not started since 25 Nov) | `[L]BACKLOG.md` lines ~1013-1029; missed-work audit §2B4 | founder/Lead decide if R1; then schedule (fixes QA-622); Lead 60 |
| TRK-8D-31 | R1 follow-ups kept in scope: Zoom/Meet/Teams links, signed copy on the card, own billing screens and refunds, pay-link email, Microsoft calendar, day-90 close, LMIA casework R1.98a-f, 7-day notice, merged-away login, WhatsApp + IMAP/SMTP, reviewed copy by email | P-916 "-later" (11 items) | shaping, no owners | `[D4]dd-and-rows-synthesis-0430.md` §C5 | give each an owner and date; Lead 60 |
| TRK-8D-32 | Lead 49/50 follow-ups to shape | L-60-c, L-60-s, L-60-t, L-60-u, CSW4-hash, R1.54-BSDLG, D6-54, PF11C-DEL, L-60-n, D6-nit (10) | shaping | same §C5 | shape; Lead 60 |
| TRK-8D-33 | Founder decisions still without a built row | FO-10c (P-773), AG-11 routing (P-925, no row), FO-12q (P-914 (2)), seats until renewal (P-897/899), P-940 (3) row | open | missed-work audit §2B | write rows this week; Lead 60 |
| TRK-8D-34 | Second track (investor-ready) still open: IR-1 demo mode, IR-2b realistic names, IR-3 header, IR-7 client branding, IR-8 Trust page, IR-9 part 2, IR-10 one status per form, IR-12 front door, IR-14 coverage page, IR-15 confirm dialog | IR-*; PRs https://github.com/expat-ready/xpatready/pull/5863 , /5864 , /5772 , /5736 , /5631 , /5852 , /5855 , /5635 , /5775 | in review / building (10 rows; 9 merged earlier) | `[D4]desk6-plan-8dec-0640.md`; `[D4]lead60-plan-commit-0650.md` | land in Wave A; IR rows by ~18:00, IR-12 ~20:00; Lead 60 |
| TRK-8D-35 | Third track (production look) PL-1..PL-19: case page under 2 s, golden demo copy, pricing proof, mail auth, Trust extras, 3-min video, French client pages, status page, help, design tokens, WCAG 2.2 AA, CSV import, phone sign/pay walk, proof numbers, one name, client words, short family questions, real Home, numbers agree | PL-1..PL-19; PL-3 https://github.com/expat-ready/xpatready/pull/5856 , PL-2 https://github.com/expat-ready/xpatready/pull/5873 | PL-1/2/3/15/16/18/19 building or in review; PL-4..14, PL-17 not started (19 rows, 0 merged) | `[L]BACKLOG.md` third track; `[D4]desk6-pl-lane-briefs-0700.md` | PL-1,2,3,5,15,16,18 today; PL-19 9 Dec; PL-7, PL-9..14 9-10 Dec; Lead 60 |
| TRK-8D-36 | PL-1 finished but its PR never opened (body file in the wrong folder) | PL-1; branch claude/ecstatic-wright-ds3t1d 54131fd2b4 | approved, no PR | `[D4]desk6-handover-0652.md` | lane moves the body file to product/qa/reviews; Lead posts Approve; Lead 60 |
| TRK-8D-37 | Fourth track (due diligence): security evidence, standard npm scripts + OpenAPI, production image, load + restore drill, pipeline trims, after-R1 gaps | DD-1, DD-2, DD-3, DD-5, DD-6, DD-7 (DD-4 merged https://github.com/expat-ready/xpatready/pull/5872 ) | shaped, not started (6 rows) | `[L]BACKLOG.md` fourth track | DD-3 with R1.1; DD-1/2/6 after L-PIPE9; DD-5 on staging after L-PIPE10; DD-7 after 110; Lead 60 |
| TRK-8D-38 | Idle drafts to finish or close | https://github.com/expat-ready/xpatready/pull/5481 (R1.36 c2), /5568 (MIGRATION-SLOTS), /5576, /5681, /5685 (SCAN-MULTIPART), /5694, /5635 | idle 13-30 h | `[D4]speed-measure-0430.md` §2 | finish-or-close sweep 9 Dec 10:00 IST; Lead 60 |
| TRK-8D-39 | Orphaned finished work never landed: clean-up stage 5 (6 branches, held until 110), AUD-1c parts 5-6, PF-19e sealed bodies (#3406), FO-5cr (#3424), PF-19c part 2 (#3219), Enforcer C05 founder waits, LR-061 CODEOWNERS (#4272), J-97, LR-098 parts 3-4 | 230 unmerged claude/* branches, 98 never had a PR | open | `[D4]desk6-missed-work-audit-0650.md` §6 | sweep 9 Dec 10:00 IST: land, rebuild or close each; Lead 60 |
| TRK-8D-40 | After-R1 product gaps from due diligence with no row: staff forgot-password, staff phone menu, report charts with date range, one client door, one live AI moment, dark mode consistency | DD-7; FD-7 (part) | parked (DD-7 after 110) | `[D4]dd-and-rows-synthesis-0430.md` §B 11.3-11.8 | shape after 110; live AI needs founder Go; Lead |

## 3. Quality and testing

| ID | Purpose (plain words) | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-41 | Fix the IR-6 test that fails on the UTC date and blocked the merge queue (2 batches) | QA-IR6-TZ; check_ir6 | building (session …AuZV3dg5DKnZo24s); lands first in Wave A (P-214) | `[D4]desk6-notes.md` 06:29; `[D4]lead60-plan-commit-0650.md` | merge ahead of queue, then requeue #5842; Lead 60 |
| TRK-8D-42 | runtime r1d test holds its session lock (20/20), cuts CI reruns; PR never opened (body file at repo root) | QA-flaky r1d; branch claude/clever-einstein-yb93wb 7481a73d08 | approved; finisher lane started (session …u4NewY8tx8mMyx3kV) | `[D4]lead60-briefs-r1d-forms80-0700.md` | draft PR opens; Lead posts Approve; Lead 60 |
| TRK-8D-43 | End the quarantine of the CS-D6 W3 keyboard path (one of the 9 failed batches) | CS-D6-W3K; L-PIPE8 P5 | Ready (row on main, Lead 60 07:2x) | `[L]BACKLOG.md` CS-D6-W3K | lane when free; Lead 60 |
| TRK-8D-44 | After-merge qa round over the 8 app-code merges since 22:53 IST 7 Dec | /qa after-merge; #5715, #5791, #5724, #5606, #5721, #5767, #5690, #5638 | running (session …8b9y74trBrzyVG3S) | `[D4]lead60-plan-commit-0650.md` Ask 2 | PR with a scored line per merge; qa lane |
| TRK-8D-45 | Client portal "Works" only on a local copy: re-score R1.62 to Partial until it passes on staging | R1.62; PF-4pcog | red note told to founder; re-score owed (Lead 60, 07:2x: qa/CAPABILITIES.md on main still says Works; row PF-4pcog in #5898) | missed-work audit §2A1; `[D4]desk7-notes.md` (b) | qa re-scores; Lead 60 |
| TRK-8D-46 | Nightly run red on 7 Dec: diagnosed (QA-866 fixed by #5641, QA-917 fixed, PA6 retry fix, j_10 = passkey-422 lane #5884) | nightly 47732223162 / 47824721531 | diagnosed; retest = nightly ~07:26 IST | `[D4]desk6-notes.md` 06:0x | Lead reads the nightly at 07:47; Lead 60 |
| TRK-8D-47 | qa re-read of the 33 launch checklist items never ran; partly done on a branch; DD-4 refreshed §C (10 done / 14 in progress / 9 not started) | P-927; MVP-CHECKLIST C1-C33; branch claude/inspiring-pasteur-na6cs5 f18cbb5317 | open | `[M]design/data-room-2026-12/mvp-checklist-c-refresh.md`; missed-work audit §2B6 | land the branch or a fresh qa lane; Lead 60 |
| TRK-8D-48 | Test journeys: traceability from "Done when" to tests; shared person kit for unhappy-day tests (53 of 74 journeys never test it) | QA-J2, QA-J3 | not started (QA-J2's gate is a founder merge) | `[M]design/journey-scorecard-2026-12-05.md`; `[L]BACKLOG.md` | schedule; Lead 60 |
| TRK-8D-49 | Case-side identity holes still open | QA-622 (x-actor local door), QA-897 (W4) | open; QA-897 via CS-W4 3b, QA-622 via IJ-1..3 | `[D4]dd-and-rows-synthesis-0430.md` §A | see TRK-8D-17, TRK-8D-30 |
| TRK-8D-50 | Trust page could show "Proven" after qa downgrades a row: a check compares it with qa's list | TRUST-N1 | Ready after IR-8 merges | `[L]BACKLOG.md` TRUST-N1 | lane after #5631; Lead 60 |
| TRK-8D-51 | Independent 14-dimension re-score of the product (target 7 on 10 of 14) at the baseline | 05:00 IST 9 Dec baseline (tag main) | planned | `[D4]plan-page/index.html`; `[B0]e2e-plan-lead57-0530.md` | tag main and run the re-score; Lead 60 |
| TRK-8D-52 | Demo on the Mac restarted, provincial streams check 8/8 PASS | QA-908; check_qa908_demo_streams | done 06:10 IST (and 03:5x) | `[D4]desk6-notes.md` 06:10 | becomes offline backup after L-PIPE10 (P-951); none |
| TRK-8D-53 | One qa lane per R1 row the minute its last PR merges (R1.3, R1.52, R1.1, R1.5) | qa per row; Built-not-Proven 0 of 12 at 06:4x | planned | `[D4]lead60-plan-commit-0650.md` Ask 2 | desk starts on merge; Lead 60 |

## 4. Software pipeline and speed

| ID | Purpose (plain words) | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-54 | Pipeline fixes for the night's 9 failed batches: migration stamp checked on every push, risky PRs batch alone, plain-words scan on PR + main, full run for the risky class, quarantine of a flaky test, lead-watch red for blocked lanes / stale Approves | L-PIPE8 P1-P6; https://github.com/expat-ready/xpatready/pull/5859 | merged 05:40 IST (founder) | `[B0]pipeline-review-0430.md`; `[B0]desk5-notes.md` 05:41 | measure batch failures (<10% target); Lead 60 |
| TRK-8D-55 | Four quality gates the founder approved: lint/audit/safety checks blocking, cross-tenant denial suite, real two-step sign-in tests, suites chosen by risk | P-946, P-949; L-PIPE9 P7-P10 (session …GbBJQjvJDbT7fKwZ); PR https://github.com/expat-ready/xpatready/pull/5888 (Lead 60, 07:2x: draft, records PR body of L-PIPE9) | building | `[B0]lead57-brief-pipe9-0545.md` | lane finishes; founder merges (TRK-8D-109) |
| TRK-8D-56 | Staging deploys itself on each merge to main; production stays manual | L-PIPE10 STAGING-CD; P-950 (h); PR https://github.com/expat-ready/xpatready/pull/5889 (Lead 60, 07:2x: draft, checks clean); session …kTT1ABCYQknfxj1F | approved by Lead; founder merges after R1.1 + R1.5 staging proofs | `[D4]lead59-brief-pipe10-0625.md`; `[L]BACKLOG.md` | founder merge; Lead 60 checks the post-merge proof |
| TRK-8D-57 | Staging-only sample-data reset (refuses production) | L-PIPE11 STAGING-RESET; P-951 | Ready after L-PIPE10 merges | `[L]BACKLOG.md` | lane; Lead 60 |
| TRK-8D-58 | Harden lead-sync so it never freezes the founder's chat | lead-sync hardening; https://github.com/expat-ready/xpatready/pull/5853 | merged 04:51 IST (founder) | `[B0]lead-sync-harden-brief.md` | none (stashes: TRK-8D-66) |
| TRK-8D-59 | Merge queue health: 50% batches failed overnight (9/18), 25% in the 12 h to 04:30; each failure costs ~45-60 min; max_parallel_checks kept at 6 until failures <10% for 20 batches | .mergify.yml; P-371 | open | `[B0]pipeline-review-0430.md`; `[D4]speed-measure-0430.md` §3 | measure after L-PIPE8 + QA-IR6-TZ; Lead 60 |
| TRK-8D-60 | GitHub could not start runs 00:41-01:26 IST (startup_failure); 23-24 orphan queued runs left, not cancelled by rule | P-371; runs-waiting.py | recovered; orphans remain (harmless) | `[B0]night-analysis-0330.md`; `[B0]desk5-notes.md` 00:5x-02:1x | none unless it recurs; support ticket only on founder yes |
| TRK-8D-61 | Speed measure: merges 3.3/h vs 7.1/h; build PRs opened 10 vs 38; app open-to-merge 7.3 h vs 3.4 h; no new rows for ~11 h; verdict: building (lane attention) and shaping are the limit, then review; machines fine | measures; P-771 | measured 04:30 IST | `[D4]speed-measure-0430.md` (AT RISK, notes only) | re-measure on 9 Dec baseline; Lead 60 |
| TRK-8D-62 | Landing step is the constraint: approved work waits on Lead posts and batches; land before starting new builds; small same-area batches; R1 PRs never batched with PL/IR | theory of constraints plan | adopted in the committed plan | `[D4]desk6-plan-8dec-0640.md`; `[D4]lead60-plan-commit-0650.md` | Lead 60 runs Wave A/B/C |
| TRK-8D-63 | The qa PR opener misses body files at the repo root qa/reviews/ (reads product/qa/reviews/, fires only on product/qa/** pushes) | qa-pr-opener.sh:80 | root cause found; per-lane fixes running; tool fix lane OPENER-ROOT-BODY started by Lead 60 ~07:45 desk time (founder merges, pipeline path); row ENF-OPENER added to BACKLOG with this register | `[D4]desk6-handover-0652.md` "Added 06:5x" | row: opener also reads the root path or a check reds "Approve staged, no PR"; Lead 60 |
| TRK-8D-64 | Mac runner `xr-mac` not registered (only xr-mac-light) | xr-mac | open | `[D4]desk7-notes.md` 07:0x; `[B0]lead55-handover.md` | Lead checks the runner; Lead 60 (founder if the Mac needs a step) |
| TRK-8D-65 | Session title check: CURRENT-LEAD id must match the one session titled "▶ CURRENT Lead" | P-943; ENF-943 | Lead 60, 07:2x: not shipped (current-lead.sh checks only the line's format, not session titles); row ENF-943 added to BACKLOG with this register | `[L]DECISIONS.md` P-943 | add the row or confirm it shipped in L-PIPE8 P6; Lead 60 |
| TRK-8D-66 | 41 lead-sync stashes in the main copy audited: 40 KEEP (hold files not on main), 1 DROP | lead-sync stashes; #5853 | audited, nothing dropped | `[D4]lead-sync-stash-audit.txt` (AT RISK, notes only) | Lead decides per stash against main; keep ≤10 from now; Lead 60 |
| TRK-8D-67 | Enforcer schedule was gone (scheduled tasks list empty since ~7 Dec 11:37); re-created as enforcer-15min; founder set it to Auto | Enforcer; P-787 | done 05:0x / 06:14 IST | `[B0]desk4-handover-0510.md` item 7; `[D4]desk6-notes.md` 06:14 | archive 3 finished Enforcer sessions on his yes (TRK-8D-110) |
| TRK-8D-68 | Dependabot PRs failing and old | https://github.com/expat-ready/xpatready/pull/5809 (npm 66 updates), https://github.com/expat-ready/xpatready/pull/4693 (actions, 116 h) | red, idle | `[D4]speed-measure-0430.md` §2 | Lead decides fix or close; Lead 60 |
| TRK-8D-69 | gh CLI fails TLS inside the sandbox; use curl with the gh token and allowed_domains api.github.com | gh.sh fallback | workaround in use | `[D4]desk6-notes.md`; `[B0]lead57-handover.md` | none (known) |

## 5. Production and launch readiness

| ID | Purpose (plain words) | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-70 | Production inputs in one founder sitting: cost figure and yes (12 Dec), PF-PRD1 merge (13 Dec), Cloudflare NS record, GitHub production environment, alarm email (15 Dec), Stripe/BoldSign/Zoom production keys, secret-box key, how the first real firm is created (20 Dec), first production deploy (22 Dec) | P-938, P-957; PF-PRD1 | checklist written | `[L]design/production-inputs-checklist-2026-12-08.md` | Lead prices item 0; desk guides the sitting; founder types every secret (TRK-8D-108) |
| TRK-8D-71 | Staging is the founder's one test and demo place; the Mac :4400 becomes offline backup; staging URL on the Flow Check | P-951 | ruled; waits on L-PIPE10 | `[L]DECISIONS.md` P-951 | desk adds the staging URL at the ~10:40 IST Flow Check refresh |
| TRK-8D-72 | Production deploy of R1.1 itself (estate never deployed; first create fails until PF-PRD1) | PF-PRD1; R1.1 | not started | `[M]BACKLOG.md` PF-PRD1; checklist | after the founder's cost yes; lane + founder |
| TRK-8D-73 | Go-to-market items with no row: production in its own AWS account, pen test, counsel (terms, privacy, DPA, CICC), MSA, privacy officer + incident plan, on-call/support/SLA, SOC 2 GOV-1..4, insurance, private repo (C11), budget alarm | MVP-CHECKLIST C5, C11, C15, C17, C23, C25, C31; PRR 7 blockers | open (sent to Lead 60 06:3x) | `[D4]desk6-missed-work-audit-0650.md` §2E; `[M]design/data-room-2026-12/prr.md` | Lead writes rows with dates; outside bookings are the founder's (TRK-8D-114) |
| TRK-8D-74 | Data-room pack (PRR, checklist refresh, C4 diagrams, SBOM, licence scan, DORA snapshot, data map, PIA draft, processor template, breach register, SOC 2 gap list, cost per firm); legal points "Unconfirmed: no counsel" | DD-4; P-947 | merged https://github.com/expat-ready/xpatready/pull/5872 (05:56 IST) | `[M]design/data-room-2026-12/` (18 files) | counsel read later (founder booking) |
| TRK-8D-75 | Email authentication for the sending domain (DKIM, MAIL FROM, DMARC) and a public status page | PL-4, PL-8 | wait on R1.1 | `[L]BACKLOG.md` | after #5684; Lead 60 |
| TRK-8D-76 | Vendor verifications with weeks of lead time: Google (incl. Gmail restricted-scope assessment), Microsoft publisher, Meta (WhatsApp) | PF-19mc; R1.52-later | open | `[D4]dd-and-rows-synthesis-0430.md` §D 11 | founder files them (TRK-8D-114) |
| TRK-8D-77 | Security headers, secret scan, web scan, the 84 raw unsafe SQL calls, WAF | DD-1 | shaped, not started | `[L]BACKLOG.md` DD-1 | after L-PIPE9; Lead 60 |
| TRK-8D-78 | Load test at 10x firms and a timestamped restore drill on staging | DD-5 | shaped | `[L]BACKLOG.md` DD-5 | tonight only if L-PIPE10 merged by 20:00, else 9 Dec; Lead 60 |
| TRK-8D-79 | Smaller open items: GuardDuty live step (founder AWS), mailbox permission test | P-921, P-830 | open | missed-work audit §2B11 | founder AWS step; Lead row for P-830 |

## 6. Research done

| ID | What it answered | Where it lives | In repo? | Next step + owner |
|---|---|---|---|---|
| TRK-8D-80 | Production-look research: the bar from Clio, Docketwise, INSZoom, Officio, Visalaw, WCAG 2.2, sender rules; 14 gaps (case page 10.4 s, golden demo, French, video, trust, status) | `[M]design/production-look-research-2026-12-08.md`; screenshots `[B0]production-look-shots/` (10 jpg) | report YES (main); screenshots NO, AT RISK | copy the 10 screenshots or state they are not needed; Lead 60 |
| TRK-8D-81 | Research inventory 1-8 Dec: 15 research items, which landed, which never reported back (gates comparison, #5142, Track C1) | `[B0]research-inventory-0420.md` | NO, AT RISK | copy to `design/`; Lead 60 |
| TRK-8D-82 | Framework landscape: DORA, SPACE, Google PRR, AWS SaaS Lens, SOC 2, WCAG 2.2, OWASP ASVS 5.0, technical due diligence, PIPEDA/Law 25; 14-dimension scorecard with 7/10 and 9/10 evidence; what is over-engineering now | `[D4]framework-landscape-0410.md` | NO (cited by name in BACKLOG DD section only), AT RISK | copy to `design/`; Lead 60 |
| TRK-8D-83 | Due diligence and rows synthesis: scorecard now (eng ~6.5, product ~6, estimates), 23 takeaways with no row → DD-1..DD-7, remaining-work tables, 15 founder-only items | `[D4]dd-and-rows-synthesis-0430.md` | NO (cited by name in BACKLOG), AT RISK | copy to `design/`; Lead 60 |
| TRK-8D-84 | Speed measure (TRK-8D-61), pipeline review of the 9 failed batches (causes + P1-P6), night analysis 7→8 Dec (Works flat 5.5 h, lanes idle on the Lead) | `[D4]speed-measure-0430.md`, `[B0]pipeline-review-0430.md`, `[B0]night-analysis-0330.md` | NO, AT RISK | copy to `design/` (one file per measure); Lead 60 |
| TRK-8D-85 | Missed-work audit: what was missed (R1.62, forms on 1 of 18, AG-7-109, P-841, 24% requirement coverage), 6 root causes, 7 enforced preventions, orphan audit (230 unmerged branches) | `[L]design/missed-work-audit-2026-12-08.md`; source `[D4]desk6-missed-work-audit-0650.md`; orphan tables class2.tsv / closedun.tsv in desk 6's session scratchpad | audit YES (in #5898, queued); orphan tables NO, AT RISK (scratchpad may be cleared) | merge #5898; copy the two tables if still present; Lead 60 |
| TRK-8D-86 | Founder feedback trace: several applications per case, XFA switches all off, UX rows merged/not merged | `[D4]desk6-founder-feedback-trace-0710.md` | NO (findings folded into the audit and P-952..P-956), AT RISK | copy as an appendix of the audit; Lead 60 |
| TRK-8D-87 | Gates comparison with the partner team (6 Dec; led to P-946) | transcript only (`local_9e8b3baf…` transcript 790d45a1-….jsonl) | NO, AT RISK (no written file) | write a short record from the transcript; Lead 60 |
| TRK-8D-88 | Due-diligence audits of 7 Dec: engineering 6/10, product 5.5/10 | `[9E]dd-engineering-audit-2026-12-07.md`, `[9E]dd-product-experience-audit-2026-12-07.md` | NO (only IR rows on main), AT RISK | copy to `design/`; Lead 60 |
| TRK-8D-89 | Plans and forecasts of the day: desk 4 finish plan, Lead 57 end-to-end table, desk 6 whole-day plan, Lead 60 committed plan; the founder's plan page (12 asks, scorecard, verdict) | `[B0]plan-8-dec-finish.md`, `[B0]e2e-plan-lead57-0530.md`, `[D4]desk6-plan-8dec-0640.md`, `[D4]lead60-plan-commit-0650.md`, `[D4]plan-page/index.html` (published artifact slug 7e284fd9-ce3c-4709-9ff4-9e0301b93ed4) | NO, AT RISK (artifact is live but not in the repo) | Lead records the committed plan in STATE; copy the plan page source; Lead 60 |
| TRK-8D-90 | Lead-sync stash audit (TRK-8D-66) | `[D4]lead-sync-stash-audit.txt` | NO, AT RISK | copy with the stash decisions; Lead 60 |
| TRK-8D-91 | Research running now, due in the repo by brief: FORMS-80, AG7109-0 spike, AG-17/CP-9 shaping | `design/forms-80-2026-12-08.md`, `design/ag7109-spike-2026-12-08.md`, `design/ag17-cp9-r1-rows-2026-12-08.md` (to come) | pending | lanes deliver PRs; Lead 60 |

## 7. Ways of working and lessons learned

| ID | What went wrong / lesson | Existing IDs | Status | Evidence | What to do differently + owner |
|---|---|---|---|---|---|
| TRK-8D-92 | One scoreboard: everything outside the 110 rows had no number, so it slipped unseen | missed-work audit §3.1 | open | `[L]design/missed-work-audit-2026-12-08.md` | requirement-coverage number on the Flow Check, nightly; Lead 60 (Lead 60, 07:2x: no row existed; row ENF-COV added to BACKLOG with this register) |
| TRK-8D-93 | Founder decisions did not become rows automatically | §3.2, §4.1 | open | same | script: every founder P-row without a BACKLOG row reds in lead-watch and the Enforcer; Lead 60 |
| TRK-8D-94 | "Works" scored against the row's narrow test (local only, one form), and switched-off features looked done | §3.3, §3.4, §4.2, §4.3 | open | same | "Works on staging" rule; register of off switches and "not set up" messages, each with a row id; Lead 60 + qa |
| TRK-8D-95 | "Not now" had no review date; records drifted (trace block, P-916 table, B170 "Not started") | §3.5, §3.6, §4.5 | open | same | every parked item gets a review date and a check; Lead 60 |
| TRK-8D-96 | Approved work never landed (approve staged, no PR); weekly "what are we forgetting" sweep proposed | §4.6, §4.7; TRK-8D-63 | open | same | approved-but-unlanded check; Monday read-only sweep to the founder; Lead 60 |
| TRK-8D-97 | Approve staged on an older head than the PR head made lanes wait 45-204 min | rule "review LAST on the exact head, push nothing after" | fixed in briefs (Lead 56) | `[B0]pipeline-review-0430.md`; `[B0]lead56-notes.md` | keep in every brief; lead-watch red on sha mismatch (L-PIPE8 P6) |
| TRK-8D-98 | No standby Lead from 21:22 to 03:3x; then Leads 56 → 60 in ~3 h (token burn); hand-overs at 47-65% | P-446 | watch | `[B0]desk5-notes.md` 06:41; `[B0]night-analysis-0330.md` | desk starts a missing standby at every founder message; Lead hands over at the 200k mark, not early; desk + Lead 60 |
| TRK-8D-99 | Safety-check refusals at night moved steps to the founder (Approve posts on other heads, a lane push, a label, Lead records PR creation) | P-892 | recurring | `[B0]night-analysis-0330.md`; `[D4]lead60-plan-commit-0650.md` | lanes that may need a push approval ask before the founder sleeps; records PRs by the desk/founder link; Lead + desk |
| TRK-8D-100 | Desk typed 3,006 characters into a GitHub tab that was in front (no field filled) | built-in browser | incident, no harm | `[D4]desk6-notes.md` 06:16 | always pass tabId on browser actions; desk |
| TRK-8D-101 | Account/billing error at ~04:12 stopped agents and the desk's check chain; scheduled tasks list was empty | account | recovered ~04:30; billing fine (Ultra, renews 8 Jan) | `[B0]desk5-notes.md` 04:11; `[D4]desk6-notes.md` 06:10 | check the account message first on a stall; desk |
| TRK-8D-102 | Same look-and-feel research done four times in four days; only one landed; key research sits only in notes folders | research inventory summary 3 | open | `[B0]research-inventory-0420.md` | every research file goes to the repo the same day (bucket 6 list); Lead 60 |
| TRK-8D-103 | A pipeline brief that starts with "/next" binds the copy as a builder lane and blocks its tool edits | P-948 (1), P-949 | fixed in briefs | `[L]DECISIONS.md` P-948, P-949 | pipeline briefs: no /next, rows in the PR body; Lead |
| TRK-8D-104 | Shaping ran dry for ~11 h overnight; lanes went idle, not machines | speed verdict | open | `[D4]speed-measure-0430.md` | keep 2-3 days of Ready rows; Lead 60 |
| TRK-8D-105 | Flow Check refresh stopped for 2 h; plan page and Flow Check edited by several desks (local source went stale) | Flow Check slug 597df4b8… | watch | `[B0]desk5-notes.md` 05:41 | one owner per refresh; edit live via edit_version; desk |
| TRK-8D-106 | Founder asked "coding signs in the print" (brackets and slashes he sees somewhere) | plan page ask 11 | open (asked where) | `[B0]desk4-handover-0510.md` item 11 | founder points to where (TRK-8D-115); desk |

## 8. Founder items open

| ID | Item | Existing IDs | Status | Evidence | Next step + owner |
|---|---|---|---|---|---|
| TRK-8D-107 | R1.1 sitting after #5684 merges: staging sign-up (password, authenticator, AWS secret are his only) | R1.1; https://github.com/expat-ready/xpatready/pull/5684 | waits on merge | `[9E]r1-1-smoke-user-steps-for-founder.md` | desk guides; founder types secrets |
| TRK-8D-108 | Production inputs sitting: yes/no to the monthly cost by 12 Dec, then items 2-11 | P-957 | waits on the Lead's cost figure | `[L]design/production-inputs-checklist-2026-12-08.md` | founder |
| TRK-8D-109 | Merge the pipeline PRs: L-PIPE9 (four gates) when green; L-PIPE10 (staging auto-deploy) after R1.1 + R1.5 staging proofs | P-946, P-950 (g)(h) | waits | `[D4]lead59-brief-pipe10-0625.md`; `[B0]lead57-brief-pipe9-0545.md` | founder merges |
| TRK-8D-110 | Archive 3 finished Enforcer sessions (local_d38b27a7, local_54ea40d4, local_b259f4dd) | — | needs his yes | `[D4]desk6-handover-0652.md` | founder yes → desk archives |
| TRK-8D-111 | Connect Google Drive (claude.ai/settings/connectors → Google Drive → Connect) for the requirements triage | TRK-8D-08 | owed | `[D1]requirements-triage-status.md` | founder sign-in |
| TRK-8D-112 | Optional passkey walk on staging for R1.5 (a lane proof counts, P-948 (3)) | R1.5 | optional | `[L]DECISIONS.md` P-948 | founder, if he wants |
| TRK-8D-113 | Business decisions: move the app out of `prototype/` and rename the repository (Track C1 stage 6); one live AI moment in the demo; one domain (.com or .ca) and brand kit/logo | Track C1; P-674..677 | open, "can wait to 9 Dec" | `[D4]plan-page/index.html` decisions list | founder |
| TRK-8D-114 | Outside bookings and verifications: pen test, load test help, counsel read (terms, privacy, DPA, CICC), privacy officer, on-call, SOC 2 tool; Google/Microsoft/Meta verifications; hosted services for PL-6/PL-8 (STANDARDS §1 gate) | C5, C15, C17, C23, C25; PF-19mc | open | `[D4]dd-and-rows-synthesis-0430.md` §D | founder, dated after the first pilot firm |
| TRK-8D-115 | Say where he sees the "coding signs in the print" | plan page ask 11 | open | TRK-8D-106 | founder |
| TRK-8D-116 | Quebec / French (X-3) in or out for launch; B170h Validate-in-app ruling (with counsel) | X-3; B170h; P-955 | open | missed-work audit; P-955 | founder |
| TRK-8D-117 | Confirm the night rulings A601 (R1.107 narrowed, R1.22 scope); older asks A395, A571-A575; QA-J2 gate merge | A601, A395, A571-A575; QA-J2 | open | `[D4]dd-and-rows-synthesis-0430.md` §D 6, 13, 14 | founder |
| TRK-8D-118 | PL-6 3-minute demo video: does he record it himself? | PL-6 | open | `[D4]desk6-plan-8dec-0640.md` Wave C | founder |
| TRK-8D-119 | Merge the records PR P-950..P-958 (done by the desk opening it? check whether it needs his click) | https://github.com/expat-ready/xpatready/pull/5898 | opened 07:0x | `[D4]desk7-notes.md` | Lead 60, 07:2x: labelled review: approved and queued by Mergify; no founder click needed; desk 7 |

---

## Totals per bucket

| Bucket | Items |
|---|---|
| 1. Product scope and requirements | 15 (TRK-8D-01..15) |
| 2. Product build | 25 (TRK-8D-16..40) |
| 3. Quality and testing | 13 (TRK-8D-41..53) |
| 4. Software pipeline and speed | 16 (TRK-8D-54..69) |
| 5. Production and launch readiness | 10 (TRK-8D-70..79) |
| 6. Research done | 12 (TRK-8D-80..91) |
| 7. Ways of working and lessons | 15 (TRK-8D-92..106) |
| 8. Founder items open | 13 (TRK-8D-107..119) |
| **All** | **119** |

## Build rows still to do for Release 1 (including the scope added on 8 Dec)

| Group | Rows | Count |
|---|---|---|
| Release 1 board, not yet Works | R1.1, R1.3, R1.5, R1.52 | 4 (multi-PR each) |
| R1.62 for real customers | PF-4pcog | 1 |
| Case rules (P-952, P-956) | RQ-01..RQ-08 (RQ-02 building, RQ-04 Ready, 6 shaping) | 8 |
| In-browser form editing (P-955) | AG7109-0 spike, B170d-1 view, edit, check (B170f), approve & download, edit record; B170h needs a ruling | 6 (sizes unsized until the spike) |
| Forms coverage (P-953) | FORMS-80 research, ADOBE-2 (one PR per edition, up to 17 editions) | 2 rows, ADOBE-2 unsized |
| Employer / corporate portal (P-954) | AG17-n / CP9-n | **unsized** (X-20 ~9 items + X-13 corporate access; shaping today) |
| R1 follow-ups kept in scope | P-916 "-later" items | 11 (unsized) |
| Founder decisions without built rows | FO-10c, AG-11 routing, FO-12q, seats until renewal, P-940 (3) | 5 (unsized; 2 have no row yet) |
| Lead 49/50 follow-ups | L-60-c … D6-nit | 10 (most S, unsized) |
| Identity join + front door (P-841 (4): before Release 1) | IJ-1..6, FD-*, PF-32/33 | 17 (unsized) |
| **Known count** | | **64 rows + AG-17/CP-9 unsized + ADOBE-2 per-form unsized** (the P-841 group of 17 is in Release 1 per P-841 (4)) |

Beside Release 1 (other tracks the founder asked to finish): second track IR 10 open, third track PL 19 open (0 merged), fourth track DD 6 open, pipeline/test rows L-PIPE9, L-PIPE10, L-PIPE11, CS-D6-W3K, QA-flaky r1d, QA-IR6-TZ, TRUST-N1, ENF-943 (row added), QA-J2, QA-J3 = 10. Production launch rows (PF-PRD1, first production deploy, DD-3) are in bucket 5.

## Notes-only research, now in the repository (Lead 60, 8 Dec ~07:3x IST)

All paths under `ai-workers/problem-1-pathway-setup-and-form-filling/product/design/`. Copied word for word from the notes folders; scanned for personal names and secrets (none).

1. `framework-landscape-2026-12-08.md` (from `[D4]framework-landscape-0410.md`)
2. `dd-and-rows-synthesis-2026-12-08.md` (from `[D4]dd-and-rows-synthesis-0430.md`)
3. `speed-measure-2026-12-08.md` (from `[D4]speed-measure-0430.md`)
4. `research-inventory-2026-12-08.md` (from `[B0]research-inventory-0420.md`)
5. `pipeline-review-2026-12-08.md` (from `[B0]pipeline-review-0430.md`)
6. `night-analysis-2026-12-08.md` (from `[B0]night-analysis-0330.md`)
7. `dd-engineering-audit-2026-12-07.md` and `dd-product-experience-audit-2026-12-07.md` (from `[9E]`)
8. Founder feedback trace: appendix A of `missed-work-audit-2026-12-08.md` (from `[D4]desk6-founder-feedback-trace-0710.md`)
9. Desk 6 orphan tables class2.tsv / closedun.tsv: **not recovered** (not in any notes folder; desk 6's session scratchpad is not readable from the Lead's copy). The audit's §orphan text keeps the counts.
10. `lead-sync-stash-audit-2026-12-08.txt` (from `[D4]lead-sync-stash-audit.txt`)
11. The day's plans: `plans-2026-12-08/` (plan-8-dec-finish.md, e2e-plan-lead57-0530.md, desk6-plan-8dec-0640.md, lead60-plan-commit-0650.md; the plan page source stays in notes folder `[D4]plan-page/index.html`, dropped from the repository on the founder's choice A, 8 Dec 07:3x IST, because its scripts make the records PR code)
12. `production-look-shots-2026-12-08/` (10 screenshots; the report is `production-look-research-2026-12-08.md`)
13. The 6 Dec gates comparison: **open**, it exists only in a transcript; the desk that held it writes a short record (owner: desk 7).

Private material goes to the founder's private repository, not only a local folder (AGENTS rule 10).
