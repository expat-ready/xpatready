# Missed work audit, 30 Nov 2026 (read-only, for the tech lead, Lead 4)

Asked by the founder on 30 Nov: records PR #3755 (P-839, P-840, P-841: build the real product, the "front door", alongside Release 1. Release 1 is not done until PF-33 Works) stayed open from 25 Nov. Why was it missed, what else was missed the same way, and what code will stop it happening again?

Measured at about 11:30 IST on 30 Nov 2026 (06:00 UTC). Sources: GitHub REST (90 open PRs; files, comments and mergeable state for the 75 that are not dependabot or merge-queue PRs), `origin/main` at edc4854cc5, the lead branch at bdb2714b7b, and the tools in `product/tools/`. Ages are hours since the PR was opened. "Quiet" means hours since its last comment or update.

## 1. #3755: what happened

| When (UTC) | Event |
|---|---|
| 25 Nov 11:22 | Lead 8 opens it from `lead/2026-11-25-lead8-front-door`: P-839, P-840, PF-31..PF-33. Reviewer Approve 659200c91. Labels `review: approved`, `records`. |
| 11:30–11:57 | Queued with merge batch #3759. Dequeued by Mergify for **CHECKS_TIMEOUT** (24 min). Batch run 45605471392 failed `shard (1)`, `shard (10)` and `shard (24)` (failures from other PRs; one suite passed only on retry). |
| 12:06–12:09 | `@mergifyio requeue`. The **label guard (P-731)** then removes `review: approved` because no "Batch failures covered: 45605471392: …" line exists. The queue gate (B206) starts a full run. |
| 12:15 | Lead 9 pushes cf45d72cf (adds P-841 and the 15 FD/IJ rows) and posts Lead read + Approve. The label goes back on, and the guard removes it again 1 min later. |
| 12:15 | ci on cf45d72cf goes **red**: `trace` ("new shaped Release 1 rows carry a Source") and `fast` (records rules: check-docs.sh and decision-impact.sh; the link to the front-door concept that #3758 had not yet merged). |
| 25 Nov 18:54 IST | Another records PR merges **P-842** to main. From then on, main's newest row is above P-841. |
| 26 Nov 08:34 | #3758 (the concept #3755 links to) merges. The re-run, the "Batch failures covered" line and the relabel never happen. |
| 26 Nov 11:20 IST | Last hand-over that names #3755 (Lead 1 after the account switch: "(3) #3755 after #3758 merges … relabel"). The 11:40 rewrite of the block drops it. About 20 hand-overs follow (26–30 Nov) without it. |
| 27 Nov | P-847: product work stops completely. |
| 28 Nov 08:15 | Lab lane cleanup-2 (LR-082) posts "Parked … Owner: the tech lead, Resume: 2026-12-05". The PR goes `dirty` (conflicts with main). |
| 30 Nov | Lead 4 rebuilds it as **#4413** (open, `records`, ci unstable at the time of reading) and closes #3755 as superseded. |

**Why it never merged:** a batch failure caused by other PRs removed the label. The PR's own new head was then red on two checks, `trace` (Source on the new rows) and `fast` (a link that waited on #3758). Fixing it took four manual steps (fix, re-run, "covered" line, relabel), and no one owned them after the hand-over dropped the item. After that, every detector was blind to it (§4).

**What it contains** (now in #4413): DECISIONS P-839, P-840 and P-841. BACKLOG rows PF-31 (front door), PF-32 (one shell per persona), PF-33 (release gate: every persona's journey through the real sign-in on staging), FD-1..4, FD-6..8, FD-10, FD-11, and IJ-1..6 (identity join). RULES IDX-28 to P-840. A qa/human-sample entry.

## 2. Findings

Owner "Lead" means the current tech lead. "Lab" means a lab or tooling lane briefed by the Lead.

### A. Decisions with no execution (8)

| # | Item | Age | Why missed | Fix | Owner |
|---|---|---|---|---|---|
| A1 | **P-839, P-840, P-841** and 18 rows (PF-31..33, FD, IJ) absent from main: main runs P-765..P-870 with exactly one gap, **P-839–P-841** | 5 days | §1. Main's DECISIONS numbering has a hole, and no tool looks for holes | Land #4413 today (fix its ci; "covered" line if a batch fails), then start the Stage 1 lanes | Lead |
| A2 | **PF-31 id is used twice.** On main, PF-31 is "work in many tabs" (#3193 merged 24 Nov, `check_pf31_*`; #3194 PF-31 part (a) still open). #4413 reuses PF-31 for the front door | — | No check that a new BACKLOG id is unused | Renumber the front-door rows in #4413 before it merges (for example PF-34..PF-36), or retire the old PF-31 by a row | Lead |
| A3 | **Front door is outside the Release 1 count.** It has no R1 id in `design/waves.tsv` or `qa/CAPABILITIES.md` (110 rows). So P-874's targets (78 / 93 Works), waves.py, the A498 product line and the board never measure it, although P-840 (4) says Release 1 is not done without PF-33 | 5 days | Release 1 = the 110 R1 rows in every tool. A gate decided outside them has no counter | Add the stages as an R1 id (or a "release gate" row block) to waves.tsv and CAPABILITIES, so every tool counts them | Lead |
| A4 | **OS-79** (PF-31/32/33 always have a lane and a board line) and **OS-80** ("Release 1 not done: PF-33 not Works" line) are the enforcement rows for P-839/P-840. Both still Open (Tier 2) in `design/os-backlog.md` | 5 days | Recorded as backlog, then frozen by the product stop (P-847). Nothing checks that an enforcement row exists in code | Build both now (lead-watch.sh and founder-report.py; fixtures as their rows say) | Lab |
| A5 | **P-841's staging test mailbox** (two-step codes, invitations for PF-33/FD-10): the founder's answer is open and there is no row to build SES receiving | 5 days | The decision is open inside a row that was itself unmerged | One question to the founder, then a row under FD-10 | Lead |
| A6 | **P-842 (Kind: scope)** added R1.113–R1.121. Six of them (R1.113, 114, 115, 117, 118, 120) still have **no BACKLOG row**. #4408 covers 116, 119 and 121 | 5 days | decision-impact.sh exempts every "Kind: scope" row, so a scope row that adds R1 items is never checked for rows | S1 shaping lane writes the six rows, in waves order | Lead → S1 lane |
| A7 | **OS-17 was built differently from its row.** The row says "one ACT per records PR older than 24 h". `known-failures.py t_records_age` prints one line naming only the **5 oldest**. #3755 was the 6th (after #2332, #2896, #2915, #3030, #3220), so it showed only as "+N more" | since ~26 Nov | Review of the tool checked the count, not the row's words | Print one ACT per PR (§5, E2) | Lab |
| A8 | **P-872..P-876 exist only on the lead branch** (records PR #4409, ci pending). P-876 creates R1.98a–f with no rows yet. P-872..P-876 fail decision-impact (no Impact; P-873..P-876 no capability or row) | hours | Normal lag for now. A1 shows how it goes stale | Merge #4409 within 24 h; add Impact lines; S1 writes R1.98a–f | Lead |

### B. Records, lead and decision PRs open over 24 h (14 incl. #3755)

| # | PR | Age | State | Why not merged | Fix | Owner |
|---|---|---|---|---|---|---|
| B1 | #3755 records P-839..P-841 | 115 h | dirty, red ci, label removed | §1 | Superseded by #4413: land #4413 | Lead |
| B2 | #2332 PF-18s concept (R1.92) | 253 h | draft, parked | R1.92 is already Works; the concept was never closed | Close (work stays on branch) | Lead |
| B3 | #2896 FO-9s concept (R1.29) | 197 h | draft, parked | R1.29 is Works | Close | Lead |
| B4 | #2915 open-contribution gate (P-785 (2)) | 193 h | clean, parked | No owner; waiting for the Lead's approval | Decide: merge or close | Lead |
| B5 | #3030 FO-5s23 row text (BACKLOG.md) | 188 h | dirty, parked | Conflicts; R1.104 is Works | Close, or rebase if the s. 23(2) text is still owed | Lead |
| B6 | #3220 FO-6ds concept (R1.54) | 167 h | clean, parked | Held on BoldSign/P-561. **P-875 lifted that hold today** | Approve or redo the concept; give R1.54 a lane | Lead |
| B7 | #3194 standards PF-31 part (a) | 169 h | approved head, `dequeued`, parked | Dequeued, never relabelled. Also the PF-31 clash (A2) | Relabel after a full run, or close | Lead |
| B8 | #3771 PF-4ps p1 portal concept (R1.62) | 112 h | draft, parked | The R1.62 lane runs now (P-872) but does not own this concept | Hand it to the R1.62 lane | R1.62 lane |
| B9 | #3802 OS-81 (OS backlog) | 96 h | dirty, parked | Lab records left behind | Rebase and merge, or fold into a lab records PR | Lab |
| B10 | #3849 PF-R3 concept r2 (R1.79) | 92 h | unstable | "Held under P-847". P-847 has since been reversed (P-872) but nobody resumed it, while build PR #3864 moves on | Approve the concept, or close it in favour of #3864 | Lead |
| B11 | #3851 Factory v2 switch (lead branch) | 92 h | dirty, quiet 85 h | "Do not merge before the founder's yes". There is no tracked founder ask | Ask once, or close | Lead |
| B12 | #3862 PF-22s concept (R1.95) | 86 h | clean, **no comment ever** | The R1.95 lane runs (#3639 approved) on a concept that was never approved | Approve or close | Lead |
| B13 | #4217 qa after-merge 29 Nov | 30 h | open | "Replaced by #4345" but not closed | Close | Lead |
| B14 | #4303 lead P-867 size exception | 21 h (over 24 h by tonight) | dirty | "Carried into #4349" but not closed | Close | Lead |

### C. Release 1 rows ready but unowned (no open PR, no lane; open waves 1–3) (6)

Measured with `waves.py wip --prs` (22 items building against a cap of 8; the cap ACT hides the "waiting with no lane" ACT) and the P-872 lane plan.

| # | Item | Wave / status | Why missed | Fix | Owner |
|---|---|---|---|---|---|
| C1 | **Front-door stages (PF-31..33, FD, IJ)** | not in waves | A1, A3 | Stage 1 lanes once #4413 lands (they wait on the founder's typed turn, A503) | Lead |
| C2 | R1.36 simple automation, message many with consent | w2, Not built | Not in P-872's 11 lanes; the wip ACT under the cap is hidden while over the cap | Brief and start a lane | Lead |
| C3 | R1.107 pathway assessment AS-2 (P-831 decided the streams) | w2, Not built | Same as C2 | Brief and start a lane | Lead |
| C4 | R1.3 walls between firms | w2, Partial | Only draft #3840 (size exception) with no lane in the plan | Give #3840 a lane | Lead |
| C5 | R1.54, R1.43, R1.52, R1.112 (BoldSign and Google holds) | w4 held | **P-875 approved P-561 and Google today.** waves.tsv still says "held", so nothing starts them | Add "allow:" notes per waves.tsv and start lanes. #3220 and #3659 are the parked starting points | Lead |
| C6 | AWS-held rows with no PR: R1.66, R1.97 (#2129 parked draft) | w4 held | The same, if P-875's AWS approvals lift the hold | Same as C5, once the AWS steps are done | Lead |

### D. Parked drafts over 3 days with an approved head or a pending Lead question (12, inside 37 parked)

On 28 Nov at 13:39–13:45 IST, lab lane cleanup-2 (LR-082) parked **37 open PRs**. Each got the same owner ("the tech lead") and the same fixed date ("Resume: 2026-12-05"). Product restarted on 30 Nov (P-872). Only the PRs that a P-872 lane picked up moved again.

| # | PR | Age / quiet | Fact | Fix | Owner |
|---|---|---|---|---|---|
| D1 | #3471 R1.104 consultation gate, Q2 | 141 h / 46 h | "Question for the tech lead" (24 Nov 10:06Z), **no Lead answer in 6 days**. R1.104 is now Works | Answer, or close as moot | Lead |
| D2 | #3194 PF-31 (a) | 169 h / 46 h | Approved head, dequeued | Same as B7 | Lead |
| D3 | #3219 PF-19c part 2 (R1.46) | 167 h / 11 h | Approved head, dirty | Rebase and label, or close | Lead |
| D4 | #3411 PF-11 part 1 (R1.22) | 144 h / 11 h | Approved head, dequeued. R1.22 dropped from P-872 (AWS) | Keep parked with a condition tied to the AWS step | Lead |
| D5 | #3421 keep-alive vs load balancer | 144 h / 11 h | Approved head, dirty, dequeued; small pipeline fix | Rebase and land | Lab |
| D6 | #3659 Google OAuth client (R1.43) | 120 h / 11 h | Approved head, dequeued. Google approved today (P-875) | Resume | Lead |
| D7 | #3686 PF-11 part 2 (R1.22) | 119 h / 28 h | Approved head | Same as D4 | Lead |
| D8 | #3698 CS-D1u staff door (R1.64) | 119 h / 28 h | Approved head, dirty. The R1.64 lane runs #3303 first | Hand it to the R1.64 lane | R1.64 lane |
| D9 | #3701 FO-14 (R1.62) | 119 h / 11 h | Approved head, dirty, dequeued. The R1.62 lane runs #3647 | Hand it to the R1.62 lane | R1.62 lane |
| D10 | #3808 FO-7s2 card payments (R1.57) | 95 h / 11 h | Approved head; Stripe hold | Resume when Stripe keys are in | Lead |
| D11 | #3819 OS-84 pipeline watch (detectors in CI) | 95 h / 25 h | Approved head, dirty. **This is the tool that would post each ACT on its PR** | Rebase and land first among lab PRs | Lab |
| D12 | Lab drafts quiet over 2 days, not parked: #3942 (A438 merge-gate cuts), #3950, #3971 (hooks fail closed, LR-046/060), #4003 (A11 autonomy ACTs), #4042 | 46–69 h | No owner line; outside the park sweep | Owner line or close | Lab |

Other parked drafts with no approved head and quiet over 24 h: #2129, #3177, #3406, #3424, #3478, #3636, #3650, #3692 and #3815. They need an owner or a close, but they are not urgent.

**Counts:** A 8 · B 14 · C 6 · D 12. **Total 40.**

## 3. Root causes

1. **Hand-overs carry prose, and the hand-over tool checks nothing on GitHub.** `tools/handover.sh` refuses only on un-acked `state/items.json` items and unmerged board/tools branches. Open records/decision PRs, unanswered Lead questions and approved-but-unlabelled PRs live only in the STATE block's sentences. #3755 was in the block from 25 Nov 22:07 to 26 Nov 11:20, then one rewrite dropped it for good. *This is the top root cause.* Every other gap below would have been caught by a person within one Lead session if the item had stayed on the list.
2. **The detectors measure a proxy, not the thing.**
   * `lead-watch.sh` step 7 compares only the **newest** DECISIONS id on the lead branch with main's newest. Once P-842 merged and the next Lead cut a branch from main, both said P-842 and the check printed "records on main", with a three-row hole below.
   * `known-failures.py records-pr-age` prints one combined line naming only the 5 oldest PRs. It repeated on every check for days and was read as background noise.
   * `sle-watch.py` targets A and R need `review: approved` or a green ci. #3755 had neither: the guard removed the label and ci was red. Target L treats it as just one more number in "L stale: N PRs". The 28 Nov park comment also counts as activity, which reset the 3-day clock.
   * `decision-impact.sh` checks only rows present in the copy it reads (P-839..P-841 were never on main) and exempts every `Kind: scope/workflow/tooling` row (P-842).
3. **A red records PR needs four manual steps after a batch failure caused by other PRs** (fix, full run, "Batch failures covered" line, relabel). OS-05 (the bot writes the line and requeues) is blocked, and the fix-forward lab change (#4404) is gated. Any step dropped leaves the PR parked for good.
4. **Bulk parking with a fixed date and a single owner.** LR-082 gave 37 PRs to "the tech lead" with "Resume 2026-12-05". It did not tie them to the restart decision, did not name an item or lane, and reset the staleness clocks.
5. **Stop/restart churn plus a Release 1 count that leaves the gate out.** P-847 → P-852 → P-863 → P-864 → P-865 → P-866 → P-872 in four days. The restart list was built from parked lane PRs and waves.tsv, and the front door has no R1 id, so it was in neither. P-874's targets and the A498 product line count only R1 rows.
6. **Recorded enforcement is treated as done.** OS-79/OS-80 (the owner ACT and the release-gate line for exactly this decision) were written on 25 Nov and never built. Nothing checks that an "enforce by code" row has code behind it.

## 4. Why the existing tools did not catch #3755

| Tool | What it checks | Why it missed #3755 |
|---|---|---|
| lead-watch.sh step 7 | newest DECISIONS id here = on main | Equal (P-842 = P-842) once the branch was recut. The hole below was not checked |
| known-failures.py `records-pr-age` | records PRs over 24 h | Fired, but named the 5 oldest; #3755 was 6th ("+N more"); one combined line on every check |
| sle-watch.py Q/A/L/R | question answered; approved → queued; quiet lane PR; Approve + green → label | No label, red ci, no question. L only in the combined "stale" line, and the clock was reset by the park comment |
| decision-impact.sh | each DECISIONS row has a capability or backlog row | P-839..P-841 not on main; P-842 Kind: scope exempt |
| check-docs.sh | links and records rules on records PRs | It *did* fail #3755 (the link to #3758). Nobody re-ran it after #3758 merged |
| flow-watch.sh | merge flow, wasted runs on records branches without a PR | #3755 had a PR |
| handover.sh / takeover.sh | items.json acks, unmerged board/tools branches | Do not read GitHub PRs at all |
| waves.py wip | building vs caps; waiting items with no lane | Front door has no R1 id; "waiting with no lane" is hidden while over the cap |

## 5. Enforcement changes, ranked by impact

| Rank | Change | Where (file) | Catches |
|---|---|---|---|
| E1 | **Decision gap check.** List every `P-n` on main and on each open PR that touches DECISIONS.md. Any id missing from main (a hole below main's max, or a row only in an open PR older than 24 h) gives one ACT per id, naming the PR and the cause (label removed / ci red: which check / dirty / batch not covered) and the next command | new `product/tools/decision-gaps.py` (+ `check-decision-gaps.sh` fixtures: hole, PR-only row, all present); called from `lead-watch.sh` step 7 (replaces the newest-id compare); also a scheduled job in `.github/workflows/` that posts on the PR | A1, A8, B1 |
| E2 | **One ACT per records/decision PR over 24 h, never combined** (12 h when it touches DECISIONS, RULES, BACKLOG* or CAPABILITIES), with its blocker and the fix command. Activity by bots and "Parked:" comments does not reset the clock | `product/tools/known-failures.py` `t_records_age` (list every PR; drop the 5-name cap) and `known-failures.tsv` (12 h row for decision files); `product/tools/sle-watch.py` `evaluate()` (exclude bot and "Parked" comments from activity; a new target "D" for decision PRs) | B1–B14, A7 |
| E3 | **Hand-over gate from GitHub, not prose** (A504 (1)(2)). `handover.sh` writes a generated "Owed on GitHub" list into the block: open records/decision PRs, unanswered "Question for the tech lead", approved heads without the label, parked PRs past their condition, and STATE "owed/next" items. It refuses (exit 2) unless each has an `Owner:` line. `takeover.sh` refuses until the new Lead acks each one | `product/tools/handover.sh` step 1, `product/tools/takeover.sh`, `check-handover.sh` (fixture: an open records PR with no owner line → exit 2) | Root cause 1; every class |
| E4 | **Stop-hook rule.** The Lead's turn cannot end while a records/decision PR is over 24 h with no line from this session ("Lead N: <next step> by <IST time>") | `product/tools/stop-check.sh` (next to the A498 product-line rule from #4381) + `check-stop-check.sh` case | B, D1 |
| E5 | **Front-door stages counted like Release 1.** Give PF-33's chain an R1 id in `design/waves.tsv` and a row in `qa/CAPABILITIES.md`, build OS-79 (ACT while any stage has no lane or board line) and OS-80 (`Release 1 not done: PF-33 not Works`), and add a STATE "front door stages: n of 4 Works" line measured each check beside the A498 product line | `design/waves.tsv`, `qa/CAPABILITIES.md`, `product/tools/lead-watch.sh`, `product/tools/founder-report.py`, the product-line tool from #4381 | A3, A4, C1 |
| E6 | **Every decision with work has a row or a reason.** decision-impact.sh: drop the blanket `Kind: scope` exemption. A row that names R1 ids or "rows" must have a BACKLOG/CAPABILITIES row citing it, or the words "No row: <why>". A `Kind: workflow` row that says "enforced by code" must name an OS-/LR- row, and that row cannot stay Open past 3 days without an ACT. Run it on main plus every open records PR | `product/tools/decision-impact.sh`, `check-decision-impact.sh`; lead-watch step for OS rows reading `design/os-backlog.md` | A4, A6, A7, root cause 6 |
| E7 | **Parking with a condition, not a date.** A park comment must name a resume condition (a decision id, item or account step) and an owner that is a lane or item. When that condition's decision lands, lead-watch lists the PR as an ACT | the LR-082 park tool (cleanup lane), `product/tools/sle-watch.py` (reads `Resume-when:`), `product/tools/lead-watch.sh` | D, C5, B6, B10 |
| E8 | **Batch failures caused by other PRs fix themselves** (OS-05): a bot writes "Batch failures covered" when the PR's own full run is green, then relabels and requeues | `.github/workflows/` queue-gate / label-guard (OS-05; #4404 fix-forward) | Root cause 3 |
| E9 | **Unique ids.** A new BACKLOG row id that already exists in BACKLOG*, `history/BACKLOG-done-*` or a merged PR title fails the records check | `product/tools/check-docs.sh` (or a new `id-unique.py` called by it) | A2 |
| E10 | **"Waiting with no lane" ACT shown even over the WIP cap** (as one line naming each open-wave item with no PR and no lane) | `product/tools/waves.py` `wip` | C2–C4 |

Do first: land #4413 (renumbered, A2), merge #4409, close B2/B3/B13/B14, answer D1, then build E1–E3 in one lab lane. E1 and E2 are about 1 PR each; E3 and E4 one PR together.
