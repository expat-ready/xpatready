# BATCH-CAPACITY Part A — cited cost evidence for merge-queue capacity (no purchase)

Brief: P-1104, Lead 15, 18 Dec 2026 09:0x IST. Cloud evidence lane, read-only, US$0. Nothing was changed, bought or created: no setting, no runner group, no budget, no variable. Every number below names its source and the date it was read. Anything GitHub's pages do not say is written as **not stated by GitHub**; estimates are labelled **Estimate** with their inputs.

## Summary for the founder (item and monthly total)

**Item: keep the merge-queue test parts on GitHub's free standard machines, raise them to 48 parts (option i), and buy no larger runners. Monthly total: US$0.** Guard: one GitHub Actions budget of **US$50 a month with "stop usage" on** (alerts at 75%, 90%, 100%), so no runner change can ever spend more than US$50 in a month by accident; it also pays for one measured 8-core trial if the Lead wants the speed number. Why not buy: on a public repository GitHub's free standard Linux machine is already 4 cores and 16 GB, the same size as the paid 4-core larger runner; moving our ~1.74 million part-minutes a month onto paid machines would cost about **US$20,900 a month** (24 parts on 4-core) or **US$19,100–35,800 a month** (12 parts on 8-core, depending on a speed-up nobody has measured), only to escape the 180-job limit that GitHub's own page puts at 500 for Enterprise. Two things make option i work, neither costs money: the repository variable SHARDS must be 48 or deleted (every batch in the last 7 days still ran 24 parts), and GitHub Support ticket 5023043 must lift 180 to 500 so 7 batches can run at once instead of 2.

## 1. What GitHub's pages say (read 18 Dec 2026)

docs.github.com is not reachable from this cloud session (agent proxy: host not allowed, 18 Dec 03:3x UTC). The same pages were read from their source in GitHub's own documentation repository, `github/docs`, commit `39be701b04a1ad5054fcecf0a2e81b229f135997` (committed 17 Dec 2026 15:27 PST), read 18 Dec 2026 03:4x UTC. Each row gives the published URL and the source file.

| # | Fact | Quote or value | Published page (source file in github/docs) |
|---|---|---|---|
| G1 | Larger runner prices, Linux x64, per minute | 4-core `linux_4_core` **$0.012**; 8-core `linux_8_core` **$0.022**; 16-core `linux_16_core` **$0.042** (also Linux Advanced 2-core $0.006) | https://docs.github.com/en/billing/reference/actions-runner-pricing (`content/billing/reference/actions-runner-pricing.md`) |
| G2 | Standard runner price, Linux 2-core x64 | `actions_linux` $0.006 a minute | same page (`data/reusables/billing/actions-standard-runner-prices.md`) |
| G3 | Rounding | "GitHub rounds the minutes and partial minutes each job uses up to the nearest whole minute." | same page |
| G4 | Larger runners are paid on public repositories | "Larger runners are not free for public repositories." / "Larger runners are billed for public repositories." | same page; https://docs.github.com/en/billing/concepts/product-billing/github-actions (`content/billing/concepts/product-billing/github-actions.md`) |
| G5 | Standard runners on a public repository | "Use of the standard GitHub-hosted runners is free and unlimited on public repositories." Linux `ubuntu-latest`: **4 CPU, 16 GB RAM**, 14 GB SSD, x64 | https://docs.github.com/en/actions/reference/runners/github-hosted-runners (`data/reusables/actions/supported-github-runners.md`) |
| G6 | Larger runner machine sizes | 4 CPU 16 GB RAM 150 GB SSD; 8 CPU 32 GB 300 GB; 16 CPU 64 GB 600 GB | https://docs.github.com/en/actions/reference/runners/larger-runners (`content/actions/reference/runners/larger-runners.md`) |
| G7 | Concurrency, Enterprise | Standard GitHub-hosted runner, Enterprise: **500** total concurrent jobs; Larger runner, Enterprise: **1000**. "GitHub Support can increase job concurrency limits" | https://docs.github.com/en/actions/reference/limits (`content/actions/reference/limits.md`, "Job concurrency limits for GitHub-hosted runners") |
| G8 | Larger runner per-runner limit | "Per runner concurrency limit — Varies by runner type — Established when setting up a runner. Normally 1,000 max for Linux CPU runners" | same page |
| G9 | Autoscaling maximum | "In the 'Capacity' section, under 'Maximum concurrency', enter the maximum number of jobs you would like to allow to run at the same time." A larger runner "is a pool of runners that automatically scales out to handle concurrent jobs, up to the maximum concurrency you set when creating the runner." | https://docs.github.com/en/actions/how-tos/manage-runners/larger-runners/manage-larger-runners (`…/manage-larger-runners.md`, "Configuring autoscaling"; `data/reusables/actions/configure-autoscaling-for-larger-runners.md`) |
| G10 | Idle larger runner | "billed at the per-minute rate for the amount of time workflows are executed on them. There is no cost associated with creating a larger runner that is not being used" | pricing page (`data/reusables/actions/about-larger-runners-billing.md`) |
| G11 | Who may use larger runners | "only available for organizations and enterprises using the GitHub Team or GitHub Enterprise Cloud plans"; they "require a valid payment method" | pricing page; Actions billing page |
| G12 | Included compute, Enterprise Cloud | **$300 USD** a month included compute usage; larger-runner cost "can draw from the included compute usage for billing accounts on GitHub Team and GitHub Enterprise Cloud" | Actions billing page (`data/reusables/billing/actions-included-quotas.md`) |
| G13 | Budgets stop Actions spend | "For metered products such as GitHub Actions … you can set budgets to prevent usage once the budget threshold is reached." | https://docs.github.com/en/billing/concepts/budgets-and-alerts (`content/billing/concepts/budgets-and-alerts.md`) |
| G14 | Budget alerts | "notified when usage reaches 75%, 90%, and 100% of the budget amount"; budgets can be scoped to enterprise, cost center, organization or repository | same page |
| G15 | Budget start | "the budget applies only to metered usage from the date of its creation onwards … you may exceed your budget in the first billing cycle after you create your budget, even if you select the option stop usage" | same page |
| G16 | Who sets budgets | "Enterprise owners and billing managers can create and edit enterprise and cost center budgets … Organization owners can set budgets for their own organization" | same page |

