# Lab clean-up checklist (living; started 3 Dec 2026, 05:45 IST)

One list for the whole pipeline clean-up, so nothing is forgotten. Owner: the pipeline line (Founder desk 3 until 3 Dec 08:55 IST; Pipeline line 2 from 09:17 IST) with the founder, one step at a time, a founder Go per step. New findings are added as rows, never as side notes. Evidence and reasoning: `../history/lab-2026-12-06/lab-audit-2026-12-03.md`. Status: Open / Doing / Done (with PR) / Founder (waits on him).

## Baseline (3 Dec, measured; this is what "before" means when we close)

| Measure | Before |
|---|---|
| Pipeline size | 39 workflows, 572 tool files, 23 hook commands, `.mergify.yml` 663 lines; about 75,000 lines |
| Works on main | 74 of 110 (no new Works for about 2 days) |
| CI cost | about 44,000 job-minutes a day, about 760 per merge; a merge batch 685 job-minutes, 32 min |
| pr-rules failures | 22 of last 100 runs, all on wording or size rules |
| Merge batches failing | 9% |
| Founder clicks needed to merge | Approve line + label on app PRs; size label; records PR approve |
| Approval | "Reviewer: Approve <sha>" comment from the owner's account → script → label → Mergify |
| GitHub rule on main | "PR + ci required" active, no approval required, bypass list empty; "no force push or delete" active |
| Claude Approvals | Connected, `mode: observe` since 28 Nov; catch-all rule approves with no review |

## State after the switch (3 Dec, 09:20 IST; read from `origin/main` and GitHub)

| Measure | Before | After the switch |
|---|---|---|
| Pipeline size | 39 workflows, 572 tool files, `.mergify.yml` 663 lines | 18 workflows, 233 tool files, `.mergify.yml` 567 lines (hooks unchanged: second change, C6) |
| Gate | Approve-line comment → script → label → Mergify | A non-draft pull request from a branch of this repository merges through Mergify when `ci`, `pr-rules`, `pr-suites` and the check `Claude Approvals` are green |
| Who merges | Label on every app change | Routine paths: nobody. Risky paths: after Claude Code Review passes. Gate files (`.github/**`, `.mergify.yml`, `.githooks/**`, `**/.claude/**`, `CLAUDE.md`, `AGENTS.md`, `REVIEW.md`): the founder, by hand |
| Archive | — | Tag `history/lab-2026-12` |

## Operating rules for this clean-up (founder 3 Dec: stable, simple, proven; no hit-and-trial; as autonomous as possible)

1. **Only three kinds of change are allowed:** (a) switch on or configure a documented built-in of GitHub, Claude Code or Mergify, with the official page cited in the PR; (b) remove custom code; (c) move a real protection into the single `ci` job. **No new script, hook, workflow or check.** If something seems to need one, it goes to the founder as a question first.
2. **Every change names its evidence before it is made:** the measured problem (from the baseline or run history) and the number expected to move.
3. **One change at a time, each revertible alone,** each verified on real pull requests before the next.
4. **Stop rule:** if a change does not move its number, or breaks merging, it is reverted the same day; no patch on a patch.
5. **A human approves what agents may not:** merging a change that loosens a check, the approvals policy, repository rules. These are the founder's clicks by design, and they are few.
6. **Done means re-measured:** the baseline table is measured again at the end; the claim "stable" needs 7 days with no founder click on a routine product PR and no merge stall over 2 hours.
7. **After any change to the approvals policy (`.claude/approvals.yml`) or to the gate conditions: press "Re-run all checks" on every open pull request before trusting the queue** (fixed step, from the stale-approval hole, row A12). A pull request opened before the change, and not pushed since, keeps the old verdict until then.
8. **Large pipeline pull requests stay draft until complete.** Review cost grows with the size of the change (row F0); drafts are never reviewed.

**Plan compressed (founder 3 Dec 06:3x IST):** rows A6-A8, B2, B3, C1, C3, C4, C5 land as ONE switch PR today (gate = `ci` + the `Claude Approvals` check, risky rules set to block until Code Review passes, Mergify scopes kept, old gate workflows and unreferenced tools deleted by dependency closure). Not compressed: hooks and skills (C6, D4, a separate PR so sessions do not break), the test-harness migration (B6, B7), the 7-day stability measure.

