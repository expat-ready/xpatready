# Resume on the new account: the standing runbook (account-switch lane, 11 Dec 2026)

Every Claude account switch follows this page. It is kept current by the account-switch lane until the switch is done. The Lead or desk fills §6 (the lane manifest) at T-2h. The step list that `tools/switch.sh` enforces (AS-1 … AS-11) and the ledger of past switches are in `rules/account-switch.md`. This page adds the timing, the inventory and the founder's clicks. It does not repeat them. The 8 Dec manifest that stood here is in git history (`git log -p -- product/RESUME-ON-NEW-ACCOUNT.md`).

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

Filled by Lead 18, 13 Dec 08:2x IST, for the early switch the founder asked for at the first logical cut (weekly 87%, P-909 precedent). Source: the open PRs on GitHub (API, 08:1x IST). The claude.ai sign-in in the pane was lost in the Mac restart, so no cloud lane's prompt box could be read and **no lane has posted a `Hand-over:` line** (only #6398 has one). The next step below is each PR's last Lead answer or lane comment. The 11 Dec manifest is in git history.

**First, before any restart:** https://github.com/expat-ready/xpatready/pull/6722 (BRIEF-WRITTEN-TIME, Lead read a81db7670c) must merge; until then `fast` is red on every PR. Then re-run `fast` on every lane PR below that shows that red.

| Title | Branch | PR | Next step | Restart |
|---|---|---|---|---|
| Pipeline fix: night brief time (desk) | desk/brief-written-time | #6722 | In the queue after green `fast`; Lead read posted at a81db7670c. | no |
| runtime QA1076-DOOR | claude/runtime-qa1076-door | #6632 | Fresh reviewer Approve at 36f231f66a (0 Important). Lead read of the head 2bd6d99d03, then queue. | if red |
| runtime STAGING-DEMO-FIRM | claude/runtime-staging-demo-firm | #6642 | Its `fast` red is #6722's; re-run after it merges. Round 3 was allowed; then Lead read and queue. Then Desk runs staging-wall-user for Works 110. | if red |
| screens PL-22-K5 case home | claude/screens-k5-case-home | #6660 | Dropped from the queue twice by the night-list red (not K5's). Requeue after #6722. | if red |
| runtime IJ-3 no x-actor outside Local | claude/runtime-ij3-no-actor-header | #6564 | `fast` red on the suite-selector limit, fixed by #6678 (founder merge). Re-run `fast` after #6678; no push. | no |
| pipeline SELECT-FOLDER-EXACT | claude/lead-select-folder-exact | #6678 (#6640 is its draft twin, push nothing) | Claude Approvals blocks it (guard script): **founder merge**. | no |
| lab ENF-SHALLOW-CLONE / DISK-ALARM / QUEUE-ONLY-MERGE | claude/blissful-hypatia-3fqy16 (+ -disk-alarm, -queue-only-merge) | #6690, #6691, #6693 | Red only from #6722's cause (answered 08:2x IST); re-run `fast` after it merges. | if red |
| records CP1-PORTAL-TODO | claude/runtime-cp1-portal-todo | #6716 | Lead answered yes to both questions: add rows CP1-PORTAL-Q, -SIGN, -PAY; push; re-run `fast`. | yes |
| runtime R1.35 AG18-CASE | claude/runtime-ag18-case | #6661 (draft) | Round 3 on 1bf51c8d: reviewer and breaker Approve; gate line staged in qa/reviews/claude-runtime-ag18-case.pr-comments.md for the Lead's migration read (P-911). | yes |
| runtime CS-98r-2 LMIA release | claude/runtime-lmia-release | #6665 (draft) | Ready for the Lead: migration read first (database constraint); the Approve line and label are staged in qa/reviews/. | yes |
| screens PL-22-K4 program structure | claude/wonderful-brahmagupta-fvfws9 | #6683 (draft) | Draft; check the lane's last push, then Ready (founder click for a user-authored draft). | yes |
| runtime FORMS-LAUNCH-RACE | claude/runtime-launch-race | #6695 (draft) | Draft; check the lane's last push, then Ready. | yes |
| runtime R1.1 DD-3 production image | claude/runtime-prodimage | #6527 (draft) | Keep 29cae0676c (deploy.yml with the image change); **founder merges both**. Quiet 22 h. | yes |
| pipeline STAGING-DISPATCH-ALLOW | claude/runtime-dispatch-allow | #6677 (draft) | Waits on the founder's settings.json change (security settings); fails safe until then. | no |
| evidence SEC-3 report | claude/dreamy-thompson-x5vo9f | #6529 (draft) | Waits on #6677 (the guard does not allow the load-sec3 dispatch yet). | no |
| qa after-merge 12 Dec 21:08 | claude/qa-after-merge-20261212-2108 | #6699 (draft) | Lead answered (CP1-PASSWORD on R1.62, PL-16c clause); lane applies and finishes. | yes (qa first) |
| qa after-merge #6643 / #6662 | claude/stoic-mccarthy-0kh8il | #6721 (draft) | AG11-DEACT PASS, AG1-LICENCE PASS (4 Minor); records: Ready and the records queue. | no |
| qa after-merge 12 Dec 08:08 | claude/qa-after-merge-20261212-0808 | #6591 (draft) | Done (PL-16c PASS); Ready and the records queue. | no |
| qa after-merge 10 Dec | claude/qa-after-merge-20261210-1608 | #6368 | Done, no finding; records queue. | no |
| records LAB-CLEAN stage A | claude/brave-pascal-25of4b | #6398 (draft) | Hand-over line on the PR: after merge, PR 2 (15 paths) only after the Lead's P-877 decision row. | no |
| deps npm minor/patch (68) | dependabot | #6578 | Claude Approvals passes; quiet 19 h: re-run `fast` after #6722 and let Mergify queue it. | no |
| ci actions group (7) | dependabot | #6671 | Claude Approvals blocks it (gate files): **founder merge**. | no |
| Older drafts, quiet since 7–10 Dec | various | #5568, #5635, #5681, #5685, #5694, #6103, #6117, #6328 | No lane; the new Lead closes or restarts each after reading it. | no |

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