**Not stated by GitHub** (on the pages above):
* N1. Whether jobs on larger runners count against the standard-runner concurrency limit (our 180). The limits table gives separate totals per runner type (G7) but no sentence says the two pools are independent.
* N2. Why our account shows 180 concurrent standard jobs when the page lists 500 for Enterprise (G7); only that Support can raise it.
* N3. How much faster one of our test parts runs on 8 cores than on 4. Our `run-suites.sh` runs a part's suites one after another (no parallel flag found in `product/tools/run-suites.sh`), so extra cores may help little; this is not measured.
* N4. Whether an Actions budget with "stop usage" also stops free standard-runner jobs on a public repository, and whether a US$0 budget is accepted.
* N5. Whether the full $300 included compute (G12) applies to an enterprise with one licence, and how much of it other usage (for example Actions in the private repository) already takes. The billing usage API was refused by this session's proxy (below), so it is not read here.
* N6. GitHub's pricing page (https://github.com/pricing) answered HTTP 403 to this session; the docs page G1 is the price source.

## 2. Our numbers (GitHub REST API, read 18 Dec 2026 03:44–04:19 UTC)

Calls, all read-only, repository-scoped, through this session's GitHub proxy (an Enterprise Cloud token, limit 15,000 an hour per the response headers; `gh auth token` had no valid token in this container, so P-363's curl ran without one and the proxy added it; product/rules/github-limits.md read first; about 3,300 requests):
* `GET /repos/expat-ready/xpatready/actions/workflows/ci.yml/runs?created=<day>&per_page=100` for each UTC day 18 Nov–17 Dec 2026 (per day, because the list stops at 1,000 results with `created`): **15,073** ci.yml runs; **2,939** on `mergify/merge-queue/*` branches (all event `pull_request`).
* `GET /repos/expat-ready/xpatready/actions/runs/{id}/jobs?filter=all&per_page=100` for each of the 2,939 (every attempt counted).
* `GET /repos/expat-ready/xpatready/actions/runs/50209221458/timing` (an 18 Dec code batch, 24 parts): `"billable": {"UBUNTU": {"total_ms": 0, "jobs": 38 …}}`, run duration 5,426,000 ms.
* Refused by the proxy, so **not read**: `/orgs/expat-ready/settings/billing/*`, `/organizations/expat-ready/settings/billing/usage`, `/…/budgets`, `/orgs/expat-ready/actions/runner-groups`, `/orgs/expat-ready/actions/hosted-runners`, `/repos/expat-ready/xpatready/actions/variables/SHARDS`.

