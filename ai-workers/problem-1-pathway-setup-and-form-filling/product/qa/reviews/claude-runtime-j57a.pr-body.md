**What and why.** R1.57 (card payment of invoiced fees): walks-stripe.yml walks only j_91 today. Founder decision P-920 (5 Dec, word for word: "Yes, create it in test mode (Recommended)"); Lead 25's brief. This adds a keyed j_57 walk the same way, so after #3692 merges one dispatch on main walks j_57 against Stripe test mode on the firm's test connected account.

**Change (touch list: walks-stripe.yml and its check only).**
* New job `j_57` beside `j_91`: main only, environment `stripe-test`, the same `sk_test_` shape check on `PLATFORM_STRIPE_TEST_SECRET_KEY` (in the walk step's env only, never printed), the same per-run masked `whsec_`, walk.mjs, upload `walk-j_57-stripe-<sha>`, summary.
* `J57_STRIPE_ACCOUNT: ${{ vars.J57_STRIPE_ACCOUNT }}` (a variable, not a secret, P-824). Once j_57.ts is on main, it is refused with a plain `::error` before any set-up if empty ("is empty or not set") or not `^acct_[A-Za-z0-9]{1,64}$` (the same pattern j_57.ts on #3692 uses for its LIVE switch).
* The card rail: the copy takes Stripe only with the key **and** `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET` (features/client-money-card.ts:44), so the walk step also makes one per run, masked (review I1).
* `needs: j_91` with `always()`: one keyed walk at a time on the shared test account, whatever j_91's verdict (review I3).
* While `tests/journeys/j_57.ts` is not on main (checked first, before the account), the job posts `::notice … skipped: … not on main yet (PR #3692); nothing was walked` plus a summary line, and every later step is skipped. It never fails silently.
* Push paths: j_57.ts and its imports that j_91's list lacks (money-visible.ts, seed-sample-firms.ts, `api/src/front-office/**`, the card rail: `api/src/client-money/**`, `features/client-money-card.ts`, `prisma/schema/client-money.prisma`) plus the check script. Trade-off: both jobs share the workflow's paths, so such a merge also re-walks j_91 (US$0; j_57 waits for it).
* New `product/tools/check-walks-stripe.sh`: the job's own self-check. The job runs it first, and it runs anywhere without a key or network.

**Done when** (each with its test):
1. The account check passes a good id and fails a bad one → `bash product/tools/check-walks-stripe.sh`: 28 passed, 0 failed (exit 0). It cuts the job's three marked blocks from the yml and runs them. **account-check**: 2 pass cases (`acct_…`, 64 chars) and 9 fail cases (empty with its own words, `acct_` alone, 65 chars, an `sk_test_` key, `ACCT_`, a leading space, a hyphen, a second line, `$(id)` never run). **key-check**: identical to j_91's, passes sk_test_ and fails on empty, sk_live_ and rk_test_. **j57-on-main**: walk=1 with the file; notice and summary, no walk, without it. Plus the job's shape (main only, needs j_91, stripe-test, the variable in exactly its two steps, never a secret, the connect secret made, masked and exported, step order, 8 gated steps).
2. Reviewer (Opus) approves the exact head. Round 1 on a71a2492f3: Changes (I1-I4, N1), all fixed in f598e48b02. Round 2 on f598e48b02: Approve (0 Important; N2 Nit, `!cancelled()`, left for a round 3 the Lead allows or a follow-up). Later commits only add `qa/reviews/` records files.
3. Copilot's findings read and answered. None posted on the PR so far (0 review comments, 0 reviews at c043239bfa).
4. ci green. The draft checks are green (guard, actionlint, pr-rules); the full ci runs once the PR is ready.

stop after 3 tries on the same failure, then ask the tech lead.

**Mutation** (each on j_57 only, each reverted, then 28/0 again): skip changed to `if true` → 1 FAIL; key check inverted → 4 FAIL; `vars.J57_ACCOUNT` → 1 FAIL; account regex `^acct_.*$` → 5 FAIL; connect secret not exported → 1 FAIL; `needs: j_91` removed → 1 FAIL. Round 0: the empty test changed to `if false` → 1 FAIL.

**Other checks.** check-workflow-security.sh 24/0 (actions SHA-pinned); write-token.py: 20 workflows, 0 findings; yaml parses (jobs j_91, j_57).

**Explainer.** This adds a second Stripe test-mode walk next to the j_91 walk. It needs the firm's test account id from a repository setting, refuses in plain words if that id is missing or malformed, and stands down with a reason until the j_57 journey itself is merged.

**Plan.** (1) Duplicate check. (2) Add the job and the check. (3) Mutation. (4) Reviewer on the exact head. (5) Ready, then the label. The founder merges (pipeline file).

Duplicate check: searched open PRs (52; #3692 owns j_57.ts and does not touch walks-stripe.yml; #5084 is screens and touches no workflow), remote branches (only claude/runtime-fo7c-j57), and main's workflows and tools for walks-stripe and j_57; none.

Docs read: none (no new library API; same GitHub Actions syntax as j_91 in this file: `vars` context, step outputs, `if:` on steps).

Not mine: item (b), j_57's W6 reading declined, goes to the lane that owns #3692.

**Review round 1 answers** (Reviewer: Changes a71a2492f3): I1 fixed (connect webhook secret). I2 fixed (card-rail paths). I3 fixed with option (a), `needs: j_91` + `always()`. I4 fixed (skip first, account check gated). N1 fixed (key and skip blocks run, key block compared with j_91's, variable counted). P1 (the upload's second error when set-up fails before the walk folder exists, copied from j_91) is pre-existing, for a later row.

**Risk to watch (Lead 26):** J57_STRIPE_ACCOUNT is set, but the test connected account is still marked Restricted. j_57 W1 reads the account's status from Stripe, and W4 needs card charges on that account, so W1/W4-W6 may fail until it is fully onboarded in the sandbox. The lane reads the first run's walk.json and reports it.

**Questions**
* Question for the tech lead: ci.yml does not run new `check-*.sh` files by itself, and ci.yml is outside my touch list. So check-walks-stripe.sh runs today only in the j_57 job (on main) and by hand. Recommendation: allow one line in ci.yml's "the tools' own checks" step (`bash "$P/tools/check-walks-stripe.sh"`) on this PR, or as a one-line follow-up.

On the demo: nothing (pipeline only). Cost: US$0 (Stripe test mode; no run until the desk dispatches one). Context share: small.

**Founder merges** (pipeline file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPqTHvgv8fNverzJhK
