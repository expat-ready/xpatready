# Autonomous run to 10:00 IST 13 Dec, and what stops unattended work (Lead 11, 12 Dec 17:4x IST)

Founder ask A628 (typed to Founder desk 25 ~17:3x IST 12 Dec, word for word): "set up yourself for complete 24-hour autonomous work ... plan for the next 12 hours ... tomorrow morning, 10 o'clock. Till 10 o'clock, you can plan everything, shaping, planning, building, the dependency on me ... And any rule which stop autonomous work, any rule, any night rule, anything, right, which stops you, check all of these things and let me know. And also check whether enforcer is working perfectly fine, my lab is perfectly fine".
Sources: night/NIGHT-LIST.md (night 2026-12-13, 12 rows started 17:3x IST on his "you can start all 12 now"), BACKLOG waits-on columns read 17:2x IST, qa/golden-journeys-2026-12-12.md, design/shaped-ui-security-2026-12-11.md. Times are forecasts, not promises; the Lead re-measures at every 10-minute check.

## (a) The plan to 10:00 IST 13 Dec

**Rule for every wave:** keep at least 8 lanes building. When a lane's PR is queued, the desk starts the next row of the next wave (founder's standing go, 12 Dec 17:3x IST). One row per session, the brief written by the Lead first (`night/briefs/`), `night-list.py check` exit 0.