Job minutes = each job's completed − started, rounded up to a whole minute (G3), skipped jobs left out. A "code batch" is a batch run with `shard (n)` jobs.

| Measure | 30 days (18 Nov–17 Dec) | Last 7 days (11–17 Dec) |
|---|---|---|
| Merge-queue batch runs | 2,939 (median 99 a day) | 657 (93.9 a day) |
| Code batches (run the parts) | 1,988 (66.3 a day) | 465 (66.4 a day; 41–98 a day) |
| Parts per code batch | 8 (85 batches, 18–19 Nov), 18 (196, 19–21 Nov), **24 (1,704, 21 Nov–17 Dec)** | **24** (all 465) |
| Jobs per code batch (first attempt) | 35 (24-part era) | **36** (24 parts + 12 other) |
| Merge-queue job minutes | **1,509,673** (part jobs 1,263,825; other 245,848); 70,570 jobs | 468,395 |
| Part minutes per code batch | 670 mean (24-part era) | **874 mean**, 847 median |
| Other-job minutes per code batch | 122 mean | 129 mean; 9 a non-code batch |
| One part's run time | 26.6 min median | **34.8 min** median; slowest part 47.0 min median |
| Wait for a machine (slowest-waiting part) | 0.1 min median, 18.9 min p90 | 0.4 min median, **31.3 min p90** |
| Green batch, start to last job | 40.5 min median, 66.2 p90 | **58.0 min median, 93.1 min p90** |
| Red batches | 34% | 26.7% |
| Code batches arriving per hour | — | 2.77 mean over 168 h; 3.35 mean over the 139 busy hours; 5 p90; 10 max |
| Billable minutes today | GitHub reports **0 ms** billable (UBUNTU, 38 jobs) for 18 Dec batch run 50209221458; the account-wide figure was not readable (proxy) | |