## A. Unblock merging today (the switch)

| ID | Item | Before → After | Benefit | Status |
|---|---|---|---|---|
| A1 | PR-wording and size rules warn | 4 steps fail the check → they warn | No wording retry loops, no size label from the founder | Done: PR #4666 merged by the founder 3 Dec 05:53 IST (the agent's own merge was refused by the safety check) |
| A2 | Know the Approvals state | Unknown → read | Basis for the switch | Done 3 Dec (see audit Part 5) |
| A3 | Decide the reviewer for routine app code | Decided 3 Dec 05:5x IST: risk-tiered (routine app code on green tests plus Claude's approval; six risky groups need Code Review to pass; qa after every merge), and one week of measuring Quick-level Code Review on all app code before deciding to widen | Approval depth follows risk | Done (founder) |
| A3b | Measure Quick-level Code Review cost on app code for one week, report with a recommendation | — → cost and catch rate known | Evidence for widening review | Open |
| A4 | Trial: Claude's approval recorded by GitHub | — → `claude[bot]` approval recorded by GitHub | Proof before the switch | Done 3 Dec 06:02 IST: within a minute of #4669 merging, `claude[bot]` posted APPROVED on the head commit of #4552 (tests), #4542, #4520, #4505, #4502 (routine paths); it withheld approval on #4572 and #4657 (risky paths) as the policy says. Still to prove: that GitHub counts it toward a required approval (A6, evaluate mode), and Mergify batches (A8) |
| A5 | Policy file to enforcing (delete the `mode` line) | observe → enforce | Claude's approval is live | Done: PR #4669 merged by the founder 3 Dec 06:01 IST |
| A5b | Code Review never ran on risky-path PRs (repository was set to Manual) | Manual · Standard → **Once per PR · Quick** (founder's choice, set 3 Dec 06:29 IST in the Claude Team organisation; caps unchanged: Code Review US$100/month). Credit balance US$46.31, auto-reload off: founder to buy credits. Measure: cost per review and reviews per day after the first 10 | Risky-path PRs can get Claude's approval | Done: after the switch the setting is **After every push · Quick**, cap US$200 a month (F0b). Measuring continues in F1 |
| A6 | Ruleset on main: 1 approval, of the most recent push, stale approvals dismissed | 0 approvals → 1 | Server-side gate, no script | Landed differently: the gate is the `Claude Approvals` check, required by Mergify (the switch, #4684), not a required-approval rule. Ruleset 28618629 stays in Evaluate and blocks nothing; delete or fold it (H6). History: ruleset 28618629 created 3 Dec 06:06 IST in **Evaluate** mode (blocks nothing; PR required, 1 approval, dismiss stale, approval of most recent push; target default branch; bypass list empty). Next: read Rule Insights on the next merges to main, then founder Go for Active. Its name mentions the Claude Approvals check, which is not in it yet: rename or add at Active |
| A7 | Mergify accepts the approval beside the label; scopes kept | label only → approval or label | Old route still works during the change | Landed differently (founder's compressed plan): no both-routes period; #4684 removed the label route in one change and Mergify queues on the four green checks. Scopes kept |
| A8 | 10 PRs merge with no Approve line and no label; then remove the label route | — | The old gate can go | Doing: label route removed with #4684 (merged by the founder 3 Dec 08:30 IST). The first 7 merges after the switch were all routine with real approvals (hand-over note, 08:55 IST). Still to count: 10 product changes merged with no founder click, and the first risky-path merge |
| A9 | PRs opened from GitHub's side for every `claude/**` branch | qa branches only → all lanes | Cloud lanes only push | Open |

| A10 | Root cause of the 2 Dec stall: since 2 Dec 2026 GitHub blocks `pull_request_target` workflows in public repositories unless an Actions event policy allows them (docs.github.com, securely-using-pull_request_target); our six gate workflows use it. Lead 4 has the allowing policy filled in, waiting for the founder's GitHub confirmation code. After the switch these six workflows are retired (C3), so the policy can be removed again | gates fail to start → run (interim) → gone | Old gate works until the switch | Closed by the switch: the six workflows are gone (#4684). The allowing policy is now unused: remove it (H7) |
| A12 | **Stale-approval hole (found 3 Dec after the switch merged).** A pull request judged before the switch kept its old green `Claude Approvals` check ("Passed; no approval from Claude", from when risky rules only commented) and could queue without a real approval | stale green check → re-judged | No change merges on a verdict from an older policy | Done 3 Dec: #4504, #4485, #4381 and #4656 taken out of the queue (founder's yes); "Re-run all checks" on 14 pull requests (#4657 #4656 #4636 #4635 #4572 #4550 #4506 #4503 #4126 #4105 #3819 #4504 #4485 #4381) made Claude judge again; all 14 are re-judged or closed. All 7 merges right after the switch had real approvals. Fixed step: operating rule 7. Still to check the same way: any pull request opened before 08:30 IST that was a draft then and has not been pushed since |
| A13 | **Every migration change waits for the founder.** A pull request that adds a database migration must edit `.mergify.yml` for its `mig-*` slot (`tools/migration-slots.py mergify --write`), and `.mergify.yml` is a gate file only the founder merges. Example: #4657 (R1.113, open) | founder click on every migration → none | Migration changes merge like other risky changes | Open: next step (options to the founder; documented Mergify features only, no new script) |
| A11 | Built-in repository switches that are off: "Allow auto-merge", "Automatically delete head branches", "Always suggest updating pull request branches" | off → on | Less custom merge and clean-up handling | Open (founder Go) |

## B. CI quality and cost

| ID | Item | Before → After | Benefit | Status |
|---|---|---|---|---|
| B1 | Four gates that cannot fail (`safety`, `studio-lint`, `studio-audit`, `workflow-lint`) | report-only → blocking, or deleted | No fake protection | Open |
| B2 | `guards` and process rules off product PRs and batches | on every batch → only on tools and workflow PRs | about 4,000 job-min/day; fewer non-product failures | Open |
| B3 | Stop the full run before the label | run twice → once in the batch | about 7,000 job-min/day | Open |
| B4 | Nightly red must block or open an issue | 10 green of 27, ignored → acted on | Skipped suites are really covered | Open |
| B5 | Retries reported as flaky; 9 quarantined suites fixed or deleted | hidden → visible | True failure rate | Open |
| B6 | Browser suites to Playwright Test (216), API checks to Vitest | home-made harness → standard runner with reports | Batch 685 → about 150 job-min; standard reports | Open (planned work, days) |
| B7 | Replace `select-suites.mjs`, flaky and shard scripts with runner features | bespoke → built-in | Less to maintain | Open (after B6) |
| B8 | Type-error and lint baselines (16 allowed errors, 143 KB suppressions) burn-down | allowed → zero | Real type and lint gate | Open |
| B9 | `demo-update` off the Mac | Mac runner → hosted | Demo survives a sleeping Mac | Open |
| B10 | `deploy.yml` has never run | untested → one proven run | Known-good deploy | Open |

## C. Retire the custom gate (after A8)

| ID | Item | Status |
|---|---|---|
| C1 | Generate the keep-list from every kept workflow, hook, skill and git hook | Done: in #4684 (merged 3 Dec 08:30 IST) |
| C2 | Tag main `history/lab-2026-12` | Done 3 Dec 06:30 IST (tag at 17ed3c148f, pushed) |
| C3 | Remove queue-gate, label-guard, lead-read, review-rounds, records-label, product-brake, queue-fresh and their Mergify conditions | Done: #4684 merged by the founder 3 Dec 08:30 IST (one change; the tag is the archive, a revert is one click). 39 → 18 workflows, 572 → 233 tool files |
| C4 | Move the three real pr-rules checks (personal names, new package, records keep facts) into `ci`; retire the rest of pr-rules | Part: #4684 kept `pr-rules` slimmed (still a required check) and put the records rules back in `ci`. Open: decide whether `pr-rules` folds into `ci` |
| C5 | Retire the 17 low-value workflows and their tools, `ci.yml` edited in the same PR | Part: #4684 removed 21 workflows. The 18 left: ci, pr-rules, pr-suites, safety, studio-lint, studio-audit, workflow-lint, nightly, walks, walk-report, item-proof, skeleton, xfa-engine, qa-pr-opener, qa-pr-trigger, demo-update, deploy, deploy-synth. Open: a keep-or-go line for each (with B1) |
| C6 | Hooks: keep the data-loss and secrets hooks; drop the process hooks | Open |
| C7 | Six "unsure" guards: founder call each (queued-push guard, lane-preflight gates, records-keep-facts, new-package line, lead-sync gate, stop-check process half) | Founder |
| C8 | Stop check tells every session to answer the Lead's lanes (fired on the pipeline line 3 Dec) | Open |
| C10 | The session-start hook that vets a new session's brief (format rules and a cap on lab lanes) refused the brief for the pipeline line's own successor four times on 3 Dec: three format rules, then a cap of 2 lab lanes. It also tells every session, on an account switch, to run the Lead's switch steps. A process hook: goes with C6 | Open (second change) |
| C9 | Two rules conflict: the Stop check (LR-176) says try a refused step in the browser; AGENTS.md rule 1 (P-892) says a safety refusal goes to the founder and nothing goes around it. Keep one | Founder |

## D. Watching and reporting

| ID | Item | Status |
|---|---|---|
| D1 | lead-watch, enforcer and desk merged into one cloud scheduled task | Open |
| D2 | Works / Partial / Not built on a GitHub Project board; cockpit scripts retired | Open |
| D3 | Records: no special queue; about 20 open qa records PRs cleared | Open |
| D4 | RULES and WAY-OF-WORKING rewritten to about one page; lead, next, qa skills shrunk | Open |
| D5 | About 30 stale draft PRs and 9 Dependabot PRs closed or merged | Doing: closed 3 Dec on the founder's direct word, branches kept: the obsolete lab pull requests #4506, #4504, #4503, #4485, #4381, #3819, #4661, #4038; #4635 closed as a duplicate. #4550 (decision-impact.sh) lives. The rest: Open |
| D6 | 17 Dependabot security alerts on main (1 critical, 5 high) | Open |

## E. Instruction, rule and records files (founder 3 Dec 06:4x IST: every corner cleaned, a clear map of what exists and how it works, nothing fragile)

| ID | Item | Status |
|---|---|---|
| E1 | Inventory of every instruction, rule, state, hand-over and account file: size, who reads it, churn, duplicates, what a Lead, a builder and a qa lane load at start | Doing: reader started 06:45 IST |
| E2 | Target structure: one short CLAUDE.md / AGENTS.md, path-scoped rules, short skills, one STATE, product truth files kept apart from process | Open (from E1) |
| E3 | Rewrite rules and skills to the new gate (no Approve lines, labels, body-line rules, Enforcer); remove every reference to a deleted mechanism | Open (same change as C6, D4) |
| E4 | Process IDs (P-, A-, LR-, OS-, B-, ENF-…) frozen in history; product IDs (R1., PF-, FO-, CS-…) kept | Open |
| E5 | Account, switch and hand-over files reduced to one page | Open |
| E7 | Root `CLAUDE.md` line 10 names the gate as `ci`, `pr-rules` and Claude Approvals and omits `pr-suites` (Mergify requires all four) | Open: fixed in the second change (a gate file: founder's wording and merge) |
| E6 | Screens, qa and design folders: keep what a product row needs, archive the rest (the tag holds it) | Open |

## F. Cost: not saving for its own sake, not wasting (founder 3 Dec)

| ID | Item | Baseline | Status |
|---|---|---|---|
| F1 | Claude Team organisation (Code Review, Approvals, Steward): pay for review only on risky paths; measure cost per review, reviews per day, real findings caught | Dec spend US$0; balance US$46.31; caps: Review US$100, Steward US$50, Approvals unlimited | Doing: first reviews running |
| F2 | Approvals cap: "unlimited" today | — | Open: set a cap once a day's cost is known |
| F3 | Building account (Ultra): weekly use and what burns it (start reads, long Lead contexts, watcher sessions, parallel lanes) | 3 Dec 06:45 IST: weekly all models 18% used, 5 days 3 h to reset | Open (from E1: start-read sizes) |
| F4 | CI machine time | about 44,000 job-min/day, 760 per merge | Open (B2, B3, B6) |
| F0 | **Cost event, 3 Dec:** the whole US$46.31 credit balance was spent on Claude Code Review in one morning: 7 runs on 5 pull requests. Small changes US$3.29 a run (re-review US$1.99); the 388-file switch pull request about US$17 a run, and it was reviewed twice (a second review started on a new push although the trigger was "once per PR"). 13 findings: 9 Important, 4 minor. Balance now zero; further reviews are skipped. Trigger set back to **Manual** at 07:2x IST so nothing is spent without a request. Lesson: review cost grows with the size of the change; very large pipeline changes should not be auto-reviewed | — | Done (recorded) |
| F0b | **Founder 3 Dec 07:3x IST: review fully automatic, nobody requests by hand; budget US$200 for the rest of Release 1** (36 capabilities; estimate about 150 pull requests, about 50 risky; US$160-320). Founder buys US$200 of Claude Team credits. Then: trigger "After every push" at Quick (drafts are never reviewed), monthly cap US$200, risky list narrowed to money movement, permissions and identity, destructive database change, public pages. **Order matters:** automatic review is switched on only after the switch pull request #4684 is merged or closed (it costs about US$17 a run); one final requested review of #4684 when the builder is done. Daily report of spend and findings; a warning to the founder at US$150 | — | Done 3 Dec after #4684 merged: trigger **After every push · Quick**, service cap US$200 a month. Spent US$78.80 by 08:20 IST (about US$79), of which the switch pull request alone about US$67 over 4 reviews (386 files, about US$17 a review); balance then US$57.50. Approvals: US$0 so far, cap still unlimited (F2). Open: the daily report of spend and Important findings; warning at US$150; narrowing the risky list |
| F0c | Copilot research (3 Dec, official pages): levels Lite about US$0.25, Balanced about US$1.50, Max about US$10; cost grows with change size; it reviews every pull request (no path filter for reviewing, only for approvals); budgets can hard-stop it. Quality: GitHub's own figures precision/recall 69/57 (Lite), 75/61 (Balanced); a maintainer report of about 1 useful comment in 5; GitHub's own wording "supplement human reviews, not to replace them"; no independent comparison with Claude. It reads its instructions from the change itself. Claude's policy file can name a bot in a seat (`bot:<name>`), unproven for Copilot. Verdict: Copilot Lite as the broad cheap layer on every pull request (about US$9 a day, comments only); Claude review gates the risky areas; three throwaway tests before Copilot's approval is allowed to count. Needs 1 Copilot Business seat (US$19 a month, from a search excerpt; price to confirm on GitHub's page) and an AI-credit budget with a hard stop | — | Open |
| F6 | Review tool: founder 3 Dec: **Claude now; GitHub Copilot review on trial alongside for one week, comments only (gates nothing), on the same risky changes; compare what each catches**. Decision rule: if Copilot Balanced catches the same Important faults, the gate moves to Copilot approvals (generally available since 28 Oct 2026). Needs a Copilot licence on the owner's GitHub account (payment: founder) | Claude Quick US$3.29 a review measured (re-review US$1.99); Copilot Lite about US$0.25, Balanced about US$1.50, Max about US$10 (GitHub's estimates). 12 risky changes a day: Claude about US$1,180 a month, Copilot Balanced about US$540. No independent quality comparison found. Copilot reads its instructions from the change itself; Claude reads REVIEW.md from main | Open: starts the day after the switch |
| F7 | CI machines: stay on GitHub-hosted standard runners (free for a public repository; 3-4 s wait measured). No self-hosted AWS machine: GitHub's page says self-hosted runners "should almost never be used for public repositories"; one 64 GB EC2 machine is about US$386 a month plus upkeep and is a single point of failure. Revisit only if the repository goes private | US$0 today | Done (decision) |
| F8 | Copilot seat: Copilot enabled for the organisation, 1 Business seat assigned to the owner account. The seat charge of **US$17.77 was declined by the bank twice** (3 Dec). The founder is topping up the card and presses "Pay now" himself (organisation settings › Copilot › seat management). Until it is paid the trial (F6) does not start. Then, in order: ruleset rule "Automatically request Copilot code review", level Lite, approvals not counted, an AI-credit budget with a hard stop at US$50, three throwaway test cases | — | Founder: payment |
| F5 | One monthly cost line the founder sees: Claude Team services, Ultra, GitHub, AWS | — | Open |

## G. End-to-end test of the new gate (founder 3 Dec: happy path and alternate paths before relying on it)

Part 1, before the switch, on throwaway pull requests #4679-#4682 and #4686 (never merged; closed before the switch merges):

| Case | Expectation | Result (3 Dec) |
|---|---|---|
| 1 Routine change (#4679) | Claude approves; no paid review | **Pass**: approved; "Code review not run: no policy rule uses it" |
| 2 Risky path, correct code (#4680) | Review runs, then Claude approves | **Pass**: no issues found, approved |
| 3 Risky path, two planted permission mistakes (#4681) | Review finds them; approval withheld | **Pass**: both found as Important with fixes; no approval. Note: the Claude Approvals check itself stayed green ("passed; no approval"), which is why the switch sets risky rules to `claude: blocks` |
| 3b Fix pushed | Approval returns | **Fail as designed**: with "once per PR" no new review ran, so no approval |
| 3c Re-review on request (`@claude review once`) | Review of the fixed commit, then approval | **Pass**: reviewed in about 1 minute, approved (US$1.99) |
| 4 New push after approval (#4680) | Old approval dropped | **Pass**: review DISMISSED on the push |
| 5 Draft (#4682) | Nothing runs | **Pass**: no checks, no review, "doesn't evaluate drafts" |
| 6 Risky draft marked ready (#4686) | One review at ready | **Not conclusive**: the review was declined for budget ("remaining Code Review budget cannot cover another review") while the switch PR's own review was in progress |

Measured cost: 4 reviews US$11.86 (US$3.29 each for three first reviews, US$1.99 for the re-review); credit balance US$34.44 at 07:02 IST.

Part 1 is closed: 7 of 8 cases passed, case 6 not conclusive (budget). The throwaway pull requests were closed before the switch merged.

Part 2, after the switch (merged 3 Dec 08:30 IST), with the Lead. The emergency label no longer exists: the emergency route is the founder merging by hand.

| Case | Expectation | Result |
|---|---|---|
| 7 Records-only change (this checklist update) | Merges by itself, no click, no paid review | Open |
| 8 One small real backlog row, shaping to Works | Built, tested, approved, queued, merged, qa marks Works; no founder click | Open |
| 9 Two changes queued together, one with a migration | Both merge; the migration slot holds order | Open (waits on A13) |
| 10 Red tests, then a fix | Not queued while red; queued after the fix with a fresh approval | Open |
| 11 Risky draft marked ready (repeat of case 6) | One review at ready, then approval | Open |
| 12 Revert drill, described not executed | The exact revert pull request is named and who merges it | Open |

## H. GitHub-side settings made for the old pipeline (founder 3 Dec: find them all, revert what the new design does not need)

Read 3 Dec from GitHub (REST and the settings pages). Variables, secrets and the Actions policy are still to be read in the browser.

| ID | Item on GitHub | Used by | After the switch | Status |
|---|---|---|---|---|
| H1 | App `expat-ready-lead` (ours; write: issues, pull requests) | queue-gate: adds the approval label, marks drafts ready | Remove the app and its key | Open (after the switch merges) |
| H2 | App `expat-ready-qa-pr-opener` (ours; write: pull requests) and environment `qa-pr-opener` (holds its key) | Opens pull requests for cloud lanes | Keep: lanes still need it (or replace with Claude's own "create PR") | Keep; review at D |
| H3 | App `namespace-managed-runners` (write: actions, **administration**, organisation runners) | An earlier CI capacity trial | Remove: CI runs on GitHub's own machines; administration write is a wide permission to leave installed | Open (founder Go) |
| H4 | Self-hosted runners `xr-mac`, `xr-mac-light` (the founder's Mac) | queue-gate default, demo-update | Remove `xr-mac` with the gate; `xr-mac-light` when the demo moves to AWS staging. GitHub advises against self-hosted runners on a public repository | Open |
| H5 | Labels: `review: approved`, `queued`, `dequeued`, `records`, `size: exception`, `outside-wave`, `after-read: money` | The old gate and Mergify | Delete those the new queue rules no longer read | Open |
| H6 | Ruleset `main: 1 approval of latest push …` (id 28618629, Evaluate) | Step 4 test | Decide: the gate is the Claude Approvals check, so delete this test rule or make the check required in the main ruleset | Open |
| H7 | Actions event policy allowing `pull_request_target` for six gate workflows (filled in by Lead 4, 3 Dec) | The old gate | Remove once those six workflows are gone | Open |
| H8 | Repository variables (`GATE_RUNNER`, `REVIEWERS`, …) and secrets (app keys) | The old gate | Remove the ones nothing reads | Open (read in the browser first) |
| H9 | Apps `claude` and `mergify` | The new design | Keep | Keep |
| H10 | Webhooks: none. Deploy keys: none | — | Nothing to do | Done |
| H11 | `.claude/settings.json` permission lines added for the old gate (83 deny lines, allow lines for gate scripts) | Agents' guard rails | Reviewed with the hooks change (C6); the founder merges | Open |

## I. A shareable copy on AWS (founder 3 Dec: a clean copy everyone can see, in place of the demo on the Mac)

| ID | Item | State (read 3 Dec) | Status |
|---|---|---|---|
| I1 | `deploy.yml`: builds one image, deploys to **staging** then production in the founder's AWS account (ca-central-1), by OpenID Connect with no stored key, with migration, smoke test and automatic roll-back; started by hand from main | Built and merged; **has never run** (0 runs) | Open |
| I2 | AWS estate from `deploy/cdk` (two stages, backup copy); runbooks for deploy, restore and secrets exist | Whether the stacks are deployed and the role and URL variables are set: not read yet | Open |
| I3 | First staging deploy, then staging deploys on every merge to main (a standard `push` trigger on the existing workflow, no new script) | — | Open |
| I4 | `demo-update` on the Mac retired once staging is the shared copy | Runs 58 times a day on the Mac runner | Open (after I3) |

## Progress, 3 Dec 09:20-10:45 IST (the Founder desk; each line updates the row it names)

| Row | What happened | Status |
|---|---|---|
| G case 7 | The checklist update #4706 merged by itself: Claude approved on the catch-all rule, no paid review, no click | **Pass** |
| A13 | Measured: only a migration that adds a new schema file edits `.mergify.yml` (11 of the last 60 migration merges since 22 Nov, about one a day). Mergify facts read on docs.mergify.com: scope names are declared in the config file, `extends` reads another repository only and does not carry `scopes`, the config path is fixed. Founder's choice: a new area uses the existing strictest slot, `shared`. #4709 merged by itself after one review finding (a lost slot would have passed as "new"; fixed: a slot main holds must stay) and a clean re-review. #4657 no longer edits the gate file | Done (#4709) |
| F8, F6 | Copilot seat paid (US$17.77, "Success" in the enterprise payment history, after three declines). Set by the desk on the founder's yes: enterprise AI-credit budget US$50 a month with stop-at-limit; repository Copilot code review level Lite with Lite as the ceiling; approvals off (disabled by the organisation); rule "Automatically request Copilot code review" added to the ruleset "main: PR + ci required" (review new pushes off, drafts off), saved after the founder's confirmation code | Done: trial running from 3 Dec 10:20 IST |
| F6 tests | Three throwaway changes, closed unmerged: routine (#4724) and risky-correct (#4725): Copilot "approval recommended", correct. Planted faults (#4728; #4726 was a wrong first try on the already-fixed file): Copilot Lite found 1 of 2 (not-signed-in access) and missed the cross-firm assistant access; Claude found both on 3 Dec (#4681). One test, not a verdict: the one-week comparison decides | Done |
| F0b, F1 | **Review credits ran out.** Read at about 10:35 IST on the Team organisation's Usage and Code Review analytics pages: Code Review US$121.97 this month (cap US$200), 22 runs on 13 pull requests, average US$5.95 a run, 19 Important findings, 8 nits, 1 pre-existing; credit balance US$14.33, auto-reload off. New reviews are skipped ("extra usage balance is too low"), so a risky-path change cannot be approved until credits are bought (#4725, #4726 showed it). Approvals US$0 | Founder: buy credits; narrow the risky list (a policy-file change he merges) |
| H6 | Evaluate ruleset 28618629 deleted (founder's yes). Two rulesets remain on main, both active | Done |
| H7 | Actions policy "Allow pull_request_target for gate workflows" deleted (founder's yes); no workflow uses that event | Done |
| H4 | Runner `xr-mac` force-removed on GitHub (founder's yes; no workflow uses it). `xr-mac-light` stays for demo-update. Open: stop and remove the idle runner service on the Mac | Part |
| H3 | App Namespace Managed Runners: founder's yes; nothing in the repository uses it. Not removed: the built-in browser suppresses GitHub's confirm pop-up, and the desk does not go around that | Founder: one click (Uninstall) |
| H1 | App `expat-ready-lead`: founder's yes, but still in use: `tools/app-token.sh` (through `gh.sh`, `github-meter.sh`) mints its token for the Lead's watch tools on the Mac. Remove with those tools (second change) | Open (after C6) |
| H5 | Labels: founder's yes, but `review: approved`, `queued`, `dequeued`, `records`, `after-read: money` are still read by watch tools and skills (cockpit, lead-watch, enforcer, flow-watch and others); `outside-wave` and `size: exception` only by stale lines. Remove with those tools (second change) | Open (after C6) |
| H8 | Variables and secrets the workflows read today: `REVIEWERS`, `SHARDS`, `PR_SUITES`, `QA_PR_APP_ID`, secret `QA_PR_APP_PRIVATE_KEY`, and seven deploy variables (two role ARNs, five URLs). Any other variable on GitHub is unread by workflows (`LEAD_LOGINS` is read only by a watch tool). Still to read the list on GitHub and remove the rest | Open |
| C6, C8-C10, D1, E | Inventory done: `second-change-inventory-2026-12-03.md`. 23 hook entries: 16 process, 5 keep (2 data-loss, 2 outside-write, 1 lint), 2 unsure (the IST-time guard on two Lead records; the prompt log). 85 tool files (16,688 lines) are kept alive only by process hooks and the three watcher skills. Start read measured: Lead about 33,200 tokens, builder about 23,000 (30,300 with the backlog sections), qa about 30,700; the weight is WAY-OF-WORKING (7,800), the backlog sections (7,300), RULES (6,400), EXPERIENCE (5,100) and each role skill (2,500), not CLAUDE.md and AGENTS.md (1,300 together). Findings: every test the hook scripts name is missing; `queued-push-guard` can never fire; `merge-guard` is shadowed by a deny line; `session-start.sh` is what installs `.githooks` in Lead copies (keep that half); deleting the 85 needs RULES.md, LEAD-START.md and `check-approvals-policy.sh` line 45 changed in the same pull request; `.claude/approvals.yml` line 21 also omits `pr-suites` | Doing: draft waits for the founder (edits under `.claude/` are his to approve) |
| C10 | Also met by the desk on 3 Dec: the model-rule hook refused three read-only helper launches on cheaper models; the Stop check read a status sentence as a request to the founder | Open (second change) |
| B1-B3 | Read done: `ci-quick-wins-2026-12-03.md`. B1 confirmed (all four report-only, in no queue condition; `studio-audit` has no failing mode). B2: the `guards` workflow is gone; one step of about 26 tool self-tests takes about 6 of 10 minutes of a pull request's `fast` job (one run measured): run it on tooling changes only. B3: already true after the switch (a ready pull request runs no full suite); only `fast`, `types` and the affected suites run twice | Open: one small workflow change for the founder to merge |
| I1, I2 | Read done: `aws-staging-needs-2026-12-03.md`. `deploy.yml` has 0 runs and cannot deploy staging alone as written (it pushes to the production image store and needs the production role variable); its smoke test would fail on a first run; a proof branch reports the staging stack live on 24 Nov (to confirm in the AWS account). Estimate, prices to confirm: staging about US$220-275 a month running | Founder: staging alone or with production |
| Lead | Lead 6 is current (Lead 5 ended). #4636 (Lead records with the AGENTS.md rule 1 wording) had a conflict; the Lead resolved it; it waits for its checks, then the founder's merge by hand | Founder (merge) |

## Closing check (before lab work is declared done)

Each row above is Done with its PR or dropped with the founder's word; the baseline table is re-measured and shown before/after; a fresh builder lane takes one row from push to merged with no founder click; the audit's adversary review is repeated on the result.