| Wave | When (IST) | Rows | Why / waits on |
|---|---|---|---|
| 1 (running) | started 17:3x | CS-98a, QA1076-DOOR, CP1-PORTAL-TODO, RQ-03, RQ-07, AG11-DEACT, PL-10, ADOPT-05, PL-14, SELECT-FOLDER-EXACT, SHAPE-GJ7, SEC-3 re-run (poll #6529) | GJ7, GJ10, GJ11, GJ13, GJ14 and the UI chain head (A627) |
| 1b (running, separate) | now | staging wall-firm fix (session_01Ln6TiShaMoyCiC9uFNtPWk); a fresh #6571 C6.4 root-cause lane | Works 110 (R1.5); GJ12 |
| 2 | ~21:00-24:00 | CS-98b (after CS-98a) · ADOPT-13 (after ADOPT-05) · AG11-DOCCHASE (after #6571 AG9-REQUEST) · AG7-LINK and CP1-EMPLOYER (after SHAPE-GJ7's rows are approved by the Lead) · AG1-LEAVER (if AG1-LICENCE is on main; else its shaping) · AG18-CASE (AG7-IMPORTCASE merged #6424; needs AG18-CLOSEDa) · ENF-C13-AUTHOR (pipeline, founder merge) | GJ7 chain, GJ12, GJ13, GJ3, the broken C13 check |
| 3 | ~01:00-05:00 | CS-98c (after CS-98b) · PL-22a (after PL-10 and ADOPT-05 merge AND the founder's early look, P-223) · PL-12 (only if PL-3b is resolved) · AG17-OFFER (after CS-98b) · qa after-merge rounds for everything merged | GJ7, UI (A627) |
| 4 | ~05:00-09:30 | qa milestone golden-journeys re-score on main (all 15) · qa capability R1.5 after the wall-user real run · CS-98d (after CS-98c) · PL-22b (after PL-22a) · morning records PR (STATE, night-started ids, Works count) | the 07:50 founder read; Works 110 |

**Shaping ahead (Lead, between checks):** approve SHAPE-GJ7's rows into BACKLOG (records PR); write briefs for waves 2-3 by 21:00; shape the R1 item for SA1B-KEYDATES and SEC-5 (held tonight: no R1 item, brief-check refuses them).

**What needs the founder (one batch tonight before he sleeps, one at 07:50):**
1. Tonight: the PL-22a early look (P-223). The Lead sends 5 screenshots of PL-21's recommended set; his "yes" or one change. Without it PL-22a cannot start and UI-complete moves past Tue 15.
2. Tonight, when the wall-firm fix merges: click Run workflow on staging-wall-user.yml, branch main, dry_run ticked; when green, the real run (dry_run unticked). Then R1.5's 5th clause, then Works 110.
3. When green: merge SELECT-FOLDER-EXACT (pipeline file; Claude Approvals blocks it by design), then #6564 IJ-3 re-runs `fast`.
4. 07:50: merge ENF-C13-AUTHOR, #6527 DD-3 (parked, deploy.yml), and any other founder-merge PR the night left, listed in the morning report.

## (b) What stops or stalls unattended work overnight

| # | Rule or hook | What it stops | Proposal |
|---|---|---|---|
| 1 | Sessions start only in a turn the founder typed (P-348 (5)); a cron or peer turn can only leave a card | New lanes after he sleeps | **Fix:** a standing night go: the desk may start rows already on a checked night list (or a wave list) as lanes finish, without a new typed turn. His "you can start all 12 now" covered tonight's 12 only. |
| 2 | Lane hook P-911: lanes may write only their own draft PR and comments, so a lane cannot dispatch a workflow | The staging wall-user run, the k6 run (load-sec3), the ZAP scan; each waits for his click | **Fix (founder merge):** an allow-list of staging-only, dry-run-first workflows (staging-wall-user, load-sec3, zap-baseline) that the Lead or desk may dispatch, with dry_run first; production never. Or keep, and the desk batches his clicks. |
| 3 | Founder-merge files: .github/**, .mergify.yml, guard scripts, .claude/** are `claude: blocks` (founder, 3 Dec) | Any pipeline fix waits for his merge (SELECT-FOLDER-EXACT, ENF-C13-AUTHOR, #6527) | **Keep** (the gate's own safety); batch them for 07:50 with one link list. |
| 4 | Agents may not edit guard limits (classifier refused #6564's limit edit 3×) | #6564 | **Keep**; route through real fixes (SELECT-FOLDER-EXACT). |
| 5 | Enforcer C13 "money after-read overdue": after-read-owed.sh refuses a read line from the PR's author, and every PR and Lead comment come from the founder's account | Stays red forever; each Lead re-reads 10 merged money diffs | **Fix:** row ENF-C13-AUTHOR: count LEAD_LOGINS readers even as author; make LEAD_LOGINS readable (queue-blocked.py prints "LEAD_LOGINS unreadable", so it offers no merge). |
| 6 | `night-list.py started` has no "skipped" state | Standby rows skipped on purpose read as MISSED START | **Fix:** allow `skipped: <reason>` in the Started cell. |
| 7 | brief-check.sh refuses a brief whose row has no R1 item (Item: R1.x) | Additional-requirement rows (SA1B-KEYDATES, SEC-5) cannot be briefed | **Keep** for Wave 1 then 2 (P-760 order); the Lead maps an R1 item or the founder names the rows he wants anyway. |
| 8 | Message cap: only a typed founder turn resets it; after many peer/side-session messages, notes wait | The desk ↔ Lead chain can freeze overnight | **Fix:** checks run on the Lead's own cron (they do); desk sends one batched note per hour, not per event. |
| 9 | Cloud lanes are not woken by SendMessage; an idle lane needs its prompt box | A lane that stops mid-row sits idle | **Keep** nudge-lane.sh (claude -p --cloud, once per lane per hour) and the desk's browser. |
| 10 | Leads fill their context in about an hour today; each hand-over needs a standby (P-286) | A gap if both standbys die | **Keep** two standbys (Lead 12, Lead 13 run); the Lead hands over at ~70%. |
| 11 | Mac start preflight (disk ≥ 7 GB, load ≤ 16, < 4 test copies); disk 10 GB free | Mac starts stop below 7 GB; lanes pause tests below 3 GB | **Fix (his click):** clear Chrome's cache (~2 GB) and remove the clever-lamarr worktree; cloud lanes are not affected. |
| 12 | Auto-mode classifier refusals (a push and curl in one command; desk closing a PR "undermining oversight") | One step at a time | **Keep**; split commands; a refused step goes to him, never around it (P-892). |
| 13 | lead-sync merges main mid-turn and resets uncommitted tracked edits (seen again 17:3x IST tonight on night/NIGHT-LIST.md) | Lost work if not committed | **Keep**, with the habit: edit and commit in one command. |
| 14 | Lead Bash hook F-7Nov matches a guard script's name anywhere in a command, even in a note's text | A note write refused | **Fix (small):** match only when the script is executed. |
| 15 | P-175 live AI off and US$0 in lanes; P-1006 no spend until funding | Nothing tonight | **Keep.** |
| 16 | Weekly plan 55% used; subscription renewal (3 Dec night stall) | A stop if a limit hits | **Keep**; the desk checks usage and renewal (its own check). |

**Enforcer:** running every 15 min (runs at 17:09 and 17:24 IST reported to Lead 11 and Desk 25). Its own faults found tonight: C13 (row 5), C09 "unreadable" because of LEAD_LOGINS, and C16 counts building lanes from a stale app view (it read 0 while 3 were building). The desk checks the scheduled task and model.
