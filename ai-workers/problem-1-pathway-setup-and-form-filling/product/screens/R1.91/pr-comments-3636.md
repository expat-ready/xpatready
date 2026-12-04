# #3636 — hand-over and the PR text waiting to be posted (runtime lane, 4 Dec IST)

Kept here because this branch cannot be pushed yet. The push guard flags one line in `tests/journeys/j_91.ts`, a read of `PLATFORM_STRIPE_WEBHOOK_SECRET` from the environment. By the founder's decision of 4 Dec, that line is not reshaped. Lead 12 drafts one allow-list entry for that exact path and name in its own small PR, and the founder merges it.

## Hand-over
* Branch `claude/gracious-newton-qgyuc7`. On GitHub: 2538d2c6a (2 Dec). Committed in the cloud copy only, not pushed:
  * 56ab51cc75: merge of origin/main 44ad507fb. Part 1's code is on main via #4658, and main's copy was kept for `stripe-setup.ts`, `check_pf16_stripe_setup.ts` and `stripe-relay.ts`.
  * 75c6611ac0: `tests/journeys/j_91.ts` and a first walks.yml step (superseded).
  * a95b982977: `walks-stripe.yml` (new; main only, environment `stripe-test`), walks.yml back to main's copy, j_91 HELD unkeyed.
  * the commit that adds this file.
* Diff against main: `.github/workflows/walks-stripe.yml`, `studio/tests/journeys/j_91.ts`, this file.
* If the container restarted and these commits are gone: redo them from this description. j_91.ts W1–W5 and walks-stripe.yml are described in the PR text below.
* Left, in order:
  1. Push, once Lead 12's push-guard allow-list PR has merged. The pre-push hook must pass; never `--no-verify`.
  2. Post the PR text below as #3636's title and body. If that is refused, keep it here and say so.
  3. Mark the PR ready so walks.yml walks j_91 on the head (every step HELD, exit 0) and ci runs. W6 passes untouched.
  4. Review done: round 1 Changes (e02df5147), round 2 Approve (aa3cdaf30). The lines are below, for the Founder desk to post once the branch is pushed.
  5. No queue label: the founder merges (workflow file).
  6. After the merge, the first keyed proof: walks-stripe.yml's first run on main, j_91 exit 0.
* The environment the founder creates (Settings › Environments): name **`stripe-test`**. Deployment branches and tags: "Selected branches and tags", one rule `main`. No required reviewers, no wait timer. Environment secret **`PLATFORM_STRIPE_TEST_SECRET_KEY`** (the sk_test_ value). Then delete the repository-level secret of that name, which every branch's workflow can read.

