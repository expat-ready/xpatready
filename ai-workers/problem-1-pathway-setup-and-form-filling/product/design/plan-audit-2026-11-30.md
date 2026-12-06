# Plan audit, 30 Nov 2026: the agreed future pipeline vs main

Read-only audit for Lead 1 (founder A483), on origin/main f00dba0130. **Lead 1 corrections after spot-checks (30 Nov 01:2x IST):** (1) Claude Code Review HAS run: Claude Ship shows 11 reviews, US$5.79 average, US$63.70 in 30 days (none on the last 10 PRs); the top-up blocker is gone (balance US$46.31). (2) Missing item 7 is wrong: a WIP cap exists, E6 in tools/lab-cap.py (12 open lane PRs; it blocked starts tonight). (3) Steward is now Manual on xpatready (A485); stuck lanes are revived in claude.ai, never with credits (founder, 30 Nov). Confirmed: CODEOWNERS absent; .claude/approvals.yml present (RULES G-849 line stale).


Read-only audit for the tech lead. Evidence comes only from origin/main at **f00dba0130** (29 Nov 18:30 UTC = 30 Nov 00:00 IST). A fresh fetch was refused by the sandbox, so later merges are not counted. P = `ai-workers/problem-1-pathway-setup-and-form-filling/product`. Facts the Lead measured tonight are marked (measured tonight).

## 1. Which page is "the diagram"

* No file on main contains the words "Claude shape". The founder almost certainly means **Claude Ship**.
* **The future-pipeline diagram with Claude's roles in it** is **"The target factory" in `P/design/factory-v3-plan-2026-11-26.html`**. Its key has three colours: "Claude provides" (Code Review, PR Steward, Claude Approvals), "GitHub or Mergify provides" (main locked, Mergify queue) and "Ours" (Lead shapes the row, cloud builders, reviewer and breaker, qa proof). The founder approved it in **P-845**, and **P-849** changed it: no machine user, and Claude Approvals is the approver.
* The companion strip is the 11-stage table in `P/design/claude-ship-vs-our-pipeline-2026-11-26.html`, "Shape row 1 … Checks, switch 11". It shows which of our stages Claude Ship covers.
* `P/design/claude-ship-best-practice-2026-11-27.md` is the corrected rollout order: Code Review first, then Steward on Manual, then Approvals in observe mode, then the switch.
* `P/history/lab-2026-12-06/engineering-machinery-2026-11-28.html` is the newest diagram, but it shows the **measured current** machinery. Its only future part is "A6 observe week → A10 switch". Its "What we are missing" list is used in section 3 below.
* `P/design/control-room-2026-11-26.html` is the report format (A386/A401, "version 5"). It is not a pipeline design, but its watchers are included below.
* `v3-agent-first-framework-2026-11-26.md` is a pointer to a private blueprint for a fresh v3 build (Claude Doc). It is not audited here, because it is not on main.

## 2. Element by element

Status key:
* **Running**: implemented and running.
* **Built, off**: built but not switched on.
* **Partly**: some parts done.
* **Not built**: nothing on main yet.
* **Dropped**: removed by a decision, which is named.

"Lab row" gives the LR id and its gate from `P/history/lab-2026-12-06/lab-register-2026-11-27.md`. "Enforced?" comes from RULES.md's "Enforced by" column, or names the check that holds the element.

