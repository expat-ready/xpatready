# Compressed plan v2: every open row classed Must / Should / Could; one fixed pipeline; Must by Mon 14 Dec

**What the founder asked (typed 10 Dec, via Founder desk 22)**
* **~05:5x IST:** finish W2–W4 in 3–4 days, "no force-fitting".
* **~06:0x IST:**
  * "110, repo clean-up and W2–W4 all run in parallel";
  * "shape so shaping never blocks building, building never blocks testing/proving/resources";
  * do the easy or most logical work first, so progress is visible;
  * "create the plan once and we will not change it";
  * "run autonomously";
  * then record the key journeys;
  * then one report comparing the team's code with ours.
* **~06:1x IST:** "554 open is too many: create Must / Should / Could for every open row, then we pick Must + Should … give me the timeline; you have all rights to start any parallel lanes."

**About this plan**
* Written by a records session for the current Lead (owner from here) and Founder desk 22.
* **Plan only: no row, rule or file is changed by this PR.** The MoSCoW class sits in a side CSV, so it can be tracked; the register itself is not edited.
* **Inputs:**
  * `origin/main` **61c19eec52**, read 06:0x IST 10 Dec;
  * the completion register on PR #6236 head **64fe77c214** (906 rows; read 06:2x IST);
  * the cut list `design/cutlist-forecast-2026-12-10/rows.csv`;
  * Lead 93's measured inputs (06:1x IST).
* Every number has its command in §10. Estimates say "est.". Anything not measured says so.

---

## One page

**MoSCoW for all 554 open rows** (rules in §2; per row in `compressed-plan-2026-12-10/moscow.csv`):

| Class | Rows | Lane-days | Not shaped | Founder steps | Finish (IST) |
|---|---:|---:|---:|---:|---|
| **Must**: demo, launch-blocking, production-ready, Charter scope | **119** | **117.4** | 60 | 15 | **Mon 14 Dec 18:00 Works, except the LMIA chain (22 rows, 34.4 lane-days): Wed 16 Dec** |
| **Should**: essential with a workaround, plus the clean-up | **174** | **148.5** | 139 | 10 | **built Thu 17 Dec, proven on staging Fri 18 Dec 18:00** |
| Could: stale, no golden journey, moved in by P-967 only, follow-ups | 241 | 230.0 | 241 | 0 | not in this plan; about 6 more days at full pace (est. Thu 24 Dec) if the founder picks any |
| Won't now: AI workers (P-989), and the cut list's Won't | 20 | 14.5 | 20 | 0 | after the demo, on its own track |

**What fits in 3–4 days, and what does not**
* **The demo video, Sun 13 Dec: fits.** The demo needs 18 named rows, 14 lane-days (§5). Most are built and only need finishing or proof.
* **Must by Mon 14 Dec: fits, apart from one chain.** Must outside the LMIA chain is 83 lane-days. It needs about 25 branches in flight from today 11:00 IST; the measured average is 14.7.
* **The LMIA chain does not fit.** CS-98 core → AG-17, with CP-9 after it, is Must because Charter V2 and P-954 name it. Its rows must go one after another: 2.8 days at the median build time, 5.6 days at p75. Planned on p75, it ends **Wed 16 Dec**. More lanes do not shorten it.
* **Must + Should by Mon 14 Dec: does not fit.** It is 266 lane-days, or 316 with the measured 19% rework. Finishing by Mon 14 Dec needs about 75 branches in flight, 5× the measured average. The queue would need 2.8× its busiest day ever.
* **The honest date for Must + Should:** built **Thu 17 Dec**, proven **Fri 18 Dec 18:00 IST**. That is 4 days after Mon 14 Dec. The founder's own "+1–2 days" for missed requirements covers half of it.

**Where the founder is right, and where the measurement says otherwise**
* **Right: proof is cheap and fast.** On 6–7 Dec the lanes finished built work at 11 Works a day and 1.05 lane-days a Works.
* **Not right for most of what is left: it is new work.**
  * 158 of the 293 Must + Should rows are new builds;
  * 199 are not shaped yet;
  * Works rose by only +1 so far today (Lead 93).
* **Not right that "Works" locally means works.** Today's staging proof found the set-password screen missing behind a local Works (PF-4bs3b). In this plan, nothing that touches an outside system counts until it is walked on staging (§6).

