# Compressed plan: all remaining Release 1 work by Sun 13 / Mon 14 Dec, measured

Founder, typed 10 Dec ~05:5x IST via Founder desk 22. He strongly disagrees with the post-110 plan's W2–W4 to 28 Feb. His words: "Finish 110 by 7. Then W2–W4 finished this weekend in 3–4 days … come up with the best plan in order, how we achieve it, what resources are required, no force-fitting … think end to end."

Written by a records session for the current Lead (owner from here) and Founder desk 22. **Plan only: no row, rule or file is changed by this PR.**

**Inputs**
* Measured on `origin/main` **61c19eec52** (read 06:0x IST 10 Dec).
* Completion register on PR #6216 head **6447a254db**.
* Cut list `design/cutlist-forecast-2026-12-10/rows.csv` (on main).

Every number has its command in §8. Estimates say "est.". Anything not measured says so.

Scope, following P-989: the register's **open Essential rows, with the 12 AI-workers rows left out = 234 rows**. That covers:
* production-ready and production deploy;
* the production look;
* the demo;
* the clean-up rows;
* the missed-requirement rows (DRIVE-SYNC, BUILD-ORDERS).

The register's 307 open rows marked non-essential are not in this plan. Of those, 113 are stale, 99 have no golden journey and 66 are pipeline support. The founder's E1 split decides them.

---

## One page

**The answer, candidly**

1. **Sun 13 Dec demo video: yes. The founder's "easy" is right here.** The 19 demo-critical rows are 15.5 lane-days. Most of them are built and only need finishing or proof. About 8–10 lanes finish them by Sat 12 Dec 18:00, leaving time for the rehearsal.
2. **"Production-ready and the initial stuff" by Mon 14 Dec: yes, if the founder holds the production sitting on Fri 11 Dec.** This covers:
   * production stood up, with the first deploy and smoke;
   * every Release 1 fix row;
   * the production look;
   * the Pathway Configurator rows;
   * the investor rows;
   * clean-up stage A.

   That is about 95 lane-days, or about 25 lanes for 4 days. We have run 15 on average and never run 25. It is a stretch, but nothing in it is serial.
3. **All 234 Essential rows by Mon 14 Dec: the measurement does not support it.** Three independent limits each say the same thing:
   * **Work:** 245 lane-days (size model). With the measured 19% fix rework it is 291. Finishing by Mon 14 Dec 24:00 needs **59–70 lanes at once**. Our measured average is **14.7** (3–10 Dec).
   * **Merge queue:** that much work is about **485 app-code PRs**. Over 4.2 days that is 116 a day. At today's ratio of 2.1 records merges per app-code merge, the queue would carry about 360 merges a day. That is **2.8× the busiest two days ever measured** (127 a day, 6–7 Dec).
   * **Chains that more lanes cannot shorten:** the LMIA chain (CS-98 core → AG-17) is 7 rows in a row; the form-edit chain (AG7109 E1 → ER → E2 → E3 → E4 → AD) is 6. Each row takes the measured 9.6 h median, or 19.1 h at p75, from first commit to merge. So the LMIA chain alone needs **2.8 days at the median and 5.6 days at p75**.
4. **The best honest date for all 234:**
   * **all built by Wed 16 Dec;**
   * **all proven on staging by Thu 17 Dec 18:00 IST;**
   * this needs **40 builder lanes and 13 qa lanes** from Fri 11 Dec, with the removals in §7.

   That is 2–3 days beyond Mon 14 Dec, close to the founder's own "+1–2 days" for missed requirements. Three things still run on outside clocks after it, each with its own dated track and none blocking the build (§4):
   * Google and Microsoft app verification;
   * the pen test;
   * counsel.

**Where measurement disagrees with "easy"**
* **160 of the 234 rows (193 lane-days, 79%) are new builds, not proofs.** 174 rows are not shaped yet (§2).
* **"Works" locally is not Works on staging.** Today's staging proof found the first-password (set-password) screen missing behind a local Works. The callback page handles only `{token}` (Lead 93, 05:56 IST: PF-4bs3b shaped).
* **Mitigation, in this plan:** every capability that touches an outside system is proven on staging before it counts (§5).