### A. The target factory (factory-v3 diagram, 9 boxes)

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| A1 | Lead shapes the row (Done when, decisions, duplicate check) | Running | `.claude/skills/lead`; brief-check refuses a brief with no stop rule (machinery-28, flow step 3) | LR-121 Proven; LR-106 Built | Yes. The lane-start hook (P-462 part) and pr-rules (P-606 part). |
| A2 | Cloud builders, one row = one PR (`/next`) | Running, but **stopped right now** | `.claude/skills/next`, `screen-build`. STATE.md line 10: every cloud lane is stopped for the account switch. Product restart is about 06:00–07:00 IST 30 Nov (P-866). | LR-104 Built (routines); LR-047 Proven | Partly. lane-preflight.sh and agent-model-guard.sh hooks. |
| A3 | Claude Code Review on risky paths | **Built, off** | Settings set to Manual (`@claude review`) on 27 Nov (claude-ship-best-practice). Has never run on the last 10 PRs (measured tonight). The balance was US$10, and reviews are skipped when it runs short. | LR-067 Intended (blocked on top-up); LR-066 Built, not Proven; LR-140 Intended; LR-132 Proven (script that reads the verdict); LR-150 Intended | **No.** RULES G-849 says "prose (approvals.yml owed)". |
| A4 | Reviewer agent and breaker agent (ours) | Running | `.claude/agents/screen-reviewer.md`, `screen-breaker.md`; root `REVIEW.md` | LR-130 Built; LR-133, LR-135, LR-138 Proven; LR-103 Proven | Yes. RULES P-385 is enforced by label-guard.yml (the Approve line on the head sha); P-303 by agent-model-guard.sh. |
| A5 | PR Steward (fixes red checks, conflicts, comments) | **Built, off** | `.claude/skills/steward/SKILL.md` (house rules). The test environment with PostgreSQL is proven. Steward is set to Off and has never acted (measured tonight). | LR-149 Built; LR-069 Proven; **LR-071 Intended** | No |
| A6 | Claude Approvals (approval rules in one file) | **Partly** (watch-only) | `.claude/approvals.yml` line "mode: observe". The catch-all rule approves, and risky rules need Code Review first. It runs on every PR in observe mode only (measured tonight). | LR-144 Built (observe-week log not done); LR-148 Intended; **LR-070 Dropped (P-860, folded into LR-144)** | **No.** It blocks nothing by design. RULES G-849 still says "approvals.yml owed", which is stale. |
| A7 | Main locked by a ruleset, ci required | **Partly** | The lab review of 28 Nov says "A ruleset exists with required checks". The switch's five rules (1 approval, dismiss stale approvals, ci required, no force-push, Claude app not allowed to bypass) are draft #3851 only. | **LR-072 Intended** | Partly. GitHub ruleset plus Mergify `check-success = ci` (`.mergify.yml` 476, 483, 495 …). |
| A8 | Mergify merge queue (scopes, batches of 2) | Running | `.mergify.yml`: 4 queues and priority rules. Merging still needs `label = review: approved` (lines 475, 494, 559, 603). | LR-037, LR-164, LR-172, LR-182 Proven; **LR-075 Dropped** (keep Mergify, P-845 (3)) | Yes. The queue's own conditions. |
| A9 | qa proof turns a row into "Works" | Running | `.claude/skills/qa`, `journey-test`; `walks.yml`, `item-proof.yml`, `walk-report.yml` | LR-017 Proven; LR-101 Built (hourly qa after merge, not Proven); LR-123 Proven for its qa part | Partly. RULES P-348c and P-405 are "prose (qa skill)". P-305 gate B is in ci.yml. |

### B. The other Claude Ship stages (11-stage strip)

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| B1 | Self-checks before commit (verify skill) | **Built, off** | `.claude/skills/verify/lanes.txt` names no lane: "No name here … verify is off everywhere" | LR-035 Built, not Proven | No |
| B2 | CI suites (ci, pr-suites, guards in 6 parts, nightly) | Running | `.github/workflows/ci.yml`, `pr-suites.yml`, `guards.yml`, `nightly.yml` | LR-044 Proven; LR-015 Proven; LR-110 Built (0 of 7 green nights by its own Status) | Yes. Mergify needs ci and pr-rules, plus guards on pipeline paths (line 591). |
| B3 | Fix red CI and requeue failed batches | Partly | Auto-requeue line is written by the bot (queue-gate.sh). Red PRs are still fixed by lanes or the Lead, because Steward is off. | LR-056 Proven; LR-049 Dropped (P-860, "PR Steward (LR-071)") | Partly. CI queue-gate (G-848 "owed" in RULES). |
| B4 | Demo updates itself | Running | `.github/workflows/demo-update.yml` | none needed | Workflow |
| B5 | Lead checks and account switch | Running | `.claude/skills/lead-watch`; `lead-gap.yml` (a GitHub alarm that needs no Mac session) | LR-143, LR-166, LR-167, LR-168, LR-171 Proven | Yes. Stop hook and lead-gap workflow. |

