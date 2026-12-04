# PR comments for the tech lead to post (branch claude/runtime-fo7s2-settings)

The screens lane cannot post comments from its cloud session. Post them in this order.

## 1. On #3808: fresh reviewer round 1 (post first)

Fresh reviewer: Changes 001add852f0fd2fabacefac72a101577a5e7b2ed

A fresh reviewer reviewed the whole head (REVIEW.md §6, after the round limit). It found one Important: no test read Stripe's return and refresh addresses or the break email's link. Fixed at fef8c02d1: `check_fo7c_card_payments.ts` checks them against the web's `GETTING_PAID_HOME` (45/45). Mutation: with `card/account.ts` as on main, the 2 new lines FAIL (exit 1).

## 2. On #3808: fresh reviewer round 2

Round 2 (diff 001add852..fef8c02d1) approved fef8c02d1. e7d789d8a adds only its report (records only).
* Main merged at 29eae4ac7. One conflict, in `area.tsx`: the Money menu keeps both Getting paid and Exports.
* `check_fo7s2_card_browser` 45/45
* `check_fo7c_card_payments` 45/45
* `check_fo7s3b_ledger_browser` 26/26
* `check_fo7s5_statements_browser` 30/30
* `check_pf1_module_routes` 28/28
* web `tsc` 0, `graph` 0, `count-any` 413→413, `module-cards` PASS. The api `tsc` needs CI's 12 GB heap.

Fresh reviewer: Approve e7d789d8a177c19d7b81fc1c14edec2feb343914

## 3. On #3692 (j_57): question for the tech lead

Question for the tech lead: I ran j_57 (1f47a7792) on #3808's head on an isolated copy at :4457 with live AI off. It scored 10/24, exit 1. FO-7s2 part 1 works: "Clients can't pay by card yet." with Connect with Stripe, and a case officer gets 403.

Both card-settings W1 steps fail, and both labels read "part missing: test-mode proof, part 5": they need an Active account, which only `J57_STRIPE_ACCOUNT` can give (Stripe test mode, onboarded by the tech lead, P-824).

Recommend: (a) run j_57 once with `J57_STRIPE_ACCOUNT` after #3808 merges; or (b) with your yes, add a step "Getting paid shows the state the API reports" that passes on the fake rail (24 → 25 steps).

## Hand-over

Hand-over: head fd3a8ac9e9a9ab724336e663eb5941f4319fb06f, plus the commit that adds this hand-over line (records only). Done: main merged (29eae4ac7); the api card's row file (143751816); the fresh reviewer's Important fixed with a fail test (fef8c02d1, mutation exit 1); the fresh reviewer approved fef8c02d1 and e7d789d8a (the commits after it are records only); suites green on isolated copies; j_57 run, 10/24, both card-settings W1 steps blocked only on `J57_STRIPE_ACCOUNT`. Left: post sections 1-3 above; the Approve names e7d789d8a, so the tech lead confirms the records-only head or posts it with the new head SHA; `gh pr ready 3808`; the `review: approved` label once pr-suites is green; the tech lead's answer on #3692 (a) or (b). Next step: the new lane reads this file, waits for the tech lead's posts and the label, then, if (b) is chosen, adds the fake-rail W1 step on `claude/runtime-fo7c-j57`; if (a), FO-7s2 part 2 on `claude/runtime-fo7s2-pay-page`.

## 4. On #3808: the merge of main on the new account (4 Dec, post after sections 1-3)

Main (465c672c7) merged at 2bec40e98c6ba5f3528834b67e633afbe48e7ebd. One conflict, in `client-money/area.tsx`: FO-7s3b part 2 added the To move item where FO-7s2 adds Getting paid; the Money menu keeps all of them, in the order Getting paid, To move, Exports. No other file changed by hand. The diff since the approved e7d789d8a is records only plus this merge. Isolated copies, live AI off:
* `check_fo7s2_card_browser` 45/45, exit 0
* `check_fo7c_card_payments` 45/45, exit 0
* `check_fo7s3b_ledger_browser` 26/26, exit 0
* `check_fo7s5_statements_browser` 30/30, exit 0
* `check_pf1_module_routes` 28/28, exit 0
* web `tsc` 0, `graph` 0, `count-any` 413→413