**Resources** (§7):
* **40 branches in flight** at the peak, est. 12–15 cloud builder sessions;
* **5–7 qa sessions**, 2 of them on staging only;
* **6 shaping sessions today**;
* **2 active Leads** and 1 standby;
* one record lane on Sat–Sun.

**What binds** (§7):
1. Shaping (199 rows unshaped).
2. Proving (qa Works).
3. The merge queue at 40 branches in flight (20% of batches fail).
4. **The GitHub API budget.** The shared user token had 55 of 5,000 calls left at 06:1x IST. Cloud lanes must not poll, and Mac sessions must stay ≤ 5.
5. **Lanes start only on the founder's typed turns.** So the pipeline runs in **waves: one typed turn starts a whole wave**, and each lane holds a queue that lasts until the next turn.

**Founder: 6 typed turns and about 6 h over five days** (§8). Each turn is one message, prepared by the desk. The main ones:
* Fri 11 Dec: the production sitting (60 min).
* Sat 12 Dec: watch the rehearsal (45 min).
* Sun 13 Dec: record the video (120 min).

**Top 3 risks**
1. **Shaping falls behind building.** Rule: the Ready stock stays ≥ 2 rows per builder session. Six shapers run today. Shaping is not held by the 110.
2. **Proving falls behind merging** (+1 Works today). Rule: no more than 2 merged rows waiting per qa session. Above that, the next typed turn adds qa sessions, not builders.
3. **Local Works hiding staging gaps.** Rule: a staging walk for every outside-system capability, with 2 staging qa sessions and 2 staging deploys a day.

---

## 1. Throughput, measured (P-500)

Window: last 7 days, 3 Dec 00:00 – 10 Dec 00:00 IST. Commands M1 and M2 are in §10. App code = the merge changed `prototype/studio/{api/src,web/src,engine,prisma,contracts,samples,packages}`, the same paths as `tools/app-code-prs.sh`.

| Measure | 3–10 Dec (7 days) | Peak 6–7 Dec | Hold 8–9 Dec (P-968) |
|---|---:|---:|---:|
| Merged PRs (all) | 638 (91/day) | 254 (127/day) | 132 (66/day) |
| App-code PRs merged | 204 (29.1/day) | 87 (43.5/day) | 35 (17.5/day) |
| App-code PRs by day | 30, 22, 30, 46, 41, 16, 19 | | |
| Average in-flight app-code branches (Little's law) | **14.7** | 11.6 | 11.0 |
| App-code PRs per in-flight branch-day | 1.98 | 3.75 | 1.59 |
| qa Works on R1 rows | 74 → 107 of 110: **+33, 4.7/day** | 84 → 106: **+22, 11/day** | — |
| Lane-days per Works | 3.12 | 1.05 | — |
| App-code PR build time, first commit → merge | **median 9.6 h**; p25 4.2; p75 19.1; p90 29.3 (n=204) | | |
| Merges per clock hour | peak **14** (all), **7** (app code); mean 4.5 | | |
| Rework | 39 of 204 app-code PRs are defect or qa fixes (**19%**); 2 reverts of 638 | | |
| Failed merge batches | 3 of the last 15 (**20%**, bar 10%) | | |
| Records merges per app-code merge | (638 − 204) / 204 = **2.1** | | |

**Lead 93's figures (06:1x IST, from main's merge commits)**
* Merges per day: 133 on 8 Dec (58 of them records), 98 on 9 Dec (36 records), 24 on 10 Dec by 06:1x (14 records).
* Works today: +1. The Enforcer's C06 target pace is 15 a day.
* **The bottleneck is proving and founder steps, not merging.**

**A correction to v1 of this page.** A "lane" in these measurements is a branch in flight, not a session. A builder session holds a branch in review and in the queue while it starts its next row. So 40 branches in flight is est. 12–15 builder sessions, not 40. The number of sessions in the past is not in git, so this ratio is not measured.

**What it says**
* The 8–9 Dec hold cost about 60% of app-code throughput (46/41 down to 16/19 PRs a day).
* Built work proves at 11 a day. Mixed new work proves at 4.7 a day.
* The queue is not the limit at 15 branches. It becomes the limit near 40, mostly because of the records merges.

