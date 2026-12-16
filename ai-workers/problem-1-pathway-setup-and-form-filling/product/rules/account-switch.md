# Account switch: the checklist and the ledger (OS-86, LR-143; founder A417, 27 Nov)

Founder A417, typed 06:0x IST 27 Nov: "make the account-switch best practice enforced, refreshed at every switch, so no tokens, work or rework are wasted".

The design is Lead 7's, in `RESUME-ON-NEW-ACCOUNT.md` (the A417 block). Since 11 Dec that page is the standing runbook: inventory of what does not carry over, T-24h / T-2h / T-0 timing, the founder's clicks, and the proof `tools/check-account-switch.sh` (account-switch lane). The steps come from the runbook `design/account-switch-runbook-2026-11-27.html`. RESUME and the paste prompt point here; they never copy this list.

**Enforced by `tools/switch.sh`** (test: `check-switch.sh`):
* **Detect.** `session-start.sh` runs `switch.sh detect`. A change of `oauthAccount.accountUuid` in `~/.claude.json` against the last one seen opens a switch and prints this checklist. Only a hash of the id is kept, outside the repository.
* **Gate.** While a switch is open, `lane-preflight.sh` refuses every lane start until `switch.sh baseline <pct>` records the minute-0 meter. After that it allows at most 4 starts in any 15 minutes and 12 in the first 2 hours.
* **Old side.** At 94% weekly, lead-watch runs `switch.sh close-prep <pct>`. It writes the ledger row with the old account's meter and checks that STATE and RESUME are pushed. It is an ACT line until done.
* **Refresh.** `switch.sh close` closes the switch only when this switch's ledger row is complete. Every switch's lesson lands here before the next one.

The credit meter is not readable by a hook: `get_usage` is the Lead's tool. So the meter is typed into `switch.sh` by the Lead, by script, never as prose.

## The checklist

| Step | Who | What | Done when |
|---|---|---|---|
| AS-1 | Old Lead, at 94% weekly | `switch.sh close-prep <pct>`: STATE.md and RESUME-ON-NEW-ACCOUNT.md pushed, the ledger row written. Tell every lane to finish its step, push, and leave a hand-over comment on its PR (done, next step, head SHA) | close-prep prints "close-prep: done" |
| AS-1b | Old desk and old Lead, before "switching now" (desk 1 ask, 16 Dec) | **Artifacts and film media carry-over:** list every claude.ai artifact the work uses (link, owner, where its data lives) and every film file or recording (path on the Mac, or where it is uploaded) in the desk's switch hand-over; anything held only by the old account (an artifact it owns, media in its uploads) is exported or re-published from the new account before the old one is left | the hand-over lists each artifact and media file with its new-account home, or "none" |
| AS-2 | Old Lead, at "switching now" | private-sync; delete its timers; stop its event watch; rename itself "(ended)" | no timer or watch left in the old session |
| AS-3 | Founder | Switch the desktop app, then claude.ai in Chrome, to the new account. Open or message no old session after this: each would run on the new account | both show the new account |
| AS-4 | New Lead, first action | `get_usage`, then `switch.sh baseline <pct>`. Above 5%: stop and ask the founder whether this account was used this week | baseline recorded; lane starts are unblocked |
| AS-5 | New Lead | Set `current_lead` in STATE and push; create the check (cron 3,33, prompt exactly `run lead-watch; read STATE Start here`) and the event watch | STATE pushed; the check is listed |
| AS-6 | New Lead | Archive every old-account session (Leads, standbys) after checking each has nothing unpushed | the sidebar shows only the new Lead and live lanes |
| AS-7 | Founder | Sign in to claude.ai in the browser pane, so `claude-lanes.js` can read the lanes | lead-watch's `claude.ai:` line says "signed in" |
| AS-8 | New Lead | One canary cloud lane that must push; then wave 1: 4 lanes ranked by nearness to Works, qa first | the canary pushed; `get_usage` read again |
| AS-9 | New Lead | Waves 2 and 3, 15 min apart, only while a wave cost under 4% of the meter; 12 lanes at most; no tooling lanes unless one blocks the queue | the gate never refused a start |
| AS-10 | New Lead | One standby Lead at the founder's next typed message; a second only past 150k context | one standby |
| AS-11 | New Lead, 2 h after the baseline | `switch.sh close <pct now>`: fills the burn and the lanes started; the Lead writes work lost and the lesson in the row; close succeeds only when the row is complete | "switch closed" |

## Ledger (one row per switch; written by `switch.sh`, the lesson by the Lead)

