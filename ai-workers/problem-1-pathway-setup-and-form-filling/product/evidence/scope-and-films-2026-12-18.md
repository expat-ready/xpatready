# Scope in four boxes, and dated films (SCOPE-AND-FILMS, 18 Dec 2026)

Lane SCOPE-AND-FILMS, started by the Founder desk on the tech lead's (Lead 13) brief. Evidence only: read-only, US$0, no app code, no settings, no dispatch.
The founder's ask (18 Dec, via Desk 5): no "fantasy of perfection"; reach the market scoped and best in class; AI workers on top.

**Read against:** main `5aea3d876a` (18 Dec 06:12 IST). The register is `design/completion-register.csv` (1,334 rows, built by its `run.sh` on `00f07e28a8` at 15:51 IST 17 Dec). Open PRs, merges, nightly runs and their jobs were read through the GitHub API at 06:30-06:50 IST 18 Dec. Times are IST.

**Proven counts used (the brief's, P-1009; nothing counts on merge alone):** Release 1 Works **109/110** (R1.98 Partial, row R1.98-REOPEN) · golden journeys **13/15** (GJ7 and GJ10 left: `qa/golden-journeys-2026-12-15.md`) · UI proven **27/28** (PL-11b left: `qa/ui-proven-2026-12-17-pl22c.md`) · SEC **3/5** (SEC-3 load test, SEC-5 brief left) · BUGS **220 open, 7 Major** (`qa/BUGS.md`: QA-1059, QA-1072, QA-1340, QA-1341, QA-1342, QA-1343, QA-1363; the last five are film-path).
One mismatch, said plainly: `qa/CAPABILITIES.md` on main still marks R1.98 "Works" (10 Dec). The 109/110 is the brief's count after the R1.98-REOPEN ruling; CAPABILITIES has not caught up.

**Requirements freshness.** The register's baseline is the 8 Dec snapshot, whose newest module files carry **19 Nov** content. The team issued new requirement versions on Drive on 15-16 Dec (SNAPSHOT-1218). That diff is not in this repository yet (no file names SNAPSHOT-1218 on main). Every row below that cites a team requirement id (AG-, SA-, CP-, FO- ids) is marked **⟳**: the diff may move it between boxes. Rows built from our own decisions or qa findings do not move with it.

---

## 1. The four boxes, counted

Rule used. It is mechanical, so anyone can rerun it on the CSV:
* **(d) AI workers:** the "AI worker" tag in the Essential column, plus the AI workers track.
* **(c) LATER:** Essential starts with "no", or says "decide". This is the register's 253 "not essential".
* **(b) Should/Could:** the rest of the Essential set that is a "-later" part, an ADOPT row, or a Release 1 follow-up row. Such a row is not shaped, has no golden journey and does not belong to the production, look or demo tracks.
* **(a) CORE (Must):** the rest of the Essential set. That is:
  * every row already In flight, Ready or waiting on a Founder step;
  * every row that serves a golden journey, founder scope (P-954/P-955/P-956), the Charter or privacy;
  * every production-deploy, production-look and investor-demo row.
* The build pipeline's "support" rows are counted apart. They are not product scope.

| Box | Live rows | Done | **Open** | of which Ready / In flight / Founder step / Not shaped | Sized lane-days (cut list, rows it sizes) | ⟳ may move with SNAPSHOT-1218 |
|---|---|---|---|---|---|---|
| **(a) CORE for launch (Must)** | 621 | 394 | **227** | 83 / 25 / 15 / 104 | 77 (84 rows) | 79 |
| **(b) Should/Could (parallel or after launch)** | 271 | 1 | **270** | 6 / 0 / 0 / 264 | 45.5 (53 rows) | 0 |
| **(c) LATER log (spare bandwidth only)** | 254 | 2 | **252** | 0 / 0 / 0 / 252 | 91 (93 rows) | 96 |
| **(d) AI workers on top of the core** | 29 | 2 | **27** | 6 / 0 / 3 / 18 | 0.5 (1 row) | 1 |
| Support (build pipeline, not scope) | 85 | 28 | 57 | 24 / 7 / 7 / 19 | not sized | 0 |
| Dropped (each with its reason) | 74 | | | | | |
| **All** | **1,334** | **427** | **833** | | | |

Two notes on these counts:
* The Done counts here are the register's (Done = evidence named), not the proven counts. The proven counts above are what the founder hears.
* Box (b) holds 232 rows that sit in the register's Essential set today. They are Release 1 follow-ups that no journey, film or launch gate needs. **Moving them from "Essential" to "Should/Could" is the scoping step this page proposes.** It shrinks the launch list from 506 open rows to 227, and nothing is deleted.

**What "CORE remaining" means in proven terms.** The core is done when:
* Release 1 Works is 110/110;
* golden journeys are 15/15;
* UI proven is 28/28;
* SEC is 5/5;
* there are 0 open Blocker or Major bugs;
* production is deployed (PROD-0 to PROD-11);
* Film 1 is recorded.

Today 5 of those 7 have a named gap of one to seven items each (below). Production and Film 1 are the two long ones.

### (a) CORE for launch: top 10 that remain

| # | Item | Gap it closes | State today (18 Dec 06:5x IST) | ⟳ |
|---|---|---|---|---|
| 1 | **R1.98 back to Works** (R1.98-REOPEN; CS-98s1a https://github.com/expat-ready/xpatready/pull/7659; QA-1072 Major "the LMIA path stops after the employer case opens") | R1 110/110, GJ7, 1 Major | #7659 open; the CS-98 LMIA rows are not shaped further | ⟳ (AG-7 / CP-1 LMIA ids) |
| 2 | **GJ10 proven** (qa GJ10 check https://github.com/expat-ready/xpatready/pull/7665) | GJ 14/15 | qa PR open since 00:53 IST | |
| 3 | **GJ7 Employer and LMIA proven** | GJ 15/15 | waits on item 1 | ⟳ |
| 4 | **Five film-path Majors closed and retested:** QA-1340, QA-1341 (STRAY-SIGNIN-GATE / STAGING-NO-PICKER https://github.com/expat-ready/xpatready/pull/7638), QA-1342 (https://github.com/expat-ready/xpatready/pull/7630, draft), QA-1343 (https://github.com/expat-ready/xpatready/pull/7627, draft), QA-1363 (#7473 merged; its retest is owed) | 0 Majors; Film 1 lines 1, 3, 10 | 3 PRs open, 2 of them drafts; 1 retest owed | |
| 5 | **QA-1059: a passkey sign-in recorded on the real Cognito pool** (R1.5) | 0 Majors | not started | |
| 6 | **SEC-3 load test** (DD-5, CR-714, Ready) **then the SEC-5 brief** | SEC 5/5 | Ready, no PR | |
| 7 | **PL-11b** | UI 28/28 | unblocked: PL-22c is proven (17 Dec) | |
| 8 | **Production go-live, PROD-0 to PROD-11** (CR-721 to CR-732): 10 founder steps (cost yes/no, PF-PRD1 merge, Cloudflare NS, prod environment reviewer, alarm address, Stripe/BoldSign/Zoom live keys, secret-box key, first-firm method); also DD-3 compiled image (#6527 open) and the Google CASA / Microsoft verification (P-959, outside clocks) | launch | 13 founder steps open in the deploy track; nothing deployed to production | |
| 9 | **Real sign-up works on staging** (PF-5cog; SIGNUP-NO-EMAIL https://github.com/expat-ready/xpatready/pull/7667: the staging sign-up sent no email) | R1.1 for real firms; Film 1 lines 15, 27, 19 | diagnosis PR open since 06:24 IST | |
| 10 | **The golden-journey cut-list rows still to build** (111 open in the "Additional requirements" track tagged to a journey or founder scope, e.g. AG7-IMPORTCASE GJ3, AG7-CLIENTADD GJ3/5, AG7-QUESTBACK GJ5, AG9-REUSE GJ5, AG1-RECOVER GJ3/9, AG1-LICENCE GJ5/9, AG1-LEAVER GJ9; also the AG-7-109 build rows, Ready) | GJ stays whole after the SNAPSHOT diff; the RC freeze on 15 Jan 2027 | 77 sized lane-days; most not shaped | ⟳ all |

Also core, outside the 10: one green nightly. The nightly on main failed at 05:11 IST today (run https://github.com/expat-ready/xpatready/actions/runs/50185395768): suites 7, 21 and 24, and walks batches 1, 2 and 4. That is 4 of the last 5 nightlies red; the last green one was dispatched 16 Dec 19:25 IST. Without a green nightly no proven count moves, and Film 1 line 6 cannot turn.

### (b) Should/Could: top 10 (build in parallel with the core when a lane is free, or after launch)

| # | Item (register id) | Why not Must |
|---|---|---|
| 1 | ADOPT-02 / 02C: one signed-in client portal for every client task (CR-867, CR-934) | The portal parts are Works; this is the partner build's better layout. Note: the register tags it "Charter: client portal in R1", so **the founder confirms** |
| 2 | ADOPT-06 list kit: filter chips, one pagination, filters in the address (CR-871) | polish across lists; no journey fails without it |
| 3 | ADOPT-07 search results page (CR-872) | no journey needs it |
| 4 | ADOPT-09 / ADOPT-24: Home panels, sales funnel reports (CR-874, CR-889) | reporting after launch |
| 5 | ADOPT-16 WebKit (Safari) smoke on portal and public pages (CR-881) | cheap and worth it; the first Should to pick up |
| 6 | R1.91-later: our own Billing page part 1 (CR-188, Ready) | Stripe's portal serves launch |
| 7 | R1.57-later: "Send pay link" by email (CR-189, Ready) | the pay link already works by copy |
| 8 | R1.112-later: Zoom per booking (CR-186, Ready) | Google Meet is the filmed path (#7562) |
| 9 | R1.43-later: Microsoft calendar adapter (CR-190) | P-621 deferred Microsoft |
| 10 | Data-import follow-ups AG18-DATES, AG18-FILES, AG18-DUP, AG18-MONEY (CR-940 to CR-946) | open cases already import (AG18-CASE, #6661). **AG18-MONEY (opening trust balances) is the one the founder should look at**: a firm moving its trust ledger in on day one may be Must |

### (c) LATER log: top 10 (only with spare bandwidth)

The 252 open rows break down as:
* 108 stale rows (October-November sections with no PR; the Lead confirms or drops each);
* 90 rows with no golden journey;
* 29 moved in only by the P-967 rule;
* 17 follow-ups beyond the journeys;
* 8 single founder calls (French ×2, install, studio polish and others).

The largest sized items are:

| # | Item | Lane-days | ⟳ |
|---|---|---|---|
| 1 | CP1-REVIEW-SIGN, client Review & sign as a new flow (CR-665) | 3.0 | ⟳ |
| 2 | AG10-MAILBOX finished: Microsoft, status lifecycle, leaver's mailbox (CR-513) | 1.5 | ⟳ |
| 3 | AG4-PAIDBOOK, paid consults invoiced after the meeting (CR-474) | 1.5 | ⟳ |
| 4 | AG7-DEFICIENCY (CR-490) | 1.5 | ⟳ |
| 5 | AG7-FIRMSVC, a case kind for the firm's own services (CR-504) | 1.5 | ⟳ |
| 6 | AG9-FILEOPS, several files per document (CR-510) | 1.5 | ⟳ |
| 7 | AG18-DOCS, bulk document import by zip (CR-562) | 1.5 | ⟳ |
| 8 | SA1B-KEYDATES, a permit's expiry feeds a key date (CR-581) | 1.5 | ⟳ |
| 9 | SA1-SCHED-ROLLBACK, scheduled release and rollback (CR-574) | 1.5 | ⟳ |
| 10 | French (two rows, P-960 (5): after launch) | not sized | |

96 of the 252 cite team requirement ids. **This is the box the SNAPSHOT-1218 diff is most likely to change.** A new version can raise a Later row back to Must, for example if the team made Review & sign or mailbox status mandatory.

### (d) AI workers on top of the core: top 10

AI-Q1 and AI-Q5 are answered: the set-up co-pilot comes first.

| # | Item | State |
|---|---|---|
| 1 | **AI-Q3**: the launch model for document reading (C6.5) and form review (C7.5) (CR-847) | **Founder step** |
| 2 | **AI-Q2**: where client data may go to a model; default "Canada only" stands (CR-846) | **Founder step** |
| 3 | **AI-Q4**: who turns live AI on in production, and the monthly cap per firm (CR-848) | **Founder step** |
| 4 | AI-EVAL, a frozen evaluation set run as a release check (CR-853) | Ready |
| 5 | AI-SWITCH, a per-firm switch, off by default (CR-855) | Not shaped |
| 6 | AI-QUEUE, the firm's "Needs you" approval queue (CR-856) | Not shaped |
| 7 | **AIW-SETUP, the set-up co-pilot (first worker)** (CR-903) | Not shaped |
| 8 | AI-POSITION, AI-REG, AI-CAP-DOCS: positioning, register, and the cap said the same in docs and code (US$100 vs US$120) (CR-850, 851, 854) | Ready |
| 9 | AIW-LETTER, the government-mail reader (CR-858) | Not shaped |
| 10 | AI-ENGINE-CORE: the fixed reminders and chases as the engine's first recipes (CR-857) | Ready |

Order: items 1-3 and AI-EVAL sit on the launch path, because C6.5 and C7.5 are Works behind the guardrail and need a frozen model. The workers (5-10) build on top once the core is at its counts. None of this is filmed except scene 12's "Concept: not built" card.

### The founder confirms (the RC scope decision, due Mon 21 Dec)

1. **E1:** accept the Essential split (903 essential / 253 not essential), now with box (b) carved out. That makes the launch list **227 open rows**, with 270 Should/Could and 252 Later. This is one decision and nothing is deleted.
2. **Charter conflict:** ADOPT-02 / 02C (one client portal for every task) is tagged "Charter: client portal in R1" but sits in Should here. Choose Must or Should.
3. **AG18-MONEY:** opening trust and owed balances on import. Choose Must (a firm moves its ledger on day one) or Should.
4. **Production go-live:** PROD-1 (yes or no to the monthly cost) and PROD-10 (how the first real firm is created). These start the 10 other founder steps.
5. **AI-Q2, AI-Q3 and AI-Q4:** data region, launch model and who turns AI on. Each has a recommended default in the register (§7).
6. **The 108 stale rows:** the Lead confirms or drops each one; the founder only says "drop the stale ones unless the Lead names one".
7. **After SNAPSHOT-1218 lands:** the founder rules on any ⟳ row the diff moves into Must (79 core, 96 later and 1 AI row are exposed). Until then this split stands on 19 Nov content.

---

## 2. The films, dated

### Which films exist

* **Film 1**: the 3-minute investor film. It covers the firm's journey from enquiry to filled IRCC forms: `design/demo-script-2026-12.md`, scenes 1-12 plus the live inserts 2.1-2.3, 3.1, 3.2 and 5.1. It is recorded on staging (P-1045), against the 30-line gate FILM-1-READY (P-1041: recorded once, never redone). The narration is AI (P-1038).
* **Film 2**: the corporate and employer view (P-1019, P-1040, FILM-2-FIRM). Its rows are CORP-GOLDEN (a Sample employer with two linked worker cases, in a second firm on a corporate plan) and IR-2e (fictional names, "Must for Film 2"). **Film 2 has no scene script and no gate row today.**
* No other film exists in `design/demo-script-2026-12.md`, BACKLOG or DECISIONS. The six staging tours (DEMO-READY) are walked, not filmed. PL-6's silent fallback capture is a by-product of Film 1's recorder.

### Film 1: where the gate stands now (18 Dec 06:5x IST)

The 22:2x IST audit (`qa/audits/film1-ready-2026-12-17.md`, 6/30) was updated with the merges since then:
* #7604 SIGNIN-LANDING merged at 04:55 IST, so line 30 turns green;
* #7608 CALENDAR-BUSY-FILM merged at 00:11 IST, so the code part of line 25 is in;
* #7614 STAGING-FIRM-BY-HAND step 1 merged at 23:14 IST.

**7 of 30 lines are green: 2, 4, 11, 12, 16, 22, 30.** The other 23 fall into four groups.

| Group | Lines | What turns them | Who |
|---|---|---|---|
| **F: founder steps** (one sitting, about 1-2 h) | 7, 18, 20 (the `scenes` workflow patch); 24 (the `gmail_filing` patch); 15, 27, 19 (a staging sign-up with the email arriving, after #7667); 24, 25, 26, 29 (Google OAuth steps and the connect as Maple & Harbour's Owner); 8 (the voice pick: the FILM1-NARRATION clips are made, https://github.com/expat-ready/xpatready/pull/7666); 21 (look OK on UI-SHELL-POLISH and its questions QG-1, QG-2); the Ready click on user-authored drafts (#7522) | the founder, via the desk |
| **M: merges on the film path** | 1, 3 (#7627, #7630, #7638); 13 (#7522); 14, 28 (#7610, in the queue now); 23 (#7572; OPEN-CASE-REAL only if a case is opened on camera); 15, 27 (#7667); 21 (UI-SHELL-POLISH: #7631, #7634 and about 10 parts not yet built, UI-1 to UI-10) | lanes, then the queue |
| **P: proofs after the merges** | 5 (the sign-in shot re-filmed as Maple & Harbour's Owner); 6 (a green nightly); 9 (the investor-eyes sweep); 10 (the QA-1363 retest); 17 (the staging sweep); 20, 7 (the scenes dry run, then all 12 scenes passing); 24, 28 (the gmail_filing and film_billing dispatches) | qa and the desk |
| **T: the take** | 18, 29 | the founder and the recorder |

### The measured rate, and what it allows

* **The queue.** The median batch takes 57 min, with 2 checks at once, so the ceiling is **about 2.1 merges an hour**. That matches what happened on 17 Dec: **36 product merges between 12:59 IST 17 Dec and 06:12 IST 18 Dec** (17 h 13 min; 46 including records and qa), which is 2.1 an hour.
* **The nightly** runs for about 57 min (05:11-06:08 IST today). It is scheduled once a day at about 05:1x IST and can be dispatched at other times.
* **Film-path merges left:**
  * **without UI-SHELL-POLISH: about 9-11 PRs** (#7610, #7617, #7627, #7630, #7638, #7522, #7572, #7667, plus 1-3 fixes for today's 6 red nightly jobs). That is **about 5 h of queue** once each one is approved and green.
  * **with UI-SHELL-POLISH: about 21-23 PRs**, which is **about 10-11 h of queue**. The parts not yet built share the shell files (`frame.tsx` and the tokens), so they build mostly one after another, about 2 at a time. At the 17 Dec pace that is **about 3 days to build**, before the queue.
* **Proofs after the last merge:** a staging deploy, then a nightly (1 h), then the qa retest round, the investor-eyes sweep, the staging sweep and the scenes dry run. Run side by side, that is about one working day (the 16-17 Dec sweeps each took 2-4 h).

### Dated plan

| Film | Earliest (everything goes right) | **Planned** | Gated by |
|---|---|---|---|
| **Film 1: practice take** | Sat 19 Dec evening | **Sun 20 Dec** | Group F done by Fri 18 Dec 21:00; the M merges (without UI-SHELL) in by Sat 19 Dec 18:00; a nightly dispatched green on Sat night; P-1077 decides A or B (the Google caption) on this take |
| **Film 1: recorded** | Sun 20 Dec | **Mon 21 Dec**, if the founder narrows line 21 (below). **Wed 23 Dec**, if line 21 stays whole (all UI-SHELL-POLISH parts plus his look) | all 30 lines; line 6 is the main risk: 4 of the last 5 nightlies are red |
| **Film 2: corporate and employer** | Tue 29 Dec | **Mon 4 Jan 2027** | (1) R1.98 back to Works and GJ7 proven (#7659, QA-1072); (2) CORP-GOLDEN and FILM-2-FIRM built (no PR yet), plus IR-2e (no PR); (3) a second firm on a corporate plan built by hand on staging (P-1045, P-1051 apply to every film); (4) a Film 2 scene script and the recorder's scenes for it; (5) a FILM-2-READY gate row, which does not exist. The Charter's holiday shading (21 Dec-1 Jan) halves the lanes in that window |

### "All films by Friday": not reachable, said plainly

* **By today, Fri 18 Dec: no.** Film 1 has 23 of 30 lines open and needs about 9-11 more merges, so the queue alone is 5 h. Today's nightly is red on 6 jobs, and the founder's ~8 steps are not done. Film 2 has no script, no gate and no built data.
* **By Fri 25 Dec: Film 1 yes, Film 2 no.** Film 1 fits by Wed 23 Dec even with the whole of line 21. Film 2 needs R1.98 Works, GJ7, two unbuilt data rows, a script, a gate row and a hand-built second firm on staging. That is about 6-8 PRs plus a qa capability round and a script round, inside the holiday shading.

**What would make "all films by Fri 25 Dec" reachable:**
1. **The founder does all of group F today** (one sitting; the desk prepares each click). This is the biggest single lever: 12 of the 23 open lines wait on him.
2. **Narrow line 21 to "UI-SHELL-POLISH parts merged on filmed screens, plus the founder's look"** (founder decision). This takes about 3 build days off Film 1's path.
3. **The nightly fixed first:** a lane on today's 6 red jobs before any other film-path merge, so line 6 turns on the next run.
4. **Film 2 cut to what is Works today:** the corporate menu, filters and employer page (CORP-NAV and CORP-FILTERS are merged) and the employer's two linked worker cases (CORP-GOLDEN), filmed without the LMIA steps that R1.98 still lacks. That drops gates (1) and part of (2). Film 2 then needs CORP-GOLDEN, FILM-2-FIRM, IR-2e, the script, the gate row and the hand-built firm, about 4 PRs plus a script. That fits by Thu 24 Dec **only if** lanes start on Mon 21 Dec, after Film 1's merges leave the queue. This is a founder scope call: the LMIA steps would wait for a later film.
5. **Records PRs stay hourly** (RECORDS-HOURLY) until Film 1 is recorded, so product batches are not restarted.

---

## 3. Limits

* **No PR comments were read and no runs were downloaded.** States come from the PR and run APIs. Line verdicts carried over from the 17 Dec 22:2x audit were not re-proven, except where a merge since then changed them.
* **Rates and durations are measured** (the 17 Dec merges, today's nightly). The 2-4 h sweep times and the "about 3 build days" for UI-SHELL-POLISH are estimates from 16-17 Dec rounds and are marked "about".
* **The box rule is mechanical.** Items 2 and 3 of "The founder confirms" are where it may be wrong, so they are put to him. The ⟳ marks count ids, not content: the SNAPSHOT-1218 diff is the only way to know which rows actually move.
* **No immigration value** (program, form, fee, threshold) is stated on this page. Legal points are not judged.

---

## 4. Film plan v2 (P-1091)

Addendum v2 from Lead 14 (relayed by Desk 6, 18 Dec 07:1x IST). It replaces the "Dated plan" and "All films by Friday" parts of §2 wherever the two differ.

The founder decisions it applies (DECISIONS.md on `lead/2026-12-17`):
* **P-1087:** Film 1 shows everything proven: every golden journey, 15 once all are proven, plus new GJs for built work worth showing.
* **P-1091:** no drafts that need rework; every video passes one quality gate before he sees it; a **starter video first**.
* **P-1088, in part:** part by part; the final journey film on **Sun 20 Dec** has the shell, social sign-in and forgot password once merged.
* **P-1085:** Kokoro af_heart narration, regenerated from the script.
* **P-1092:** weigh several views, then give one recommendation.

Read on main `dd930072` (18 Dec 07:09 IST) and through the GitHub API at 07:1x IST. Since §2 was written, **#7610 PRICING-APPLY** (Film 1 line 14) and **#7617** (UI-SHELL copy C-2) have merged (07:06-07:09 IST).

### 4.0 The one finding that shapes everything below

**No golden journey has yet been walked signed in on staging.** The two staging walks on record are:
* the post-deploy walk, `studio/tests/check_r15_staging_walk.ts`, run by `staging-walk.yml` after every deploy and green on the last 13 runs, e.g. https://github.com/expat-ready/xpatready/actions/runs/50195989571 on `5aea3d87`. It covers sign-in with an authenticator code, adding a passkey, signing in with the passkey, opening a case, removing the passkey. That is R1.5 and one step of a case, not a journey.
* DEMO-READY (`qa/reports/demo-ready-2026-12-17.md`): staging walked **signed out only** (`/`, `/pricing`, `/trust` and their 13 links). Its own words: "Staging, signed in as the Owner: NOT walked."

Three more things are missing on staging:
* Maple & Harbour is not yet built by hand there (STAGING-FIRM-BY-HAND, CR-1265: only step 1, #7614, has merged);
* the golden family case is not there (STAGING-GOLDEN-CASE, CR-1262, not shaped);
* recording mode does not hide the Sample labels there (STAGING-RECORDING-CONFIG, CR-1268, not shaped; DEMO-READY finding 7: the Sample band shows on `/`, `/pricing`, `/trust`).

So by the addendum's three-part test (GJ proven, walked on staging, no open Major or film-path bug), **no journey part is filmable at final quality today.** The starter video is the closest, because most of it is not app screens (§4.1).

### 4.1 Starter video ("What ExpatReady is"), about 2:00, functional language

Rules:
* every spoken fact has its source in the repository, named in the last column;
* every screen shown is staging, at 1440 px, with recording mode on;
* nothing is claimed that is not proven: no load-test or scale claim (SEC-3 is not done), no "compliant" claim, and legal points are marked **Unconfirmed: no counsel**;
* no immigration value is spoken.

| # | Time | On screen | Narration (facts only) | Source in the repo |
|---|---|---|---|---|
| S1 | 0:00-0:10 | Title card. One line: "The firm, the people and the data in this video are fictional." (P-1047, P-1048) | "ExpatReady runs a Canadian immigration firm end to end, and asks each fact once." | `product/PRODUCT.md` (product line); the demo script, scene 1 |
| S2 | 0:10-0:25 | Staging `/`, then `/pricing` (real screens, signed out; walked on staging in DEMO-READY) | "Three parts: a Pathway Configurator to set up programs and forms, a Case workspace for the firm, and a Client link for the family." | `CLAUDE.md` / `PRODUCT.md`: modules Pathway Configurator, Case workspace, Client link |
| S3 | 0:25-0:45 | Architecture slide (drawn from STANDARDS §1 and §4, no screenshot): browser → React app → NestJS modular monolith (one module per area) → PostgreSQL; jobs worker; AWS, Canada (ca-central-1) | "It is one modular application in TypeScript: React and Vite in the browser; NestJS with Prisma on PostgreSQL behind it; shared, checked contracts between the two. It is hosted, with its data, backups and logs, in Canada." | `product/STANDARDS.md` §1 ("NestJS, Prisma, PostgreSQL; zod contracts…; React 19 + Vite; TypeScript strict") and §4 (modular monolith); `qa/CAPABILITIES.md` R1.1 Works (staging, 10 Dec) |
| S4 | 0:45-1:10 | **Security proof, real output:** (a) a migration's policy line, e.g. `CREATE POLICY "pf12_firm" … USING ("firm_id" = platform_session_firm())`; (b) the walls check on staging printing one PASS line per wall and "N of N walls held" (SEC-1) | "Firms are walled off from each other inside the database itself: row-level security on every firm table, keyed to the signed-in firm. Each deploy to staging checks the walls live: one firm tries to read and change another's records, and is refused." | `prototype/studio/prisma/migrations/`: 81 migrations enable row-level security, with 120 `CREATE POLICY` statements on the firm key (counted on main 18 Dec); `tools/deploy-smoke.sh` check 8 and `tests/check_sec1_walls_smoke.ts`; SEC-1 proven on staging (#6775, STATE proven counts) |
| S5 | 1:10-1:25 | Staging sign-in with the authenticator code, landing on Home (FILM-STAGING-SIGNIN video, re-filmed as Maple & Harbour's Owner) | "Staff sign in with two-step, or a passkey. Permissions deny by default." | R1.5 Works (staging, 13 Dec; post-deploy walk above); R1.6 Works |
| S6 | 1:25-1:35 | `/platform/trust` › Verify now: the audit chain verified | "Every step goes on an audit chain nobody can edit; Verify checks it live." | R1.97, R1.3 Works; demo script scene 11 (words as qa reworded them, QA-1083) |
| S7 | 1:35-1:50 | A card naming the journeys, ticked only where proven on the take day (13 or 14 of 15 today), in the part order of §4.2 | "Each film that follows walks one journey a real firm runs, on the real product." | `qa/golden-journeys-2026-12-15.md` (and -18 when written) |
| S8 | 1:50-2:00 | Card: "AI assists, a person decides" and, labelled **Concept: not built**, "AI workers" | "Where AI helps, a person decides, and the record says who. AI workers come next, inside the same guardrails." | Demo script, "AI in this demo" (P-989, P-990); C6.5 and C7.5 Works behind the guardrail; register §7 |

Not in the starter, on purpose:
* backups and restore. SEC-4's restore drill (12 Dec) is proven, but showing it needs AWS console screens, which this lane does not use. It can be added as one card citing the drill.
* scale and load (SEC-3 open).
* any regulator claim.

**What blocks the starter at final quality:**
* STAGING-RECORDING-CONFIG, so the Sample band does not show in S2;
* the S5 sign-in re-filmed as Maple & Harbour's Owner (Film 1 line 5);
* the quality gate (§4.3).

The slides in S3, S4 and S7 do not wait on any merge. **Earliest final starter: Sat 19 Dec**, if STAGING-RECORDING-CONFIG is shaped and merged on Fri 18.

### 4.2 Journey parts, in story order (revenue first)

Two notes before the table:
* "Proven" comes from the latest scorecard, `qa/golden-journeys-2026-12-15.md` (13/15; GJ10's check is #7665, queued). There is no -18 scorecard on main yet.
* "Walked on staging": **none** (§4.0).

| Part | Story | Golden journeys | Capability rows (Works) | Proven? | Staging walk | Open Major / film-path bug touching it | Filmable today at final quality? | What still blocks it |
|---|---|---|---|---|---|---|---|---|
| 1 | **Enquiry → lead → booking (Meet link) → conflict and identity check → retainer → paid engagement** | GJ4 | R1.30, R1.31, R1.37, R1.43, R1.108, R1.110, R1.112, R1.52, R1.53 | GJ4 yes | none | QA-1363 (conflict panel words; #7473 merged, retest owed); QA-1340, QA-1341, QA-1342, QA-1343 (stray addresses and sign-in) | **No** | The Major retests and fixes (#7627, #7630, #7638); Maple & Harbour built by hand; Google connected (Calendar, Meet, Gmail: founder steps, P-1077 A or B); a staging walk of GJ4 signed in |
| 2 | **Client pays and signs in the portal** | GJ10 (and GJ4's paid end) | R1.54, R1.55, R1.57, R1.61, R1.62 | **No:** GJ10 is checked by #7665 (queued) | none | none open on these screens | **No** | #7665 green; the Stripe test checkout on staging (FILM-BILLING-WALK, its `film_billing` patch is the founder's merge); a staging walk |
| 3 | **Won client → family case → asked once → forms fill → readiness → submitted** | GJ5, GJ11 | R1.72, R1.101, C6.2, C7.1, R1.80, C6.12, R1.82, C8.3, R1.77, C8.2 | GJ5, GJ11 yes | none | none open (QA-1361/1362 closed on the golden copy; recheck on staging) | **No** | The golden family case on staging (STAGING-GOLDEN-CASE, not shaped; P-1051 says by hand or by the replay of the hand walk); a staging walk |
| 4 | **Decision, then renewal or extension** | GJ5 (decision), GJ14 | R1.77, C10.x | yes | none | none | **No** | Part 3's case on staging; a staging walk |
| 5 | **Money and trust** (invoices, payments, trust ledger) | GJ6 | R1.57-R1.61 (money), the trust rows | yes | none (DEMO-READY finding 5: a trust 404 in the console on the local copy, row L-60-s) | none Major | **No** | L-60-s; a staging walk |
| 6 | **Documents: rejected and asked again** | GJ12 | R1.101, C6.14 | yes | none | none | **No** | a staging walk |
| 7 | **Rules change and recovery** (a new release; what changes for this case) | GJ9 | C9.5, C7.6 | yes | none | none Major (QA-1240-FIX, QA-1241-FIX are rows) | **No** | a staging walk; a second release on staging |
| 8 | **Employer and LMIA** | GJ7 | R1.98 (Partial) | **No** | none | QA-1072 (Major, "the LMIA path stops after the employer case opens") | **No** | #7659 (CS-98s1a, not approved yet); qa GJ7 walk ("days of waiting" in its own steps); CORP-GOLDEN |
| 9 | **The firm itself: sign-up, ready to work, sell and bill a firm** | GJ2, GJ3 | R1.89, R1.90, R1.20, R1.92, R1.91 | yes | none signed in; sign-up **broken on staging** (no email: #7667) | none Major | **No** | #7667 and the founder's staging sign-up (Film 1 lines 15 and 27); SHOW-PASSWORD; social sign-in |
| 10 | **Set-up: launch Canada in the Pathway Configurator** | GJ1 | C1.x-C5.x, C11.x (studio) | yes | none (DEMO-READY finding 4: `/content` signed out on staging shows 401s in the console, Major) | DEMO-READY #4 (Major, not yet in BUGS) | **No** | content staff walk on staging (they sign in as themselves: Film 1 line 16 green); finding 4 fixed |
| 11 | **People and privacy: staff off-boarding, privacy and rights, data export on exit** | GJ13, GJ8, GJ15 | R1.75, the privacy rows, PF-11x | yes | none | none Major | **No** | a staging walk; the leaver must not show on staging (STAGING-DISABLE-GRANT, CR-1269) |

**New golden journeys proposed (P-1087).** For built work worth showing that has no GJ; the Lead names them and qa proves each before it is filmed:
* **GJ16 "A connected firm":** Google Calendar busy times block slots, a booking lands with a Meet link, an outside email is filed on the lead, a Stripe test checkout. Built: #7539, #7562, #7577, #7608, #7552.
* **GJ17 "A person decides":** field mapping, document reading and form review replayed at US$0, with "Prepared by · Reviewed by". Built: C3.x, C6.5, C7.5, C7.10.
* **GJ18 "The corporate view":** the Corporate menu, the filters, an employer page with its linked workers' cases. Built: CORP-NAV, CORP-FILTERS. It can be folded into GJ7 once R1.98 is Works.

### 4.3 The quality gate (one checklist; every video, every part, before the founder sees it)

A video passes only when every line is ticked by someone who did not make it. Any 🔴 sends it back; nothing is shown "nearly done".

1. **Script frozen**: the scene table is committed at a named sha, and the narration is regenerated from that exact text with Kokoro af_heart (P-1085). The audio file's script hash matches.
2. **Recorded on staging** at a sha equal to `origin/main` at take time (P-1045, FILM-PIN), at **1440 × 900**.
3. **Fictional only**: the Maple & Harbour firm and Film 1's cast (P-1048, P-1050). No `example.com`, "(Sample)" or smoke-user name anywhere in the frame. The line "the firm and people shown are fictional" is said **once** (P-1047).
4. **Recording mode on**: no Sample band, badge or ribbon visible (P-1047, STAGING-RECORDING-CONFIG).
5. **Nothing broken on screen**:
   * no error page, error notice or red toast;
   * no spinner or skeleton longer than **2 s**;
   * no stray address, "not built here", Stand-in chip or demo chrome;
   * no placeholder text, and no browser console window.
6. **Every claim matched**: each spoken sentence maps to a capability **Works** in `qa/CAPABILITIES.md` or to a proven GJ, or else to a repo fact named in the script's source column. Legal points say "Unconfirmed: no counsel". No immigration value is spoken (AGENTS rule 4).
7. **The part's journey was walked on staging** signed in, and that walk is cited, before the take.
8. **No open Blocker or Major** on any screen in the video (qa/BUGS.md at the take sha).
9. **Sound and timing**: the narration sits on its scene, with no clipped words, and the length is within ±10% of the script.
10. **Independent sign-off**: a reviewer session that neither built nor recorded the part watches the **whole** video, ticks lines 1-9 with timestamps for anything it checked, and writes "Signed off: <video> <sha>" in the part's PR. Only then does the desk show it to the founder.

### 4.4 Must merge by Sun 20 Dec

The measured queue rate (addendum): median **2.2 h** from queued to merged, and **33-41% of batches do not merge** and go round again. So plan **about 3.5 h** per PR from "approved and green" to merged (2.2 h ÷ 0.63). Two checks run at once, which gives roughly **13-14 merges a day** if the queue never starves. **The queue is not the constraint for Sunday; review, rebase, founder merges and unbuilt lanes are.** Dates below are IST and assume the owner acts at once.

| # | PR / row | What it adds | Owner | State now (07:1x IST) | Merged by (planned) |
|---|---|---|---|---|---|
| 1 | https://github.com/expat-ready/xpatready/pull/7627 | QA-1343: an unknown address under /cases shows the one Page not found (Film 1 lines 1, 3) | lane FILM-MAJORS-FIX → queue | approved; blocked (checks) | **Fri 18, ~12:00** |
| 2 | https://github.com/expat-ready/xpatready/pull/7630 | QA-1342: a picker person is signed in to the firm | lane FILM-MAJORS-FIX (rebase) → queue | approved but **conflicting** (dirty) | **Fri 18, ~18:00** after a rebase and fresh Approve |
| 3 | https://github.com/expat-ready/xpatready/pull/7638 | STAGING-NO-PICKER: off a local copy, /sign-in is the firm's sign-in (QA-1340/1341 path) | queue | approved; queued | **Fri 18, ~11:00** |
| 4 | https://github.com/expat-ready/xpatready/pull/7631 | UI-1a: shell tokens (colour, elevation) | queue (Lead: to Ready after fresh review) | approved; a check unstable | **Fri 18, ~14:00** |
| 5 | https://github.com/expat-ready/xpatready/pull/7634 | UI-6: case page header, one primary | its lane, then a fresh reviewer, then the **founder's Ready click** (user-authored draft) | draft, no Approve | **Sat 19, ~12:00** |
| 6 | UI-SHELL-B (no PR) | the next shell parts in concept §12's order | a new screens lane (Lead 13/14 focus list) | **not started** | **Sat 19 evening** if it starts by Fri 18 12:00 |
| 7 | UI-SHELL-C (no PR) | the last shell parts | a new screens lane after B (same shell files) | **not started** | **Sun 20 evening at best: at risk** |
| 8 | https://github.com/expat-ready/xpatready/pull/7585 | SOCIAL-SIGN-IN (a): Cognito domain, Google provider, Social client (CDK) | the **founder's merge** (deploy path), then a deploy | open; blocked (review) | **Fri 18 evening** if he merges after its Approve |
| 9 | https://github.com/expat-ready/xpatready/pull/7588 | SOCIAL-SIGN-IN (b): the API side for invited staff | its lane (draft → fresh review), then queue | **draft** | **Sat 19, ~15:00** |
| 10 | https://github.com/expat-ready/xpatready/pull/7591 | SOCIAL-SIGN-IN (c): "Continue with Google" on the staff sign-in card | queue after (b) | open; blocked (review) | **Sat 19 evening** |
| 11 | Staff **forgot password** (no row, no PR) | firm staff reset their own password (only the client portal has it today: `web/src/modules/portal/sign-in-page.tsx`; our console's is SA7-AUTH, Should) | the Lead shapes a row; a runtime + screens lane | **no row, not started** | **Sun 20 only if a lane starts by Fri 18 15:00: at risk** |
| 12 | SHOW-PASSWORD (row, no PR) | a Show/Hide password toggle on sign-up, sign-in, set-password (founder's bug, 18 Dec) | a screens lane | row shaped, **not started** | **Sat 19, ~12:00** if started this morning (S size) |
| 13 | https://github.com/expat-ready/xpatready/pull/7659 | CS-98s1a: open an LMIA file from the company client (the GJ7 path; QA-1072) | its lane: Approve needed, then queue; then a **qa GJ7 walk** | open; blocked (no Approve) | merge **Sat 19**; **GJ7 proven Sun 20 at best**: its walk has waits built in |
| 14 | https://github.com/expat-ready/xpatready/pull/7667 | SIGNUP-NO-EMAIL: why the staging sign-up sent no email, and the fix (lines 15, 27) | its lane, then queue; then the **founder's staging sign-up** | open; queued | **Fri 18, ~12:00**; sign-up proof the same day |
| 15 | https://github.com/expat-ready/xpatready/pull/7665 | qa GJ10 check: signing door, 390 px | queue | queued | **Fri 18, ~11:00** (then GJ 14/15) |
| 16 | `scenes` and `gmail_filing` workflow patches (`qa/reviews/claude-confident-bohr-fk7uxn.workflow.patch`; #7577's patch) | the recorder's staging dry run and the Gmail-filing proof (lines 7, 18, 20, 24) | the **founder's merge** (pipeline files) | patches only, not on main | **Fri 18**, if he merges today |
| 17 | STAGING-RECORDING-CONFIG, STAGING-GOLDEN-CASE (rows, no PR) | Sample labels hidden on staging; the family case on staging | the Lead shapes them; a runtime lane | **not shaped** | **Sat 19** if shaped this morning |

Already merged since §2: #7610 (Option B prices), #7617 (billing words), #7604 (sign-in lands on Home), #7608 (calendar busy), #7614 (film firm step 1).

### 4.5 Master and cuts (A20): two options weighed, one recommendation

| | (a) One master take per part, cut into versions | (b) Separate recordings per audience |
|---|---|---|
| Time | one take and one gate per part; a cut is an edit plus narration regenerated from that cut's frozen script (Kokoro: minutes, US$0) | each audience is a new take, staging set-up and gate: about ×2-3 the takes for investor, demo and starter |
| Quality | one consistent product state and cast across every version; the gate's 10 lines are run on the master once, and on each cut only for lines 1, 6, 9, 10 | each take can drift: a deploy between takes changes a screen, so versions disagree |
| Rework risk | one product change means one part re-taken, then every cut re-edited from it (scripted) | one product change means re-recording every audience's version of that screen |
| Weak spot | a cut can show a seam; pacing for a 3-minute investor version differs from a long demo | none on seams, but most exposed to "a draft that needs rework" (P-1091) |

Other views weighed:
* **Investor:** wants pace, so a cut from a slower master may feel stitched.
* **Customer demo:** wants every step, which the master has.
* **Lane cost:** (a) is cheapest.
* **The founder's rule P-1091:** (a) gates once at the source.

**Recommendation: (a), with two guards:**
1. Record the master **scene by scene**: the staging recorder already captures per scene (`capture-staging.ts`, `capture.json`). Cuts are then made at scene boundaries, never mid-scene.
2. Give each cut **its own frozen script and narration** (P-1085) and its own independent sign-off (gate line 10).

The starter stays its own short recording, because most of it is slides and proof output, not journey screens.

### 4.6 Not reachable by Sun 20 Dec, said plainly, and what would make it reachable

**Not reachable as asked:**
* **"Every golden journey on film" (P-1087) by Sunday.** GJ7 is not proven. #7659 has no Approve yet, and the GJ7 walk itself takes days. And **no** journey has been walked signed in on staging (§4.0), so under the gate (line 7) no part can be filmed until its staging walk exists.
* **Forgot password (firm staff) in the Sunday film.** There is no row and no PR; only the client portal has it.
* **The whole shell (UI-SHELL-B and C) in the Sunday film.** Neither lane has started. C shares B's files, so it follows B; C merged by Sunday evening is the best case, with no slack for the gate.
* **Social sign-in, end to end.** It is three PRs in order: (a) is a CDK change the founder merges and deploys, and (b) is still a draft. Sunday is possible only if (a) merges today.

**Reachable by Sun 20 Dec, if the steps below happen today:**
* the **starter video** (Sat 19);
* **Part 1**, enquiry to paid engagement (GJ4);
* **Part 2**, portal pay and sign (GJ10, once #7665 is green);
* **Part 3**, family case to forms (GJ5, GJ11), if the golden case reaches staging by Saturday.

That is revenue first, as asked. Each is shown only after the gate.

**What would make more reachable:**
1. **A staging journey walker today.** The founder merges the `scenes` workflow patch, so `capture-staging.ts` can walk a part signed in on staging. Each part's walk is then its staging proof **and** its master take, one run, gate line 7.
2. **The founder's sitting today**, prepared by the desk:
   * the staging sign-up after #7667;
   * Google connect as Maple & Harbour's Owner;
   * merging #7585 and the two workflow patches;
   * the Ready click on #7634.
3. **Three rows shaped this morning and started by noon:** STAGING-RECORDING-CONFIG, STAGING-GOLDEN-CASE, staff FORGOT-PASSWORD. Also start the UI-SHELL-B and SHOW-PASSWORD lanes now.
4. **A reviewer now for #7659 and #7634**, and a rebase of #7630.
5. **Accept "final on Sunday" as "every part that passes the gate on Sunday".** P-1091 already allows part by part. The rest (GJ7 and the parts whose staging walk is not ready: 4-11) follow one by one as each passes, with no draft shown.
