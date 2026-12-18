Title: pipeline: WIP-CAP-APPROVED — wip-cap counts only approved product PRs; a fix-own-red push keeps its slot (P-1115)

## What and why
Founder P-1115 (typed to Desk 6, 18 Dec 16:3x IST, "do whatever you recommend"; brief PIPE-FINISH-FIRST-3 PR 1, Lead 19). Today `wip-cap.py` (#7690, P-1093) counts **every** open product PR against the cap of 8, so an idle, unapproved PR held a slot while approved PRs failed wip-cap (#6527 and #7039 at 16:1x IST; failing then: #7700, #7678, #7703, #7682, #7715).

* `product/tools/wip-cap.py`: a product PR is **counted only when approved**: label `review: approved`, or the last writer's Reviewer verdict on the current head is `Reviewer: Approve <full head sha>` (reviewer-gate.py's `comment_approve`, the one comment rule, P-964: an Approve of an older head, a later `Changes`, or a bot's line does not count). An **unapproved PR passes** with `outside the WIP cap (not approved yet …)`; "outside" means no slot is given, so it takes no slot. Cap 8, `WIP_CAP` still overrides.
* **Reserved slot** (review round 1, I1): a PR that already holds a slot keeps it while it is not approved on its current head (a push awaiting its new Approve, or a `Reviewer: Changes`), with a summary saying "reserved"; it never TAKES a new one. The reservation **lapses after 4 h unapproved** (`WIP_RESERVE_HOURS`), counted from the later of the head commit and the last Reviewer line naming the head (review round 2), so an abandoned PR cannot hold a slot again. Without this, the comment Approve naming one head freed the slot on every push, a waiting PR took it, and the re-approval overflowed the cap or dequeued a queued PR.
* **fix-own-red** (rule 1 kept across a push): an approved PR whose new head was pushed on its own branch after an earlier head of it held a slot keeps that slot (always passes, still counted in the 8). "Its own": the earlier run's `external_id` is `pr-<N>`, which every post now sets, so a run of another PR on a commit merged in from main never counts. It searches the last 6 commits before the head, newest first, only for approved PRs whose head holds no slot.
* Exempt as today, never counted, always pass: qa, review-only (`product/qa/reviews/`) and test-only PRs (by files), `urgent`, dependabot. The `finish-list` label keeps its place in the slot order (held, fix-own-red, finish list, oldest).
* `.github/workflows/wip-cap.yml`: the sparse checkout of main adds `reviewer-gate.py` (wip-cap.py loads it; if it is missing, `post` posts nothing and exits 1, fail closed). Still `checks: write, pull-requests: read`; one more GET per unlabelled product PR (comments) and, rarely, the fix-own-red lookups.
* `post --dry`: prints the decision table and posts nothing (used below). `ci.yml`: the self-test comment line only.

## Plan
Brief PIPE-FINISH-FIRST-3, three pipeline PRs one at a time: 1 this (P-1115), 2 MAIN-REVERT-AUTO (P-1116), 3 RECORDS-FIRST + FOUNDER-CLICK (P-1117). Stop after 3 tries on any red I cannot explain.

## Done when, with evidence
Run in this cloud lane's copy, branch from origin/main `f850a0fe`:
* `python3 -I product/tools/wip-cap.py --self-test` → **exit 0, 50 PASS / 0 FAIL**. Round 2 adds: a reservation past the limit frees the slot to the waiting PR (head and push cases); an approved PR never lapses; `unapproved_hours` from the head commit, from a later Changes line, and 0 h on an unreadable date; the summary says "N counted (A approved, R reserved)". Round 1 adds: approval withdrawn on a slot holder → reserved, the waiting PR still fails, then re-approved → still exactly 8 (I1-B); a push awaiting its Approve keeps the slot, re-approved → no 9th (I1-A); the commit walk (head skipped, another PR's merged-in run ignored, depth 6). New: 9 approved product PRs → the 9th (#109) fails; 20 open product PRs with 3 approved → all 20 pass, 3 counted; 9 approved among 19 open → only #109 fails; the comment rule (Approve on the head approves; an older head's Approve, a later Changes, a bot line do not); a slot holder no longer approved frees its slot; fix-own-red keeps its slot over a finish-list PR and a newer one, always passes, counts in the 8, and `given()` accepts only this PR's own earlier slot; approved qa, review-only, tests, urgent and dependabot PRs pass outside, not counted. The 17 earlier cases still pass (finish list, held slots, files not titles, drafts, forks, `PRODUCT` = the queue's pattern).
* Mutations (each → self-test exit 1): unapproved PRs counted → 4 FAIL; fix-own-red removed → 3 FAIL; another PR's run accepted for fix-own-red → 1 FAIL; the label ignored → 4 FAIL + crash; no reservation → 4 FAIL; the walk not skipping the head → 3 FAIL.
* `bash product/tools/check-main-green.sh` → exit 0 (12 passed). `check-workflow-security.sh` → exit 0 (24); `check-write-token.sh` → exit 0 (44); `write-token.py --dir .github/workflows` → 37 workflows, 0 findings; `check-docs.sh` → docs OK. pr-rules: `pr-body-check.py` on this body → exit 0.