## 2. MoSCoW: the rules, and the result by track

The class is set by rules, so nobody's judgement changes it row by row. Rules apply in order; the first match wins (`moscow.py`):

1. **Won't now:**
   * the row is tagged "AI worker" (P-989, 18 rows);
   * or it is in the AI-workers track and not marked essential;
   * or the cut list proposes Won't.
2. **Must:**
   * the demo-ready set;
   * or an essential row in Release 1 capability, Production deploy, Production look or Investor demo (launch-blocking, production-ready, the demo);
   * or founder scope P-954/P-955/P-956 (Charter V2: AG-17 LMIA, CP-9, the AG-7-109 form edit);
   * or a founder step in those tracks.
3. **Should:**
   * any other essential row: golden-journey requirement rows, ADOPT, the Pathway Configurator, the AI rows for the built assists (AI-Q3 launch model, AI-EVAL; these assists ship in Release 1);
   * and the Lab clean-up (the founder asked for the clean-up to run in parallel).
4. **Could:** everything else. That is:
   * stale rows (the Lead confirms or drops them);
   * rows with no golden journey;
   * rows moved in by the P-967 rule only;
   * follow-ups;
   * the cut list's Later rows.

**A choice for the founder** (decided by the recommendation if there is no answer by the 14 Dec re-forecast):
* The 22 LMIA and CP-9 rows are Must only because Charter V2 and P-954 name them, and they are what holds Must to Wed 16 Dec.
* **Recommendation: keep them Must, and accept Wed 16 Dec for that one chain.** The Charter names them, and a firm that does LMIA work cannot run without them.
* Moving them to Should would put all of Must on Mon 14 Dec.

| Track | Must | Should | Could | Won't now | Must + Should lane-days |
|---|---:|---:|---:|---:|---:|
| Additional requirements (cut list Keep, AG-17/CP-9, AG-7-109, missed requirements) | 28 | 81 | 177 | 4 | 106.4 |
| Release 1 capability | 33 | 0 | 45 | 4 | 43.5 |
| Best of the team: adopt (ADOPT) | 0 | 28 | 8 | 1 | 40.0 |
| Lab clean-up (build pipeline) | 0 | 50 | 0 | 0 | 21.5 |
| Production look (PL) | 14 | 0 | 0 | 0 | 19.0 |
| Investor demo and team-code comparison | 21 | 0 | 0 | 0 | 15.0 |
| Production deploy and outside accounts | 23 | 0 | 0 | 0 | 9.0 |
| Pathway Configurator studio | 0 | 6 | 11 | 0 | 8.5 |
| AI workers (guardrailed automation) | 0 | 9 | 0 | 11 | 3.0 |
| **All 554** | **119** | **174** | **241** | **20** | **265.9** |