## Comments for the Founder desk to post on #3636
* `Reviewer: Changes e02df5147874c3766e2455d8bc7579b6b7fbf5ab` (round 1; I1 and I2 fixed in aa3cdaf30)
* `Reviewer: Approve aa3cdaf302e9d030d176353f78c174caaa94fe98` (round 2, diff only; 0 new findings. The commit after it adds only this file's update and the round-2 section of review-part1-walks-stripe.md, records only, so the Approve covers the code at the pushed head. If the pushed head has any other change, a new round is owed.)

## PR title
runtime: R1.91 part 1 — j_91 keyed walk on Stripe test mode, main only (set-up and relay on main, #4658)

## PR body
No migration; no shared contract changed. **Adds a workflow file (`.github/workflows/walks-stripe.yml`): the founder merges it (gate rule); not labelled for the queue.**

**What and why.** R1.91 (plans, change, cancel, invoices, card update, yearly plans, billing emails) part 1. Part 1's code is already on main through #4658, merged 3 Dec: the Stripe test-mode set-up script `stripe-setup.ts` and the event relay `stripe-relay.ts`, a rebased copy of this PR's commits. Merging main here kept main's copy of the three add/add files. What is left, on the founder's decision of 4 Dec (relayed by the Founder desk, with Lead 12's agreement: no secret in a workflow a PR controls):
* `walks-stripe.yml` (new): it walks journey j_91 against Stripe **test** mode, only on main. It runs on a merge that touches j_91, the relay, the billing code or this file, or by a dispatch on main. Its one job names the GitHub environment `stripe-test` (deployment branches: main only), which holds `PLATFORM_STRIPE_TEST_SECRET_KEY`. The job also refuses any ref but main. Anything but an `sk_test_` key fails the job in words before any call. The key and a per-run `whsec_` webhook secret go to the walk through `GITHUB_ENV`, never to the log. `walks.yml` is unchanged, and write-token.py W6 passes untouched.
* `tests/journeys/j_91.ts`: the first walk of j_91, a wiring proof on an isolated copy. W1: the key. W2: the copy runs Stripe's own adapter with this run's webhook secret (a probe event signed with it is received). W3: the set-up script on the copy, with prices read back from Stripe, and a second run makes nothing. W4: a trialing test subscription, whose event the relay delivers, and the copy stores and handles it. W5: a duplicate is stored once, and a forged signature gets a 400. It cleans up the test customer every time. Its keyed steps run only with `J91_KEYED=1` (walks-stripe.yml). Anywhere else (walks.yml on a PR or a merge, a lane) every step is HELD by name, nothing is called, exit 0. Part 4 adds the Owner's journey by screens and `Completes: R1.91`.

**Explainer**
What changed: a separate recorded-walk workflow that can walk journey j_91 against Stripe's test mode with the founder's test key, on main only. The first j_91 checks that the key, the set-up script and the event relay work together on a copy of the app.
Why: R1.91's Done when ends with "j_91 exits 0 on main against Stripe test mode". Nothing read the test key yet.
What could break: a key could leak or a live key could be used. Guards: the key lives in an environment that only main can use, so no branch or PR workflow can read it. Only an `sk_test_` key is accepted, checked before any call. The key is never echoed; GitHub masks it, and the webhook secret is masked too.

Rules settled: test mode only, a live key refused (P-821; Lead 4 and Lead 5 on #3636 per P-823); no secret in a workflow a PR or branch controls (write-token.py W6; the founder, 4 Dec: no exception); no Stripe webhook endpoint, the relay signs Stripe's own events with a per-run secret (the Lead's ruling on #3636, shape §4 Q4); plan amounts are Sample from platform_plan (QA-741).

**Plan.** Shape `product/screens/R1.91/shape.md`: (1) set-up and relay (on main, #4658) plus this keyed walk → (2) Change plan screen ∥ (3) billing emails → (4) j_91 by screens, `Completes: R1.91`.

**Done when:** on this PR, everything except the keyed call: ci green with write-token W6 untouched, actionlint clean on walks-stripe.yml, j_91 walked by walks.yml on the PR head with every step HELD (exit 0), and a Reviewer Approve naming the head. After the merge, the first keyed proof: walks-stripe.yml's first run on main walks j_91 against Stripe test mode with exit 0 (W1–W5 PASS).
Mutation: J91_KEYED=1 with no key → j_91 W1 FAIL in words, exit 1 (run here)
Mutation: the sk_test_ case removed from walks-stripe.yml → j_91 W1 still refuses a non-test key (keyProblem plus the sk_test_ prefix in j_91.ts)
Mutation: PLATFORM_STRIPE_WEBHOOK_SECRET not written to GITHUB_ENV → j_91 W2 fails (503 BILLING_NOT_SET_UP)
Mutation: the key not reaching the copy (the copy on the local fake) → j_91 W2's signed probe fails (400 SIGNATURE; run here, review I1)
Stop after 3 tries on any step, then ask the tech lead.

**Checks and results** (this copy, live AI off, no Stripe network here):
* `j_91.ts` unkeyed: HELD, exit 0, nothing called. Keyed with no key: W1 FAIL in words, exit 1.
* `walk.mjs j_91` keyed, with a fake `sk_test_` key: W1 PASS, W2 PASS ×2 (unsigned → 400; the signed probe → 200 received). W3 fails with StripeConnectionError: this session cannot reach api.stripe.com, so the keyed proof is the first main run.
* Review round 1 (fresh Opus, e02df51478): Changes, 2 Important, both fixed in the next commit: I1, W2 passed even when the key never reached the copy; now a probe signed with the run's secret, which the fake refuses (shown above as a mutation). I2, the key was in GITHUB_ENV before cloud-setup and the browser install; the key step is now last before the walk. 3 Nits are in `screens/R1.91/review-part1-walks-stripe.md`.
* `write-token.py`: 19 workflows, 0 findings · `check-write-token.sh`: 36 passed, 0 failed
* actionlint (the version and checksum workflow-lint.yml pins) on walks-stripe.yml: exit 0
* `check_walk_plan.ts`: 14/0 · `check_journey_recording.ts`: 18/0 · `graph.mjs --check`: exit 0 · `count-any.mjs`: 413 = base

**Before and after:** nothing visible on screens.

**On the demo:** nothing.

**Cost:** US$0 (Stripe test mode; GitHub's runners).

**Context share:** about 35% of this session.

**Docs read:** stripe@23.1.0 subscriptions.create trial_period_days and trial_settings, customers.del, events.retrieve (the package's own types, node_modules/stripe/esm/resources/*.d.ts)

**Questions:**
* Founder's settings step, **before the merge** (the merge itself starts the first keyed run; a missing environment is made by GitHub with no protection rules, review question): create the environment `stripe-test` (Settings › Environments › New environment). Set Deployment branches and tags to "Selected branches and tags", with the one rule `main`. Leave required reviewers and wait timer off. Add the environment secret `PLATFORM_STRIPE_TEST_SECRET_KEY` (the sk_test_ value). Then delete the repository-level secret of the same name: a repository secret reaches every workflow a writer pushes on any branch.
* Question for the tech lead: walks-stripe.yml's walk step has no `continue-on-error` on main, unlike walks.yml, so a j_91 failure (also a Stripe outage) shows main red in the cockpit (cockpit-data.py). Recommendation: keep it red; it runs only when j_91 or billing code changes or by hand, and a red keyed walk is the signal R1.91 asks for.
* Push guard: this branch's push waits for Lead 12's allow-list entry for `tests/journeys/j_91.ts` (the line that reads `PLATFORM_STRIPE_WEBHOOK_SECRET` from the environment). Not reshaped here, by the founder's decision.
* Money path (P-823): the Lead reads this diff. There is no schema diff.

Duplicate check: searched BACKLOG*.md (R1.91), all open PRs (only #3636 for R1.91; #4658, part 1's code, merged 3 Dec), main's code (`stripe-setup`, `stripe-relay`, `j_91`, `walks-stripe`, `PLATFORM_STRIPE_TEST`) and qa/BUGS.md; none for the keyed walk.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoo64wNaA1ukptw5uE
