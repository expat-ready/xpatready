Title: records: BATCH-CAPACITY Part A — cited cost evidence for merge-queue capacity (no purchase)

Records only: one evidence page and this body. No setting, variable, runner group or budget changed; nothing bought; US$0.

## Explainer
What changed: `product/evidence/batch-capacity-2026-12-18.md`, the cited evidence P-1104 asked for: GitHub's larger-runner prices (Linux 4-, 8-, 16-core), concurrency limits, the larger-runner "Maximum concurrency" autoscaling setting and how Actions budgets stop spend; our merge-queue minutes, batches a day and jobs a batch from the GitHub API over 30 days (2,939 batch runs, 70,570 jobs); three monthly estimates; one recommendation; a founder summary.
Why: BACKLOG row BATCH-CAPACITY (Part A): the founder decides whether to pay for capacity on an item-and-monthly-total line.
What could break: nothing; no code, tool or setting is touched.

## Findings the Lead should see first
1. **Batches still run 24 parts, not 48.** All 465 code batches of 11–17 Dec, and two on 18 Dec, ran 24 parts and 36 jobs, after #7373 (48 by default) merged on 17 Dec. ci.yml says a SHARDS repository variable overrides it; the variable could not be read from this session (proxy), so "SHARDS = 24" is an inference from the runs.
2. **Our parts already run on 4-core machines, free.** GitHub's page lists `ubuntu-latest` on a public repository as 4 CPU / 16 GB, the same size as the paid 4-core larger runner. The brief's "48 parts on 2-core" premise does not hold.
3. **Paid options cost about US$19,100–35,800 a month** at today's volume (1,992 code batches a month): 24 parts on 4-core US$20,892; 12 parts on 8-core US$35,822 with no speed-up, US$19,147 at a 2× speed-up, which is not measured.

## Recommendation
Option (i): 48 parts on the free standard runners. US$0 a month. Cap: an Actions budget of US$50 a month with stop usage on (alerts 75/90/100%). Needs SHARDS set to 48 or deleted, and ticket 5023043 (180 → 500) for max_parallel_checks 2 → 7.

## Not stated by GitHub (named on the page, N1–N6)
Whether larger-runner jobs count against the standard 180; why our account shows 180 rather than 500; our suites' speed-up on 8 cores; whether a stop-usage budget touches free public-repo jobs; whether the full $300 included compute applies to a one-licence enterprise. Billing usage, budgets, runner groups and the SHARDS variable were refused by this session's proxy and are not read.

## Checks
* Every number on the page names a GitHub docs source (published URL plus the github/docs source file at commit 39be701b, read 18 Dec 2026) or a GitHub API call (read 18 Dec 2026 03:44–04:19 UTC), or is labelled Estimate with its inputs.
* docs.github.com was not reachable from the session; the docs were read from GitHub's own documentation repository (github/docs) instead. Said on the page.
