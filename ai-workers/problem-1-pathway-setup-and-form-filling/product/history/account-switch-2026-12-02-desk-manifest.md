# Account switch, 2 Dec 2026: plan, lane manifest and new-account prompt

Prepared by the Founder desk at 12:5x IST (weekly 90%; 95% expected about 13:45). Built on `product/design/account-switch-runbook-2026-11-27.html` (read, not run blindly) and the 19, 22 and 26 Nov switch lessons.

## What we learned from earlier switches (why work and tokens were lost)
1. **Old sessions kept running on the new account** (26 Nov: 39% gone before work started). Old Mac sessions with timers wake and re-send their whole conversation. → Before switching, every Mac session ends and is archived; no timers left.
2. **Restart wave**: about 20 sessions started at once burned 12-13% in about an hour. → New lanes start in waves of 4-5, with a meter reading after each wave.
3. **Unpushed work was rebuilt** (about 790 lines on 26 Nov). → Every lane pushes and posts a one-line hand-over on its PR before the switch.
4. **Hours with nothing moving** (9.5 h on 26 Nov). → Switch in daylight with the founder present; the new Lead starts within 5 minutes.
5. **Cloud sessions belong to the old account.** The new account cannot see or continue them. Branches and PRs carry over (GitHub is the memory). → Each lane is restarted on the new account with the **same title**, on the **same branch**, with a brief that says "continue from the branch and PR".

## Logical cut (about 93-94%, around 13:15-13:30 IST)
1. Desk tells the Lead: "prepare switch". From now on no new lane starts.
2. Lead: every lane pushes, posts `Hand-over: <state, next step>` on its PR, and stops at a clean point. Lead pushes STATE plus `product/RESUME-ON-NEW-ACCOUNT.md` (this manifest, plus open PRs and next steps), runs private-sync, deletes its timers, and renames itself "(ended)".
3. Desk: final sweep. Every lane in the manifest has pushed (branch head = PR head). Then desk deletes its own crons and hands over (this file plus founder-desk-inbox.md).
4. Standbys and old Lead copies: archived by the Lead or desk.
5. Founder: switch the Claude desktop app and claude.ai (built-in browser and Chrome) to the new account. Do not open any old session after this.

## New-account prompt (founder pastes into ONE new local session in this folder)
```
New account, 2 Dec 2026. You are the Founder desk AND you start the new Lead.
1. Read the meter first (get_usage). If weekly is above 5%, stop and tell me.
2. Read, in this order: /Users/ranjansingh/Library/Application Support/Claude/side-session-notes/local_a34c06c1-82c9-4deb-95fa-9e6e2489a903/account-switch-2026-12-02.md, founder-desk-skill-draft.md, the newest blocks of founder-desk-inbox.md, then product/RESUME-ON-NEW-ACCOUNT.md and STATE "Start here" on origin/main.
3. In the Claude app sidebar: archive every session from before this switch (old Leads, standbys, old desks, finished Enforcer runs). Leave none that can wake.
4. Start "Lead 1 · <date IST>" (local, Opus 5.5 medium, this folder) with the RESUME file as its brief, plus a "Lead 2 · standby".
5. In claude.ai (built-in browser, signed in to the new account): restart the lanes in the manifest below in waves of 5, each with its SAME title, on its SAME branch, with "continue from branch <b> and PR <n>; read the PR's last Hand-over line first". Lanes marked done: do not restart. Read the meter after each wave; stop at +4% per wave and tell me.
6. Recreate the desk checks (every 15 min, light: one sessions-API call plus git fetch) and the hourly :07 scoreboard with Works and Works-equivalent.
7. Do every browser, GitHub and claude.ai step yourself. Bring me only sign-in, 2FA, payment, new keys and permission widenings, one at a time with a recommendation.
```

## Lane manifest (12:5x IST, old account; same titles on the new account)
Restart (work left):
| Title | Branch | State / next step |
|---|---|---|
| R1.5 staff sign-in implementation | claude/dazzling-davinci-m5j9me | reviewer approved 2165219ba; breaker round 2 |
| FO-7s3b missing part implementation | claude/laughing-fermat-hydim0 | pushed a7b4a8fd6; breaker, then review round 2 |
| R1.91 runtime plans and billing | claude/dazzling-goodall-48oxzy | open draft PR (founder yes on draft PRs); reviewer re-confirm on final head |
| Client portal R1.62 next part | claude/runtime-pf4pa-activate | waiting on Lead go-ahead |
| Runtime R1.113 platform maintenance | claude/runtime-pf113-maint | building; draft PR |
| R1.22 runtime features | claude/runtime-pf11-export | migration re-dated 004713d; full run |
| R1.36 message-many consent automation | claude/nifty-heisenberg-kfm66t | Lead ruling on I1 |
| R1.64 resumable upload PRs review | (#4509, #4484) | Approve lines, Duplicate check, product-brake |
| R1.95 runtime draft completion | claude/runtime-pf22v-views | #3861 body + ready + label (Lead) |
| R1.57 card payment PR | claude/runtime-fo7s2-settings | Lead fast-forward to 8ee25e155, then review rounds |
| R1.1 next part on AWS address | claude/quirky-curie-ul4h6m | #4603 ready + label + body (Lead) |
| R1.97 runtime build | claude/gracious-clarke-i5jbno | #4592 in queue; restart only if not merged |
| R1.66 runtime next part | claude/relaxed-hopper-tr0j1s | #4610 in queue; restart only if not merged |
| Enforcer checklist five scripted checks | claude/friendly-fermi-00np94 | watch #4613 to merge |
| GitHub auto-labeller workflow (queue-gate A568) | claude/practical-cannon-cgoirq | approved 6d5bf7735; merge |
| Lead sync pipeline fix (#4497) | claude/lead-sync-never-brick | round 5 fix; Lead read + label |
| QA-814 manual leads seeding | claude/runtime-qa814-seed | #4580 body + 3 rulings (Lead) |
| qa A: walk each merge within 1 h | claude/compassionate-einstein-mrzpes | watcher: restart |
| qa lanes B, C (capability) | new | walk the next merges; QA-816 Major ruling pending |

Done (do not restart): R1.3, R1.106, R1.61, R1.105, R1.107, R1.60, R1.34, R1.5 build (#PF-4bs 2b), FO-7s5, R1.54 (#4584 merged), R1.15 (parked, needs staging credential), duplicate auto-labeller session, qa B watcher, QA lanes A/B/C capability (reports done).
