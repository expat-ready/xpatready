# Contributing

This page is for anyone, person or agent, who wants to change this repository. It points to the rule files and replaces none of them. If this page and a rule file disagree, the rule file wins: say so in your PR.

## 1. Read first
- [`AGENTS.md`](AGENTS.md): the rules for every contributor (one page).
- [`WAY-OF-WORKING.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/WAY-OF-WORKING.md): the loop, roles and the quality bar.
- [`RULES.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/RULES.md) and [`STATE.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md): the rules in force, and where the work stands today.
- The app: [`prototype/studio/`](ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/), how to run it in its [`DEVELOPING.md`](ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/DEVELOPING.md).

## 2. Take a row
- Work lives as rows in [`BACKLOG.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/BACKLOG.md). Each row says what it touches, what it waits on, and its **Done when** (the test that proves it). Take a row that is ready, is yours or unowned (one owner per row), and that no open PR already touches.
- **Duplicate check first:** search the row's words in the backlog files, open PRs (records PRs too), `main`'s code and [`qa/BUGS.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/BUGS.md). Found one? Ask before building.
- Agents in this repository use the `next` skill ([`.claude/skills/next/SKILL.md`](.claude/skills/next/SKILL.md)) and `/next <area>`.
- One row is one small PR: under 800 changed lines, counting everything but `product/screens/` and `product/qa/` records. Branch from the latest `main` and push your branch after every step.
- **Get the reviewer's Approve on the branch first, then open the PR, not as a draft** (rule P-683, in [`RULES.md`](ai-workers/problem-1-pathway-setup-and-form-filling/product/RULES.md)). The full `ci` then runs once, on the approved commit.
- Builders never edit `STATE.md`, `DECISIONS.md` or `qa/CAPABILITIES.md`: status goes in the PR body.

## 3. The checks on your PR
GitHub requires one check, `ci`. Since the switch (3 Dec 2026) the merge queue takes a PR whose head is a branch of this repository when four checks are green: `ci`, `pr-suites` (the suites your change can affect), `pr-rules` and `Claude Approvals` (posted by Claude's GitHub app from [`.claude/approvals.yml`](.claude/approvals.yml): routine changes pass, a change on a risky path fails until Claude Code Review passes), plus `xfa-engine` and `skeleton` where their files change. The rest of the earlier custom gate (queue-fresh, the product brake, the label scripts) is removed; git tag `history/lab-2026-12` has it.

| Check | What it asks | Where it is defined |
|---|---|---|
| `ci` | every suite your change can affect, and the push guard: no `sources/`, `code/`, `archive/`, PDFs, databases, logs, secrets or personal names | [`ci.yml`](.github/workflows/ci.yml), [`push-guard.sh`](ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/push-guard.sh), [`.githooks/pre-push`](.githooks/pre-push) |
| `pr-rules` | a `STANDARDS §1:` line for a new package; no personal name in the title or body (AGENTS rule 5); a STATE or RULES row it removes is word for word in another record (P-188); a readable `Completes: R1.n` line if it has one. It runs again when the title or body is edited | [`pr-rules.yml`](.github/workflows/pr-rules.yml) |
| `Claude Approvals` | Claude's approval by the policy file: every change is approved on green checks, except the gate's own files and the guard scripts, which a person merges. Paid Claude Code Review is on request only (`@claude review` on a named pull request, by the founder or the tech lead); the lane's own review and Copilot's comments come before a pull request is marked ready | [`.claude/approvals.yml`](.claude/approvals.yml) |

Use the [PR template](.github/pull_request_template.md): it carries every body line these checks read.

## 4. What needs an owner's read
- **The tech lead reads the diff first** when a PR touches money, permissions, the schema or a migration, `.github/` or `.mergify.yml` (rule P-423), or another path in [`lead-read-paths.txt`](ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-read-paths.txt) (the guards and CI's gate scripts, the agents' rules and skills). The read is a PR comment line `Lead read the diff: <full head SHA>`; a new push needs a new read.
- Immigration values (programs, forms, fees, thresholds) need an official source cited with page, quote and date; anything else is labelled Sample (`AGENTS.md` rule 4).

## 5. Review and merge
- An independent reviewer, never the builder, reviews the exact head commit of your branch. Money, permissions, schema and new screens also get an adversarial breaker. A PR comment line `Reviewer: Approve <full head SHA>` records the verdict.
- Open the PR (not a draft) on that commit and post the Approve line on it. The full `ci` runs only on a ready PR, and a draft never joins the queue.
- A PR that is not a draft, from a branch of this repository, with `ci`, `pr-suites`, `pr-rules` and `Claude Approvals` green, joins the Mergify merge queue ([`.mergify.yml`](.mergify.yml)) by itself; the queue tests it on the latest `main` with the PRs ahead of it and merges it. Every change needs green tests and Claude's approval, after the lane's own review and with Copilot's comments answered; paid Claude Code Review is on request only (founder decision, 3 Dec 2026); qa tests after every merge. No label queues a PR. A change to the gate itself or the agents' own rules (`.github/`, `.mergify.yml`, `.githooks/`, `.claude/`, `CLAUDE.md`, `AGENTS.md`, `REVIEW.md`) never gets Claude's approval, so it joins no queue: the founder merges it by hand on GitHub, which is also the emergency route for any other PR.
- Every other PR merges through the queue, not by hand.
- From a fork: you are welcome. Your PR is judged by the same checks, but it never joins the queue by itself: a member takes it through review.

## 6. Ask a question
Comment on your PR with a line starting `Question for the tech lead`, add your recommendation, and carry on with what is not blocked. Disagreements go in the PR with evidence: never follow blindly, never deviate silently.
