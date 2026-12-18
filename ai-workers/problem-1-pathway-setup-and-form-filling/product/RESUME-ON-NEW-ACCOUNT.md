# Resume on the new account: the standing runbook (account-switch lane, 11 Dec 2026)

Every Claude account switch follows this page. It is kept current by the account-switch lane until the switch is done. The Lead or desk fills §6 (the lane manifest) at T-2h. The step list that `tools/switch.sh` enforces (AS-1 … AS-11) and the ledger of past switches are in `rules/account-switch.md`. This page adds the timing, the inventory and the founder's clicks. It does not repeat them. The 8 Dec manifest that stood here is in git history (`git log -p -- product/RESUME-ON-NEW-ACCOUNT.md`).

**Switch NOW, Fri 18 Dec ~15:00 IST (founder via Founder desk 6, weekly ~89%): §6 "NOW" block (Lead 19).** Earlier: **Next switch: Wed 16 Dec MORNING or at 97% weekly, whichever comes first (founder, typed 22:42 IST via desk 1: "We'll switch it tomorrow morning or at 97%", by the complete standing process, nothing lost; it replaces the early-tonight plan). Earlier at 22:3x (Lead 4; the founder: "we'll do the account switch and we'll have 100% again", follow the standing runbook "so that nothing get lost", "speed it up"). Weekly 80% at 22:37 IST, ~2.7 points/h; 94% would land 02:00-03:00 IST while he sleeps (the 11 Dec stall). The desk names the exact minute. AS-1 done by Lead 4: STATE Lead 4 block, §6 "Tonight" manifest, every lane told to leave a "Hand-over:" comment; ledger row written by hand (close-prep refuses under 94%).** The lines below are earlier switches, word for word.
**Next switch (Lead 11, 12 Dec 17:5x IST; the founder's ruling via Desk 25): only if the weekly meter reaches 95% before Thu 17 Dec 04:30 IST (its reset); meter 57% at 17:5x IST 12 Dec.** Pace 8 lanes (founder "Pace to 8 lanes"); over 85% pace to 5 and tell him. At ~90% the T-2h steps (fill §6 manifest, hand-over lines from every cloud lane); at 94% `switch.sh close-prep`; at 95% stop starting rows, desk brings the T-0 founder clicks. Founder: "if it hits 95 before 10 a.m. tomorrow, we can stop the work at 95%, and we will be doing the account switch". 6 Dec lessons at minute 0: "Check repository status" for expat-ready/xpatready, the canary push proving `gh api user`, Opus 5.5 medium in the composer, cloud-setup.sh.
Earlier Next-switch line (11 Dec, word for word): **Next switch: TODAY Fri 11 Dec, T-0 ~09:40–10:10 IST at ~95%** (re-timed 06:1x IST: the meter read 81% at 06:08 IST, rising ~3–4%/h; it was planned for Sat under P-995). Resets Tue 15 Dec 10:30 IST. Compressed timing for today: **06:15** the T-24h round (every cloud lane gets the hand-over ask in its prompt box, lines due by **09:00**); **08:00** the desk exports the review doc, and the tracker if the founder agrees; **~09:00 (~92%)** T-2h steps 2, 3 and 5 (fill §6, record the hash, push the hand-over lines of quiet lanes); **at 94% (~09:25)** `switch.sh close-prep` (it refuses under 94%); **~09:40** T-0. Goal unchanged: everything running again within 10 minutes of the founder signing in.

**Proof that the new account is up:** `bash product/tools/check-account-switch.sh --old <hash> --since <T-0 ISO>` prints PASS or FAIL per item (see §3, T+10).

## 1. Inventory: what lives where, and what does NOT carry over

Sources: the official docs, read 11 Dec (code.claude.com/docs/en/ memory, authentication, desktop-scheduled-tasks, routines, claude-code-on-the-web, cloud-environments, mcp, artifacts; support.claude.com 11175166, 11647753), plus the live state read 11 Dec 05:3x IST.

| Thing | Where it lives | Carries over? | What to do |
|---|---|---|---|
| Repository: CLAUDE.md, AGENTS.md, `.claude/` skills, agents, hooks, settings, all records | GitHub | **Yes** | Nothing. GitHub is the memory (P-557). |
| User folder on the Mac: `~/.claude/` (CLAUDE.md, settings, memory folder `projects/*/memory`, local plugins, `xr-switch/` state) | This Mac | **Yes** (same Mac, same folder) | Nothing. Never `/logout` with a different `CLAUDE_CONFIG_DIR`. |
| Desktop scheduled task **enforcer-15min-2** (`~/.claude/scheduled-tasks/enforcer-15min-2/SKILL.md`, cron 14,29,44,59) | This Mac | **The file stays.** It runs as whichever account is signed in (not documented). | At T+5: `list_scheduled_tasks`, then "Run now" once. It must report to the new Lead. |
| Session crons (CronCreate, `/loop`): the Lead's 30-min check, the desk's checks | Inside each session | **No.** They die with the session. | The new Lead and desk create their own (AS-5). |
| Cloud scheduled tasks (claude.ai/code routines). 11 Dec: 20, all one-shot PR reminders made by lanes, 2 enabled | The old Claude account | **No** (routines belong to the account) | Do not recreate. The lanes restarted on the new account set their own. |
| Cloud lanes (claude.ai/code sessions). 11 Dec: 16 active, 6 of them quiet over 24 h | The old Claude account | **No.** The new account cannot see or steer them. | By **Sat 12:00 IST** each one is merged, or has a pushed PR (branch head = PR head) whose last comment is the `Hand-over:` line of §3 T-24h step 2. §6 lists what to restart. |
| Cloud environments (personal; no setup script, no variables, no secrets) | The old Claude account | **No** | Recreate the 3 at T+5 from the table below (names and allowed hosts). Lanes run `product/tools/cloud-setup.sh` at start. |
| Claude GitHub App link (the cloud lanes' push credential) | The Claude account and GitHub | **No.** On 6 Dec it cost ~3 h. | Founder: Plugins → GitHub → Disconnect → Add (§2, F3). Proven only by a canary push. |
| Connectors on claude.ai: GitHub (built-in), Google Drive. Gmail is not active. | The old Claude account | **No** | Google Drive only if a task needs it. P-445 keeps unused connectors off. |
| claude.ai plugins: Engineering, Auth0 | The old Claude account | **No** | Not needed by the pipeline (repo skills cover it). Re-add only on need. |
| Artifacts: **Release 1 tracker** https://claude.ai/artifact/MK8d3QyvQJK3MSrbTsxvK8 (read: owner, data in its database: 40 documents, ~100 KB) | The old Claude account | **No.** Owner-only; editors need a Team or Enterprise share. | **Founder yes, 11 Dec ~06:3x IST: export and rebuild, kept live (not read-only).** Done 11 Dec: the desk saved its source (index.html, check.js, 11 JSON datasets) to `tracker-export/` in the desk notes folder; the desk also pushes it to the private repository before T-0 (P-557: never only a local folder). T+30: the desk rebuilds it on the new account from that export, keeps it live, and sends the founder the new link. |
| Claude Docs (the review doc) | The old Claude account | **No** | T-24h: the desk names the doc link in its hand-over note and exports it to Markdown in the private repository. |
| Local sessions in the app sidebar (Leads, desks, standbys, Enforcer runs) | This Mac | **They stay listed.** Anything resumed, or woken by a timer or Remote Control, runs on the new account. | AS-2 and AS-6: delete timers, archive them all before the founder switches. |
| Built-in browser's claude.ai sign-in | The browser pane | **No** (lost at the switch and at an app restart) | F4: the founder signs in once in the pane. |
| claude.ai composer defaults | Per account | **No.** A new account opens on Fable 5.2 / High (6 Dec). | T+5: the desk sets Opus 5.5, effort Medium, once. |
| Weekly meter | Per account | New meter | AS-4: `get_usage` at minute 0. Above 5%: stop and ask the founder. |

Cloud environments to recreate (claude.ai/code → environment menu → Add environment; network: "package managers and custom"; no setup script, no variables):

| Name | Allowed hosts |
|---|---|
| xpatready | docs.aws.amazon.com, docs.stripe.com, help.clio.com, central.xero.com, help.lawpay.com, support.practicepanther.com, support.freshbooks.com, canada.ca, www.canada.ca |
| xpatready (provincial sources) | canada.ca, www.canada.ca, www.ontario.ca, www.welcomebc.ca, www.alberta.ca, www.saskatchewan.ca, immigratemanitoba.com, www.immigratemanitoba.com, docs.aws.amazon.com |
| xpatready-design-sources | www.w3.org, design-system.service.gov.uk, designsystem.digital.gov, www.nngroup.com, developer.mozilla.org, help.salesforce.com, www.lightningdesignsystem.com, support.clio.com, linear.app, www.notion.com, m3.material.io, atlassian.design, carbondesignsystem.com |
| Default | none (most lanes ran here on 11 Dec) |

## 2. Founder checklist: only the steps that need you

| # | When | Where (link) | What to press |
|---|---|---|---|
| F1 | T-0 | Claude desktop app → your name (bottom left) → Log out, then sign in to the new account. In Terminal, `claude auth status --text` must show the new account; if not, run `claude /login`. | Sign in, password, 2FA (yours alone) |
| F2 | T-0 | https://claude.ai in Chrome: avatar → Log out → sign in to the new account | Sign in |
| F3 | T+2 | https://claude.ai/plugins/yours → **GitHub** → **Disconnect**, then **Add** (or **Connect**), and approve on github.com as your own GitHub account. If it offers "Reconnect GitHub App" / "Re-link GitHub" for `expat-ready`, press it. | Disconnect, Add, Authorize (an access grant: your call) |
| F4 | T+3 | The app's browser pane (the desk opens https://claude.ai/login there) | Sign in once |
| F5 | T+5 | Any permission prompt the new desk or Lead shows (scheduled task, connector, folder) | Allow or Deny. Agents never press these. |
| F6 | only if needed | https://claude.ai/plugins/yours → Google Drive → Connect | Only if the desk says a task needs Drive |

Everything else (archiving, environments, composer model, lane restarts, the tracker copy, checks) is done by the desk and the Lead.

## 3. The runbook

**T-24h (Fri ~12:00 IST, or when the meter forecast says 97% within 24 h).** The desk owns it.
1. The Lead sets "no new tooling lanes". Product lanes go on.
2. Every cloud lane is told, by its own prompt box (idle lanes miss PR comments, 9 Nov): "finish your step, push, open or update the PR, post, as the PR's last comment, `Hand-over: done <what is finished> / next <the one next step> / head <full sha> / restart yes|no`; by Sat 12:00 IST". No cloud lane survives the switch: only the pushed branch and the PR do.. The desk ticks them off in §6.
3. The desk writes its hand-over note (desk links, the review doc link, the tracker's collection names) and exports the review doc (§1).
4. The account-switch lane re-reads this page against the live state and fixes any gap.

**T-2h (~95%).** The old Lead owns it (AS-1, AS-2).
1. `bash product/tools/switch.sh close-prep <pct>`: STATE and this page pushed, the ledger row written.
2. Fill §6 from the sessions API (title, branch, PR, next step, restart yes/no). Push.
3. Record the old account's hash in the hand-over note: `bash product/tools/check-account-switch.sh hash`.
4. Desk: refresh `tracker-export/` (index.html, check.js, the 11 JSON datasets) so it matches the live tracker, and push it to the private repository; private-sync.
5. Lanes with no push in the last hour and work left: the Lead pushes their hand-over comment from the PR head. Nothing lives only in a session.

**T-0 (97% or Sat 12:00 IST).** Order matters: old sessions run on the new account if they wake.
1. Old Lead and desk: delete every CronCreate timer; Enforcer task **paused** (`update_scheduled_task enabled:false`); rename themselves "(ended)"; archive every Xpatready session (standbys and Enforcer runs included). The founder's other projects' sessions are his to archive.
2. Founder: F1, F2.
3. Founder opens ONE new local session in this folder and pastes the prompt in §5.

**T+0 to T+10.** The new desk owns it.
1. `get_usage`, then `switch.sh baseline <pct>` (AS-4). Above 5%: stop and ask the founder.
2. Start "▶ CURRENT Lead · Lead 1" (local, Opus 5.5 medium) with this page plus STATE "Start here" as its brief (AS-5). The Lead creates its check cron and sets `current_lead`.
3. Run the claude.ai repository check: Plugins → GitHub → "Check repository status" → `expat-ready/xpatready`. Ask the founder for F3 with the one reason it gives.
4. Founder F4. Then: composer to Opus 5.5 / Medium; recreate the 3 environments (§1).
5. Enforcer: enable, then "Run now"; its report must reach the new Lead.
6. One **canary** cloud lane (Default environment): `gh api user --jq .login`, `gh api repos/expat-ready/xpatready --jq .permissions.push`, then push branch `claude/canary-<yyyymmdd>`. A lane counts as "back" only after this push.
7. `bash product/tools/check-account-switch.sh --old <hash> --since <T-0 ISO>`: every line PASS. A FAIL names its fix.

**T+10 to T+2h.** The Lead restarts §6 in waves of 4 (AS-8, AS-9): same title, same branch, brief "continue from branch <b> and PR <n>; read the PR's last Hand-over line first; run cloud-setup.sh". qa first, then the rows nearest Works. Read `get_usage` after each wave and stop a wave that costs more than 4%. At T+30 the desk rebuilds the tracker from `tracker-export/` on the new account, kept live, and sends the founder the new link. At T+2h: `switch.sh close <pct>` with the lesson row (AS-11).

## 4. Lessons from past switches, as steps

| Switch | What went wrong | Step that prevents it |
|---|---|---|
| 5 Nov | The new account was already at 87%; lanes nearly used it up | T+0 step 1: `get_usage` first; stop above 5% |
| 6 Nov | Old standbys could not run; work found only on GitHub | §6 manifest; nothing left in sessions (T-2h step 5) |
| 9 Nov | An idle cloud lane missed a PR comment (90 min lost); qa read on the wrong model | T-24h step 2: prompt box, not comments; Opus 5.5 for qa |
| 19 Nov | Old standbys cannot run on the new account | T-0 step 1: archive all; the new desk starts fresh standbys only on a typed turn |
| 22 Nov | ~20 sessions started in an hour burned 12%; 13 of 21 lanes started on Fable by default | Waves of 4, meter after each (AS-8, AS-9); composer to Opus 5.5 / Medium at T+5 |
| 26 Nov | Old sessions woke on the new account (39% gone); ~790 lines rebuilt; 9.5 h with nothing moving | T-0 step 1 (timers off, archive) before F1; hand-over lines; switch in daylight, the desk ready |
| 3 Dec | `switch.sh detect` fired with no switch; the sandbox could not write the baseline | Baseline by the desk at T+0. If the sandbox refuses it, the founder runs the one line in Terminal |
| 6 Dec | Cloud lanes got GitHub 403 for ~3 h; the GitHub link pushed as the wrong account; the Default environment had no setup | F3 Disconnect → Add; canary proves the push; `cloud-setup.sh` in every brief; this page read at minute 0 |
| 8 Dec | The switch was never closed (`~/.claude/xr-switch/open` still open on 11 Dec, baseline 12%) | T+2h: `switch.sh close`; `check-account-switch.sh` reports a stale open switch |

## 5. The new-account prompt (the founder pastes it into ONE new local session in this folder)

```
New Claude account. You are the Founder desk and you start the new Lead.
1. get_usage first. Weekly above 5%: stop and tell me.
2. Read product/RESUME-ON-NEW-ACCOUNT.md and STATE "Start here" on origin/main, then the old desk's newest hand-over note.
3. Follow RESUME §3 from "T+0 to T+10", step by step. Do every browser, GitHub and claude.ai step yourself.
   Bring me only sign-in, 2FA, the GitHub re-link (F3) and permission prompts, one at a time, with a recommendation.
4. Stop at T+10 and show me check-account-switch.sh's output.
```

## 6. Lane manifest (filled at T-2h by the old Lead; empty until then)

### SWITCH 18 Dec 15:5x IST (Mac clock): the desk's table, copied word for word by Lead 19 from Founder desk 6's hand-over (desk6-handover-2026-12-18.md), then Lead 19's open items

The NEW LEAD's first act: post this table to the founder with each line's status read from GitHub (PRs, branches), not from this file.

#### 16:4x IST — FIRST THING THE NEW DESK DOES (founder's order, 18 Dec)
On the new account the new desk FIRST shows the founder, in chat, ONE table of everything below (status · owner · next step · ETA), checks each line against GitHub/branch state, and flags anything missing. Nothing drops silently.

| # | Topic (decided 18 Dec) | Decision / status at 16:4x | Owner | Next step |
|---|---|---|---|---|
| 1 | Film 1 | P-1107: all polish, final take Mon 21 (Sun 20 14:00 cut-off → else Tue 22) | Lead | shell lanes UI-1b/4/9/7/10/3/A2/8b/5 |
| 2 | Film 2 | P-1108: keeps LMIA (#7659 approved r3, GJ7) | Lead | #7659 queued when green; CORP-GOLDEN lane |
| 3 | Bugs | P-1109 batches + daily count 21:00; P-1114 bar: before Film 1 14 clusters/65 rows, before R1 23/135, after R1 7/33; 233 open (9 Major) at 15:00 | Lead/qa | QA-RETEST-1218, QA-1420, QA-1421, BB-B, CLUSTER-B/D/G/S running; A, C, K, L briefed with start conditions |
| 4 | Standard times | P-1111 approved, BUT only merge batch is measured (median 55 min, n=40); rest proposed → ESTIMATE-STD replaces with cited healthy medians | ESTIMATE-STD lane | PR tonight, founder merges |
| 5 | Estimation framework | Founder rejects last-24h forecasting. Required: size classes S/M/L (reference-class), dependency graph + CPM with resource limits, Critical Chain buffer (no per-task padding), PR types (records/docs/settings/test/product, each own path, no product suites on non-product), contracts as graph predecessors, tool choice (default OR-Tools in forecast.py, US$0; Gantt view), capacity-lever table, check that fails on hand-typed/stale dates | ESTIMATE-STD cse_018BSQJr1NJLoHhTLUaunTx6 | PR claude/estimation-standard |
| 6 | Stop the line | P-1112; #7698 merged. Today's workflow opens revert PR at once, still needs reviewer+merge → founder YES to 30-min grace + self-merging exact-inverse revert | Lead brief → pipeline PR | founder merges |
| 7 | WIP cap | P-1113 = ≤8 APPROVED-unmerged; #7690 merged but counts OPEN PRs → founder YES to fix wip-cap.py. Quick unblock: founder drafted #6527, #7039; label finish-list (to create) on 7700/7678/7703/7682 | Lead brief → pipeline PR | founder merges |
| 8 | Fast lane | Founder YES: records/decision/docs/pipeline PRs priority high + "founder-click" label, desk pages him when green | Lead brief → pipeline PR | founder merges |
| 9 | Contracts & dependency graph | Agreed earlier for parallel building; never enforced. Founder asks why, and wants deterministic, rule-based enforcement | Lead + ESTIMATE-STD | answer + enforcement in framework |
| 10 | Flaky quarantine gap | c75 skipped in one batch, ran in another (#7728 dropped #7678) | Lead | fix proposal, founder yes |
| 11 | Founder merge slot | #7698 #7690 merged; #7715 ready (label when cap frees); #7691/#7692/#7696 need rebase; #7700 rerun; #7635 red | Lead | |
| 12 | #7667 staging deploy | Diff not run (CloudShell would not load). Lead 18 diff lines in RESUME | desk | CloudShell diff only; deploy on Lead's "deploy" |
| 13 | Account switch | Desk+Lead switch at ~96%; old cloud lanes run on to 100% (they push each step), new account resumes them from branches | founder | 3 steps below |
| 14 | Google | Workspace trial, ₹500 UPI before 28 Dec; Cloud org 958268004839, project expat-ready-sign-in; $300 credit not started | founder | |
| 15 | Artifacts | 8 exported to artifacts-export-2026-12-18/ in this notes folder (234 MB; personas = private repo only) | new desk | republish tracker, try-it-now, UI shell look, req v5.2, one-pager v5.1 |
| 16 | STAGING-STAND-IN-SIGNING prompt | builder self-approve attempt; founder to Deny | founder | |
| 17 | Lesson | CloudShell hang stalled desk 12:5x–14:4x | desk | short waits |

Lanes started by desk 6 today (cloud): REVIEW-7630 cse_018BSQJqsqNKqVKxSqRor3L4; UI-9 cse_018BSQJpn2bZR12nJtwNR8vb; UI-1b cse_018BSQJnkPp3RgiA47HRbg3T; UI-4 cse_018BSQJrqWkYzA4TYp8v2tDJ; REVIEW-7659-R3 cse_018BSQJo3Fa8krUMRHV1XUXc; REVIEW-7634-R2 cse_018BSQJptV35o16aUMHwn7QC; BB-B cse_018BSQJr5eGezgCEdyV3k44P; REVIEW-7630-R2 cse_018BSQJo67yBYmnjanb9TyQx; QA-RETEST-1218 cse_018BSQJokZWjBYdkTeKBrSXY; QA-1420 cse_018BSQJofC3sxFQQGqCgsb8H; QA-1421 cse_018BSQJoCvz3TCZC34BzGxML; ESTIMATE-STD cse_018BSQJr1NJLoHhTLUaunTx6; CLUSTER-B cse_018BSQJrP438Ar18JVpJJ5L1; CLUSTER-D cse_018BSQJoE5h193J5QSx6vX5X; CLUSTER-G cse_018BSQJqq7Qqv6n9EY17ZwsJ; CLUSTER-S cse_018BSQJnim66LjgQUpKdpkU2; CORP-GOLDEN cse_018BSQJs1BAZDeqQN4v5g53T; UI-7 cse_018BSQJo4geteFeZbGCKsUJs.
On the new account these cloud sessions are NOT visible: resume each from its branch/PR per RESUME §6.
- 16:5x IST: founder chose ONE scheduling engine (TaskJuggler vs OR-Tools, lane picks via STANDARDS §1), cross-checked by two textbook bounds (critical-path length; total work ÷ capacity), no Mermaid/Gantt diagram; founder sees a one-screen table. ESTIMATE-STD told. Founder label steps: created/creating label finish-list, adds it to 7700/7678/7703/7682 (keep other labels). #6527 and #7039 drafted by founder.
- 16:5x IST: FOUNDER SWITCHING NOW at 92% weekly. Lead 19 told to push RESUME + hand-over to Lead 20 and end. If Lead 19's "pushed <sha>" is missing, the new desk checks lead/2026-12-17 on GitHub first; this notes file is the backup.
- 15:5x IST (Mac clock; earlier "16:xx" desk labels were ~1 h ahead in error): Lead 19 recorded P-1115/1116/1117; records PR #7743 approved. Desk started PIPE-FINISH-FIRST-3 cse_018BSQJs5SegePn4TwtH29yR (3 pipeline PRs: wip-cap approved-only, auto-revert 30 min, records-first + founder-click; founder merges each). Contracts answer: studio/contracts/ (46 zod files, STANDARDS §6, P-576/P-900/P-905) kept current by lanes, but no check forces contract-first; real collisions are shared SCREEN files (frame.tsx, cases.tsx, App.tsx). Lead proposes row CONTRACT-FIRST (contract PR alone, check fails contract + >3 screen files) after PIPE-FINISH-FIRST-3 — founder decision pending. Founder: Enforcer paused + Lead 11 archived by him; finish-list labels status unknown. Switch waits only for Lead 19's final push (it showed needs_input 15:45).

#### Lead 19's open items at the switch (15:5x IST)
| # | Item | State | Next step |
|---|---|---|---|
| L1 | Records PR https://github.com/expat-ready/xpatready/pull/7743 (Leads 16-19 records, P-1110..P-1117) | approved + labelled; head 338e5c3d plus this commit (re-approve after this push: `lead-pr.sh approve-records 7743`) | new Lead re-approves on the new head, watches it merge |
| L2 | PIPE-FINISH-FIRST-3 (cse_018BSQJs5SegePn4TwtH29yR): brief `design/briefs/switch-2026-12-18/lead19-brief-pipe-finish-first-3.md`, P-1115 cap counts approved only, P-1116 auto-revert 30 min self-merging exact inverse, P-1117 records/pipeline priority high + founder-click | lane running on the old account | resume from its branch; founder merges each PR |
| L3 | wip-cap blocks approved PRs #7700, #7678, #7703, #7682, #7715 | founder drafted #6527, #7039; finish-list label being created by founder | when a slot frees: `lead-pr.sh label 7715`; check the four pass wip-cap |
| L4 | Flaky quarantine gap: check_c75 quarantined (skipped) in batch #7729, ran and failed in batch #7728 at the same time on main f423401; #7678 requeued with cover line | measured once | read pr-suites quarantine handling per batch; fix proposal to founder (pipeline PR) |
| L5 | Contracts answer (sent to desk): studio/contracts/ 46 zod files, STANDARDS §6, P-576/P-900/P-905, kept current by lanes (83 commits since 11 Dec); no check forces contract first; real collisions are shared screen files | row CONTRACT-FIRST proposed | founder decision; fold into ESTIMATE-STD's dependency graph (table row 9) |
| L6 | Why contracts + dependency graph were never enforced (founder asks) | answer below | post to the founder |
| L7 | ESTIMATE-STD (cse_018BSQJr1NJLoHhTLUaunTx6) told by Lead 19 (16:2x) to replace proposed standards with cited healthy medians; by desk (16:5x) ONE engine (TaskJuggler vs OR-Tools, STANDARDS §1) cross-checked by critical-path length and work ÷ capacity, no diagram | running | post the capacity page on its PR (`reports/2026-12-18-standard-capacity-model.md`) if the lane has not |
| L8 | Lanes answered 16:1x: CLUSTER-S (QA-248 words, not a DOB field; close #7745; QA-433/284/313 to retest), CLUSTER-D (QA-1111/1122 to retest if fixed), STAGING-RECORDING-CONFIG (follow-up row STAGING-WALK-SCREENSHOTS), AG1-RECOVER (wait for cap fix) | sent | check each PR |
| L9 | Follow-up rows owed: LMIA-FILE-NO-ACCESS, BRANDING-NOT-SET-WORDS, STAGING-WALK-SCREENSHOTS, QA-248 date-of-birth field | not written | add to BACKLOG in the next records PR |
| L10 | 12 LEAD-R / cluster AK records rulings | not done | Lead's own records PR |
| L11 | Machines: 60 runs waiting, oldest 55 min at 16:00 check; repo lists only xr-mac-light (online, idle); xr-mac not visible at repo level | asked desk to check org runners | check before restarting lanes |
| L12 | #7667 staging diff | ruled 18 Dec 17:3x IST (Lead 21): no #7667 deploy before the Maple walk; its setting is refused on a stack with its own domain, and live staging already has the sender and the grant (desk 7's read). The diff is a later drift check; still no deploy before the Lead reads it whole | the Maple walk's first step proves the sign-up email |
| L13 | 2 Enforcer skill files stashed in the main copy by the 15:37 sync (`git stash list`: "lead-sync 2026-12-18 15:37 IST"): the stale pre-merge copies; main's versions are in the tree | leave the stash; drop it once `git diff stash@{0}` shows only the old text | none urgent |

#### Why the contracts and the dependency graph were never enforced (Lead 19's answer for the founder)
* **Contracts first was agreed as text, never given an enforcer.** P-576 (14 Nov, order of work: "contracts, ports with fakes, schema first") is listed in `rules/goal-and-order.md` with enforcement "prose", meaning no check. P-900 and P-905 (4 Dec, parallel and stacked parts, "contract first") are rulings for one chain each, applied by the Lead in briefs. STANDARDS §6 "Contract first" is a Must checked only by the reviewer's reading. "Enforce rules, not text" (19 Nov) came after P-576, and P-576 was never revisited.
* **A dependency graph was never a decision.** No DECISIONS row names a dependency graph or a depends-on field (searched 18 Dec). Order lived in briefs and STATE as start conditions ("after UI-9", "frame.tsx serial"), written by hand, so nothing could check them or compute a critical path.
* **What enforces it now:** ESTIMATE-STD (table row 5) builds the graph with contracts as predecessors and a check that fails on hand-typed dates; row CONTRACT-FIRST (L5) adds a PR check. Both are proposals until merged.

### NOW: Fri 18 Dec 2026, filled by Lead 19 at 14:5x IST (switch NOW, founder via Founder desk 6; weekly 89% at 14:52 IST on claude.ai). This block replaces the 15 Dec block below for this switch.

**Read first on the new account:** STATE "Start here" (Lead 19 line), then `design/briefs/switch-2026-12-18/lead18-handover-2026-12-18.md` (the Lead 18 hand-over, owed list in order). Every brief named below is in `design/briefs/switch-2026-12-18/` (copied from the desk's notes folder so nothing lives only on the Mac, P-557). Founder decisions in force: P-1107 (Film 1 keeps all UI polish, final take Mon 21 Dec), P-1108 (Film 2 keeps LMIA), P-1109 (bugs in batches, daily count); film-path lanes sit outside the 5-lane cap up to 14 open product PRs until Film 1 is recorded (founder "YES" to desk 6, 12:5x IST, a P-1093 exception; DECISIONS row owed by Lead 19).

**Push round, 14:52-14:54 IST (Lead 19 typed in each lane's claude.ai prompt box, message seen in the transcript):** UI-4, UI-1b, UI-9, CS-98s1a were the four lanes still running. Each was told: finish the step, commit and push, check `git ls-remote`, post ONE PR comment starting `Hand-over:` (branch, full head sha, done, left, next), stop. Every other lane in the 14:49 IST app view was idle with its work pushed (`state/app-view-latest.txt`). **On the new account, read each PR's last `Hand-over:` comment before restarting its row.**

**1. Lanes to restart (one fresh cloud lane per row; Opus 5.5 medium, US$0; P-608):**

| Row | Old session | Branch / PR | Head at 14:56 | Next step | Brief |
|---|---|---|---|---|---|
| UI-9 case tabs with own addresses | session_018BSQJpn2bZR12nJtwNR8vb | `claude/ui-shell-c-ui9-case-tabs` (no PR yet) | f8e546c3be | its Hand-over line; browser check, then PR | `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-9.md` |
| UI-1b test helpers, then crumbs | session_018BSQJnkPp3RgiA47HRbg3T | `claude/ui-shell-tests-helpers` (no PR yet) | 6c66b7cc29 | its Hand-over line | `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-1b.md` |
| UI-4 header colour, then header look | session_018BSQJrqWkYzA4TYp8v2tDJ | `claude/ui-shell-e-ui4a-header-colour` (no PR yet) | e7754eb1a1 | its Hand-over line (contract test written) | `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-4.md` |
| CS-98s1a LMIA slice + demo clock (Film 2, P-1108) | session_018BSQJox4ZFzZvkweR9bYww | https://github.com/expat-ready/xpatready/pull/7659 | bf129f0508 (round-2 Musts fixed in df19769c, held unpushed until round 3: told to push; not yet pushed at 14:56) | round-3 fresh reviewer | `design/briefs/switch-2026-12-18/lead18-brief-review-7659-r3.md` (reviewer) |
| UI-6 case header | session_018BSQJoYj7qP8SGyk9u1bGV | https://github.com/expat-ready/xpatready/pull/7634 (draft) | c025faf219 | fresh diff-only reviewer round 2 | `design/briefs/switch-2026-12-18/lead18-brief-review-7634-r2.md` |
| UI-SHELL-B (UI-5 after #7631) | session_018BSQJsFbaskhzcDiyZYV1o | `claude/ui-shell-b-ui5-hold` | 221515416e | UI-5 only, after #7631 merges | `design/briefs/switch-2026-12-18/lead17-brief-ui-shell-b.md` |
| UI-8 open-a-case panel | (lane of #7679) | https://github.com/expat-ready/xpatready/pull/7679 | a88d0f9d | its own reds (check_runtime_r1c, check_pl10_tokens), then UI-8b | Lead 18 answer on #7679 |
| UI-2 menu look | (UI-SHELL-A lane, stops after UI-2) | https://github.com/expat-ready/xpatready/pull/7677 (draft) | 2b6e3989cc | finish UI-2; UI-3 and UI-4 are other lanes | Lead 18 answer on #7677 |
| STAGING-STAND-IN-SIGNING | session_018BSQJoEK686sqcrNtToUGD | https://github.com/expat-ready/xpatready/pull/7703 | 05745fea4b | was waiting on a founder Bash prompt; requeue after #7725 | - |
| SE2-TEAM-REFUSAL-WORDS | (runtime lane) | https://github.com/expat-ready/xpatready/pull/7723 (draft) | 59cce98782 | review | - |
| SOCIAL-SIGN-IN a/b/c | session_018BSQJou2juepuAPruqvsNJ (ended) | #7585 a61755f7, #7588 5171aa8c, #7591 61c03e97 | as listed | after Sunday (P-1102) | - |

**2. New lanes to START on the new account (speed plan, Lead 17, checked by Lead 18; outside the 5-lane cap):** UI-10 (`design/briefs/switch-2026-12-18/lead17-speed-brief-UI-10.md`, starts when #7572 merges), UI-7 (`design/briefs/switch-2026-12-18/lead17-speed-brief-UI-7.md`), UI-3 (`design/briefs/switch-2026-12-18/lead17-speed-brief-UI-3.md`, when #7677 merges), CORP-GOLDEN (`design/briefs/switch-2026-12-18/lead17-speed-brief-CORP-GOLDEN.md`), BB-B (`design/briefs/switch-2026-12-18/lead17-speed-brief-BB-B.md`). Reviewer lanes: REVIEW-7634-R2, REVIEW-7659-R3 (briefs above).

**3. In the merge queue or waiting (no lane needed; Mergify carries them over):** #7725 (main-red fix, a9e3607d, queued; the Lead's hand merge was refused: founder click only) → then requeue #7703, #7631 (needs its "Batch failures covered:" line), #7708 if bounced. Queued: #7714, #7708, #7681, #7674, #7678, #7572, #7719 (Lead records). Approved, not queued: #7700 (AG1-RECOVER), #7682, #7680, #7630, #7627.

**4. Founder 20:00 IST slot (pipeline/gate files):** #7635, #7698 (MAIN-GREEN-3), #7700, #7715 (gate file staging-reset.ts), #7690/#7691/#7692/#7696 (ENFORCE-FINISH-FIRST 1-4). Re-check heads first: #7690 b3905dce, #7691 18e66dbc, #7692 4577bee2, #7696 bd72fa91, #7698 1853458b, #7700 b525d80e, #7715 a206c949.

**5. 🔴 Owed: #7667 staging diff.** #7667 (SES sender fix) merged; staging NOT deployed. Live staging is DOMAIN mode (zone staging.lab.expatready.com); `design/briefs/switch-2026-12-18/lead17-staging-ses-deploy-steps.md` assumed edge mode and is WRONG on that point (Lead 18). The desk runs read-only step A (stack params, ECS desired count, the task definition's PLATFORM_SES_SENDER, SES identities) and step B, the exact `cdk diff xr-staging --exclusively` line in `design/briefs/switch-2026-12-18/lead18-handover-2026-12-18.md` item (1), into diff.txt. **The Lead reads the whole diff before any deploy; never deploy before that.** Then TEAM-INVITE-MAIL-PROOF Part 2 (#7714) is a desk walk.

**6. Other owed items:** pipeline re-measure (SHARDS stays 48 until 2 h after #7725; notes `design/briefs/switch-2026-12-18/lead18-pipeline-numbers-2026-12-18.md` ); LEAD-R 12 bug rulings (speed plan §5); stale PRs over 3 days (#6527 #6987 #6999 #7000 #7064 #7182): close or give a lane; records for P-1105 (Google Cloud org).

**8. After #7725 merged (founder click, 14:5x IST), Lead 19 at 15:00 IST:** requeued #7631, #7703 (shard 41 = the launch-options red, shard 43 = runner could not download Chrome; line posted), #7682 (shard 19 = the launch-options red; line posted); #7700 closed and reopened so its checks run on the fixed main (its only red was launch-options). Approved but red on their own suites, back to their lanes on the new account: #7680 (check_c75_review_page_browser), #7630 (check_bk384_names_browser), #7627 (check_bk3_client_browser): each lane says whether its red is its own or main's, fixes or covers it, and asks for a requeue.

**9. Proving results (founder via desk 6, 14:5x IST: "ALL focus on proving results"):** one qa lane (`/qa after-merge`, Opus 5.5 medium, US$0) restarted first on the new account and kept running; it runs a round on the new main after EACH merge batch lands (Mergify batch = one round), in this order: (a) retests QA-1340, QA-1341, QA-1363 (and every bug whose fix merged in that batch) → BUGS.md status with run evidence; (b) GJ-RESCORE-SCREENS: GJ1, GJ2, GJ3, GJ10, GJ13 walked by screens after the UI-shell parts merge, scorecard file `qa/golden-journeys-<date>.md`; (c) the capability count: one script count of `qa/CAPABILITIES.md` on main, naming the row behind 109 vs 110; (d) Film 1 lines: FILM-1-READY lines re-checked after each shell merge. Numbers move only on qa evidence, never on a merge (milestones count when proven).

**10. Switch POSTPONED to 94% weekly (founder via desk 6, 15:0x IST; the desk sends "switch now").** 15:0x: UI-4, UI-1b, UI-9, CS-98s1a told to continue (seen in each transcript). Speed-plan lanes stay for the new account: open product PRs are about 20 against the 14 cap; room opens as the 8 queued PRs land.

**11. Artifacts the new account must re-create (owner-only on claude.ai, they do not carry over; the desk exports each one's files into `design/briefs/switch-2026-12-18/artifacts/`, except personas: private repository only):** in use: Release 1 end-to-end tracker (aa0affe4, Data type, with its database), Expat Ready: try it now (4f9e64d2), UI shell look: 8 screens (2f1caeb2), Solution 1 requirements v5.2 (240401fd, public link), Solution 1 one-pager v5.1 (47f3dade, public link), Release 1 one-pager v5.0 (efdabbec), one-pager v4.3 (6387c5ac), LAB business review (ba944a3b), Staging personas (b4e9ef3e: sign-in details, private repository only), Screening room (95f349fa), older Release 1 trackers (978cc370, a47edba0: export only). The desk adds any page this list misses (the film and expired-trial pages were not in Lead 19's list at 15:0x). Older pages (before 12 Dec): export only, no rebuild.

**7. Local sessions on the Mac:** Lead 19 (local_efe38e51, check bd9d3991 at :07/:37 dies with the switch), Lead 18 (ending), Founder desk 6 (local_5bdb515f, context 80%), the Enforcer scheduled task. The new desk starts a fresh Lead 20 (RESUME §5); ended Leads 11/17/18 and desks 3/5 get archived.

### Tonight: 15 Dec 2026, filled by Lead 4 at 22:4x IST (for the switch on Wed 16 Dec morning or at 97%, founder 22:42 IST; weekly 80% at 22:37 IST). The Lead refreshes the heads and next steps at every records push until the switch.

**Refresh 07:0x IST 16 Dec (Lead 4, weekly 94%, close-prep):** the desk's switch hand-over is the fuller list and the one to check first: `~/Library/Application Support/Claude/side-session-notes/local_492ca26e-2083-4d57-819d-a5092510871b/desk1-switch-handover-2026-12-16.md` (loss list with safeguards, each lane and PR with its next step, order of work, the founder's open decisions, and a 12-line ACCEPTANCE CHECK the new desk and the new Lead must both pass). Lead 4's state: STATE.md "Lead 4 state, 06:2x IST 16 Dec". Two facts since: the repository variable J57_STRIPE_ACCOUNT IS set (read by the desk in the founder's browser: the enabled test firm, sandbox "New business"), so j_57's red on #7032 has another cause (BACKLOG J57-RED-CAUSE); worktree sweet-rosalind-0c65aa is the PL-6 capture copy, kept until PL-6 is scored (copy qapl6d building at 06:53).

**Refresh 00:4x IST 16 Dec (Lead 4, weekly 86%):** merged since: #7283, #7229, #7284. Lanes added since the table: DEPLOY GRANT #7288 (SA7 lane, session_0142rSKHWHvBFYCcZ9Wa9P6v, head 176e613d54, Lead read posted) · GOLDEN-FAMILY-OPEN session_0142rSKLik718Jm34TDuXSDT (done: golden passes on main, no PR). New heads: #7083 c54a2b7b80 (Lead read posted) · #7279 two fix commits · #7281 75e80a06da (round 3) · #7282 test-list commit pending · #7278 round 3 a8251af. Each lane's next step is its newest "Hand-over:" comment on its PR; the founder's morning steps and the rulings are in STATE's Lead 4 block of 00:4x.

Sources: the claude.ai/code sidebar read at 22:4x IST (Show more expanded) and the 59 open PRs on GitHub (API, 22:4x IST). At 22:4x IST every lane below was told in its prompt box to push and to leave a PR comment starting "Hand-over:" (done, next step, head SHA). **On the new account:** read each PR's last "Hand-over:" comment, then start a fresh lane with that row's brief from STATE's Lead 4 block, one per row. First the founder steps of §2 (GitHub App re-link proven by a canary push, 6 Dec lesson); the composer set to Opus 5.5 / Medium before any cloud start (22 Nov lesson); then start all ready rows together (13 Dec lesson).

| Title | Old session | PR | Head at 22:4x | Next step | Restart |
|---|---|---|---|---|---|
| CS-98c recruitment record and report | session_0142rSKJLKR3hD5fXSNsZSRr | https://github.com/expat-ready/xpatready/pull/7083, https://github.com/expat-ready/xpatready/pull/7192 | eee155f99d, 6de360213c | round 3 (firm-wall census, migration re-date) → fresh exact-head reviews → Lead read | yes |
| Next screens F-10 QA bugs | session_0142rSKGszNJ4e8Eq6jF8iGX | https://github.com/expat-ready/xpatready/pull/7267 | c9e84fabc2 | round 4 (one test line, comment 7742490314) → exact-head review → Lead read → founder line | yes |
| QA-1302 firm frame person context | session_0142rSKGEY73mci6zygUtsQd | https://github.com/expat-ready/xpatready/pull/7272 | 430ab048cc | new head after Lead 3's read at a250f44e87 → new Lead read → founder line | yes |
| RESET-CASE-CLIENT runtime fix | session_0142rSKH1MsCyppcmUadwenZ | https://github.com/expat-ready/xpatready/pull/7229 | 2b65792e39 | in the merge queue (#7280) | no (yes if dequeued) |
| Runtime SE-2 front office resume | session_0142rSKLzSAe5kCZLxVCjRg2 | https://github.com/expat-ready/xpatready/pull/6896 | 506bf93c2d | fresh exact-head review → Lead re-reads the migration → founder line; then SE-6a | yes |
| Film Configurator QA-1303/1313 fixes | session_0142rSKJN1rjHeki32MSx2Wv | https://github.com/expat-ready/xpatready/pull/7276 | aa9a49487d | building | yes |
| Golden clients duplicate record QA-1307 | session_0142rSKJgBmDWGE5wLmaFpAZ | https://github.com/expat-ready/xpatready/pull/7277 | 3b29787739 | round 4 allowed 22:4x | yes |
| QA-1308/1312/1315 fixes (film firm pages) | session_0142rSKHZmmqQoQzWENpxBoT | https://github.com/expat-ready/xpatready/pull/7278 | da5b32f461 | building | yes |
| Film Console QA-1301/QA-1309 | session_0142rSKJic7DBBqMwbnffEjt | https://github.com/expat-ready/xpatready/pull/7279 | 66a3998254 | building | yes |
| BACKLOG row PL-22b screens (now PL-22c) | session_0142rSKJbto1fgRGarDq5X8V | https://github.com/expat-ready/xpatready/pull/7245 | 63d2b59d0c | fresh review → desk Ready → Lead read (70 files) | yes |
| Sample domain staging setup (STAGING-SAMPLE-DOMAIN) | session_0142rSKJ3qUeXbQf5LrCyEgZ | none yet | - | one PR: the "who" migration, then the guarded step (ruling 22:4x) | yes |
| Staff Cognito sign-in endpoint (SA7-AUTH-STG1) | session_0142rSKHWHvBFYCcZ9Wa9P6v | none yet | - | building; on staging Wed 16 Dec 18:00 IST | yes |
| Nightly run 49569948994 failures (NIGHTLY-FIX-1215) | session_0142rSKKqvRbRab2P4ozRPNk | none yet | - | building | yes |
| Post-merge QA testing (qa) | session_0142rSKKApT7aEWCwSXNG7C4 | https://github.com/expat-ready/xpatready/pull/7238 (+ tonight's retest PR) | 6b016e99bd | the 22:5x retest batch | yes |
| Disputes and refunds connection | session_0142rSKLbTZBmfg6Dgw8ss4a | https://github.com/expat-ready/xpatready/pull/7032 | df16a65e8b | founder re-runs the failed jobs + J57_STRIPE_ACCOUNT; migration re-date owed | yes |
| Forms QA batch F2 | session_0142rSKH5Z8fxtR75Hofqbnr | https://github.com/expat-ready/xpatready/pull/6897 | 1b18311838 | reviewer-gate re-run (founder) | yes if still red |
| RDS-OWNER-LOGIN-ROLE runtime | session_0142rSKGFtTjrLgmrQuoifFA | https://github.com/expat-ready/xpatready/pull/7039 | 1b2b0f61a0 | founder merge (deploy file) | no |
| RDS rotation insights setup | session_0142rSKGRDYBM8Bv58HRKnc5 | https://github.com/expat-ready/xpatready/pull/7057 | 7dc6566b7c | draft | yes |
| qa: PL-6 demo capture on the Mac (local) | local_b7eb52ee | - | - | waiting for input since 07:15 IST (a permission prompt is the founder's) | founder's call |

Earlier manifest, 14 Dec (Lead 10), kept word for word below.


Filled by Lead 10, 14 Dec 09:3x IST, for the switch the founder approved at weekly 94% (P-1002). Sources: the app view of claude.ai/code saved 09:21 IST (`state/app-view-latest.json`, 76 cloud lanes) joined with the 103 open PRs on GitHub (API, 09:3x IST). The 13 Dec manifest is in git history. Old `cse_` ids belong to the old account; on the new account each "restart yes" row gets a new lane with the SAME title and SAME branch, brief: "continue from branch <b> and PR <n>; read the PR's last Hand-over line first; run product/tools/cloud-setup.sh; Opus 5.5 medium". A lane counts as back only after its first push.

**First, before any restart:** https://github.com/expat-ready/xpatready/pull/6998 (current_lead/current_desk; founder list first), then the founder's 09:00 list (desk 6 → new desk). Main's red pr-suites (run 49187362898) is the check_pf19p_platform_mail.ts deadlock flake, not a merge: no revert; https://github.com/expat-ready/xpatready/pull/6999 then MAIN-SMOKE-RED-ANCESTRY.

**Paused by desk 6 (restart yes):** S4, R1, F3, QA140 and QA274, marked PAUSED below. **XFA research (restart yes):** the survey and the census; B170j steps 1–6 stay held until their build/buy/extend recommendation reaches the founder (P-1029, on https://github.com/expat-ready/xpatready/pull/6986).

**Queued lane briefs (B17), started on the new account by the Lead with the desk, one at a time:**
* PL-22b (screens): after https://github.com/expat-ready/xpatready/pull/6883 merges; row in BACKLOG.
* P1013-APPROVALS-TOOLS-CUT, P1013-MIGRATIONS-OUT-OF-ALONE, P1013-DEAD-RULES, RUNS-WAITING-JOBS (pipeline): after https://github.com/expat-ready/xpatready/pull/7009 merges, one at a time; rows on https://github.com/expat-ready/xpatready/pull/7021.
* ROUTE-ERROR-RESIDUALS (screens, https://github.com/expat-ready/xpatready/pull/7031) and RDS-OWNER-LOGIN-ROLE (runtime/deploy, Answers Lead ruling (b) owner login role): running lanes, restart yes below.
* FIRM-DAY-PAYMENTS-LEDGER: approved incl. r2-a, starts after https://github.com/expat-ready/xpatready/pull/7012 merges.
* Follow-up rows TOKENS-OUT-OF-PATH, AWS-WAF-STRIPE-ALLOW, STRIPE-PROOF-RECORD-FROM-RUN and RDS-ROTATION-CHECK-GAPS are on https://github.com/expat-ready/xpatready/pull/6986 (06e7671775). Still owed: the SE-2 round-4 Nit and breaker Minor added to row SE2-TEAM-REFUSAL-WORDS (new account's Lead).

| Title | Old session | Branch | PR | Last state (app view 09:21 IST) | Restart |
|---|---|---|---|---|---|
| XFA engine research and tool survey | cse_0193mKovxQ3eX6bruo9eLKWm | claude/evidence-xfa-survey | - | survey PR queued on GitHub; part 3 waits on census lane | yes (XFA research; build/buy/extend goes to the founder) |
| QA696 class per template | cse_0193mKoxULPja8hWc5rEPibt | claude/runtime-class-per-template | https://github.com/expat-ready/xpatready/pull/7011 | PR #7011 full suites running; re-checking at 04:39 UTC | yes |
| PL-22-K5 decision codes and tooltips | cse_0193mKouWcEXVhn6J3PXBvnq | claude/determined-noether-s4s0pa | https://github.com/expat-ready/xpatready/pull/6833 | PR #6833 in merge queue; est. merge 05:18 UTC | no (in queue; yes if dequeued) |
| RDS-OWNER-LOGIN-ROLE runtime | cse_0193mKou4iEzhSU1QCX1ZfhZ | (lane branch; PR not open yet) | - | BYPASSRLS re-run fixed; PR body edit awaits next push | yes |
| Broken signing link error page | cse_0193mKoxJGuNQE99Pc95qoqZ | claude/screens-qa1112-dead-link | https://github.com/expat-ready/xpatready/pull/6880 | PR #6880 skeleton passed in merge queue; waiting on ci | no (in queue; yes if dequeued) |
| Minor batch QA fixes | cse_0193mKov93xtKhsNxSKG8BJ6 | claude/screens-minor-batch-s1 | https://github.com/expat-ready/xpatready/pull/6885 | PR #6885 in merge queue, waiting on ci; merge ~04:33 UTC | no (in queue; yes if dequeued) |
| SEC-2c CSP wildcard | cse_0193mKovcVjDVSkz6WVvjCyF | claude/runtime-frame-src | https://github.com/expat-ready/xpatready/pull/6832 | PR #6832 in merge queue behind #6805; ci running | no (in queue; yes if dequeued) |
| Family questionnaire screening QA-1127 | cse_0193mKotAJKcLYyTHQPqs5Sh | claude/runtime-portal-q | https://github.com/expat-ready/xpatready/pull/6805 | QA-1127 waiting on #6805 merge; next check 05:15 UTC | no (in queue; yes if dequeued) |
| Client agreement signing flow | cse_0193mKoudTV5KcDcLrphziyU | claude/runtime-portal-q | https://github.com/expat-ready/xpatready/pull/6805 | waiting on #6805 merge; watching, then finish #6838 sign | no (in queue; yes if dequeued) |
| AWS-WAF staging setup and testing | cse_0193mKouT3RTgzdPqGnncbuH | claude/runtime-aws-waf | https://github.com/expat-ready/xpatready/pull/7026 | PR #7026 approvals pass; waiting on ci, pr-rules, pr-suites | yes |
| Stripe proof test mode evidence | cse_0193mKovcBcRFa48xev7W7C2 | claude/quirky-cori-2524o8 | https://github.com/expat-ready/xpatready/pull/7025 | PR #7025 reviewer gate red; watching, check-in ~04:20 UTC | yes |
| Runtime · CP1-PORTAL-Q | cse_0193mKouzTHwmTjoUiCTAQD5 | claude/runtime-portal-q | https://github.com/expat-ready/xpatready/pull/6805 | held #6805 fix until Mergify leaves batch #7028 | no (in queue; yes if dequeued) |
| QA881 FIRM DAY MONEY runtime | cse_0193mKowZ48jZeWSSpZtaw8W | claude/runtime-firm-day-money | https://github.com/expat-ready/xpatready/pull/7012 | PR #7012 approval line blocked by hook; re-checking 07:37 UTC | yes |
| M3-UI QA milestone scoring | cse_0193mKowf1JeeuY3XWxUid5c | claude/youthful-faraday-ramgvn | https://github.com/expat-ready/xpatready/pull/6866 | watching #6866, #6880, #6833; next check 03:56 UTC | yes |
| Minor batch QA fixes | cse_0193mKowSr5R7FgHWJhdFcD1 | - | - | waiting for CI | check (no open PR found by the Lead; read the lane first) |
| Minor batch screens QA fixes | cse_0193mKov3Z5bHuxjGD1jEjea | - | - | QA batch: 7 fixes in, 21/21 check green; check-in pending | check (no open PR found by the Lead; read the lane first) |
| SE-2 runtime build | cse_0193mKotoXC9aM3HbBMgXfd2 | claude/runtime-se2-front-office | https://github.com/expat-ready/xpatready/pull/6896 | round 4 approved; decide 2 findings, then sign off | no (round 4 accepted; founder Ready + label) |
| Runtime major bugs batch fix | cse_0193mKowqtu3yNSSYgqfYWxS | claude/runtime-minor-batch-r3 | https://github.com/expat-ready/xpatready/pull/7016 | PR-suites rerun on fb1ba80e0f; will report when done | yes |
| QA274 conditional count forms (PAUSED QA274) | cse_0193mKoxQCbxh6SvgkV1ehdu | claude/wizardly-brown-arhjlg | https://github.com/expat-ready/xpatready/pull/7013 | PR #7013 still draft, no change; re-checking 04:22 UTC | yes (paused lane) |
| Forms QA batch F2 | cse_0193mKotT5cwy3ri6uZL3T2h | claude/epic-allen-uee6v5 | https://github.com/expat-ready/xpatready/pull/6897 | Should I remove the `review: approved` label from PR 6897, post the reason on the PR, and push the conflict fix? | yes (founder removes the label, then the lane pushes the conflict fix) |
| Runtime SA1B-KEYDATES | cse_0193mKowfow864WKKZaH91Bj | claude/runtime-sa1b-keydates | https://github.com/expat-ready/xpatready/pull/6741 | #6741 held in queue behind #6805 census conflict | no (in queue; yes if dequeued) |
| QA332 NO MINOR PROVIDER runtime | cse_0193mKovP7Z2bMfShArmr5BF | claude/runtime-no-minor-provider | https://github.com/expat-ready/xpatready/pull/7015 | PR #7015 approved; waiting on ci, pr-suites, gates | yes |
| Minor batch screens QA fixes | cse_0193mKox8fhzNzm5zspyXpkZ | - | - | QA-186/177/179 fixed with checks; PR merged, 21/21 passing | no |
| Front office major bugs | cse_0193mKow5YuXWA58GPMXALvf | - | - | 3-shard suite running; will restore stray files after | check (no open PR found by the Lead; read the lane first) |
| RDS rotation insights setup | cse_0193mKowySLNkQg2JU3N2NP3 | claude/runtime-rds-rotation | - | round-2 review committed fd2818ad; awaiting RDS-OWNER-LOGIN-ROLE | yes (after RDS-OWNER-LOGIN-ROLE) |
| QA140 release number screens (PAUSED QA140) | cse_0193mKowDTuiSfghGguv633Q | claude/screens-release-number | https://github.com/expat-ready/xpatready/pull/7019 | branch pushed at 246abeaa; paused until desk types resume | yes (paused lane) |
| Forms QA bugs MINOR-BATCH-F3 (PAUSED F3) | cse_0193mKouDpRuNwd3YqGXyM96 | claude/amazing-tesla-pzaerc | https://github.com/expat-ready/xpatready/pull/6938 | lane paused; #6938 held in merge queue behind #6921 | yes (paused lane) |
| QA bug fixes MINOR-BATCH-R1 (PAUSED R1) | cse_0193mKox9FBJYsJbZt1W54Ty | claude/inspiring-cannon-ftirzj | https://github.com/expat-ready/xpatready/pull/6878 | paused by desk; PR #6878 queued, awaiting resume | yes (paused lane) |
| Minor batch S4 QA fixes (PAUSED S4) | cse_0193mKowwMa1vgG8baU9oLvs | claude/peaceful-franklin-7cghov | https://github.com/expat-ready/xpatready/pull/6932 | paused; #6932 pushed, check run pending; awaiting resume | yes (paused lane) |
| QA milestone golden journeys | cse_0193mKow7C8SduEPDjTygkkw | claude/runtime-sa1b-keydates | https://github.com/expat-ready/xpatready/pull/6741 | waiting on #6741 and #6661 to merge; re-checking at 04:12 UTC | no (in queue; yes if dequeued) |
| Runtime QA1081/QA1080/QA1082 golden copy | cse_0193mKouqT3xtKNzHm9oduFW | claude/runtime-qa1081-family-ready | https://github.com/expat-ready/xpatready/pull/6765 | PR #6765 checks still queued; watching for failures | no (in queue; yes if dequeued) |
| Runtime AG17-OFFER | cse_0193mKou5eJaQzRvq89UQP25 | claude/runtime-ag17-offer-build | https://github.com/expat-ready/xpatready/pull/6780 | reviewer-gate red on 74db7705; watching part 6 and pr-suites | yes |
| Connect disputes and refunds | cse_0193mKotJMkyUDC6v7kbkyaj | claude/runtime-disputes | https://github.com/expat-ready/xpatready/pull/7032 | staged review files; PR opening queued, then label and CI | yes |
| ADOPT-19 shared no-access state | cse_0193mKowuzDYv4qeorh54JJs | - | - | ADOPT-19 merged (#6812); session ended, no check-ins | no |
| QA929 Views focus bug | cse_0193mKow3ytmvtxKhMufirrk | claude/charming-volta-hfq0ze | https://github.com/expat-ready/xpatready/pull/7030 | FOCUS-FRAME pushed; halted at account switch, checks left | yes (stage the reviewer Approve) |
| SEC-3 load test on staging | cse_0193mKot2H7gzkEeBh7VsCvk | claude/dreamy-thompson-x5vo9f | https://github.com/expat-ready/xpatready/pull/6529 | I'll report the run id, the account's last four digits and the role it prints, and its exit code. | no (waits on #7014 merge + deploy) |
| QA-1110 screen type sizes | cse_0193mKotrjfmg1X8U5nPnGvh | claude/youthful-cerf-79e23g | https://github.com/expat-ready/xpatready/pull/6883 | I'll act on any red check this PR causes. | no (unless red) |
| QA-325/326/327 re-read and closure | cse_0193mKotho9Wpyg3kbekDSpc | - | - | pushed 3015992c8f; PR waits on runner; names check passes | no |
| CP1-ACTIVITY backlog row | cse_0193mKown5huwZ7t9bUWZ6Lc | claude/fervent-hopper-byzdhh | https://github.com/expat-ready/xpatready/pull/6891 | merged main into #6891 at 5a2b9c81; CI rerunning | yes |
| Stripe email retries setup checklist | cse_0193mKovWtctMumvcKh7u2KM | - | - | test-clock branch pushed; PR open pending runner queue | no |
| Passkey sign-in QA recording | cse_0193mKotN8TwTApN9cpiQ3ii | claude/funny-volta-akm08l | https://github.com/expat-ready/xpatready/pull/6877 | PR #6877 gate steps refused by lane hook; Lead must post | yes |
| IRCC-FACTS-168-324 evidence row | cse_0193mKouvhZucxbTkhqVd9ym | - | - | round-2 Approve staged on edbef48432; PR awaits opener App | no |
| IJ-4 Studio API staff sign-in | cse_0193mKoxRnrBh5daS9NpmNdH | claude/ij4-studio-signin-7kyrod | https://github.com/expat-ready/xpatready/pull/6888 | Nit 11 fixed; Approve staged for #6888 at d183e7f7ae | no (in queue; yes if dequeued) |
| Runtime CS-98b LMIA file setup | cse_0193mKoti5mkpjSaBGFcUkSq | claude/runtime-cs98b | https://github.com/expat-ready/xpatready/pull/6749 | PR #6749 reviewer-gate reports Not reviewed; non-blocking | yes |
| Staff screens wording fixes | cse_0193mKotZt9ZS5kAJP4Bsrjq | - | - | Approve re-staged on 649c741; WORDING-SCREENS-2 row in PR body | no |
| SE-4 runtime concept screen | cse_0193mKox9xLowtcvVSQHmVKp | - | - | round 5 lines staged, not posted; founder posts 09:00 | no |
| Runtime/forms wording fixes | cse_0193mKotbGzviMirFrcujJLR | - | - | QA-1144(a) stays Open; nothing pushed, branch clean at ecf0642c | no |
| QA612 expired check pathway setup | cse_0193mKovBqA66bSCbBr6BJPb | claude/runtime-expired-check | https://github.com/expat-ready/xpatready/pull/7008 | approved head c673409; will post review comments once PR opens | yes |
| QA115-LMIA-SAMPLE pathway setup | cse_0193mKowkK3WCSzuLFHRHKoA | - | - | QA-115 LMIA sample filter fixed; row test 15/15 green | no |
| Test flakes retry-only fixes | cse_0193mKowNqToxpP5mxmAFocB | - | - | reviewer approves fb7d37f3; 0 Important, 1 Nit left open | no |
| Last stage key details | cse_0193mKow9WnNKxa4NXVmc4bq | - | - | C6.17 fixes pushed, review round 2 Approve staged, not posted | no |
| Test flakes retry-only fixes | cse_0193mKovCaYtFHi6kjLc3HSU | - | - | PL-14 guard, QA-1117 args, j_35 waits fixed; round 2 approved | no |
| Major forms bugs | cse_0193mKovVfxPqdi6qr3AZtHe | - | - | suites green, review round 2 approved; approval staged | no |
| SA1B-VALIDITY backlog row | cse_0193mKov2zbCnyuBD144fFBU | claude/runtime-validity | - | Then I'll commit its qa/reviews pr-body file and push, and the opener will open the draft PR. | yes |
| Close-by-evidence sweep A | cse_0193mKovuVAcPo3TpEs2nqZB | claude/jolly-johnson-ls7e0r | https://github.com/expat-ready/xpatready/pull/6898 | main merged into PR #6898 branch; approve line staged, not posted | yes |
| Forms QA439 deciders-first | cse_0193mKowsNxQd4BFmt7QysxV | - | - | PR #6758 merged; session unsubscribed, nothing left | no |
| Frame-src security header narrowing | cse_0193mKot38xjdS9ABxom3T1h | - | - | SEC-2c handed to runtime lane; check-ins cancelled | no |
| Runtime CP9-3 employer roster read | cse_0193mKotC9T6KHghPDpvWJoj | - | - | Approve staged for c102414db3; review files left uncommitted | no |
| See where used link in Program structure tree | cse_0193mKowA3Xt1W14SNFTLjZx | claude/screens-qa1126-where-used | https://github.com/expat-ready/xpatready/pull/6837 | PR #6837 draft checks green; awaiting tech lead approval | yes |
| AG1-LEAVER-LOCK runtime fix | cse_0193mKouvYPxzGDvXsjBmLAd | claude/dreamy-cannon-0ypmm2 | https://github.com/expat-ready/xpatready/pull/6796 | PR #6796 checks green; waiting on #6764 and tech lead | yes |
| Runtime L-PIPE11 staging reset | cse_0193mKotyp4uz24k28NoMNy6 | claude/friendly-rubin-f81zt4 | https://github.com/expat-ready/xpatready/pull/7014 | waiting on queued opener run for d2ea9685 to open PR | no (founder Approve + merge + deploy) |
| XFA feature census | cse_0193mKouwrX9ERBid5Sw8M5n | claude/cool-ptolemy-0u00w3 | https://github.com/expat-ready/xpatready/pull/7034 | no detail | yes (XFA research) |
| Route error residuals screens | cse_0193mKow2T8PdmkdtW9jcjzV | claude/screens-route-errors | https://github.com/expat-ready/xpatready/pull/7031 | review fix pushed as 6b326b70; waiting on breaker to remove scratch file | yes |
| ADOPT-04 code split with chunk check | cse_0193mKowgqh4ZUnLYASu7dUG | claude/youthful-faraday-ramgvn | https://github.com/expat-ready/xpatready/pull/6866 | PR #6866 parts(2) race fixed; test waits for banner link | yes |
| Test flakes retry-only fixes | cse_0193mKowC3prFqzfzFiAvbwm | claude/amazing-keller-5kb2uv | https://github.com/expat-ready/xpatready/pull/6989 | PR #6989 in Mergify queue behind 3 PRs; check-in 05:00Z | no (in queue; yes if dequeued) |
| QA after-merge on origin/main | cse_0193mKowEZ9Hk4HrAB6Fh7eA | claude/qa-after-merge-20261214 | https://github.com/expat-ready/xpatready/pull/7036 | no detail | no (PASS; #7022 and #6855 close after #7036 merges) |
| QA capability retest on main | cse_0193mKov8tnr4fQuF9b3px3f | claude/fervent-babbage-m0qfwa | https://github.com/expat-ready/xpatready/pull/6884 | #6884 merged main, tail check posted; mark-ready left to you | yes |
| Runtime R1.1 DD-3 production image | cse_0193mKovbYvbpRrGYRpxhM1i | claude/runtime-prodimage | https://github.com/expat-ready/xpatready/pull/6527 | kept deploy.yml per Lead 5; #6527 awaits founder merge | yes |
| Major bugs in screens | cse_0193mKotdoHyEq2ubyVohXqH | - | - | two screens PRs opened; narrow-width PR approved after 4 rounds | no |
| QA1082 retainer prospect workflow | cse_0193mKov5AZ3WEEF2SScpspv | claude/determined-franklin-w2i4gh | https://github.com/expat-ready/xpatready/pull/6799 | merged main into #6799; PL-9 and PL-11 pass after test fixes | no (in queue; yes if dequeued) |
| Forms QA batch F1 | cse_0193mKowPNiNEgkNgS7oTn8x | - | - | round-2 review committed and pushed; reviewer approved 6e27d975 | no |
| M3 UI scoring and lane counts | cse_0193mKov77Px8F2VNus1CgFG | - | - | merged main into #6905; suites pass, tail-read asked | no |
| SA5-CASE-FIELDS backlog row | cse_0193mKoxCjHKuNrRNJoBD1hP | claude/adoring-darwin-61hd4k | https://github.com/expat-ready/xpatready/pull/6879 | Approve line for 0f342c40 staged; Desk 5 posts on #6879 | yes |
| Provincial streams staging reset | cse_0193mKotbJirMV3XVL2kE8aS | claude/runtime-reset-streams | https://github.com/expat-ready/xpatready/pull/6881 | PR #6881 drafted with Lead 7 ruling; ready for review | yes |
| PR #6661 merge and checks | cse_0193mKouiBFGtv6cCE7e3xzM | claude/runtime-ag18-case | https://github.com/expat-ready/xpatready/pull/6661 | PR #6661 approved, all 41 checks green, in merge queue | no (in queue; yes if dequeued) |
| Passkey decoy runtime QA-1060 | cse_0193mKoxAgG7oxaCQHPGTYfF | - | - | QA-1060 already fixed on main by PR #6213; no build needed | no |
| (no lane) dependabot npm minor/patch | — | dependabot/npm_and_yarn/…/npm-minor-patch-2f2ee7f8b0 | https://github.com/expat-ready/xpatready/pull/6987 | quiet 2 h | no |
| (no lane) records P-1022/P-1023 | — | claude/answers-rows-1214i | https://github.com/expat-ready/xpatready/pull/6988 | duplicate of #6986; founder closes | no |
| (no lane) pipeline route-sweep ALLOW CP1-PORTAL-Q | — | lead/route-sweep-portal-q | https://github.com/expat-ready/xpatready/pull/6834 | Lead read fd3bbccf49; founder merge (pipeline file) | no |
| (no lane) SA5-CASE-FIELDS | — | claude/adoring-darwin-61hd4k | https://github.com/expat-ready/xpatready/pull/6879 | Lead read b4f16842c9; label + queue | if red |

**Hand-over lines for the quiet lanes (B2, Lead 10, 14 Dec 09:4x IST; desk 6 types only the "restart yes" ones into their lanes):**
Source: Enforcer C11 at 09:24 IST (quiet with work left) plus each PR's head and last comment, read through the GitHub API at 09:3x IST. Desk 6 types each line into the lane's prompt box (Return, not Cmd+Return); the lane posts it as the PR's LAST comment. Rows with no lane are posted by the desk, or left as the "no lane" rows in RESUME §6.

| PR | Lane (old session) | Hand-over line |
|---|---|---|
| https://github.com/expat-ready/xpatready/pull/6527 | Runtime R1.1 DD-3 production image (cse_0193mKovbYvbpRrGYRpxhM1i) | `Hand-over: done compiled production image + migrate image; ci, pr-rules, pr-suites, gates, deploy-synth, skeleton green on the head / next founder merges (deploy.yml is a pipeline file), then the lane is done / head d7e53c3caf280c932603001ddbe18685ba3d2bdd / restart no` |
| https://github.com/expat-ready/xpatready/pull/6879 | SA5-CASE-FIELDS (cse_0193mKoxCjHKuNrRNJoBD1hP) | `Hand-over: done case messages fields (shared contract ports/messages.ts); Lead read b4f16842c9; Approve line for 0f342c40 staged / next desk posts the staged Approve on the current head, then label; re-run only a red part / head b4f16842c975ea4c3a455c7d55d0588c7d7bc53b / restart yes if red, else no` |
| https://github.com/expat-ready/xpatready/pull/6855 | qa after-merge 13 Dec (lane ended; superseded) | `Hand-over: done after-merge 13 Dec in progress (main 47917b773); superseded by #7036 (after-merge 14 Dec PASS, 42 merges) / next close this draft when #7036 merges / head 7bca6add2014bca948a376263f8b23125bb66955 / restart no` |
| https://github.com/expat-ready/xpatready/pull/6973 | DEMO-RESET-TIMELINE (queued) | `Hand-over: done the demo reset no longer adds a timeline line; suite usage line fixed (LR-110 parse) / next in the Mergify queue; nothing to push / head 636309f7496436a1c476b67b1fed6afefeee7591 / restart no (yes only if dequeued)` |
| https://github.com/expat-ready/xpatready/pull/6834 | no lane (Lead pipeline branch) | `Hand-over: done 9 ALLOW entries for the CP1-PORTAL-Q doors in route-sweep.ts; Lead read fd3bbccf49 / next founder merge (pipeline file) / head fd3bbccf49bf4a4ac6729231318ab334809fb856 / restart no` |
| https://github.com/expat-ready/xpatready/pull/6987 | no lane (dependabot) | `Hand-over: done npm minor/patch group (69 updates) / next Mergify queues it when green; nothing to push / head 1b3007fd6b42184f81b995844937e35a4328b4b0 / restart no` |
| https://github.com/expat-ready/xpatready/pull/6988 | no lane (records, duplicate of #6986) | `Hand-over: done P-1022/P-1023 rows, now carried by #6986 / next founder closes this PR / head 68066c671236833fdf03d82eceb2b5c868b0c4c1 / restart no` |

The "+1 quiet 1–3 days" in C11 was not named by the Enforcer, so it is not in this table. RESUME §6 lists every lane.

## 7. Dry run on paper, Fri 11 Dec 05:3x IST (against the live state)

| # | Gap found | Fix | Owner, when |
|---|---|---|---|
| G1 | The tracker is owner-only and does not open on the new account | Founder yes (~06:3x IST): exported to `tracker-export/`; rebuild live at T+30; new link to the founder | Desk |
| G2 | 3 personal cloud environments would be missing; lanes would start without the source hosts | Table in §1; recreate at T+5 | Desk |
| G3 | 16 active cloud lanes, 6 quiet over 24 h with no Hand-over line | T-24h prompt-box round; the Lead closes or hands over the quiet ones | Lead, Fri |
| G4 | The 8 Dec switch is still open in `~/.claude/xr-switch` (opened 8 Dec, baseline 12%) | `switch.sh close` before the next switch, or detect resets it at T-0. The ledger has no rows for 6 Dec and 8 Dec (added now). | Lead, Fri |
| G5 | Old desk, Lead and standbys have Remote Control on; resumed, they run on the new account | T-0 step 1 archives them | Old desk |
| G6 | The Enforcer task belongs to the Mac, and which account it runs as is not documented | Pause at T-0; enable and Run now at T+5; check its report reaches Lead 1 | Desk |
| G7 | 20 cloud reminders die with the old account | None needed; lanes set their own | — |
| G8 | The new account's composer default is Fable 5.2 / High | Set at T+5; check each lane's model label | Desk |
| G9 | This page still held the 8 Dec Lead 72 manifest | Replaced by this runbook (history keeps it) | Done (this PR) |
