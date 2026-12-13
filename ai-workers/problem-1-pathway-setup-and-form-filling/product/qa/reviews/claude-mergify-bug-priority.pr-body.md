Title: tooling: bug priority by settings — [Major|Blocker QA-NNN] title tag counts as urgent; C09 audits tags

**Depends on https://github.com/expat-ready/xpatready/pull/6867, which adds the urgent queue and priority rule, and merges after it.** This branch is stacked on #6867's head 515c0ed0, so its diff against main shows both commits until #6867 merges. The commit for this PR is the top one.

**Decisions recorded on 13 Dec:**
- "Accept the 22%": the founder accepted the orphan batch runs (about 22% of batch job-time). No official setting exists, and the founder wants no custom code.
- "Yes, automate it": bug priority is set by the merge-queue settings, with no label anyone has to remember. Typed to Founder desk 5 at 21:5x IST; Lead 7 wrote the brief.

## One departure from the brief, with evidence

Lead 7 asked for a `pull_request_rules` label action with `toggle: [urgent]`. Mergify's page for that action says: "**Sunset:** … nothing in Mergify replaces it … until it is removed on 31 December 2027. **Don't start using it.**" ([Label](https://docs.mergify.com/workflow/actions/label); all of [Workflow Automation](https://docs.mergify.com/workflow) carries the same notice).

So this PR does the same job without a label. The title tag sits directly in the two conditions that already read the label:
- the urgent queue's `queue_conditions`;
- the `urgent` priority rule.

Each now reads `or: [label = urgent, "title ~= \[(Major|Blocker) QA-[0-9]+\]"]`. `title` is a pull request attribute that Mergify evaluates on every change ([Conditions](https://docs.mergify.com/configuration/conditions)), so editing the tag out ends the urgency. That is the "toggle" behaviour, with no Sunset feature and no label left behind.

If Lead 7 still wants the label form, it is one `pull_request_rules` block, and I can switch to it.

## Changes

1. **`.mergify.yml`:**
   - The urgent queue and the priority rule both take `label = urgent` OR the title tag.
   - The urgent queue also gets `-title ~= ^qa:`, so a qa PR keeps its lane even when it carries test code. Test code would otherwise match urgent's app-code pattern, and urgent is listed first.
2. **`.claude/skills/next/SKILL.md`:** one line added. When the row fixes an open Major or Blocker in `qa/BUGS.md`, the title ends `[Major QA-NNN]` or `[Blocker QA-NNN]`.
3. **`check-queue-rules.py`:**
   - New cases:
     - a tagged app PR (`[Major …]`, `[Blocker …]`, a migration) goes to urgent;
     - a tagged `qa:` PR stays in verdicts, and so does a labelled qa PR with test code;
     - a tagged records PR stays in records, and a tagged pipeline PR in pipeline;
     - `[Minor …]` or a tag without brackets goes to product;
     - a tagged PR without gates, or a tagged draft, joins no queue.
   - New deliberate breaks, each caught: urgent ignores the tag, the priority rule ignores the tag, urgent takes a tagged `qa:` PR.
4. **Enforcer C09:** a read-only part.
   - New tool `product/tools/urgent-tags.py`. It lists `WRONG #N` when an open PR's tag names a bug that is not an open Major or Blocker in `qa/BUGS.md`, and `UNTAGGED #N` when a PR merged in the last 24 h has the label `urgent` but no tag.
   - In `enforcer.sh`, `c09us` adds what the tool lists to C09's existing line, and a flag turns a passing C09 into a FAIL. If the tool can't read its input, the line says so; it is never silent.
   - `--self-test` runs on made-up data, with no GitHub.

## Proof (run in a scratch copy of 515c0ed0 plus this commit)

| Check | Result |
|---|---|
| `.mergify.yml` against Mergify's JSON schema | valid |
| `check-queue-rules.py` | 201 passed, 0 failed |
| `check-mergify-scopes.sh` | 347 checks pass |
| `enforcer.sh --self-test` | 161 ok, 0 FAILED; includes the 4 new C09 bug-tag lines |
| `urgent-tags.py --self-test` | 7 ok |
| `urgent-tags.py --since-hours 24`, live, against main's `qa/BUGS.md` | 0 flagged; BUGS.md has 22 open Majors, 339 Minors, and 2 rows with no severity word, which are never counted |
| `check-docs.sh` | docs OK; `next/SKILL.md` is 10,157 bytes |
| approvals-caller test | 113/3: the same three `queue-only-merge.py` failures as on main, fixed by https://github.com/expat-ready/xpatready/pull/6861 |

The Enforcer runs `urgent-tags.py`, but that test does not count it as a pipeline or hook callee.

**Undo:**
- `.mergify.yml`: change each `or:` back to `- label = urgent` and drop `-title ~= ^qa:`.
- `enforcer.sh`: delete the `uo=` line and `c09us`.
- `next/SKILL.md`: delete its one line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