| Switch (IST) | Old meter at close-prep | New meter at minute 0 | Burn first 2 h | Lanes started first 2 h | Work lost | Lesson |
|---|---|---|---|---|---|---|
| 2026-11-27 06:0x | 95% (05:58) | not recorded | not recorded | not recorded | none on GitHub | Built OS-86: record the meter at minute 0 and gate starts until it is recorded (the 26 Nov account showed 39% before any work, unexplained) |
| 2026-11-30 08:27 | not recorded | 8% (09:24) | — | — | — | — |
| 2026-12-03 18:41 (false alarm) | 53% (17:47, burn log) | 56% (19:33) | — | none | none | Not a switch: same account, meter continued 53% → 56%; switch.sh detect fired at the Lead 8 → Lead 9 hand-over. The Lead sandbox cannot write ~/.claude/xr-switch, so the founder ran the baseline himself (19:33 IST); find what made detect fire before trusting it again |
| 2026-12-04 ~11:30 (early) | 85% (10:11, desk) | — | — | — | — | Early switch, founder's yes ("Yes, 11:30", 10:13 IST), P-909: the chain starts would wait about 3 h for 95%; about 10% of the old account left unused. Row written by hand by Lead 15: switch.sh close-prep refuses under 94% |
| 2026-12-06 18:37 | not recorded | not recorded | not recorded | not recorded | ~3 h of cloud lanes (GitHub 403) | Re-link the Claude GitHub App for the new account (Plugins → GitHub → Disconnect → Add, founder) and prove it with a canary push before any lane restart; the Default environment has no setup, so every cloud brief runs cloud-setup.sh (row added by the account-switch lane, 11 Dec, from the 6 Dec Lead notes) |
| 2026-12-08 ~21:45 | not recorded | 12% (baseline in switch.sh state) | not recorded | not recorded | none on GitHub | The switch was never closed: switch.sh state still open on 11 Dec; AS-11 is now part of the RESUME runbook's T+2h step and check-account-switch.sh flags an open switch older than 48 h (row added by the account-switch lane, 11 Dec) |
| 2026-12-11 12:44 (prep) | 95% (12:44) | 1% (17:37) | 13 points (1% → 14%) | 4 | about 5 h of building, 12:55–17:45 IST 11 Dec (old account at 95%, new not yet live); then a second quiet spell 01:24–07:37 IST 12 Dec with no merge, because lanes waited on founder starts and merges overnight | Prep at 95% left ~5 h with no builders: start the new account within 30 min of prep, and leave at least two ready lane starts and the pipeline merges queued for the founder's morning so a quiet night does not follow the switch (Lead 3, 12 Dec) |
| 2026-12-13 ~08:30 (prep, early) | 87% (founder, 08:2x IST, desk) | — | — | — | — | Early switch at the first logical cut (founder, 08:2x IST 13 Dec), so the next day's autonomous work starts on the new account. Row written by hand by Lead 18: switch.sh close-prep refuses under 94% (4 Dec precedent). Prep after a Mac restart: the pane's claude.ai sign-in was gone, so no lane Hand-over lines could be collected; the §6 manifest came from the open PRs. Lesson: lanes post a Hand-over line at every push, not only at T-24h, so a lost sign-in costs nothing |
| 2026-12-13 08:57 | not recorded | 0% (08:57) | 17 points (0% → 17%) | 10 | none on GitHub (every lane restarts from its pushed branch and PR; no lane had posted a Hand-over line) | Founder 13 Dec 09:1x IST: start everything together; spacing dropped (waves of 4 per 15 min replaced by all ready rows at once, while each batch's get_usage stays under +4%); the Lead's sandbox cannot write ~/.claude/xr-switch, so the gate did not count the 4 wave-1 starts of 09:1x IST (Lead 1) |
| 2026-12-14 09:38 (prep) | 94% (09:38) | — | — | — | — | — |
| 2026-12-16 morning or 97% (prep 15 Dec 22:4x) | 80% (22:37 IST, desk) | — | — | — | — | Prep for an early switch (founder 22:3x IST via desk 1: "we'll do the account switch and we'll have 100% again", follow the runbook "so that nothing get lost", "speed it up"); then the founder, 22:42 IST: "We'll switch it tomorrow morning or at 97%". 94% would land 02:00-03:00 IST unattended (11 Dec stall, ~5 h lost). Row written by hand by Lead 4: switch.sh close-prep refuses under 94% (4 and 13 Dec precedent). AS-1: STATE Lead 4 block, RESUME §6 "Tonight" (19 lanes), every lane told at 22:4x to push and leave "Hand-over:" (done, next, head SHA) |
| 2026-12-16 06:56 (prep) | 94% (06:56) | 1% (10:26) | — | — | — | — |
| 2026-12-16 12:04 | not recorded | 8% (12:06) | — | — | — | — |
| 2026-12-16 12:04 | not recorded | 8% (12:07) | — | — | — | — |
| 2026-12-16 12:04 | not recorded | 8% (13:07) | — | — | — | — |