**What the founder does (about 5.5 h over five days)**

| When | Step | Time |
|---|---|---:|
| Thu | approve this plan and the removals | 30 min |
| Fri | production sitting, items 0–10; Google and Microsoft submissions | 90 min |
| Sat | watch the rehearsal | 45 min |
| Sun | record the video | 120 min |
| Mon | approve the production deploy; merge gate files | 45 min |

**Top 3 risks**
1. **Shaping is the first bottleneck.** 174 rows are unshaped, and only 6 rows were Ready at 04:35 IST. Mitigation: six shaping sessions run today, during the builder hold.
2. **The merge queue.** 20% of batches fail (bar 10%), and the records volume is large. Mitigation:
   * records batched hourly;
   * a protected-pack pre-check in each lane before its PR (the lane runs the pack locally, so no gate file changes);
   * one Lead owns the queue.
3. **Local Works hiding staging gaps.** Mitigation: staging proof for every outside-system capability, and two qa lanes on staging only.

---

## 1. Throughput, measured (P-500): last 7 days, 3 Dec 00:00 – 10 Dec 00:00 IST

Commands M1 and M2 are in §8. App code means the merge changed `prototype/studio/{api/src,web/src,engine,prisma,contracts,samples,packages}`, the same paths as `tools/app-code-prs.sh`.

