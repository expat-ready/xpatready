Title: records: runtime lane hand-over (17 Dec) and the proposed row STAGING-FIRM-DEMO-DATA (after #7521)

Records only: this PR body file, no code. US$0. It carries (1) the runtime lane's hand-over before the 15:00 IST account switch and (2) one proposed backlog row for the Lead's records batch to take in (Lead 8, 12:1x IST).

## Hand-over (runtime lane, branch claude/stoic-meitner-qnc8bf, 17 Dec 12:2x IST)
**State.**
* STAGING-RESET-PROVINCIAL is **merged**: https://github.com/expat-ready/xpatready/pull/7521, 06:14 UTC. The staging reset now loads the five provincial streams as staging's three real Sample content staff (Cognito sign-in in the job; `x-system-session` in the task; their sessions ended afterwards), never with `x-actor`. On staging, `x-actor` stays refused.
* Proof: `tests/check_staging_reset_actor.ts` fails on main before #7521 and passes after (32 of 32). The changed suites exit 0. Reviewer: Approve on #7521's head (round 3 allowed by Lead 8).
* The access tokens in the container overrides are accepted for now (Lead 8). The lasting fix is STAGING-RESET-IN-TASK-SIGNIN (proposed in #7521's body).
* Nothing has run on staging yet. The staging-reset workflow is Desk 4's dispatch: its **dry run** first. The **real run is held** (Lead 8): it returns every Sample-firm setting to seed and could undo today's Film 1 set-up, so the founder decides, or it waits until after the account switch.

**Next step.**
1. Desk 4 runs staging-reset with `dry_run` ticked (steps in #7521's body). Expected: three content staff signed in, Sample firms listed, each of the five streams "released" or "not released"; nothing written.
2. After the founder's go (or after the switch): the real run. Expected: `provincial streams: all loaded` and `content staff sessions: 3 of 3 ended`.
3. Then the lane's walk on staging: the Studio shows the five provincial programs released, signed in as a content staff member. The run ids and the walk go on #7521 as comments.
4. Then STAGING-FIRM-DEMO-DATA (below), once the Lead's batch puts it in `BACKLOG.md`.

## Proposed row (for the Lead's records batch)
| ID | Area | Row |
|---|---|---|
| STAGING-FIRM-DEMO-DATA | runtime (staging data; US$0; cloud; **after STAGING-RESET-PROVINCIAL, #7521**; R1.1, PF-123; QA-1369 "B1 empty firm", Critical) | **The staging Owner's firm shows Film 1's work: the golden family case and a working front office (Lead 8's answer on #7521, 08:5x IST; it takes over STAGING-GOLDEN-CASE).** (a) The **Visitor visa** combination released on staging as the content staff, through the Studio with their sessions as #7521 does. (b) The firm's Owner (the wall user of `sample-demo`, `xr/staging/SMOKE_STAFF_TOTP`) opens the family case and works it with a firm staff session. (c) The client answers and re-confirms through the portal: app code, with a **breaker** on permissions. (d) The Owner's firm gets leads, prospects, a booking and a retainer. No `x-actor` anywhere, and nothing labelled Sample on screen (P-1047). **Done when:** a new `tests/check_staging_firm_demo.ts` fails on main and exits 0 after. It finds the family case with its three applications and one released program (what `demo-golden-check.ts` asserts locally) and a non-empty front office, all reached through the API as those signed-in people. Then a staging run and a walk show them. **Stop after 3 tries a step.** **Touches:** a new `tools/staging-firm-demo.ts` (a gate path: the founder merges), its check, and the client portal path. **Open for the Lead:** how this sits with PF-123's STAGING-FIRM-BY-HAND and STAGING-HUMAN-REPLAY ("set up like a human through the product's own screens", P-1045/P-1051). If those rows already cover the family case, this row narrows to (d), or folds into them. Also its order with #7522 (STAGING-PRODUCTION-READY), if that changes which staging people exist. |

Duplicate check: searched origin/main 670deb30f1 `BACKLOG*.md` (STAGING-GOLDEN-CASE, PF-123's rows), open PRs (#7522) and qa notes (QA-1369) for STAGING-FIRM-DEMO-DATA; it is proposed only in #7521's thread. The overlaps are named above for the Lead.
Done when: the Lead's records batch takes in the proposed row (or answers the overlap), and the hand-over above is readable by the lane on the new account. Stop after 3 tries.
Mutation: none (records only).
Docs read: none (no library API).