Reviewer: Approve 2bec40e98c6ba5f3528834b67e633afbe48e7ebd

(The lane's own check of a merge of main with a two-sided union resolution, not a fresh reviewer round. If the tech lead wants a fresh reviewer on this merge, hold the line above.)

## Hand-over (4 Dec, new account)

Hand-over: state: main merged at 2bec40e98c (one conflict in `area.tsx`, resolved as a union), the 5 PR suites green on isolated copies, PR still a draft. This session could not post: `gh pr view`, `gh pr comment` and `gh pr ready` are refused (GitHub GraphQL is blocked from Claude Code cloud sessions) and the brief forbids `gh api`. Next step: the tech lead posts sections 1-4 in order, runs `gh pr ready 3808`, adds the `review: approved` label once pr-suites is green, and answers #3692 (a) or (b). Head sha: the commit that adds this section (records only) on top of 2bec40e98c.

## 5. On #3808: pr-suites part 6 fix (4 Dec, the desk's ask for Lead 17; post after section 4)

pr-suites part 6 was red on 763c828f9: `check_fo7s1_invoices_browser.ts:138` expected the Money menu [Invoices, Payments, Exports]; FO-7s2 part 1 adds Getting paid (the invoice list key), so the Owner now sees [Invoices, Payments, Getting paid, Exports]. Fixed at fdc0f75daa: the one expected array plus its comment; no app code changed. Isolated copies, live AI off:
* `check_fo7s1_invoices_browser` 36/36, exit 0
* `check_fo7s2_card_browser` 45/45, exit 0

Diff since 2bec40e98c (section 4's Approve): 763c828f9 screenshots re-taken (evidence only), a2e2d118e records only, fdc0f75daa the one test line above.

Reviewer: Approve fdc0f75daac4f01b06041bca5f05e4a7b0850947

(Diff-only: the lane's own read of the diff since 2bec40e98c, not a fresh reviewer round.)

Hand-over: state: part 6 fixed at fdc0f75daa, both suites green; PR still a draft; this session still cannot post (gh pr commands refused, no gh api). Next step: the tech lead posts sections 4 and 5, `gh pr ready 3808`, the label once pr-suites is green. Head sha: the commit that adds this section (records only) on top of fdc0f75daa.

## 6. On #3808: the merge queue's batch failure (4 Dec, the desk's ask for Lead 17; post after section 5)

Batch failures covered: 47315166128 shard 13, cause this PR (LR-183), fix 4edce39fc4f8904eecacce6c3426b65ad6d00ade

`check_launch_options.ts` S4 named `tests/check_fo7s2_card_browser.ts`: it wrote its own /opt/pw-browsers rule. It now launches with `launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" })` from `acceptance/lib/launch-options.cjs`, as the other suites on main do; the unused `existsSync` import is gone. No app code changed. Checks:
* `check_launch_options` 30/30, exit 0 (S4 PASS)
* `check_fo7s2_card_browser` 45/45 on an isolated copy, live AI off
* web `tsc` 0

Diff since fdc0f75daa (section 5's Approve): 446e39914 records only, 4edce39fc the launch line and its import.

Reviewer: Approve 4edce39fc4f8904eecacce6c3426b65ad6d00ade

(Diff-only: the lane's own read of the diff since fdc0f75daa, not a fresh reviewer round.)

Hand-over: state: the batch failure fixed at 4edce39fc, both suites green; this session still cannot post (gh pr commands refused, no gh api). Next step: the tech lead posts sections 4-6, `gh pr ready 3808` if still a draft, the label once pr-suites is green, and re-queues. Head sha: the commit that adds this section (records only) on top of 4edce39fc.