### C. Factory-v3 decisions and switch-over steps

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| C1 | Claude Team or Enterprise organisation | Running | Settings applied 27 Nov 09:4x IST (claude-ship-best-practice.md: Code Review on Manual, caps set) | LR-011 Proven | n/a |
| C2 | Machine user as a second approver | **Dropped** (P-849) | approvals.yml header: "No seat for people" | LR-065 Dropped (P-860). The human seat comes back before the first customer (P-858). | n/a |
| C3 | Spend cap before anything runs (about US$1,000 a month) | Partly | Caps are Code Review US$100, Steward US$50, org US$200. The top-up and the Connect step are not proven. | LR-066 Built, not Proven | No |
| C4 | Code Review on every push / three agents at once / Ultra extra usage / move to GitHub's queue | **Dropped** | Register | LR-076, LR-078, LR-077, LR-075 Dropped | n/a |
| C5 | Measure first: 7-day baseline and five DORA metrics | Running | `P/design/dora-baseline-2026-11-28.md`; the cto-review skill names all five | LR-097 Proven | n/a |
| C6 | Observe week (Approvals watch-only, Code Review on risky PRs) | **Partly** | Approvals observes. No Code Review has run, so the risky-path half of the week cannot be judged. No observe-week log is on main. | LR-144 (Done when not met) | No |
| C7 | Go / no-go meeting | **Not built** | No note or date on main. The machinery-28 forecast for the switch is 5–10 Dec. | inside LR-072 / LR-073 | No |
| C8 | The switch: one revertible PR (Mergify waits for an approval, not the label) | **Not built** (draft) | #3851 draft; the `label = review: approved` conditions are still in `.mergify.yml` | LR-072 Intended | No |
| C9 | Delete what the switch replaced (label-guard family, watch scripts, records label) | Not built | none | LR-073 Intended (after two measured weeks) | No |
| C10 | Trim RULES to what tools do not enforce | Not built | RULES still lists 157 rows (machinery-28) | LR-003 Intended | No |
| C11 | Resize the caps from the real average (about 20 reviews) | Not built | none: zero reviews so far | LR-067, LR-150 Intended | No |