| Measure | 3–10 Dec (7 days) | Peak 6–7 Dec (2 days) | Hold 8–9 Dec (P-968) |
|---|---:|---:|---:|
| Merged PRs (all) | 638 (91/day) | 254 (127/day) | 132 (66/day) |
| App-code PRs merged | 204 (29.1/day) | 87 (43.5/day) | 35 (17.5/day) |
| App-code PRs by day | 30, 22, 30, 46, 41, 16, 19 | 46, 41 | 16, 19 |
| Average in-flight builder lanes (Little's law) | **14.7** | 11.6 | 11.0 |
| App-code PRs per lane-day | 1.98 | 3.75 | 1.59 |
| qa Works on R1 rows | 74 → 107 of 110: +33 (**4.7/day**) | 84 → 106: +22 (**11/day**) | — |
| Lane-days per Works | 3.12 | 1.05 | — |
| App-code PR build time, first commit → merge | **median 9.6 h**; p25 4.2 h; p75 19.1 h; p90 29.3 h (n=204) | | |
| Merges per clock hour | peak **14** (all), **7** (app code); mean 4.5 over 142 active hours | | |
| Rework | 39 of 204 app-code PRs are defect or qa fixes (**19%**); 2 revert merges of 638 | | |
| Failed merge batches | 3 of 15 in 6 h (**20%**, bar 10%; rolling-flow-plan v2) | | |
| Records merges per app-code merge | (638 − 204) / 204 = **2.1** | | |

**What it says**
* **Proof is cheap; building is not.** On 6–7 Dec the lanes were finishing capabilities that were already built. They reached Works at 1.05 lane-days each, 11 a day. Over the full week, with new builds mixed in, a Works cost 3.12 lane-days and came at 4.7 a day. **The founder's "easy to prove" is right for built work. It is not right for the 160 new-build rows.**
* **The builder hold cost about 60% of throughput** (46/41 down to 16/19 app-code PRs a day). The hold kept the 110 safe, but it is a real cost. §7 R1 shortens it.
* **The queue is not yet the limit at 15 lanes.** The measured peak is 14 merges an hour, against a mean of 4.5. At 40+ lanes it becomes the limit, mostly because of records merges (2.1 per app-code merge).

## 2. Size of what is left: 234 rows, 245 lane-days

Command S1 is in §8. The unit is the cut list's lane-day: one in-flight branch-day, first commit to merge (S = 0.5, M = 1.5, L = 3).

Where the sizes come from:

| Source | Rows |
|---|---:|
| The cut list's own size | 80 |
| A spike or shaping page (AG7109 build rows: 10 lane-days; AG17/CP9 rows: 26) | 28 |
| Founder steps, at 0 lane-days | 15 |
| **est., by the nearest measured analogue** (the table in `size-rows.py`) | 111 |

The est. analogues:
* a defect or proof row is S, like the QA-n fixes of last week;
* a new screen or route is M;
* a new module or a multi-screen kit is L;
* the LMIA casework core (R1.98-later, 9 CS-98 rows) is 13.5. No spike has sized it.

| Track | Rows | Lane-days | Not shaped | Founder steps | Nature |
|---|---:|---:|---:|---:|---|
| Additional requirements (cut list Keep, AG-17/CP-9, AG-7-109, missed requirements) | 110 | 106.9 | 81 | 0 | new build; two serial chains |
| Best of the team: adopt from the partner build (ADOPT) | 29 | 43.0 | 29 | 0 | new screens; shared shell, so they collide in the same files |
| Release 1 capability (fixes + the "-later" parts of P-916) | 30 | 42.0 | 25 | 1 | 17 small fixes; 9 new parts; 3 on outside clocks |
| Production look (PL) | 15 | 20.5 | 13 | 0 | mostly new |
| Investor demo and team-code comparison | 21 | 15.0 | 16 | 1 | mostly built or Lead work |
| Production deploy and outside accounts | 23 | 9.0 | 6 | 13 | founder steps and outside clocks |
| Pathway Configurator studio | 6 | 8.5 | 4 | 0 | Adobe proofs (Mac) and one new rule |
| **All in scope** | **234** | **244.9** | **174** | **15** | |

**By kind**

| Kind | Rows | Lane-days |
|---|---:|---:|
| **Already built, needs a fix or proof** | 32 | 21.5 |
| Lead or records work | 16 | 11.0 |
| Waits on an outside clock as well | 11 | 19.0 |
| Founder steps | 15 | 0 |
| **Truly new build** | 160 | 193.4 |

* **Demo-critical** (post-110 plan §1.1): **19 rows, 15.5 lane-days.**
* **With the measured 19% rework: about 291 lane-days.**
* **Upper bound (not used to plan):** if each new row costs what a whole capability cost to reach Works last week (3.12 lane-days), the total would be about 500.

**The two serial chains** (they set the earliest finish, whatever the lane count):

| Chain | Rows in a row | At median 9.6 h | At p75 19.1 h | Also waits on |
|---|---:|---:|---:|---|
| LMIA: CS-98r → CS-98a–e (parallel) → s1/s2 → AG17-1 → AG17-2a → AG17-2b → AG17-4 | 7 | 2.8 days | 5.6 days | nothing outside |
| Form edit: AG7109-E1 → ER → E2 → E3 → E4 → AD | 6 | 2.4 days | 4.8 days | the Mac Adobe line on #5902; the O-1 ruling (barcode host identity) |

Starting Thu 10 Dec 20:00, the LMIA chain ends **Sun 13 Dec ~15:00 at the median, or Wed 16 Dec ~10:00 at p75**. Plan on p75. Last week's median was set by proof rows, and these rows are new.

## 3. Critical path

**Thu 10 Dec**
* 110/110 (ETA ~20:00 IST; best ~15:00; Lead 93). The founder's "by 7 AM" was not met. The cause: the set-password web screen (PF-4bs3b) was missing on staging, found by the staging proof.
* Shape 100 rows (parallel shaping sessions, during the hold).

**Fri 11 Dec – Sun 13 Dec**
* Demo rows (19) → rehearsal Sat 12 Dec 18:00 → **video Sun 13 Dec**.
* Production sitting Fri → PF-PRD1 merge → first production deploy Mon 14 Dec.
* LMIA chain and form-edit chain start Thu 20:00. **They are the critical path.**
* ADOPT shell rows (ADOPT-05 nav shell, -13 settings hub, -28 step frame) go first. The other 26 ADOPT rows build on them.

**Mon 14 Dec**
* Production-ready checkpoint.
* Clean-up stage A, after the video.

**Wed 16 Dec**
* All built. The chains end about here at p75.

**Thu 17 Dec 18:00**
* All proven on staging (qa Works).

**What effort cannot compress** gets a dated parallel track, not a block. Each of these items is built behind its switch, so the product is complete and the switch turns on when the outside party answers:

| Outside clock | Row | Start (IST) | Who | Clock |
|---|---|---|---|---|
| Google (CASA) and Microsoft app verification | CR-735, P-959 (prep merged #5914, #5913) | **submit Fri 11 Dec** | founder | the vendor's; not measured here; record the case numbers |
| Zoom app approval | CR-186 R1.112-later | submit Fri 11 Dec | founder | Zoom's; the host's own link works today (R1.112) |
| Microsoft calendar | CR-190 R1.43-later | with Microsoft verification | founder | Microsoft's |
| WhatsApp (Meta verification) | CR-195 R1.52-later | **conflict: P-960 put WhatsApp Later; the register marks the row essential.** AGENTS rule 2 sends this to the founder | founder | Meta's |
| Pen test | GTM-2 (W4 in the post-110 plan) | book Mon 14 Dec; run on staging after Thu 17 Dec | founder | the vendor's |
| Counsel | every "Unconfirmed: no counsel" line | — (no counsel booked, P-541) | founder | — |
| Live payment keys, BoldSign, Zoom production keys, secret-box key | PROD-6–9 | Fri 11 Dec sitting | founder types them | minutes |
| DNS: Cloudflare NS to Route 53 | PROD-3 | Fri 11 Dec sitting | founder | minutes, up to the record's time to live |
| Production cost yes or no | PROD-0, PROD-1 | figure Thu 18:00; yes Fri | Lead, then founder | — |
| Adobe proofs (Mac) | ADOBE-2a, ADOBE-2 | from Fri, one edition a PR | evidence lane on the Mac | the Mac's availability |
| Mail authentication (DKIM, MAIL FROM, DMARC) | PL-4 | Fri | deploy lane + founder DNS | DNS time to live |

## 4. Resources

| Resource | Measured today | Needed (Wed 16 build / Thu 17 proven) | Binds? | How it is met |
|---|---|---|---|---|
| Builder lanes (cloud) | avg 14.7; never above ~15 | **ramp: Thu 20:00 16 → Fri 30 → Sat–Tue 40 → Wed 25 → Thu 10** (≈ 245 lane-days over Thu night to Wed) | **yes**: 2.7× the measured average | Desk starts them in claude.ai; 10 starts per message (app cap); one start message per wave |
| qa lanes | 1 per Partial (P-880) | **13 at the peak**: 1 per 3 builders; 2 of them on staging only | yes | qa walks run in parallel with builds; Works checkpoint per track |
| Shaping sessions | the Lead alone; 6 Ready at 04:35 | **6 today** (one per track) and 3 Fri–Sat; **100 rows shaped by Fri 08:00**, all 174 by Sat 18:00 | **first bottleneck** | they shape from the register's Done-when; the Lead approves each batch; the builder hold does not stop shaping |
| Leads | 1 current + 2 standby | **2 active** (Lead A: demo, production, R1, PL, Pathway Configurator, investor; Lead B: additional requirements, ADOPT) + 1 standby; **one queue owner** (Lead A) | yes | split by register track; one owner each |
| Merge queue | peak 14/h, 127/day; 20% failed batches | ~80 app-code + ~40 records = **~120/day** for 6 days (≈ the measured peak day) | **yes at 40 lanes** | records batched hourly (R2); protected-pack pre-check in the lane (R3); failed batch → lane at once (P-731) |
| CI (Enterprise, 180 jobs) | 685 job-min a batch (3 Dec baseline) | est. 40 batches/day × 685 = 27,400 job-min/day ≈ 19 jobs running on average | no (19 of 180) | re-measure in the first 24 h |
| Token / plan budget | not measured here | about 2.7× last week's lane count | unknown: **check before Thu 20:00** | desk reads `get_usage` first; a shortfall goes to the founder at once, never a silent drop |
| Founder minutes | — | ~30 / 90 / 45 / 120 / 45 min, Thu–Mon | low | one message a day with every step in order (desk) |
| Mac (evidence lane, Adobe) | 1 Mac | Adobe proofs, CMP-DATA, DRIVE-SYNC | yes for those 4 rows | evidence lane on the Mac from Fri |

## 5. Staging proof for every capability that touches an outside system

The evidence: on 10 Dec, R1.1/R1.5 looked done locally. On staging the first-owner invitation was delayed 30–40 min, and its set-password link opened a page that did not exist. **Rule for this sprint:** a row that touches an outside system counts only after a qa walk on staging, with the exit code quoted. That covers:
* mail (SES);
* Cognito sign-in and passkeys;
* Stripe;
* BoldSign;
* Zoom and calendars;
* S3 uploads and scanning;
* the client link.

Two qa lanes do only this. A staging deploy goes out at least twice a day: 12:00 and 20:00 IST.

| Capability family | R1 rows (examples) | Staging walk |
|---|---|---|
| Sign-up, first owner, sign-in, two-step, passkeys | R1.1, R1.5, R1.19, R1.20, R1.90 | invite → mail → set password → two-step → passkey |
| Payments and subscription | R1.57, R1.61, R1.91 | Stripe test mode on staging (`walks-stripe.yml`) |
| E-signature | R1.54 | BoldSign sandbox |
| Client link and uploads | R1.62, R1.66, PF-4pcog | invited client signs up and reads only their own case |
| Bookings and calendars | R1.43, R1.112 | Google calendar now; Microsoft and Zoom when approved |

## 6. Day by day, Thu 10 → Thu 17 Dec (IST), with Works checkpoints for the founder

| Day | Waves and lanes | Founder sees (checkpoint) |
|---|---|---|
| **Thu 10** | 06:30–20:00: 110 closes (PF-4bs3b, PF-8pu, one staging deploy). **6 shaping sessions** shape 100 rows (demo, production, R1 fixes, LMIA and form-edit chains, ADOPT shell first). Lead A computes PROD-0 by 18:00. **20:00: hold lifts; 16 builders** on the demo rows, the R1 fix rows and the two chains' first rows. | **20:00: Works 110/110**; this plan approved; the lane start message |
| **Fri 11** | 30 builders, 8 qa (2 staging). Wave A: demo seed IR-2/2b/2c/2d, front door IR-12, coverage IR-14, PL-1 (case page < 2 s), PL-2 golden reset, PL-16/16b. Wave B: DD-3 production image, PF-PRD1, PF-4pcog, ADOPT shell rows. Chains: CS-98r → a–e; AG7109-E1. | **18:00:** the demo story on staging end to end (sign-in → case → client link); production sitting done |
| **Sat 12** | 40 builders, 13 qa. Wave A closes: DEMO-SCRIPT, IR-4, IR-7, PL-6 prep. Wave B: PL rows, Pathway Configurator rows, R1 later parts. Wave C starts: cut-list Keep rows by module, ADOPT rows on the shell. | **18:00: rehearsal** on the golden copy, timed (DEMO-REHEARSAL) |
| **Sun 13** | 40 builders; the queue protects the golden copy (no merge to the demo copy 10:00–16:00). | **Video recorded** (DEMO-RECORD, founder) |
| **Mon 14** | 40 builders. Clean-up stage A after 12:00 (records only, so the queue keeps running). First production deploy and smoke (PROD-11). 11:00 re-forecast (P-958) with this sheet's commands. | **18:00: production-ready checkpoint.** Production up; every R1 fix, PL, Pathway Configurator and investor row Works; demo set 0 open |
| **Tue 15** | 40 builders. LMIA chain at AG-17; form-edit chain at E4/AD; ADOPT rows; CP-9. | 18:00: LMIA core and the ADOPT shell Works |
| **Wed 16** | 25 builders (tails); qa at peak. | **24:00: all 234 built** |
| **Thu 17** | 10 builders on qa findings; staging walks of every family in §5. | **18:00: all Essential proven on staging.** Pen test can be booked against this build |

**Stop or slip rules (no force-fitting)**
* By Fri 08:00 fewer than 60 rows are shaped → Wave C starts Sat. All built moves to Thu 17, and proven to Fri 18.
* Failed batches stay above 20% for 4 h → cap builders at 30 until the cause is fixed.
* Token shortfall → founder at once.

## 7. What we would remove or change to make it hold, each with its risk

| # | Change | Gain (measured or est.) | Risk | Kept safe by |
|---|---|---|---|---|
| R1 | **Lift the builder hold (P-968) now for rows that do not touch R1.1/R1.5 files**, instead of at 110 | up to ~0.6 day of lanes (est.); the hold cost ~60% of throughput on 8–9 Dec | a new PR breaks the 110 fix in the queue | 110 PRs get queue priority; builders only on files outside the R1.1/R1.5 touch lists |
| R2 | **Records merges batched hourly**, one records PR per Lead an hour (today 2.1 per app-code merge) | the queue's records share falls by about two-thirds (est.); the queue fits at 40 lanes | state between batches lives only in the branch for up to an hour | always committed and pushed (P-557); only the merge is batched |
| R3 | **The lane runs the protected regression packs locally before its PR**, not only its own pack | failed batches 20% → toward 10% (2 of the 3 failures were this) | ~10–20 min more per PR (est.) | no gate-file change; a lane rule |
| R4 | **Breaker agent only on rows that touch auth, money, data walls or migrations**; reviewer stays on every row | est. 30–60 min less on ~100 S/M rows | an edge case missed on a plain screen | qa after-merge walks; reviewer unchanged |
| R5 | **Up to 3 S rows of one area in one PR** | fewer PRs and queue slots for the 32 fix rows | a bigger revert | only S rows, same area, same lane; separate commits |
| R6 | **Parallel shaping sessions** (one per track) instead of the Lead alone | the first bottleneck: 174 rows in ~1.5 days | rows uneven in quality | the Lead approves each batch against the register's Done-when |
| R7 | **One founder message starts a whole wave** (the desk starts the listed lanes) instead of a typed turn per start | lanes start at 20:00, not at the next typed turn | runaway spend | a written cap (lanes and days) in the founder's message; the desk stops at it |
| R8 | **No gate-file change before Thu 17** (U2 golden journeys move to Fri 18) | no founder merge in the critical path | regressions caught later | nightly re-walk (U3) and R3 |

**Not removed, on purpose:**
* `ci`, `pr-rules`, `pr-suites`, Claude Approvals;
* the founder's merge of gate files;
* qa Works as the only "done";
* staging proof (§5);
* immigration values only from official sources;
* no AI workers (P-989).

Each of these is where a real defect or risk was caught.

## 8. Commands (re-run, each exits 0)

The commands need main's history back to 1 Dec, and the register commit 6447a254db. Fetch it if it is missing: `git fetch origin refs/pull/6216/head`. Run from the repository root, with `D=ai-workers/problem-1-pathway-setup-and-form-filling/product/design`.

**M1: throughput, lanes, qa Works** (the cut list's script, unchanged):
```
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-03 --to 2026-12-10
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-06 --to 2026-12-08
python3 -I $D/cutlist-forecast-2026-12-10/measure-throughput.py --from 2026-12-08 --to 2026-12-10
```
**M2: build time per PR, merges per hour, reverts:**
```
python3 -I $D/compressed-plan-2026-12-10/measure-flow.py 2026-12-03 2026-12-10
```
**S1: size of every open Essential row, AI workers out** (`--list` prints each row with its size, kind and size source):
```
python3 -I $D/compressed-plan-2026-12-10/size-rows.py --register 6447a254db
```

**Derived figures (arithmetic on the outputs above)**
* Lanes for Mon 14 24:00, from Thu 20:00 (4.17 days): 245 / 4.17 = 59, or 291 / 4.17 = 70.
* App-code PRs: 245 × 1.98 = 485.
* Records ratio: (638 − 204) / 204 = 2.1.
* Rework: 39 / 204 = 19%, so 245 × 1.19 = 291.
* Chains: 7 × 9.6 h = 67 h (2.8 days); 7 × 19.1 h = 134 h (5.6 days).
* At 15 lanes: 245 / 15 = 16.3 days, so about Sat 26 Dec.
* At 40 lanes: 245 / 40 = 6.1 days, so about Wed 16 Dec night.

**Other figures, from files on main**
* rolling-flow-plan v2: failed batches, 6 Ready rows, 110 ETA.
* post-110 plan §1.1: the 19 demo-critical rows.
* production-inputs checklist: PROD-0 to PROD-11.
* ag7109 build rows: 10 lane-days.
* ag17-cp9 rows: 26 lane-days.
* lab-cleanup checklist: 685 job-min a batch.
* Lead 93's notes: the PF-4bs3b root cause.
