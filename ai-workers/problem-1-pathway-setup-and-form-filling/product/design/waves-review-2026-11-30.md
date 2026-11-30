# Waves review for the tech lead (30 Nov 2026, ~09:3x IST)

Read-only, independent. P = `ai-workers/problem-1-pathway-setup-and-form-filling/product`. Facts read at **origin/main d200c96cf6** (`git ls-remote` at 09:32 IST). The shared copy's `qa/CAPABILITIES.md` is from 27 Nov, so every waves.py run here used main's copy (`WAVES_CAPS=<main copy>`). Open PRs were read through the GitHub API at 09:3x IST: 73 open, 35 of them product drafts on claude/* branches.

## 0. What the waves are today (the baseline)

* **Where they live.** The list is `P/design/waves.tsv` (110 ids, one wave each; `waves.py ids` passes). The rendered page is `P/design/waves.md`. The logic is `P/tools/waves.py`. It is enforced in two places: at lane start, `brief-check.sh:83` calls `waves.py allow` and the lane-preflight hook runs it; at each check, `lead-watch.sh:203` runs `waves.py wip`. The E6 cap is separate: `lab-cap.py`, run at `lane-preflight.sh:26` and `lead-watch.sh:195`.
* **The gate is wide open.** `waves.py active` prints `active wave 3; lane starts open for waves 0, 1, 2, 3, 4`. The cause is in `open_waves`, waves.py:100-103: wave 3 still has 11 unproven items, more than OPEN_AFTER = 3, so the open set is waves 1 to 4. **All 43 rows that are not Works can start a lane, including the 13 that cannot reach Works without the founder.** The waves no longer order anything.
* **The wave names are from 20 Nov and no longer fit.** Waves 1 and 2 ("Finish", "Next") are 29 of 29 Works (`waves.py gen --stdout`). The nearest rows now sit in wave 4 "Not built": R1.76, R1.79, R1.35, R1.45, R1.87 and R1.60. Wave 3 "Rest of Partial" holds rows that are days away (R1.98 has 8+ parts; R1.106 has 7) or blocked by AWS (R1.5, R1.15, R1.105).
* **STATE is stale.** `P/STATE.md:40` still says "Wave 1 then 2 only (`waves.py allow` before every start)". Both waves are fully Works.
* **Throughput, measured** (Works on main's CAPABILITIES at 00:00 IST, from git): 46 on 23 Nov, 50, 55, 64, then 67 on 27 Nov. That is **about 5.25 Works a day while product lanes ran**. It has stayed at 67 since 27 Nov because of the product pause (P-865/P-866).
* **The reachable ceiling without the founder is 97.** 13 rows are held by outside decisions (section 3c), so 110 - 13 = 97. "Everything by ~5 Dec" is therefore 97 unless the founder acts on the outside items.

## 1. Findings ranked by Works gained

### F1. Rebuild waves.tsv around nearest-first and the critical path; hold the 13 outside-blocked rows (biggest structural gain: +1 to +2 by 3 Dec from re-pointed lanes, and no lane spent on a row that cannot finish)

**Evidence.**
* The capacity line suggests blocked rows first. `waves.py wip` sorts its "first:" list by R1 number (waves.py:219-223). With no PRs (my run) it prints `first: R1.1, R1.3, R1.5, R1.15, R1.22`. R1.1, R1.5 and R1.15 are AWS-blocked (`P/design/plan-15-works-24h-2026-11-30.md:68,89,90`), and R1.22 rides on AWS too (F2).
* P-872's takeover list includes R1.5, which the lane plan itself excludes: "**blocked: AWS** … Excluded" (plan-15 L68; lane-plan §5, #3815 "AWS sign-in pool (excluded)"). R1.5's Done-when needs "a passkey signs in on the real pool" (CAPABILITIES L145).

**Exact change: `P/design/waves.tsv`, column 2 (journeys and existing notes unchanged unless stated).**

| New wave | Meaning | Rows (current wave → new) |
|---|---|---|
| 1 "Finish: 2 PRs or fewer left" | lane on it now; Works by 3 Dec | R1.45 (4→1), R1.35 (4→1), R1.76 (4→1), R1.79 (4→1), R1.87 (4→1), R1.60 (4→1), **R1.111 (4→1)**, R1.56 (3→1), R1.58 (3→1), R1.55 (3→1), R1.61 (3→1) |
| 2 "Long chains on the critical path to 5 Dec, plus shaped staff-console rows" | start now so the finish date holds | R1.3 (3→2), R1.34 (4→2), R1.62 (4→2), R1.75 (4→2), R1.64 (4→2), R1.36 (4→2), R1.106 (3→2), R1.107 (4→2), R1.116, R1.119, R1.115, R1.117, R1.120, R1.121 (4→2; each starts once S1 has written its BACKLOG row) |
| 3 "Held by a product question / not shaped" | opens when wave 1 has 3 or fewer left | R1.95 (4→3, question 8; back to 2 the moment it is answered), R1.98 (3→3, Question 1 and QA-604), R1.113, R1.114, R1.118 (4→3) |
| 4 "Held by outside decisions" | only an `allow:` note opens it, written the day the founder unblocks | R1.1, R1.5 (3→4), R1.15 (3→4), R1.22, R1.43, R1.52, R1.54 (3→4), R1.57, R1.66, R1.91, R1.97, R1.105 (3→4), R1.112. Add note `held: AWS` / `held: Stripe test keys` / `held: vendor sandbox + P-561` / `held: Google OAuth` per row (section 3c) |

* Delete the stale `allow:` notes on **R1.13, R1.14, R1.38**: all three are Works, and R1.38's own note says "the Lead removes this note when they have merged". Delete R1.5's `allow:` note too, or it reopens an AWS-blocked row.
* With this list, `open_waves` gives active wave 1 (11 unproven > 3) and opens waves {0, 1, 2}. That is 11 + 14 rows for about 19 builders, and `allow` refuses wave 3 and 4 starts by code. Then run `waves.py gen`, commit, update STATE:40, and add a DECISIONS row, as waves.py:309 requires.
* Also in `waves.py` (wip): order `waiting` by wave, then TSV file order, instead of `key=num` (line 219-220), so the "first:" list names wave-1 rows.
* `NAMES` (waves.py:50) becomes `{1: "Finish", 2: "Critical path", 3: "Question or shape first", 4: "Held outside"}`.

**Gain.** Re-pointing the R1.5 and R1.22 takeovers (F2) to R1.111 and a second lane on the R1.55/R1.61 chain gives +1 to +2 by 3 Dec. Without this, the hook lets lanes open on rows that cannot finish, which is the founder's "tokens used and no proven".

### F2. Swap two of P-872's eight takeovers: R1.5 → R1.111, R1.22 → FO-5sd in parallel (+1 to +2 by 3 Dec). **Needs the founder** (it amends P-872's list), unless he unblocks AWS today.

* **R1.5.** Its Done-when needs the real pool (CAPABILITIES L145). It is "blocked: AWS" (plan-15 L68). #3815 is the local stand-in only.
* **R1.22.** Six or more parts are missing (PF-5 part 2, PF-11 parts 1-3, PF-11s, PF-27 after 3a, PF-11c after part 1; CAPABILITIES L159). Its clause "cancel keeps data to the period end, then closes" needs PF-11c to close a firm. PF-11c "closes no firm" until AUD-2's S3 write-once archive exists (CAPABILITIES L220, the R1.105 note), and the lane plan excluded #3411 PF-11 for AWS (lane-plan §5). It cannot reach Works by 5 Dec without AWS.
* **R1.111 instead.** One PR is left, FO-7s5 (CAPABILITIES L208: "parts missing: FO-7s5"). All three FO-7r parts are merged (#3634, #3753, #3887). FO-7s5's row says "size: 1 PR" and waits on FO-7r, FO-7q, PF-14 and FO-7s3b (BACKLOG L858 on main). FO-7q and PF-14 are in `history/BACKLOG-done-2026-11-28.md`. FO-7s3b part 1a is merged (CAPABILITIES R1.58 note), but its row is still open (BACKLOG L856). **The Lead checks that the Money tab FO-7s5 needs is on main before the brief.** R1.111 is in no plan, lane or PR today (grep of both plans; open-PR list).
* **FO-5sd in parallel with FO-6cs** instead of after it. This is the throughput panel's change 5, "FO-6cs and FO-5sd together" (`throughput-panel-2026-11-30.md:28`; lane-plan A5 runs them serially). FO-5sd's files are the retainer page and card; FO-6cs's are new public-sign files (BACKLOG L244-245). It brings R1.55 forward by about the length of one PR cycle (median 15.3 h open, throughput panel L8).

### F3. AUD-3r is a duplicate of merged #3660: drop the row and the B2 lane, and re-prove R1.87's probe P6 now (+0 to +1 by 1 Dec; frees one lane-day)

* #3660 "runtime: R1.87 — AUD-3, our staff's read of a breach writes a line on each firm it names" merged 2026-11-25T06:53Z (GitHub API).
* AUD-3r is still a row at BACKLOG L246 on main, and lane plan B2 still briefs it (lane-plan §1).
* The qa note that set "breach-read line" as missing is from 25 Nov ~02:0x IST (CAPABILITIES L217), before #3660 merged.
* **Change:** mark AUD-3r a duplicate of #3660 in BACKLOG. Q1 re-runs `probe_r187_firm_sees_our_read.ts` P6 on main now. If it passes, R1.87's only part left is AUD-3b (#3675), and its `Completes: R1.87` goes on #3675. The freed lane takes R1.111 or R1.60 part b.

### F4. The shaping lane S1: write the staff-console rows in this order (+2 to +3 by 3 Dec, +5 to +6 by 5 Dec; the largest pool of near rows)

* R1.113 to R1.121 are 9 Not-built rows with **no BACKLOG row**: grep of BACKLOG on main and on lead finds 0 hits each.
* qa marks five as "Team code: end to end … lift candidate": R1.115, R1.116, R1.117, R1.119 and R1.120 (CAPABILITIES L244-249). R1.121 is "service only, not registered" (L250).
* plan-15 L81 sizes R1.116 at 12-20 h. R1.113 and R1.114 are 20+ h each (L82-83). R1.118 is a "stub" (L247).
* **Order for S1:** R1.116 → R1.119 → R1.121 → R1.115 → R1.117 → R1.120, then R1.113, R1.114, R1.118. Each row goes into wave 2 (F1) the hour it merges. The `refill order` in lane-plan §2 already puts R1.116 first; extend it with this list.

### F5. Fix the caps: two are dead, one is mis-sized, and drafts are invisible (protects against piling up partials; no direct Works)

**Evidence.**
* **CAP_BUILT (12) and CAP_QA (4) never fire.** waves.py:208 counts statuses starting with "Built". Main's CAPABILITIES has only `Works 67, Not built 27, Partial 16` (my count of the R1 table), so `built` is always empty. The qa check at waves.py:225 needs `built` to be non-empty, so it never fires either.
* **CAP_BUILDING (8) is wrong in both directions.** It skips drafts (waves.py:200) but counts records and qa PRs. My run gives `building 9 (cap 8): R1.45 #4374, R1.54 #3220, R1.56 #4372, R1.57 #4372/#3633, R1.58, R1.61, R1.76 #4345, R1.79 #3849, R1.95 #3862`. Of those, #3220, #3849 and #3862 are records-labelled concept PRs, and #4345 and #4372 are qa PRs. Meanwhile 35 product drafts are not counted. With ~19 builders on ~17 rows, an 8-row cap is a permanent ACT that everyone learns to ignore.
* **E6 `WIP_CAP` 12 counts only non-drafts.** lab-cap.py:125 skips drafts. `LAB_PRS=<API list> lab-cap.py wip` prints `6 open lane PRs (cap 12)`. Lanes keep PRs in draft until Approve, so the 8 takeovers and most building never count. This contradicts P-871 (1) "WIP cap counts draft product PRs too".

**Sizing (Little's law, WIP = throughput × cycle time).**
* Needed throughput: (97 - 67) / 5.5 days to 5 Dec ≈ **5.5 Works a day**. That is about the measured 5.25 a day (section 0).
* Cycle time from start to Works: about 1 day for wave-1 rows (lane-plan §1 ETAs of 6-24 h, plus proof in 2 h) and 2-4 days for long chains (plan-15 L65-80: 30-40+ h of build). A blended W of about 2.5 days gives **WIP ≈ 14 rows**.
* qa capacity has been at least 9 proofs a day (+9 on 25 Nov; +17 on 21 Nov by git), so 3 qa lanes are not the binding step at 5.5 a day. The drum stays qa in the DBR sense through a tight merged-not-proven buffer.

**Exact changes.**

| Cap | File:line | Now | Proposed | Why |
|---|---|---|---|---|
| Rows building | waves.py:42 `CAP_BUILDING` | 8 rows, drafts skipped, records/qa PRs counted | **14 rows**; count drafts updated in 72 h (drop the isDraft skip at :200); skip PRs labelled `records` and titles starting `qa:` / `records:` | Little's law above; ~19 builders on ≤14 rows means some rows get 2 lanes (the R1.55/R1.61 chain; PF-26s and CS-X1 for R1.34) |
| Merged, not proven | waves.py:42 `CAP_BUILT` | 12, on a status that never occurs | **3**, red when the oldest is > 3 h; count rows with a merged PR carrying `Completes: R1.x` (or the item-proof run) and status ≠ Works | P-871 (2) and G-10 (BACKLOG L242: "more than 3 rows … refuses"); lane-plan §6's red line (">2 rows or >3 h"). Until G-10 lands, delete the dead constant so nobody trusts it |
| qa lanes | waves.py:42 `CAP_QA` | 4 (dead) | **3** (Q1-Q3 per P-872); a 4th qa lane only while merged-not-proven > 3 | Matches what P-872 starts; scales qa only when the buffer grows |
| Open lane PRs (E6) | lab-cap.py:137 `WIP_CAP`, :125 | 12 non-draft | **20 including drafts updated in 24 h**, qa/records excluded | One PR per product lane plus one spare. The real limit is the 14-row cap; this one only stops a lane from opening a second PR before finishing |
| Wave opening | waves.py:43 `OPEN_AFTER` | 3 | keep 3 | With F1's list it opens waves {1, 2} now and wave 3 when wave 1 is down to 3 |

Fold the merged-not-proven computation into G-10 (lab order 1b, STATE:31), which is already approved (P-871).

### F6. Other gaps and duplicates (each small)

**Rows that are not Works and have no lane or PR** (open-PR list and both plans):
* R1.111: F2.
* R1.36: 5 parts (PF-20s, FO-10, FO-12b, FO-12c, FO-12s; CAPABILITIES L178). A long chain for wave 2.
* R1.106: 7 parts. #3478 is draft, `dirty`, with a reviewer Block (plan-15 L67).
* R1.107: 6 parts (CAPABILITIES L216). With R1.106 it needs cited official data (AGENTS rule 4), so give the forms/evidence lanes R1.106 and R1.107 as wave-2 chains.
* R1.98: Question 1 open.
* R1.113 to R1.121: F4.

**Stale PRs counted as "building"** by `waves.py wip`:
* #3220, the FO-6ds concept. It is "stale: FO-6ds screens already merged" (plan-15 L69). Close it.
* #3177, superseded by FO-6j (lane-plan §5). Close it when FO-6j opens.
* #3219, R1.46 PF-19c part 2. R1.46 is Works already (lane-plan §5).

**R1.56** is one queued qa PR (#4372, `review: approved, queued`) away from its re-walk. Counting it toward 1 Dec is safe.

## 2. Expected Works

| By | Lane plan's own ladder | With F1 to F4 (no outside unblocks) | Plus the founder's outside unblocks today (lane-plan lever d) |
|---|---|---|---|
| 1 Dec 08:00 | 70 (71-72 with levers) | 71-72: no change, since the near rows are already in lanes; F3 may bring R1.87 earlier | same |
| 3 Dec 08:00 | 75 (76-77) | **77-79**: +1 R1.111, +0-1 R1.55 earlier, +2-3 from the staff-console rows, against the 2 partials avoided | 80-82 |
| 5 Dec | about 82 | about 88-92, with long chains started now (critical path); ceiling 97 | ceiling 110 |

These are estimates from the plans' hour figures, not measured.

## 3. Needs the founder

* **(a) Amend P-872's takeover list:** R1.5 → R1.111, and R1.22 → FO-5sd in parallel (F2). The alternative is to give the AWS access today, which keeps R1.5 and R1.22 and also opens R1.1, R1.15, R1.97, R1.105 and R1.66.
* **(b) Outside unblocks.** 13 rows cannot reach Works without these:

  | Blocker | Rows |
  |---|---|
  | AWS | R1.1, R1.5, R1.15, R1.22, R1.66 (GuardDuty, P-624, BACKLOG L922), R1.97 (Object Lock), R1.105 |
  | Stripe test keys | R1.57, R1.91 |
  | E-signature vendor sandbox, and lifting P-561 | R1.54 |
  | Google OAuth | R1.43, R1.52, R1.112 |

  Without them, "everything" means 97.
* **(c) R1.98's Question 1** (LMIA capability rows), with QA-604 (FO-4c has no row). R1.95's question 8 (field types and limits) the Lead may settle from best practice (consultant mode). Otherwise R1.95's takeover produces a Partial.

## 4. Second pass: claims re-checked against the files

* `open_waves` logic and its output: waves.py:100-103, plus the `waves.py active` run.
* Dead "Built" status: waves.py:208 against the status count of main's CAPABILITIES.
* "first: R1.1, R1.3, R1.5, R1.15, R1.22": `waves.py wip --prs []` run.
* E6 skips drafts: lab-cap.py:125, and the `lab-cap.py wip` run giving 6.
* AUD-3r duplicate: GitHub API, #3660 merged_at, against BACKLOG L246 on main.
* R1.111's single part: CAPABILITIES L208 and BACKLOG L858 on main.
* R1.5 and R1.22 blockers: plan-15 L68, CAPABILITIES L145, L159 and L220.
* No staff-console BACKLOG rows: grep on both copies.
* Throughput: git history of main's CAPABILITIES.

**Not verified:** whether FO-7s3b's remaining part blocks FO-7s5 (the Lead checks), and whether PF-F3's fake adapter lets R1.64's CS-D1 finish without AWS (BACKLOG L929 "waits on: PF-F2, PF-F3"). If it does not, R1.64 moves to wave 4.