### D. Security basics ("Now" list in factory-v3)

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| D1 | Dependabot (security fixes plus a weekly grouped update) | Running | `.github/dependabot.yml` | LR-058 Proven | GitHub |
| D2 | CodeQL and secret push protection | Running | CodeQL green; push protection read as enabled through the API | LR-062, LR-165 Proven | GitHub |
| D3 | Actions pinned to exact versions; workflow lint | Running | `workflow-lint.yml`, `.github/actionlint.yaml`; 0 of 103 `uses:` lines left unpinned | LR-059 Proven | CI |
| D4 | CODEOWNERS for pipeline and migration files | **Not built** | `.github/CODEOWNERS` does not exist on main | LR-061 Intended | No |
| D5 | Outside contributors need approval; Mac runner fenced | **Partly** | The code part is merged (#4000: only demo-update and queue-gate run on the Mac). The two repository settings are unread, because cloud sessions get 403. | LR-057 Intended | Partly. `check-workflow-security.sh` covers the code part. |
| D6 | Destructive database migrations refused | Running | `safety.yml` | LR-045 Proven | CI |
| D7 | Every route checked for sign-in | Partly | The static sweep and the live walk are merged. The walk itself prints "not proven". | LR-074, LR-161, LR-187 Built | CI, warning first |

### E. Production layer (factory-v3 "at production hand-over")

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| E1 | Hand-over contract written (H-1..H-12) | Built | `P/design/production-handover-contract-2026-11-27.md` | LR-114 Built (Lead read not recorded) | n/a |
| E2 | Staging and production environments with protection rules; deploys without stored passwords (OIDC); rollback runbook | **Not built** (on purpose: "write down now, build later") | Contract only. Staging on AWS exists. | LR-018 Built; no build row for the H items | No |
| E3 | Automatic staging deploy on merge | Not built | blocked: PF-8c not built | LR-100 Intended | No |
| E4 | Restores from backup actually tested; error alerts; tracing; feature flags | Not built | Contract only | none (H items only) | No |
| E5 | Deep review at milestone gates (`/code-review ultra` and a security pass) | Built, off | WAY-OF-WORKING line 59; no gate has run since | LR-068 Built | No (checklist) |

### F. Factory split (A414: product public, factory private)

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| F1 | Folder layout in the private repository; the Lead clones both | Not built | none | LR-115 Intended | No |
| F2 | Records move private | Not built (A7 "not started") | Records are still under P/ | LR-116 Intended | No |
| F3 | Lead-only skills and tools move private | Not built | lead, lead-watch, cto-review and strategy-desk are still in `.claude/skills` | LR-117 Intended | No |
| F4 | Bulky evidence leaves the tree | Built | #3900, #3901 | LR-118 Built | CI item-proof |
| F5 | A check that the files which must stay public are still there | Running | `tools/stays-public.sh`, run by check-docs | LR-119 Proven | Yes (script) |
| F6 | Shared workflows, Mergify config or a submodule from the private repository | **Dropped** | not possible from a public repository | LR-120 Dropped | n/a |
| F7 | Replace the 8,000-line board | Dropped for now: **Deferred** (P-860) | none | LR-109 Deferred | n/a |

### G. Watchers and self-running (control room v4, machinery-28 "missing")

| # | Element | Status | Evidence on main | Lab row (gate) | Enforced? |
|---|---|---|---|---|---|
| G1 | Pipeline watch: the Lead's detectors run in CI and post on the PR | Not built | #3819 had its label removed | LR-038 Intended | No |
| G2 | Heartbeat outside any session | Running | `pipeline-heartbeat.yml`, `lead-gap.yml` | LR-168 Proven; LR-123 health watch Intended (#4346 draft) | Workflow |
| G3 | Lanes start without the founder (hourly lab lane starter, P-856) | **Built, off** | STATE line 10: the routine is **paused** (Lead 20, 23:54 IST 29 Nov) | LR-104 Built | No |
| G4 | Idle lanes woken by script or event | Partly | `tools/nudge-lane.sh` exists, but no live nudge has been logged; nothing wakes a lane on a PR comment | LR-146 Built, not Proven | No. The A451 manual step is in STATE. |
| G5 | Register marks a row Built itself on merge | Partly | pr-rules keeps lanes off the register; "Register:" lines are read by the records lane by hand or batch | LR-178 Intended (part) | Partly. pr-rules step. |
| G6 | Nightly on a clock, about 3 a day (P-854) | Partly | `nightly.yml` cron runs once a day (01:53 IST); the other runs are dispatched by hand | LR-110 Built | No row for the schedule |
| G7 | Limit on work in progress (open PRs) | **Not built** | machinery-28: "Limit work in progress … Missing; 76 open PRs" | **no row found** | No |
| G8 | Gates read a state, not a typed phrase ("Lead allows round N") | Not built | machinery-28 "State, not phrases" | **no row found** | No |
| G9 | Lead read before the label on pipeline, money and schema paths | Running | `lead-read.yml` plus label-guard. Whether the status blocks depends on the repository variable `LEAD_READ_GATE`, which cannot be read from main. | LR-157 part | Partly. RULES P-423 is "prose"; P-823 is "CI queue-gate (owed)". |
| G10 | GitHub API budget meter | Not built | none | LR-174 Intended | No |
| G11 | Open contribution proven end to end | Partly | Steps 1–4 are on main. The fresh-lane proof and the fork settings are still owed. | LR-157 Intended | Partly |
| G12 | Weekly what's-new check of the Claude docs | Not built | due 30 Nov; no note | LR-111 Intended | No |
| G13 | After-the-lab items: Claude Ship **credits claim (at least US$10,000, by 15 Jan 2027)**, PR → lane transcript link, commit "how verified" stamp, skill evals | **Deferred**, and the trigger has fired | Trigger: "product work restarts" (P-863, then P-865 and P-866). **0 of these are in BACKLOG.md.** | LR-153 Deferred | No |
| G14 | One model for the whole organisation (server-managed) | Dropped | P-860 | LR-145 Dropped | agent-model-guard.sh (part) |
| G15 | Describe our trusted setup to auto mode for cloud lanes (gap research row 2) | Not built | **no row found.** STATE line 13: tonight a walks dispatch was "refused by the auto-mode classifier". | none | No |
| G16 | Check that Mergify works with Approvals during the observe week (gap research row 9) | Not built | The docs cover GitHub's queue only | **no row found** (LR-072 covers only the queue condition) | No |
| G17 | Second organisation owner | Deferred (P-859, "Only me for now") | none | LR-063 Intended | No |

## 3. Missing like Claude Ship

These are things the plan promised that no row, lane or check is currently moving. They are ranked by harm to the March release, worst first.

1. **Claude Code Review has never run, and the switch depends on it.** P-849 lets Claude approve risky paths only after Code Review passes. LR-067 is blocked on the top-up (LR-066 not Proven), and no lane is running. Until it runs, the observe week cannot be judged, the switch cannot happen, and the Lead stays the merge queue for product (29.5 h lost on 27 Nov).
2. **Nobody owns the observe-week → go/no-go → switch chain.** LR-072 is Intended (draft #3851). There is no observe-week log, no go/no-go date, and **no row for checking Mergify with Approvals** (gap row 9). Merging still needs the human-applied label.
3. **The fence on the public repository is unverified** (LR-057). The code part is merged, but the outside-contributor approval and the runner-group settings were never read. Cloud sessions get 403, so only the Lead in the browser can close it. The Mac is reachable until it is closed.
4. **The production layer is a contract only.** E2 and E4 (protected environments, OIDC deploys, tested restores, alerts, flags) have no build rows or owners in the register, and the staging auto-deploy (LR-100) is blocked on PF-8c. The launch is on 12 Mar 2027.
5. **Lanes do not run themselves.** The starter routine is paused (G3), the nudge is unproven (LR-146), and nothing wakes a lane on a PR comment or a red check. On 28 Nov, 7 h (A5) and 5 h (A1) were lost this way.
6. **Auto mode refuses lane actions, and no row owns it.** Gap row 2 (autoMode environment) was never taken into the register. Tonight a walks dispatch for R1.76 was refused by the classifier (STATE line 13), so R1.76 stays Partial.
7. **No limit on work in progress.** There were 76 open PRs on 28 Nov, and no row exists (G7). This will matter as soon as 10–12 product lanes restart.
8. **The nightly is not on a clock.** LR-110 shows 0 of 7 green nights, the cron runs once a day, and the 3-a-day runs are by hand (P-854). There is no row for the schedule, and a red night stops product merges.
9. CODEOWNERS (LR-061) is Intended with no lane, and no file is on main.
10. The after-the-lab list (LR-153) has a passed trigger but 0 BACKLOG rows. It includes the **Claude Ship credits claim, worth at least US$10,000, by 15 Jan 2027**: money with a deadline.
11. The verify skill is off everywhere (empty lanes.txt). The "self-check" stage of the Claude Ship strip is not running.
12. The private split A7 (LR-115, 116, 117) has not started, and STATE keeps hitting its 12 KB limit.
13. Gates still depend on typed phrases (G8: no row), and there is still only one organisation owner (LR-063, deferred under P-859).

Stale enforcer text found: RULES G-849 says "approvals.yml owed", but `.claude/approvals.yml` is on main in observe mode.

## 4. Counts (61 elements in section 2, one status each)

| Status | Count | Elements |
|---|---|---|
| Implemented and running | **19** | A1, A2 (every lane is stopped tonight for the account switch), A4, A8, A9, B2, B4, B5, C1, C5, D1, D2, D3, D6, E1 (contract written), F4, F5, G2, G9 |
| Built but not switched on | **5** | A3 Code Review, A5 PR Steward, B1 verify skill, E5 milestone deep review, G3 lane starter routine |
| Partly | **11** | A6 Approvals (watch-only), A7 ruleset, B3 red-CI fixing, C3 spend caps, C6 observe week, D5 runner fence, D7 route sweep, G4 lane wake-up, G5 register on merge, G6 nightly clock, G11 open contribution |
| Not built | **19** | C7 go/no-go, C8 the switch, C9 retire replaced parts, C10 rules trim, C11 cap resize, D4 CODEOWNERS, E2 protected environments and OIDC, E3 staging auto-deploy, E4 restore tests, alerts and flags, F1–F3 private split, G1 pipeline watch, G7 work-in-progress limit, G8 state not phrases, G10 API budget, G12 weekly docs check, G15 auto-mode setup, G16 Mergify with Approvals check |
| Dropped or deferred, with a decision | **7** | C2 machine user (P-849, LR-065 by P-860), C4 four items (LR-075/076/077/078), F6 (LR-120), F7 board (P-860), G13 after-the-lab list (LR-153, trigger passed), G14 one model per organisation (P-860), G17 second owner (P-859) |

Register context: of the 151 live rows (all rows except DROP and DEFERRED), 85 are Proven, 30 Built and 36 Intended. This was parsed from the Status column on main f00dba0130.