**Today is 24 parts, not 48.** `.mergify.yml` lines 13–19 and ci.yml (default 48 since #7373, merged 17 Dec 15:58 IST) describe 48 parts and 60 jobs a batch, but all 465 code batches of 11–17 Dec, including those after 17 Dec 10:28 UTC, and two read on 18 Dec (runs 50209221458, 50203959025: 24 parts, 36 jobs) ran 24 parts. ci.yml's own note says a SHARDS repository variable overrides the default and "must be 48 or deleted, or batches stay at 24 parts with 2 at once". The variable could not be read here (proxy), so "SHARDS is set to 24" is an inference from the runs, not a read.

**The brief's "48 parts on 2-core" premise:** `ubuntu-latest` on a public repository is a 4-CPU, 16 GB machine (G5). Our parts already run on 4-core machines, free.

## 3. Three options, per month (Estimate)

Common inputs:
* Volume: **1,992 code batches a month** (66.4 a day × 30, last 7 days).
* Work: part minutes per batch = parts × set-up + suite work. Set-up ≈ **4.7 min a part** (ci.yml's "~250 s set-up a part", #7373, plus about half a minute of rounding, G3: the half minute is an assumption). Suite work ≈ **761 min a batch** = 874 measured − 24 × 4.7 (ci.yml's suite-times table says 46,835 s ≈ 781 min, close).
* Only the part jobs move to larger runners; the 12 other jobs of a batch stay on free standard runners.
* Other Linux load outside the batch check: **56** jobs at peak (`.mergify.yml` line 14, measured 16 Dec). Cap today **180** (`.mergify.yml` line 15; ticket 5023043 asks for the documented 500, G7).
* max_parallel_checks = (cap − other load) ÷ jobs per batch on the pool that binds.
* Expected wait for a batch slot: an M/M/c queue (Erlang C) with arrivals 2.77 an hour (all hours), 3.35 (busy hours), 5 (p90 hour) and the batch time below. It is a model; it ignores that quiet hours (29 of 168 had no code batch) drain a queue.

| | (i) 48 parts, standard 4-core (free) | (ii) 24 parts, 4-core larger runner | (iii) 12 parts, 8-core larger runner |
|---|---|---|---|
| Price a minute | $0 (G5) | $0.012 (G1) | $0.022 (G1) |
| Jobs per batch | 60 (48 + 12) | 36 (24 larger + 12 standard) | 24 (12 larger + 12 standard) |
| max_parallel_checks | (180 − 56) ÷ 60 = **2**; at 500: (500 − 56) ÷ 60 = **7** | standard pool (180 − 56) ÷ 12 = 10; larger pool L ÷ 24, with Maximum concurrency L = 240 (G9, under 1,000 G8): **10** — if N1 holds | (180 − 56) ÷ 12 = 10; L ÷ 12 with L = 120: **10** — if N1 holds |
| One part | ~20 min (761 ÷ 48 + 4.2; ci.yml says ~20–22, slowest ~26–29) | ~35 min (measured today, same machine size: G5 = G6) | 1× speed: ~68 min; 2× speed: ~36 min (N3: not measured) |
| Batch, start to end | ~38 min | ~58 min (measured median) | 1×: ~102 min; 2×: ~60 min |
| Expected wait for a slot (model) | at 180: ~127 min at 2.77/h, queue grows without limit in busy hours (load 1.06); at 500: under 1 min | under 1 min at all three rates | 1×: 0.5 / 1.8 / 36 min; 2×: under 1 min |
| Part minutes a month | 987 × 1,992 = 1,965,307 | 874 × 1,992 = 1,741,008 | 1×: 817 × 1,992 = 1,628,261; 2×: 437 × 1,992 = 870,305 |
| **Monthly cost** | **US$0** | **US$20,892** (US$20,592 if the whole $300 included compute applies, N5) | **US$35,822** at 1× speed; **US$19,147** at 2× speed (less up to $300, N5) |

For reference, today (24 parts on standard, max_parallel_checks 2): (180 − 56) ÷ 36 = 3.4, set to 2; batch ~58 min; the model's load is 1.34 at 2.77 an hour, so the queue grows all day and drains at night — consistent with the p90 green batch of 93 min.

## 4. Recommendation (one)

**Option (i): 48 parts on the free standard runners, no larger runners. Monthly total US$0. Spending cap: an Actions budget of US$50 a month with "stop usage" on and alerts at 75/90/100% (G13, G14), set by an enterprise owner or billing manager (G16).**

* Why: (ii) buys the same 4-CPU, 16 GB machine we get free (G5, G6) for ~US$20,900 a month; (iii) costs US$19,100–35,800 a month and its speed-up is not measured (N3). Both only buy concurrency that GitHub's page already lists for Enterprise standard runners (500, G7).
* What (i) needs, all US$0 and outside this lane (no setting was changed here): the SHARDS repository variable set to 48 or deleted (section 2); then, when ticket 5023043 lifts the cap to 500, max_parallel_checks 2 → 7 by the formula (the `.mergify.yml` line 19 undo note already says so). Until the 500 lands, (i) at 2 slots still beats today: ~38 min batches instead of ~58, a modelled capacity of 3.2 batches an hour against 2.1 today.
* Why a US$50 cap and not none: it is a ceiling for accidents (a larger-runner label in a workflow, a runner group left on), and it covers one measured trial of a 12-part batch on 8-core (≤ 817 min × $0.022 ≈ US$18 a batch, Estimate) if Part B wants N3 answered before anyone asks for a paid option. Note G15: the budget only counts usage after it is created. N4 (does "stop usage" touch free jobs) should be checked on the budget page by whoever creates it.
* If Support refuses 500: the cheapest paid choice is (iii) only if a measured trial shows about 2× speed (~US$19,100 a month); otherwise (ii) (~US$20,900). That would be a new founder decision with a new cap; it is not recommended here.

## 5. Reproduce

Scripts (session scratch, not committed): list runs per UTC day with the runs call above, keep `head_branch` starting `mergify/merge-queue/`, fetch each run's jobs with `filter=all`, sum ceil((completed − started) / 60 s) per non-skipped job, group by the number of `shard (n)` jobs in attempt 1. GitHub docs source: `git clone --depth 1 --filter=blob:none --sparse https://github.com/github/docs` at the commit above, files as listed in section 1.
