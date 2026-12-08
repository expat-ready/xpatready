# Due diligence and rows synthesis (8 Dec 2026, ~04:30 IST)

Read-only synthesis. Sources: the two 7 Dec audits (engineering 6/10, product 5.5/10), the research inventory and notes in the Lead 56 notes folder, STATE.md, the investor-ready audit and IR rows design, and greps of BACKLOG.md. Roles only. Complete: sections A-D.

**Basis and limits.** origin/main as last fetched locally: 22:23 UTC 7 Dec (03:53 IST 8 Dec, merge of records PR #5849). The Lead branch `lead/2026-12-08` (local) holds BACKLOG rows PL-1..PL-19 and DECISIONS P-944..P-946 (P-946 recorded by Lead 57, so Lead 57 now follows Lead 56). Lane states after 03:53 IST come from the 04:xx notes, not from GitHub. No new audit was run: the "now" scores in A are the 7 Dec scores moved only where a merged change answers a finding, and they are labelled estimates.

## A. Due-diligence scorecard now

Overall: **engineering 6/10, product 5.5/10 (7 Dec audits).** Estimate now: **engineering about 6.5, product about 6** (one Major hole closed, e-signature and four other rows proven, README, terms, ribbon, Overview and the finished story merged; the identity door, the prototype path and the speed problem are still there).

| Dimension (source) | 7 Dec | Now (estimate) | Evidence, one line + file | Open findings |
|---|---|---|---|---|
| First impression / packaging (eng §1) | Toy (packaging ~3) | Weak | Root `README.md` now on main (IR-11); `SECURITY.md` still says "sample and test data only"; path still `…/prototype/studio` | prototype path, badge/footer (IR-1 started 04:1x), dead `p1..p5`/`evidence-lane`, records outnumber code |
| Architecture (eng §2) | Acceptable, one Toy hole | Acceptable, hole narrowed | QA-896 **closed** 7 Dec (#5518: off a local copy, case routes with no staff session refused; `qa/reports/2026-12-07-capability-R1.3.md`) | QA-622 (x-actor local door, lock-out on case side) and QA-897 (W4: firm A's `runtime_case` readable by B) open; two architectures; 84 raw unsafe SQL calls unread |
| Tests (eng §3) | Production-grade volume | same | 1,145 suites, 89 journeys, nightly walks (QA-J1 #5092 merged) | no standard runner / `npm test`, no coverage %, no unit tests beside code; QA-J2/J3 not started |
| Security and privacy (eng §4) | Acceptable design, weak proof | same; gates decided | P-946: lint, dependency audit, safety checks become blocking; cross-tenant denial suite; real TOTP tests (L-PIPE8 P7-P10, not built yet) | no CSP/X-Frame-Options/WAF; no pen test, ASVS, counsel read; app `npm audit` report-only until P7 |
| Operations (eng §5) | Acceptable on staging | same | R1.1 Partial: staging green, production skipped (`qa/CAPABILITIES.md` R1.1); PF-PRD1 production first create; #5684 sender fix draft | no production, no load test, no on-call, image runs `tsx` with dev deps, `MVP-CHECKLIST.md` §C stale |
| Code quality (eng §6) | Acceptable | same | strict TS, 0 ts-ignore; 453 `any`, 3,926 parked lint violations | long lines, ticket-code comments, no Prettier |
| Demo scaffolding in product path (eng §7) | Weak | Weak, improving | e-signature now proven on BoldSign (R1.54 Works, walk 22/22); demo routes 404 off local | simulated people not separable (363 refs); live AI off everywhere |
| Outsider documentation (eng §8) | Weak | Acceptable-minus | README merged (IR-11) | no OpenAPI for 965 routes; decision rows unreadable to outsiders |
| Front door (product §1) | Weak | Weak | IR-12 hold lifted (P-942), lane resumed 04:1x | `/` is the content tool; stand-in sign-in card (IR-1 widened); no staff forgot-password |
| States, design system, phone, a11y (product §2) | Acceptable, near product-grade | same | 1 token file, axe in 346 tests | no error boundary (IR-12), 36 browser confirms (IR-15 #5775 in flight), 289 off-scale font sizes (PL-10), staff phone menu, half dark mode, no French |
| Trust signals (product §3) | Weak | Acceptable-minus | `/terms`, `/privacy`, footer merged (IR-13 #5628) | Trust page IR-8 #5631 in flight; no status page (PL-8); "Expat Ready" vs "ExpatReady" (PL-15) |
| Words that give it away (product §4) | Toy (case/content), Acceptable (firm) | Weak | IR-9 part 1 (#5590) and IR-2a ribbon (#5613) merged | IR-9 part 2, IR-1, IR-2b (realistic names) open |
| Core journey depth (product §5) | mixed | better | R1.54, R1.22, R1.105, R1.106 became Works overnight; R1.57/R1.91 Works; Works 106/110 | case side not under the firm's own sign-in (IJ-1..3 not started); three client doors; AI replay only; 6 forms, 6 combinations |
| **Speed (production-look §2.6)** | not scored | **Far below bar** | case page 10.4 s, `/prepare` 8.7 s, 27 calls (`production-look-research.md`) | PL-1 lane started 04:5x |
| Seed realism and story (PL §2.1) | — | Below bar | IR-2c/2d merged but demo copy not on the story; walk residue | IR-2b, PL-2 started |
| Help, onboarding, migration (PL §2.13) | — | Below bar | IR-4 checklist merged | PL-9, PL-12 not started |
| Client side on a phone, language (PL §2.11) | — | Below bar | questionnaire fits 375 px | staff header on client phone, English only (PL-7), firm branding IR-7 #5736 in flight |
| Email authentication (PL §2.7) | — | Not yet | SES sender in #5684 (draft) | PL-4 with R1.1 |
| Differentiators (PL §2.16) | — | Above market | cited IRCC fees, 26-item retainer check | show in full: IR-10 started |

## B. Takeaways from the 15 research items

"NO ROW" means no BACKLOG row or decision covers it (grep of BACKLOG on the Lead branch; terms named in the cell).

| # | Takeaway | Covered by (status) | Owner |
|---|---|---|---|
| 1a | Make lint, dependency audit and migration/route-safety checks blocking | P-946 → L-PIPE8 **P7** (lane started 04:5x; after P1-P6; founder merges) | pipeline lane |
| 1b | Cross-tenant denial gate on every firm-scoped route | P-946 → **P8** (same) | pipeline lane |
| 1c | Real two-step sign-in tests (TOTP, recovery code), not stubs | P-946 → **P9** (same) | pipeline lane |
| 1d | Risk-based suite selection; we over-check by rerunning everything | P-946 → **P10** (same) | pipeline lane |
| 1e | Partner team: 14 of 22 merges had no passing gate; frontend tests gate nothing | **NO ROW** (a neutral item for the CTO review; never touch their repos) | Lead (cto-review) |
| 2 | The home-made lab is not worth keeping | P-928 lab freeze (done; in `history/lab-2026-12-06/`) | — |
| 3 | Map needs to built-in tools (Vitest/Playwright, Projects, CodeQL…) | partly adopted (Mergify, Claude Approvals, CodeQL runs). Standard test runner and `npm test`: **NO ROW** | Lead → tooling lane |
| 4a | B1: four report-only checks can never block | P-946 P7 | pipeline lane |
| 4b | B2: process self-tests take 359 s of a 587 s PR job | **NO ROW** (P10 picks suites, but no row trims the self-tests) | pipeline lane |
| 4c | B3: full run before merge exists only by hand | L-PIPE8 **P4** (risky class only) | pipeline lane |
| 5 | The founder's top ask is a realistic forecast (~200 messages) | rules A517/P-338 (prose); **NO ROW** for an enforced forecast line | desk |
| 6a | All six integrations provable in vendor test modes | R1.43, R1.52, R1.54 rows (R1.54 Works) | — |
| 6b | Gmail restricted-scope assessment has a weeks-long lead time | PF-19mc (founder files one Google verification); R1.52-later (WhatsApp/Meta) | founder |
| 6c | Mergify `Depends-On` / stacks for chained PRs | **NO ROW** | pipeline lane |
| 7a | Nightly walk of every Works journey | QA-J1 (merged #5092) | — |
| 7b | 53 of 74 journeys never test the unhappy day; shared person kit | QA-J3 (not started; "from 8 Dec") | qa lane |
| 7c | No traceability from "Done when" to tests | QA-J2 (not started; founder merges the gate) | tooling lane |
| 8 | #5142 top 10 (journey 6.1/10) | P-945: fix 1 → IR-1 (started); 3 → IR-6 (merged) + PL-1; 4 → IR-2c/2d (merged) + PL-2; 8 → PF-32/FD-6/FD-7 (open, not started); 10 → IR-12/13/9; **new PL-15 one name, PL-16 client words, PL-17 short family questionnaire, PL-18 real Home, PL-19 numbers agree** (all not started; PL-15/18 "8 Dec if a lane frees") | screens / runtime |
| 9 | #5503 top 10, Trust page, 3-minute script | IR-1..IR-10 (status in C); script → PL-6 | Lead |
| 10.1 | x-actor identity on case side | R1.3 (QA-896 closed; QA-897 → CS-W4 part 3b); QA-622 and IJ-1..IJ-3 (not started) | runtime |
| 10.2 | Case-side database walls | CS-W4 part 3b (lane told 03:5x) | runtime |
| 10.3 | Root README, SECURITY.md, package.json | IR-11 merged; `SECURITY.md` still "sample and test data only" (judged honest; recheck at production) | docs |
| 10.4 | Move app out of `prototype/studio`; rename package; Track C1 stage 6 and repo rename | "Not accepted now" (quiet window, founder merge): **NO ROW** | Lead + founder |
| 10.5 | Delete `p1..p5`, `evidence-lane` (workflows still read them) | **NO ROW** (same ruling) | pipeline lane |
| 10.6 | Move process records out of the code repository | private repo after R1 (lab freeze); **NO ROW** | Lead |
| 10.7 | Rename fake/stand-in/simulated; fakes under one `dev-only/` folder out of the image | IR-9 covers visible words only; folder/image part **NO ROW** | runtime |
| 10.8 | Refresh `MVP-CHECKLIST.md` §C; one readiness page | "Lead records, after the 13": **NO ROW** | Lead |
| 10.9 | OpenAPI from zod contracts; `npm test/lint/typecheck` scripts | "later rows": **NO ROW** | tooling lane |
| 10.10 | Coverage % recorded in CI | **NO ROW** | tooling lane |
| 10.11 | Compiled production image (no dev deps, no `tsx`, no tests) | **NO ROW** | deploy lane |
| 10.12 | Pen test, load test, migration squash, on-call | MVP-CHECKLIST C5/C15/C17 only: **NO ROW** | founder (bookings) + Lead |
| 10.13 | Read the 84 raw unsafe SQL calls; CSP/X-Frame-Options; WAF | **NO ROW** | runtime + security reviewer |
| 11.1 | Front door at `/`, branded 404 and error page | IR-12 (resumed 04:1x) | screens |
| 11.2 | Hide the "Local stand-in" sign-in block off local | IR-1 widened (started) | runtime |
| 11.3 | Staff "Forgot your password?" | "later rows" in PF-4bs: **NO ROW** | runtime (identity, after R1.5) |
| 11.4 | One client door (portal links questionnaire, documents, sign, pay) | FD-7 client shell (not started); principal client's own link: **NO ROW** | runtime + screens |
| 11.5 | Bind e-signature sandbox; fix card rail | R1.54 Works; R1.57 Works | — |
| 11.6 | One live AI moment (or a clear "what AI did" panel) | **NO ROW**; needs the founder's Go | founder → screens |
| 11.7 | Staff menu on a phone; dark-mode toggle consistent | **NO ROW** (PF-32 is shells, not the phone drawer) | screens |
| 11.8 | Reports with date range and charts | **NO ROW** | screens |
| 11.9 | Whole-firm export incl. cases and money | R1.22 Works; PF-11x-p2 | — |
| 11.10 | Update `PRODUCT.md` §1 ("A simple working prototype") | IR-11 note: the Lead's text; **NO ROW** | Lead |
| 11.11 | Pick one domain (.com or .ca) | **NO ROW** | founder |
| 12 | 14 gaps, incl. the 10.4 s case page | PL-1..PL-14 (P-944): PL-1, PL-2, PL-3 started 04:5x; others not started (status in C) | as rows |
| 12b | Staff header and "Now: Client A (simulated)" toast on the client's phone | IR-1 + PF-32/FD-7 | runtime + screens |
| 13 | Track C1: finish the approved clean-up plan (stage 6 move, repo rename) | no founder ruling found: **NO ROW** (same as 10.4) | founder |
| 14 | Session housekeeping | done | — |
| 15 | No DORA/CTO review since 28 Nov | **NO ROW**; the cto-review skill is weekly on Mondays (7 Dec missed) | Lead |

**NO ROW count: 24 cells, 23 distinct takeaways** (13 repeats 10.4; 11.4 is half covered by FD-7). Cells: 1e, 3, 4b, 5, 6c, 10.4-10.13, 11.3, 11.4 (part), 11.6, 11.7, 11.8, 11.10, 11.11, 13, 15.

## C. Remaining work

Sizes: S under 2 h of a lane, M half a day, L over a day. The basis is named; "no basis" where the record gives none. The audits' "small" (under half a day) is read as S-M, and their "medium" (1-2 days) as L. The research's small/medium/large carry no hours, so they are quoted, not converted.

### C1. Release 1 rows not Works (106/110 on main)
| Row | Status | Blocker | PRs / next | Size |
|---|---|---|---|---|
| R1.3 Walls between firms | Partial | QA-897: walk j_3 W4 fails (firm A's `runtime_case` readable by B) | CS-W4 part 3b (`runtime_case`, `case_client`, `case_party_index`, `pack_work_pin`), lane told 03:5x; then a qa re-walk | M (night analysis: "half a day") |
| R1.5 Sign-in, passkeys | Partial | passkeys not finished; staging proof on the real pool | #5842 (Lead read posted; waits for the exact-head Approve on 30db179040) → L-4bp5 PR 2 (Profile list with Remove; held until #5842 queues) → staging walk | no basis (3 serial steps, one is the founder's walk) |
| R1.52 Mailbox, WhatsApp | Not built | four PRs waiting | #5715 webhook (rulings given; merging main), #5716 (lane push, founder approval), #5692 (exact-head Approve 05662f97ce), #5775 (Approve c6ce67ebca to post) → L-11u panel → qa walk | no basis |
| R1.1 Hosting in Canada | Partial | production not deployed | #5684 sender fix (draft, target 10:00 IST) → founder's production sign-up; PF-PRD1, PF-8cf; P-938 order back to him | no basis (founder step) |

Also on the pipeline: L-PIPE8 P1-P6 (stamp check, risky PRs batch alone, plain-words scan on PR+main, full run for the risky class, quarantine of `check_csd6_reads_browser` W3, lead-watch red lines) plus P7-P10 (P-946). Basis: P-946 says P7-P10 add "about a day" → L overall. Lead-sync hardening lane: running; the founder merges.

### C2. Second track IR-1..IR-15 (status from desk 4 03:4x and Lead 56 04:1x notes)
| Row | Status | Size (basis) |
|---|---|---|
| IR-1 demo-recording mode (+ widened: no pill/footer/stand-in off local) | started 04:1x (L-IR1) | L (audit: medium) |
| IR-2 seed (split) · 2a ribbon · 2c front-office seed · 2d finished story | 2a, 2c, 2d **merged** (#5613, #5638 …) | — |
| IR-2b realistic names | started 04:1x (L-IR2b) | no basis (part of audit's medium) |
| IR-3 header with firm name, logo, person | in flight #5772 (exact-head Approve 862fa4f8b7 awaited) | S-M (audit: small) |
| IR-4 "Get your firm ready" | **merged** | — |
| IR-5 per-person status | **merged** | — |
| IR-6 case Overview first | **merged** #5724 | — |
| IR-7 client pages carry firm branding | in flight #5736 | L (audit: medium) |
| IR-8 Trust page | in flight #5631 | L (audit: large, 3+ days) |
| IR-9 plain words | part 1 **merged** #5590; part 2 records PR being cut | S-M (audit: small) |
| IR-10 one status per form + 26-item checklist | started 04:1x (L-IR10) | L (audit: medium) |
| IR-11 README, SECURITY.md, package.json | **merged** | — |
| IR-12 front door, `/content`, branded 404/error | hold lifted (P-942); lane resumed 04:1x | L (eng audit: M, ≤ 2 days) |
| IR-13 `/terms`, `/privacy`, footer | **merged** #5628 | — |
| IR-14 coverage page | in flight #5635 | L (product audit: M) |
| IR-15 app's own confirm dialog | in flight #5775 | S-M (product audit: S) |
| SCAN-MULTIPART, FOCUS-FRAME, PORT-CHECK (same track) | no status in the notes read | no basis |
Count: 9 merged, 6 in flight, 4 just started (IR-1, IR-2b, IR-10, IR-12).

### C3. Third track PL-1..PL-19 (P-944, P-945; none merged)
| Row | Status | Size (basis) |
|---|---|---|
| PL-1 case page under 2 s | started 04:5x (L-PL1) | research: medium-large |
| PL-2 golden demo copy | started 04:5x (L-PL2; branch `claude/runtime-pl2-golden`) | research: small-medium |
| PL-3 pricing proof | started 04:5x (L-PL3; branch `claude/screens-pl3-pricing`) | research: small |
| PL-4 mail authentication | waits on R1.1 #5684 | research: small |
| PL-5 Trust extras | waits on IR-8 | research: small-medium |
| PL-6 3-minute video and leave-behind | waits on IR-1 + PL-2 | research: medium |
| PL-7 client pages in French | 9 Dec | research: large |
| PL-8 public status page | after R1.1 | research: medium |
| PL-9 in-app help | 9-10 Dec | research: medium |
| PL-10 one token file | after IR screen rows | research: medium |
| PL-11 WCAG 2.2 AA | 9-10 Dec | research: medium |
| PL-12 migration offer | 10 Dec | research: medium |
| PL-13 sign and pay on a phone | 9 Dec | research: small |
| PL-14 proof numbers | 10 Dec | research: small |
| PL-15 one name | 8 Dec if a lane frees (overlaps BK-384) | no basis (1 hit left) |
| PL-16 client words, pick lists | 9 Dec | lead note: large |
| PL-17 short family questionnaire | 9 Dec | lead note: large |
| PL-18 real Home | 8 Dec if a lane frees | no basis |
| PL-19 numbers agree | 9 Dec | no basis |

### C4. Beyond the 101 (P-814)
Tracked, not scheduled. The list lives in the private notes (requirement audit rows RQ-09..RQ-26 plus the comparison file's launch/90-day/later items). Owed by the Lead: merge and de-duplicate the two lists; no count stated. Size: no basis. The in-scope draft rows RQ-01..RQ-08 (not ready; the Lead shapes each) carry their own sizes: RQ-01 L (45-60 h); RQ-02, RQ-04, RQ-06 S (about 1 day or less, so M-L on this scale); RQ-03, RQ-05, RQ-07, RQ-08 M (1-2 days, so L).

### C5. Release 1 follow-ups (kept in scope after 7 Dec)
* **P-916 later items (11):** R1.112 Zoom/Meet/Teams links; R1.54 signed copy on the card; R1.91 own billing screens and refunds; R1.57 pay-link email; R1.43 Microsoft calendar; R1.22 day-90 close; **R1.98 LMIA casework R1.98a-f (stays in Release 1)**; R1.120 7-day notice; R1.62 merged-away login; R1.52 WhatsApp + IMAP/SMTP; R1.107 send reviewed copy by email. Sizes: no basis (shaped when picked).
* **Journey rows:** QA-J1 merged; QA-J2 and QA-J3 not started; R1.57-j57a merged (#5086); R1.57-j57b status not found.
* **Lead 49/50 follow-ups (10, to shape):** L-60-c, L-60-s, L-60-t, L-60-u, CSW4-hash, R1.54-BSDLG, D6-54, PF11C-DEL, L-60-n, D6-nit. Sizes: no basis; most read as S.
* **Identity join and front door (P-841):** IJ-1..IJ-6, FD-6, FD-7, FD-8, FD-11, FD-10, PF-32 not started; these are the real fix for QA-622 and the "two products glued together" finding. Size: no basis; IJ-1 touches 357 x-actor uses (L by reading).

## D. Founder-only decisions or clicks still open

| # | Item | Why only the founder | Source |
|---|---|---|---|
| 1 | R1.1 production sign-up (account, password, authenticator, AWS secret) after #5684; confirm P-938's order (blocker B1, cost) | account creation and secrets are his only | plan §1; A602 "to confirm on return" |
| 2 | #5716: allow the lane's git push in its own session (desk relayed his words 04:1x; check whether it is done) | permission prompt in a Claude app | lead56-notes |
| 3 | Merge the lead-sync hardening PR | changes a Claude Code safety hook | plan §1 |
| 4 | Merge L-PIPE8 (P1-P10) | pipeline and policy files | P-946 |
| 5 | R1.5 staging walk of passkeys on the real pool | the staging-proof list in #5842 stays for his walk | L-4bp5 brief |
| 6 | QA-J2's pr-rules gate | founder merges the gate | BACKLOG QA-J2 |
| 7 | Track C1: app folder move, repository rename, dead `p1..p5` folders (quiet window) | no ruling found; pipeline merge | research item 13; IR doc "Not accepted now" |
| 8 | A live AI moment in the demo (or keep the replay panel) | any live switch needs his Go | product audit fix 8; memory rule |
| 9 | Logo / brand kit choice; one domain (.com or .ca) | business choice | plan §5; product audit fix 12 |
| 10 | Outside bookings: penetration test, load test, counsel read, on-call and privacy officer | spend and contracts | eng audit fix 15; MVP-CHECKLIST C5/C6/C15/C17/C23 |
| 11 | Vendor verifications: one Google verification (incl. Gmail security assessment), Microsoft publisher, Meta (WhatsApp) | outside accounts, weeks of lead time | PF-19mc; R1.52-later |
| 12 | Hosted services for PL-6 (leave-behind) and PL-8 (status page) | new technology gate STANDARDS §1, possible cost | P-944 rows |
| 13 | Confirm the night rulings A601 (R1.107 narrowed, R1.22 scope) | "founder may overrule in the morning" | STATE A601 |
| 14 | Open older asks A395 and A571-A575 | listed open in STATE | STATE founder asks |
| 15 | Ready click on any user-authored draft PR (e.g. #5684 if still a draft) | GraphQL refuses the opener on user-authored drafts | STATE 🔴 lane-PR line |