**Size sources** (the unit is the cut list's lane-day: one in-flight branch-day, S 0.5 / M 1.5 / L 3):
* the cut list's own size;
* a spike page: AG7109 build rows = 10 lane-days; AG17/CP9 rows = 26 lane-days;
* est. by the nearest measured analogue: a QA-n fix is S, a new screen M, a new module L, and the 9 rows of the LMIA casework core are 13.5;
* a track default, est.: 52 of the Must + Should rows, mostly Lab clean-up and pipeline rows. These are re-sized at shaping.

**Kind of work in Must + Should**
* new build: 158 rows;
* built, needs a fix or proof: 31;
* Lead work: 16;
* outside clock: 11;
* founder step: 25;
* default-sized: 52.

## 3. The fixed pipeline: shape → build → prove → record, with WIP limits

It runs continuously and in parallel. The 110, the clean-up and W2–W4 all flow through the same four stages. **No stage waits for another stage's batch to finish. Each one pulls from the stock in front of it.**

| Stage | Who | Sessions | WIP limit (the rule that keeps the next stage fed) | Done means |
|---|---|---:|---|---|
| **1 Shape** | shaping sessions, one per track; the Lead approves each batch hourly | **6 today**, 3 from Sat | **Ready stock ≥ 2 rows per running builder session, by area.** If it falls below, the next typed turn adds a shaper. Each batch is ≤ 8 rows. | a BACKLOG row with a testable Done when, a touch list, the R1 or demo item it sits under (so focus-check passes), and a size |
| **2 Build** | builder sessions (cloud), `/next <area>` on a queue of rows in order | 12–15 at the peak | ≤ 1 row being built and ≤ 2 PRs waiting per session (≤ 40 branches in flight). **Must rows before Should rows** in every queue. | merged on main through the normal gate |
| **3 Prove** | qa sessions (`/qa capability`, `/qa after-merge`), 2 on staging only | 5–7 | **≤ 2 merged-but-not-proven rows per qa session.** Above that, the next typed turn adds qa sessions, not builders. Builders do not stop. | qa Works in `qa/CAPABILITIES.md`, with a staging walk for outside-system rows (§6) |
| **4 Record** | one record lane (journey-test), then the Lead | 1 (Sat–Mon) | runs only on rows that are Works | the 9 golden journeys recorded on the golden copy; the demo video; then the team-code comparison report |
| Resources (all stages) | the desk, at every typed turn | — | reads usage, the API budget and disk first; a shortfall goes to the founder at once, never a silent cut | — |

**Order inside each stage.** Visible progress first, then the work that makes the most later work possible:
1. Rows that are Ready or In flight now. 69 rows; quick Works ticks.
2. The demo rows (§5).
3. The two serial chains, started at once because they set the end date: LMIA CS-98r → AG-17; form edit AG7109-E1 → AD.
4. Production-ready (PROD, DD-3, PF-PRD1) and clean-up stage A.
5. The ADOPT shell rows first (ADOPT-05 nav shell, -13 settings hub, -28 step frame), because the other ADOPT rows build on them.
6. The rest of Should, module by module.

**Waves** (from the CSV's `wave` column; Must + Should + Could):

| Wave | Rows | Lane-days |
|---|---:|---:|
| W1 visible: the demo | 37 | 34.5 |
| W1 visible: fixes and ready rows | 101 | 57.9 |
| W2 chains (critical path, start first) | 7 | 18.5 |
| W2 production-ready and clean-up | 26 | 16.0 |
| W3 new build | 122 | 139.0 |
| W4 Could (only if the founder picks them) | 241 | 230.0 |

## 4. What effort cannot compress: dated parallel tracks, never blockers

Each of these is built behind its switch, so the product is complete and the switch turns on when the outside party answers.

| Outside clock | Row | Start (IST) | Who | Clock |
|---|---|---|---|---|
| LMIA chain | CS-98r → a–e → s1/s2 → AG17-1 → 2a → 2b → 4 (7 in a row) | Thu 10 Dec at the first typed turn | runtime lanes | 2.8 days at the median, 5.6 at p75 → **Wed 16 Dec** |
| Form-edit chain | AG7109-E1 → ER → E2 → E3 → E4 → AD (6 in a row) | same | runtime and screens lanes | 2.4 / 4.8 days; it also needs the Mac Adobe line (#5902) and the O-1 ruling |
| Google (CASA) and Microsoft app verification | CR-735, P-959 (prep merged #5914, #5913) | **submit Fri 11 Dec** | founder | the vendor's (not measured); record the case numbers |
| Zoom app approval | R1.112-later | submit Fri 11 Dec | founder | Zoom's; the host's own meeting link works today (R1.112) |
| WhatsApp (Meta) | R1.52-later | **conflict: P-960 says Later; the register marks the row essential.** It goes to the founder (AGENTS rule 2). | founder | Meta's |
| Pen test | GTM-2 | book Mon 14 Dec; run after Fri 18 Dec | founder | the vendor's |
| Counsel | every "Unconfirmed: no counsel" line | — (none booked, P-541) | founder | — |
| Production keys, DNS, environment, alarm address | PROD-3 … PROD-9 | **Fri 11 Dec sitting** | founder types them | minutes |
| Production cost | PROD-0 (figure), PROD-1 (yes or no) | figure Thu 18:00; answer at the Fri sitting | Lead, then founder | — |
| Adobe proofs | ADOBE-2a, ADOBE-2 | from Thu, one edition per PR | evidence lane on the Mac | the Mac |

## 5. The demo rows, named (for the Lead's "Demo cut" focus lines)

These are the 18 demo-critical rows still open on 64fe77c214 (post-110 plan §1.1; PL-16 is no longer open). Write them as CR id = row:
* CR-001 = R1.1
* CR-005 = R1.5 (PF-4bs3b)
* CR-345 = PL-16b
* CR-346 = PL-1
* CR-347 = PL-2
* CR-812 = IR-2
* CR-822 = IR-2b
* CR-823 = IR-2c
* CR-824 = IR-2d
* CR-826 = IR-12
* CR-828 = IR-14
* CR-814 = IR-4
* CR-817 = IR-7
* CR-830 = PL-6
* CR-836 = DEMO-DATE
* CR-837 = DEMO-SCRIPT
* CR-838 = DEMO-REHEARSAL
* CR-839 = DEMO-RECORD

**Dates**
* Script: Fri 11 Dec.
* Rehearsal: Sat 12 Dec.
* A demo row still open at Sat 12 Dec 20:00 IST is cut from the script, or the day moves to Mon 14 Dec (DEMO-DATE).

**Also startable today under the focus list.** These rows are not demo-critical but are Must or W1 and are needed for visible progress:
* B174;
* N-LIFT;
* R1.52-F3b;
* ADOBE-2a (Mac);
* AI-STRATEGY, after its records merge.

B174 and N-LIFT need a focus line, so the Lead adds them under R1.80 / "Demo cut".

## 6. Staging proof for every capability that touches an outside system

The evidence: on 10 Dec, R1.1/R1.5 looked done locally. On staging the first-owner invitation came 30–40 min late, and its set-password link reached a page that handles only `{token}`. The root cause was confirmed on main by Lead 93 (05:56 IST).

**Rule:** a row that touches any of the following counts only after a qa walk on staging, with the exit code quoted:
* mail;
* Cognito sign-in and passkeys;
* Stripe;
* BoldSign;
* Zoom or calendars;
* S3 uploads and scanning;
* the client link.

Staging deploys go out at 12:00 and 20:00 IST each day.

| Family | Rows (examples) | Staging walk |
|---|---|---|
| Sign-up, first owner, sign-in, two-step, passkeys | R1.1, R1.5, R1.19, R1.20, R1.90 | invite → mail → set password → two-step → passkey |
| Payments and subscription | R1.57, R1.61, R1.91 | Stripe test mode (`walks-stripe.yml`) |
| E-signature | R1.54 | BoldSign sandbox |
| Client link and uploads | R1.62, R1.66, PF-4pcog | an invited client signs up and reads only their own case |
| Bookings and calendars | R1.43, R1.112 | Google now; Microsoft and Zoom when approved |

## 7. Resources and the limits that bind

| Resource | Measured | Needed at the peak | Binds? | How it is met |
|---|---|---|---|---|
| Branches in flight | avg 14.7 | 40 (Fri–Wed) | yes | est. 12–15 cloud builder sessions, each with a queue of rows |
| Shaping | the Lead alone; 6 Ready rows at 04:35 | 199 Must + Should rows shaped: **100 by Fri 08:00**, all by Sat 18:00 | **first** | 6 shaping sessions today; the hold does not stop shaping |
| Proving (qa Works) | 4.7/day average, 11/day peak, +1 today | about 293 rows proven in about 7 days (est. 40/day, grouped by capability) | **second** | 5–7 qa sessions; WIP ≤ 2 per qa session; R1 capability walks group the rows |
| Merge queue | peak 14/hour, 127/day; 20% failed batches | ~80 app-code + ~40 records a day | yes, at 40 in flight | records batched hourly (C2); protected packs run in the lane before the PR (C3) |
| GitHub API (shared user token, 5,000/h) | **55 left at 06:1x IST** (Lead 93) | each Mac session and watcher uses it; per-session use is not measured | **yes, hard cap** | Mac sessions ≤ 5; no polling loops (lanes use git, not the API, to wait); the Lead measures calls per hour per session from the rate-limit header in wave 1's first hour and caps Mac sessions at 70% of the budget. Whether cloud lanes use their own App token is not measured here: the Lead confirms it in wave 1 |
| Session starts | 10 starts per message; 5 running Mac sessions; starts only on the founder's typed turns | 6 waves | yes | **one typed turn starts a whole wave**; the desk starts the cloud lanes in claude.ai in that turn, and each lane's queue lasts at least 5 h |
| Leads | 1 current + 2 standby | 2 active + 1 standby | — | Lead A: demo, production, R1, PL, Pathway Configurator, investor, **and the queue**. Lead B: additional requirements, ADOPT, clean-up |
| CI (Enterprise, 180 jobs) | 685 job-min a batch (3 Dec) | est. 19 jobs running on average | no | re-measure in the first 24 h |
| Plan and tokens | not measured here | about 2.7× last week's branches in flight | unknown | the desk reads usage at each typed turn; a shortfall goes to the founder at once |
| Mac | 1 | Adobe proofs, CMP-DATA, DRIVE-SYNC | for those rows | evidence lane on the Mac |

## 8. Day by day: typed turns, waves and the Works the founder sees

The founder is away for 4–5 h at a time. Each typed turn is one message from the desk, ready to approve: "Start wave N: these lanes, these queues, this cap". The times below are est. and follow his last pattern.

| Typed turn (IST) | Wave started | Founder (min) | Checkpoint he sees (Works) |
|---|---|---:|---|
| **T1 Thu 10, ~11:00** | approve this plan + C1–C8 (30). Start: 6 shapers; builders on every Ready row (69 Ready or In flight) and the first row of each chain; 3 qa sessions; Lead B | 30 | **20:00: 110/110** (PF-4bs3b, PF-8pu, staging deploy); first W1 rows Works |
| **T2 Thu 10, ~16:00** | second builder batch on the first 40 shaped rows (demo, production, ADOPT shell); 2 staging qa sessions | 10 | 22:00: demo seed and front door on staging |
| **T3 Fri 11, ~08:00** | full builder count (40 branches in flight); qa to 5 | 10 | 08:00: 100 rows shaped (or the slip rule) |
| **T4 Fri 11, ~13:00** | **production sitting** (PROD-1 to PROD-10); Google and Microsoft submissions; Zoom submission | 90 | 18:00: demo story end to end on staging; production first create (PF-PRD1) |
| **T5 Sat 12, ~09:00** | record lane; qa to 7; shapers down to 3 | 10 | **18:00: rehearsal** on the golden copy, timed; 20:00: demo cut line |
| **T6 Sun 13, ~10:00** | — (the queue protects the golden copy 10:00–16:00) | 120 | **video recorded**; 9 golden journeys recorded |
| Mon 14 (rides T6's queues) | clean-up stage A (records only, the queue keeps running); PROD-11 first production deploy and smoke; 11:00 re-forecast with §10's commands | 45 | **18:00: Must Works** (all but the LMIA chain); production up |
| Tue 15 | same queues | 10 | 18:00: ADOPT shell + LMIA core Works |
| Wed 16 | builders taper to 25 | 10 | **LMIA chain Works: all Must done** |
| Thu 17 | builders on qa findings | 10 | **Must + Should built** |
| Fri 18 | staging walks of every §6 family | 10 | **18:00: Must + Should proven.** Team-code comparison report (CMP-DATA Mon–Wed, CMP-REPORT Thu–Fri). Pen test can start |

**Founder total: about 6 h over 9 days**, nearly all of it Thu–Sun.

**Slip rules.** These are written in advance, so the plan itself never changes, only the dates. Each case moves its dates by the stated amount, and the Lead reports the new date at the next typed turn:
* fewer than 60 rows shaped by Fri 08:00 → W3 starts Sat and Should moves +1 day;
* failed batches above 20% for 4 h → cap at 30 branches in flight until the cause is fixed;
* the API budget below 500 calls → stop Mac watchers first, then Mac lanes;
* a token or plan shortfall → founder at once;
* a demo row still open at Sat 20:00 → cut from the script, or the demo moves to Mon 14 Dec.

## 9. What we change to make it hold, each with its risk

| # | Change | Gain | Risk | Kept safe by |
|---|---|---|---|---|
| C1 | **Everything runs in parallel now** (the founder's 06:0x line): the builder hold (P-968) applies only to the files touched by the R1.1/R1.5 fixes | about 0.4 day of lanes today; on 8–9 Dec the hold cost about 60% of throughput | a new PR breaks a 110 fix in the queue | 110 PRs get queue priority; touch lists checked at shaping |
| C2 | **Records merges batched hourly**: one records PR per Lead per hour (today 2.1 per app-code merge) | the queue's records share falls by about two-thirds (est.) | state waits in a branch for up to 1 h | always pushed (P-557); only the merge waits |
| C3 | **The lane runs the protected regression packs before its PR** | failed batches move from 20% toward 10% (2 of the last 3 failures were this) | est. 10–20 min more per PR | a lane rule; no gate-file change |
| C4 | **The breaker agent only on auth, money, data-wall and migration rows**; the reviewer stays on every row | est. 30–60 min less on about 100 S/M rows | a missed edge case on a plain screen | qa walks; the reviewer is unchanged |
| C5 | **Up to 3 S rows of one area in one PR** | fewer queue slots for the 31 fix rows | a bigger revert | S rows only, same lane, separate commits |
| C6 | **Six parallel shaping sessions**; the Lead approves batches | removes the first bottleneck | rows of uneven quality | the register's Done-when, and the Lead's hourly batch read |
| C7 | **One typed turn starts a whole wave** with a written cap | lanes run through his 4–5 h absences | runaway spend | the cap (sessions, rows, hours) is written in his message; the desk stops at it |
| C8 | **No gate-file change before Fri 18** (U2 golden journeys on merge batches moves to the week after) | no founder merge in the critical path | regressions caught later | the nightly re-walk (U3) and C3 |

**Not changed, on purpose:**
* `ci`, `pr-rules`, `pr-suites` and Claude Approvals;
* the founder merges gate files;
* qa Works is the only "done";
* staging proof (§6);
* immigration values come only from official sources;
* no AI workers in the launch build (P-989).

Each of these has caught a real defect.

## 10. Commands (re-run, each exits 0)

**Before running**
* Needs main's history back to 1 Dec.
* Needs register commit 64fe77c214: `git fetch origin refs/pull/6236/head`.
* Run from the repository root, with `D=ai-workers/problem-1-pathway-setup-and-form-filling/product/design`.
* In zsh, write `"${R}:path"`, not `$R:path`.

**M1: throughput, lanes and qa Works** (the cut list's script, unchanged):
```
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-03 --to 2026-12-10
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-06 --to 2026-12-08
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-08 --to 2026-12-10
```
**M2: build time per PR, merges per hour, reverts:**
```
python3 -I $D/compressed-plan-2026-12-10/measure-flow.py 2026-12-03 2026-12-10
```
**S1: MoSCoW, size, stage and wave for every open row.** It writes the side CSV. `--list` prints each row.
```
python3 -I $D/compressed-plan-2026-12-10/moscow.py --register 64fe77c214 --csv $D/compressed-plan-2026-12-10/moscow.csv
```

**Derived figures (arithmetic on the outputs above)**
* **Must outside the chain:** 117.4 − 34.4 = 83 lane-days. From Thu 11:00 to Sun 18:00 is 3.3 days, so 83 / 3.3 = 25 branches in flight.
* **Must + Should by Mon 14 24:00:** 266 / 3.5 days = 76; with rework, 316 / 3.5 = 90.
* **Ramp of branches in flight:**
  * Thu 11:00–24:00: about 18;
  * Fri: about 30;
  * Sat to Thu 17: 40.
  * Cumulative capacity is about 10 lane-days by Thu night, about 160 by Mon night and about 280 by Thu 17 night. So Must + Should (266) is built about Thu 17 Dec.
* **Chains:** 7 × 9.6 h = 67 h; 7 × 19.1 h = 134 h.
* **Rework:** 39 / 204 = 19%.
* **Records ratio:** (638 − 204) / 204 = 2.1.

**Other figures, from files on main**
* rolling-flow-plan v2: failed batches, Ready stock, 110 ETA.
* post-110 plan §1.1: the demo rows.
* production-inputs checklist: PROD-0 to PROD-11.
* ag7109 build rows: 10 lane-days.
* ag17-cp9 rows: 26 lane-days.
* lab-cleanup checklist: 685 job-min a batch.
* Lead 93's message (06:1x IST): merges per day, Works today, the API budget, the session caps, the focus list.
