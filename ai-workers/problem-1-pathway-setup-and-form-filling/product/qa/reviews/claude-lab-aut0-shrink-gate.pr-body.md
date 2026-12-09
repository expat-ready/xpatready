Title: pipeline: LAB-AUT-0 — founder merges only the files that control the AI or the pipeline: tools helpers take the reviewed path; 77 hook and pipeline scripts newly guarded

**Read first (Claude Approvals skill, a change to the review rules made with no person in the session).** The founder's answer "Yes, shrink it" (typed ~06:3x IST, 9 Dec) reached this session relayed by the Founder desk, so nobody here could be asked. Where the rules left a choice, this PR takes the stricter side.
- **Who must approve, before and after:** `.claude/approvals.yml` and `ready-opener.sh` are gate files, so the founder merges this PR. Claude never approves it, before or after. The author is the founder's account, as for every PR (P-849). No seat changes.
- **What gets easier:** a PR whose only non-record files are `product/tools/` scripts that `approvals.yml` does **not** block (helpers, reports) used to stay a draft for the founder's Ready click. Now ready-opener marks it ready once the reviewer's Approve **and** the Lead's read ("Lead read the diff: <head>": `product/tools/` is a Lead-read path) name the head. Claude Approvals then approves it as before (catch-all), and it merges through the pipeline queue with no founder step. Nothing else gets easier.
- **What gets stricter:** 14 scripts the hooks in `.claude/settings.json` run, or decide with, were approved by Claude and are now `claude: blocks` (founder merge): stop-check.sh and its stop-turn-filter.py, question-gate.py and founder-link-check.py; session-start.sh, lead-sync.sh, lead-sync-gate.sh, copy-gate.sh and lane.sh; lane-preflight.sh, lane-death.sh, context-line.sh, edit-lint.sh; and reviewer-gate.py. After the fresh review of dd2b6a20, 45 more, by caller evidence: what `.github/workflows`, `.mergify.yml`, the settings hooks or the scripts above read or run to decide (pr-suites-quarantine.txt, full-suites-when.py, ci-memory.mjs, pr-migration-stamp.sh, revert-clean.sh, lead-read-paths.txt, risk-suites.py, path-rules.py, lead-pr.sh, lab-cap.py, touch-overlap.py and the rest; full list in the diff). Tests (check-\*.sh, test-\*.sh) and watchers stay on the reviewed path: **question for the founder:** should the tests the guards rely on (check-approvals-policy.sh is already blocked; check-ready-opener.sh, check-reviewer-gate.sh, check-lead-sync.sh are not) be founder-merge too? Working alone I left them reviewed, since a weakened test shows in its own diff and the guard it tests stays blocked.
- **Could it lock?** No. No seat is raised, and every path keeps a rule with a verdict.
- **Draft:** the check and its warnings come once the founder marks it ready. Read them before merging. An expected warning: "cannot tell that they ask as much" or "this policy file may now decide for these files", on the newly listed paths.

## Not done: one question for the founder
The desk's brief also moves **skills text** (and with it `.claude/agents/`, `.claude/rules/`) off the founder path. That needs narrowing the rule `paths: ["**/.claude/**"]`, `nested: inherit`, `claude: blocks`. The Claude Approvals skill says not to edit a rule with `nested` without asking. Every other `.claude/` file (skills' scripts too, e.g. `.claude/skills/enforcer/enforcer.sh`) would then fall to Claude's catch-all approval. **Question:** should `**/.claude/**` become these five, `nested: inherit` kept?
```yaml
    paths: ["**/.claude/settings*.json", "**/.claude/hooks/**", "**/.claude/approvals.yml", "**/.claude/classifiers/**", "**/.claude/skills/**/*.sh", "**/.claude/skills/**/*.py", "**/.claude/agents/**"]
```
With that, skills' Markdown and `.claude/rules/` take the reviewed path; settings, hooks, policy, classifiers, skill scripts and agent definitions (model, tools) stay the founder's. ready-opener's `.claude/` prefix would narrow in the same PR. Recommended: yes, as a follow-up PR once he says so.

## Evidence: what is removed from the founder path, and what still covers it
| Removed from founder-only | Why it is not a control | What still checks it |
|---|---|---|
| `product/tools/` scripts that approvals.yml does not block (113 of the 239 files on this branch's base: helpers, tests, watchers; 126 stay blocked, 49 before this PR) | No hook, workflow gate or Approvals rule runs them to decide a merge. Those that do are listed in approvals.yml (the guard list, now plus 77), and a new test in check-ready-opener.sh fails if any tools file a workflow, .mergify.yml or a settings hook names, or any callee of those or of a blocked script (.githooks included), is left unblocked (tests and watchers excepted) | the lane's fresh reviewer Approve on the head; the Lead's read (lead-read-paths.txt); ci (the tools' own check-*.sh); pr-rules; Claude Approvals |

Nothing protecting the guards is weakened. The `.claude/**`, `.github/**`, `.mergify.yml`, `.githooks/**`, CLAUDE.md, AGENTS.md and REVIEW.md rules are unchanged, and so is every listed guard script.

## Change
- `.claude/approvals.yml`: the guard-scripts rule gains 77 paths (above).
- `product/tools/ready-opener.sh` rule 3: in `product/tools/`, only the scripts approvals.yml blocks are gate files. The list is read from main's checkout, as the quoted paths of each `claude: blocks` rule, with no YAML library. If the file is unreadable or parses to fewer than 20 patterns, every tools file stays a gate file (fail closed).
- `check-ready-opener.sh`: a guard file (`x-guard.sh`, `stop-check.sh`) stays a draft; a helper (`flow-report.py`) with Approve and the Lead's read is marked ready.

## Tests
- `check-ready-opener.sh` **67 passed, 0 failed**, including "every path approvals.yml blocks (95 examples) keeps the PR a draft". Mutation: with the fail-closed branch forced (policy treated as unreadable), the new helper case fails (64/1). New: the opener's glob parser reads only list lines and the inline form, with comment lines dropped (review finding 2: a stray quote in a comment could swallow a path); the old parser fails the new test (66/1). New: the caller-evidence test above. Second fresh review (of 7d8cf0b5): 18 more deciders and callees blocked (flaky-rerun.py, lead-gap.py, npm-audit-report.py and eslint-report.py, which ci runs to fail a job, app-token.sh, gh-fallback.py, review-rounds.py, source-check.py, stays-public.txt and others); the caller test now follows callees to the end and reads .githooks; the parser returns None (holds every tools file) on any list line or verdict form it cannot read. Tests were run on an extraction of the commit's own tree, not a stale worktree.
- `check-approvals-policy.sh` PASS (enforcing, catch-all, no seat, no Code Review, no reuse).
- `check-docs.sh` exit 0.

Why: founder P-975/LAB-AUT-0, "Yes, shrink it". Source: the Claude Approvals skill (bundled) and https://code.claude.com/docs/en/approvals.md. Risk: a mis-parsed policy fails closed. Undo: revert this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