### Live data at this head (`wip-cap.py post --dry`, 18 Dec ~10:3x UTC (16:0x IST), read-only, re-read after review round 1)
32 checked PRs (open drafts get no check: #6527 and #7039 are drafts now), **16 approved product PRs**, 8 over the cap:

| PR | wip-cap | why | title |
|---|---|---|---|
| #6987 | pass | outside: a dependabot PR | deps: bump the npm-minor-patch group across 3 directories  |
| #6999 | pass | outside: no app-code file | pipeline: main-smoke keeps one waiting run per branch, so  |
| #7000 | pass | outside: no app-code file | pipeline: reviewer-gate drops its check_run trigger; CodeQ |
| #7021 | pass | outside: no app-code file | records: 14 Dec rows for the next lanes (P-1013 20:00 rows |
| #7064 | pass | outside: no app-code file | tooling: decision-impact counts named backlog rows that ci |
| #7182 | pass | outside: no app-code file | pipeline: Enforcer C22 + P-1030 — no idle standbys; auto-c |
| #7319 | pass | outside: a dependabot PR | deps: bump the npm-security group across 2 directories wit |
| #7585 | pass | approved, keeps its slot (this head already passed) | deploy: SOCIAL-SIGN-IN part a — staff pool domain, Google  |
| #7591 | pass | approved, keeps its slot (this head already passed) | screens: SOCIAL-SIGN-IN part c — "Continue with Google" on |
| #7620 | pass | outside: no app-code file | qa: after-merge 17 Dec — carry over #7379's records (16 De |
| #7627 | pass | approved, keeps its slot (this head already passed) | screens: R1.80 FILM-MAJORS-FIX — an unknown client address |
| #7630 | pass | approved, keeps its slot (this head already passed) | runtime: R1.80 STRAY-PICKER-SESSION (FILM-MAJORS-FIX) — th |
| #7631 | pass | approved, keeps its slot (this head already passed) | screens: R1.80 UI-SHELL-POLISH UI-1a — shell tokens (P-105 |
| #7634 | pass | approved, keeps its slot (this head already passed) | screens: UI-6 (UI-SHELL-POLISH) — case page header: the ne |
| #7635 | pass | approved, keeps its slot (this head already passed) | pipeline: STAGING-WALL-USER-ONE-LINE — staging-wall-user r |
| #7659 | pass | approved, keeps its slot (this head already passed) | screens + runtime: R1.98 CS-98s1a — Open an LMIA file from |
| #7678 | **fail** | approved, **over the cap** | screens: SHOW-PASSWORD — a "Show password" button on the s |
| #7679 | **fail** | approved, **over the cap** | screens: UI-8 (UI-SHELL-POLISH) — Open a case becomes the  |
| #7680 | pass | outside: no app-code file | tests: NIGHTLY-RED-1218 (GJ14) — the status-expiry date fi |
| #7682 | pass | outside: labelled urgent, the P-214 route | screens: NIGHTLY-RED-1218 (J-52) — the Messages card names |
| #7691 | **fail** | approved, **over the cap** | pipeline: ENFORCE-FINISH-FIRST 2/5 — the label finish-list |
| #7692 | pass | outside: no app-code file | pipeline: ENFORCE-FINISH-FIRST 3/5 — a 6th build-lane star |
| #7696 | pass | outside: no app-code file | pipeline: ENFORCE-FINISH-FIRST 4/5 — Enforcer checks C-bri |
| #7700 | **fail** | approved, **over the cap** | runtime: AG1-RECOVER — staff "Forgot your password?": rese |
| #7703 | **fail** | approved, **over the cap** | runtime: STAGING-STAND-IN-SIGNING — staging (test) binds t |
| #7715 | **fail** | approved, **over the cap** | runtime: STAGING-NO-SEED-DEMO — staging's seeded firms are |
| #7730 | **fail** | approved, **over the cap** | screens + runtime: R1.80 UI-SHELL-POLISH UI-4a — the heade |
| #7731 | pass | outside: no app-code file | tests: UI-SHELL-TESTS — PR body in product/qa/reviews/, wh |
| #7736 | **fail** | approved, **over the cap** | runtime: QA-1421 — the client portal warns before it signs |
| #7742 | pass | outside: not approved yet | ESTIMATE-STD: dates from capability and capacity, one engi |
| #7743 | pass | outside: no app-code file | records: Lead 19, 18 Dec (P-1110 to P-1114, resume file, r |
| #7747 | pass | outside: no app-code file | runtime: R1.80 CORP-GOLDEN — the golden story's Sample emp |

**What this means:** every product PR open and ready at this moment is approved (by a `Reviewer: Approve <head>` line), so P-1115 alone frees **no** slot today: the 8 slots are held by approved heads that passed earlier (rule 1, so a queued PR is never dequeued). #6527 and #7039 stopped holding slots when the founder drafted them. Held by #7585, #7591 (its `ci` is red on this head), #7627, #7630, #7631, #7634, #7635, #7659. The rule helps from the next unapproved PR on, and frees the slot of any PR whose approval is withdrawn. See the question below.

Mutation: see above.
Duplicate check: searched BACKLOG*.md and open PRs (REST list, 47 open) for wip-cap / approved-only; the finish-list series #7691, #7692, #7696 touch other files; none.
Docs read: none (no new library API; the check-runs `external_id` field and `GET /repos/{o}/{r}/commits?sha=` are GitHub REST fields this repo's tools already read).
Explainer: an approved product PR waits only for other **approved** product PRs; a PR nobody has approved yet never takes one of the 8 places, and a lane fixing its own red check keeps its place.

## Review
* Round 1 (`da135c87`, fresh Opus reviewer, REVIEW.md): **Changes**. I1 (a slot freed while a PR is briefly unapproved, then overflow or a dequeue on re-approval): fixed in this push, reserved slot + 9 self-test cases. N1 (the commit walk untested): fixed, `kept_from()` with 3 cases. N2 (a stale `review: approved` label outlasts a later `Reviewer: Changes`): kept on purpose, written in the docstring (the label guard removes it on a push with no Approve line, P-318 (1); a Changes line without a push leaves the lane to remove it). The reviewer confirmed Question 1's premise.

* Round 2 (`ff912faa`, diff only): **Block** (REVIEW.md §6: an Important open in round 2). I1 and N1 confirmed fixed. New Important: a reserved slot never expired, which brought back the #6527/#7039 problem. Fixed in this push with a 4 h limit (the reviewer suggested 2-4 h, the tech lead's choice): see Question 3. Nit (the summary said "approved" for counted): fixed. A round 3 needs the Lead's `Lead allows round 3:` line.

## Risk
* **The queue does not need an Approve** (found while building this; the brief's "it cannot queue anyway without an Approve" does not hold today): Claude Approvals approves every non-gate change with no reviewer (`.claude/approvals.yml`, catch-all `claude: approves, seats: 0`), `reviewer-gate` is observe-only, and the main ruleset asks for a PR and `ci` only. So an unapproved product PR with green `ci`, `pr-rules`, `pr-suites`, `gates` now also passes wip-cap and can queue past the cap, as before #7690. Today 0 such PRs are open (all 15 are approved). See Question 1.
* A comment Approve triggers no wip-cap event (issue_comment is not a trigger), so a PR approved by comment alone is counted at the next PR event or the 15-min schedule; the `review: approved` label (P-277) triggers at once.
* Pipeline files: the founder's merge (Claude Approvals blocks `.github/**`).
* Undo: revert this PR (back to every open product PR counted); the `external_id` on runs is harmless after a revert.

On the demo: nothing (pipeline only). Cost: US$0. Context share: small.

## Questions
* **Question for the tech lead (1):** the queue lets an unapproved product PR merge, so "unapproved passes wip-cap" lets it pass the cap too. Options: (a) as built (the brief; same exposure as before #7690); (b) count an unapproved product PR once its queue checks are all green (it could merge, so it holds a slot); (c) a later founder-merged change making `reviewer-gate` or the label a queue condition (LAB-AUT-1 step B). My recommendation: (a) now, (c) as its own row.
* **Question for the tech lead (2):** P-1115 frees nothing today (table above). Rule 1 keeps a slot on a held head indefinitely, including #7591's red one. Should a held slot lapse when the head's `ci` or `pr-suites` is red for 2 h+ with no push (a fix-own-red push still keeps it)? Not built: the brief keeps rule 1.
* **Question for the tech lead (3):** review round 2 was a Block; the fix sets the reservation limit to 4 h unapproved (`WIP_RESERVE_HOURS`, the reviewer proposed 2-4 h). Please confirm N, and post `Lead allows round 3:` so the reviewer reads this push's diff.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs5SegePn4TwtH29yR
