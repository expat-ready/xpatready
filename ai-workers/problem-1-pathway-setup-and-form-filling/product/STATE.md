# State — one page (rewritten by the tech lead, P-188; the history is git)

current_lead: local_9dd890c1-109f-413a-8b18-0eb578264eb2 Lead 1 · 16 Dec 10:26 IST (new account; Lead 4 local_539ef04d ended at the switch; hand-over: the desk 1 switch note of 16 Dec in the carry-over folder, sections Z, H, I, I-bis, J)

updated: 2026-12-16 10:28 IST (Lead 1, new account: wave 0 re-adoption)

🔁 **ACCOUNT SWITCH: Wed 16 Dec morning or at 97% weekly, whichever comes first (founder 22:42 IST, A635; AS-1 prep done by Lead 4 22:4x IST; weekly 80% at 22:37, ~2.7 points/h). From 90%: new lanes only on the Film 1 path or the three staging rows. At 94%: close-prep, tell the desk:** every running cloud lane was told at 22:4x IST to push, and to leave a PR comment starting "Hand-over:" (done, next step, head SHA). The lane manifest is RESUME-ON-NEW-ACCOUNT.md §6 "Tonight". The new Lead starts from that manifest and this block.

▶ **Lead 4 state, 06:2x IST 16 Dec (main 29954e1ea4; weekly 93%):** the 00:4x block is word for word in `history/STATE-2026-12-16-0620-lead4-moved-lines.md`; its founder steps and owed records stand except where this block says done.
* **Merged overnight:** #7032 (money; no founder line, gap 2; after-read of 72c0f694 owed), #7285, #7281, #6896, #7083. In the queue: #7192 (824222a6e7, no migration), #7278 (founder requeued 06:1x).
* **Staging step 5 DONE:** real run 49650627276 read in full by the Lead: 3 content staff in the own-staff pool, the 200 sign-in proof, no secret in clear.
* **Lead reads posted:** #7192 7d32d1a444 (then 824222a6e7 needs none: no schema), #7272 893c803019 (server binds the person to the session, FF10 mutation-checked), #7303 dfbcd6aff5 (author's read).
* **🔴 Founder, waiting on him:** #7303 PIPE-PART-LIMIT (pr-suites step 50→70, job 75→95; Claude Approvals red by design; his merge) then re-run #7282 parts (17) · #7307 AGENTS rule 4 (his merge) · #7288 HOLD: his own merge or the queue under his staging yes · re-runs #7272 (21), #7267 (1), #6897 (21), #7276 (4) · Stripe test account (j_57 walk) · PL-6 Mac check. Done by him 06:1x: Ready on #7277 and #7245, requeue #7278.
* **Founder priorities 06:0x (via desk):** client portal first. After the account switch: lane 1 CP1-PORTAL-SIGN (#6838: merge main, review, Lead read permissions); lane 2 a qa re-walk of GJ10 with the pay door (CP1-PORTAL-PAY merged 15 Dec, #7188); then fix rows QA-1240, QA-1241 (Majors); then LMIA-VERIFY (P-992's Must LMIA rows: verify each against main before any count); then SEC-3 (unlocks SEC-5), PL-11b. PL-22c rides on #7245.
* **Film 1 (16 Dec 15:00 IST):** record with `?recording=on`; IR-1c (ribbon hidden while recording) lane running, cut-off main by 12:00 else record with the ribbon; closing card says the firm and people are fictional (P-1019).
* **Pipeline drafts owed by the Lead (founder merges):** MERGIFY-QUEUE-SET (priority_rules, max_checks_retries 1, `-check-failure = reviewer-gate`; read Mergify's docs first) and DEPLOY-HOLD separately.
* **Lead notes (resume point):** side-session-notes …/lead4-notes.md.

Moved word for word to `history/STATE-2026-12-15-0835-lead3-moved-lines.md` (Lead 3, 15 Dec 08:35 IST): the Lead 2 → Lead 3 hand-over block and the Lead 10 account-switch prep line.

🛑 **Production hold (Lead 98, 10 Dec):** no `cdk deploy xr-production` carries #6349 (USER_AUTH on the staff App client) before PF-4bp-lim merges; staging only. #6349 deploy lines (checked against code): `npx cdk diff xr-staging -c xr:domain=lab.expatready.com -c xr:serviceTasks=1`, then deploy only on exactly the two UserPoolClient ExplicitAuthFlows changes.


## Earlier hand-overs
Pointers word for word in `history/STATE-2026-12-01-2129-lead13-older-handover-pointers.md` (Lead 5→6, 9→10, 11→12, 12→13).

## Earlier blocks (word for word)
Earlier-blocks list (Lead 19 → 18 hand-over and older): word for word in `history/STATE-2026-12-05-1600-lead28-moved-lines.md`.

## Founder asks (P-450 (4): stays until ticked)
Rows A242-A418 word for word in `history/STATE-2026-11-27-0915-lead1-founder-asks-rows.md` (all answered or in force; A395 open). Rows A594-A601 word for word in `history/STATE-2026-12-09-0458-lead79-moved-lines.md`. Rows A602-A605 word for word in `history/STATE-2026-12-09-1718-lead85-moved-lines.md`. Rows A606-A610 word for word in `history/STATE-2026-12-12-0800-lead4-moved-lines.md`. Rows A611-A614 (done: A611 #6142 and A612 #6144 merged 9 Dec, A613, A614) word for word in `history/STATE-2026-12-10-0558-lead93-moved-lines.md`. Rows A615-A619 word for word in `history/STATE-2026-12-12-1330-lead8-moved-lines.md`. Row A622 (done) word for word in `history/STATE-2026-12-12-1542-lead10-moved-lines.md`.
Rows A419-A634 (all open, in force or in progress as written) word for word in `history/STATE-2026-12-15-2300-lead4-moved-lines.md`.
| # | Ask (IST) | Status |
|---|---|---|
| A635 | 15 Dec 22:3x-22:42 (via desk 1) | Switch: first "we'll do the account switch and we'll have 100% again" (22:3x); then DECIDED (22:42, typed): **no switch tonight, "We'll switch it tomorrow morning or at 97%"**, by the complete standing process, nothing lost. Keep building all night; STATE and RESUME current at every records push; get_usage each check; at 94% close-prep and tell the desk; at 97% everything pushed with Hand-over comments on every PR; **from 90% no new lane unless on the Film 1 path (firm journey: enquiry to filled IRCC forms) or the three staging rows**. Film 1 = proven journeys recorded Wed 16 Dec afternoon; its fixes on main by 13:00 IST. AS-1 prep done by Lead 4 22:4x | in progress |

## Start here (next Lead)

🆕 **Lead 1 state, 10:28 IST 16 Dec (new account, weekly 1% at minute 0; check job 2982387d at :01/:31).** Wave 0 (re-adopt open PRs) done on the API: every RESUME §6 manifest PR is MERGED (#7083, #7192, #6896, #7279, #7229, #7277, #7245, #7032, #7309, #7267, #6897, #7282, #7285 NIGHTLY-FIX) except: #7278 FILM-FIRM-PAGES (head f1ed0c5cea = pure clean merge of main, tree checked; Lead read posted; CI running; label on → merges itself) · #7276 and #7272 in the merge queue · #7326 PL-22c part 2 (draft; founder's Ready click) · #7288 SA7 deploy grant (green, held, founder's merge) · #6838 CP1-PORTAL-SIGN (draft, conflicts: wave-1 lane). Records #7335 queued (do not push to lead/2026-12-16 while queued). Baseline write to ~/.claude/xr-switch refused by the sandbox: founder or desk runs `switch.sh baseline 1`. Next: wave 1 (canary → CP1-PORTAL-SIGN → qa GJ10 re-walk with pay door → J57-RED-CAUSE → LMIA-VERIFY) once the desk confirms F3 re-link + composer Opus 5.5 / Medium.

Older Start-here lines (Lead 7-10 hand-over pointers, 13 Dec checkpoints, missed-checks order, Wave rule, A164 action list, the context check line) word for word in `history/STATE-2026-12-15-2300-lead4-moved-lines.md`; all still in force as written.
📏 **Proven counts (P-1009, founder 14:30 IST 13 Dec): Release 1 Works 110/110 (16 Dec) · golden journeys 6/15 as of 13 Dec (re-count from qa reports owed) · UI proven 26/28 (qa/ui-proven-2026-12-15-pl22b.md; left PL-22c, PL-11b) · SEC proven 3/5 (SEC-1 #6775 walls on staging, SEC-4 restore drill 12 Dec, SEC-2 run 49089724668 + #6800; left SEC-3 load test, SEC-5 brief after it).** Nothing counts on merge alone.
🔴 **Lane PRs (Lead 26, 12:5x IST 5 Dec): lanes never open a PR themselves; they push the branch with qa/reviews/<branch>.pr-body.md and the qa PR opener App opens it. ready-opener can mark only App-authored drafts ready (GraphQL refuses user-authored ones); user-authored drafts need the founder's Ready click. Every brief carries this line.**
🎯🔴 **A517 (founder, 30 Nov 17:18, supersedes A440's order): EVERY founder report STARTS with the product line: `Release 1 Works N/110 (target 78 by 1 Dec 20:00 IST; gap G; +X today)` counted from qa/CAPABILITIES.md on origin/main, then the recovery or pipeline lines; the lab line comes after, never first.** 📊 The A440/A427 lab line is retired (P-928, founder 6 Dec): reports carry the product line and the stretch line `today N of 15 by midnight (P-929)`. Anything that needs the founder is a separate line starting 🔴.
**P-788 (founder, 12:0x IST 22 Nov): everything on Opus 5.5 medium; any other model or higher effort only when needed, named to him with reason and place when used, never silently. After every cloud start read the model label in claude.ai/code and fix it; each check lists sessions not on Opus 5.5 medium.**
🟥 **Hard rule P-557 (AGENTS.md rule 10): always committed, always resumable**: push at every step; this page says what is true, in flight and next, updated with every change of state. **Private home (P-678): github.com/expat-ready/private**; `tools/private-sync.sh` pushes every session's side notes there; run it at each check. Owed: the founder's Time Machine or iCloud for sources/, code/, archive/ (1.3 GB); daily public mirror refresh; P-677 business plan and §5c private copies.
**Roles (P-384):** the founder gives product direction only; the Lead owns the pipeline. Every label needs a PR comment line `Reviewer: Approve <head sha>` (label guard). Records-only PRs: the Lead labels after reading the diff (P-385); `records` queue. GitHub: curl + `gh auth token` with `allowed_domains` (P-363). Times only from `TZ=Asia/Kolkata date`. Notes: `~/Library/Application Support/Claude/side-session-notes/lead10-saved-2026-11-05/` (never a folder named for a session); Lead 26's are in `history/lead-notes-2026-11-07/`.
**Never run guard/test suites in the main copy** (7 Nov 09:18 incident): scratch clone only, deleted after.

## Leads, in order
New account 8 Dec ~21:45 IST (A605): Lead 73 (local_9bb23359, 21:53-22:13 8 Dec), Lead 74 (local_407f5b08, 22:13-22:27 8 Dec), Lead 75 (local_610a3e7a, 22:27-22:54 8 Dec), Lead 76 (local_477d8ed4, 22:54-23:3x 8 Dec), Lead 77 (local_4a3acdba, from 23:3x 8 Dec).
Leads, in order: Leads 12-62 word for word in `history/STATE-2026-12-09-0416-lead78-moved-lines.md`; Lead 77 (local_4a3acdba, 23:28 8 Dec-04:15 9 Dec), Lead 78 (local_f394bfa8, 04:15-04:49 9 Dec), Lead 79 (local_23b16c3a, 04:49-05:42 9 Dec), Lead 80 (local_a0426da0, 05:42-06:2x 9 Dec), Lead 81 (local_a6ca8ae7, 06:2x-06:50 9 Dec), Lead 82 (local_e7eed545, 06:50-11:14 9 Dec), Lead 83 (local_3d98891a, 11:14-12:59 9 Dec), Lead 84 (local_52c22c8b, from 12:59 9 Dec); Lead 88 (local_1c798014, 21:33-22:50 9 Dec), Lead 89 (local_86406f85, 22:50-23:5x 9 Dec), Lead 90 (local_5dde1e95, 23:47 9 Dec-01:14 10 Dec), Lead 91 (local_46842114, 01:14-04:47 10 Dec), Lead 92 (local_8804e1c2, 04:47-05:25 10 Dec), Lead 93 (local_83a8d282, from 05:25 10 Dec).
12 Dec (series 3): Lead 4 (local_5c14ea14, to 09:10), Lead 5 (local_3d451e98, 09:10-10:12), Lead 6 (local_97fd8a41, 10:12-10:58), Lead 7 (local_4ced3215, 10:58-12:00), Lead 8 (local_2f5d293c, 12:00-13:30), Lead 9 (local_79f875fa, from 13:30); standby Lead 10 (local_5019ce4a).

14 Dec: Lead 8 (local_dd011780, 06:05-07:26), Lead 9 (local_d0a73cf1, 07:26-09:22), Lead 10 (local_558d9c9d, 09:22-10:59); new account: Lead 1 (local_d6b88b60, from 11:30); standby Lead 11 (local_8d675142, archived at T-0).
15 Dec: Lead 2 (local_f17147ee, to 06:55), Lead 3 (local_793820dd, 06:55-22:12), Lead 4 (local_539ef04d, from 22:12).

