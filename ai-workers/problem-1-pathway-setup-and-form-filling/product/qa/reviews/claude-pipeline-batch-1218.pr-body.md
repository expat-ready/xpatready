Title: pipeline: PIPE-BATCH-1218 — six pipeline PRs in one founder merge (#7691, #7692, #7696, #7755, #7765, #7754) plus the Lead's four fixes

**Founder merge (pipeline paths: `.claude/`, `.github/`, `.mergify.yml`).** This is one click for six changes that each wait on you. Each of them changes the same line of `ci.yml`, so merging them one at a time would put the others in conflict after every merge. What you merge, one line per original PR:
* **#7691 finish-list:** PRs on the Lead's finish list (`product/finish-list.txt`) get the label `finish-list`, and Mergify puts them ahead in their queue (below urgent).
* **#7692 lane cap:** a 6th build-lane start is refused while 5 build lanes run. Fixes, qa and reviews still start.
* **#7696 Enforcer briefs and retests:** the Enforcer tells the Lead when fewer than 10 ready briefs wait at 09:00 and 21:00 IST. It also tells the Lead when a merged bug batch has had no qa retest for 2 h.
* **#7755 records and pipeline first:** records and pipeline PRs get high priority in the queue. A PR only you can merge gets the label `founder-click` and goes on your list once it has been green for 10 min.
* **#7765 Enforcer stalls (holds #7696):** the Enforcer pushes you when the Founder desk or the Lead has waited 10 min on its own prompt, and tells the Lead when fewer than 4 briefs are ready or a queued PR has no batch. It tells the desk when a red was left two runs in a row, and its report says when your push was not sent.
* **#7754 wip-cap counts approved PRs only:** an unfinished PR no longer takes one of the 8 slots, and a fix pushed to an approved PR keeps its slot.

The six original PRs stay open; the Lead asks you to close them after this merges. Each has a comment saying this PR carries it.

## What and why
Brief PIPE-BATCH-1218 (Lead 21, 18 Dec 17:37 IST; row P-1093). The branch starts from origin/main and merges, in order and keeping every commit: #7691 `6b05d0f006`, #7692 `768611484d`, #7755 `3c7f313a03`, #7765 `5392ccd25d` (it already holds #7696 `fb7c5ab4`), #7754 `ed1ca4fa8c`.

**Conflict resolutions** (each kept both sides):
* `.github/workflows/ci.yml`, four times: every PR's self-test line stays, in merge order. #7754's `wip-cap.py` line replaces #7691's older line for the same file, and main's ESTIMATE-STD lines stay.
* `.mergify.yml`: `priority_rules` are urgent (high), finish-list (2500, #7691), records-first and pipeline-first (high, #7755). `pull_request_rules` keep founder-click.
* `screens/B119/check-queue-rules.py`:
  * the expected list names all four rules, with finish-list checked against its exact rule;
  * the "each high" test leaves finish-list out;
  * the records-first pattern is read from `priority_rules[2]`;
  * a new case says a finish-list product PR is 2500;
  * #7755's mutations move to the new indexes, and "no finish-list rule" removes it by name;
  * the queue order is #7755's (pipeline and records before product).
* `enforcer.sh` and `SKILL.md` merged without a conflict (#7755's founder-click lines beside C19, #7765's changes). SKILL.md is 10,234 bytes, and check-docs passes.

**The Lead's four fixes:**
* **Step 2, #7696:** `finish-checks.py` `gh_search()` now calls `tools/gh.sh` (P-363), with the query URL-encoded in the address. On the Mac, `gh` fails its TLS check (x509 OSStatus -26276), so `bug-retest` used to print FAIL and exit 2 at every run. A new self-test puts a `gh` that fails TLS on PATH and a stand-in API behind gh-fallback.py: the search is answered through curl, with the query in the address.
* **Step 3, #7691:** in `finish-list.yml`, the wip-cap recount is now its own step with `if: always()`, so a failed label write no longer skips it. The concurrency comment now says what GitHub cancels: a running job never, but a newer waiting run replaces the older waiting one.
* **Step 4, #7692:** `NOTLANE` is now `qa(?!-\d+:)\b` in `build-lane-cap.py` and in `enforcer.sh` C16 (the same pattern in both). A builder lane titled "QA-1343: …" counts as a build lane; "qa …", "QA-AFTER-MERGE" and "qa-poll" do not. Both self-tests have the cases.
* **Step 5, #7754 round 3 Important:** in `wip-cap.py` `kept_from`, the newest own run now decides, the current head's run included. A slot that lapsed on the head (its run is "outside") or a failure returns None, so the slot is not handed back through an earlier head. `post()` reuses the head's runs it already read. The nit is fixed too: only a writer's `Reviewer:` line, and never a bot's, restarts the 4 hours, and the docstring says so.

## Done when, with evidence
Run in this cloud copy on the head:
* `git merge-tree --write-tree origin/main HEAD`: clean.
* Each of these exits 0:
  * `finish-list.py --self-test`;
  * `wip-cap.py --self-test`, 0 failed. New cases: the lapse end to end (#601 lapses, #609 takes the slot, #601 is re-approved on B or pushes C: #601 FAILs and 8 slots stay held); walk cases for an outside head, a push after the lapse, and an own failure; a non-writer or bot Reviewer line restarts nothing;
  * `check-build-lane-cap.sh` (24 passed);
  * `check-night-list.sh`;
  * `finish-checks.py --self-test` (with the TLS case);
  * `enforcer.sh --self-test` (with the QA-1343 case);
  * `check-mergify-scopes.sh` (350 checks; check-queue-rules 207 passed);
  * `check-docs.sh`.
* Also exit 0: `founder-click-list.py --self-test`, and `finish-list.py check --list finish-list.txt`. ci.yml, finish-list.yml and .mergify.yml parse as YAML.
* Live, read-only: `finish-checks.py bug-retest` gives `PASS C-bug-retest-2h: 0 bug-batch merges retested in 2 h`, exit 0.

Mutation:
* the old `kept_from` → wip-cap 6 FAIL;
* `qa\b` back in build-lane-cap.py → 1 FAIL;
* `gh_search` back to plain `gh` → the TLS case FAILs.

Duplicate check: searched branches `claude/pipeline-batch*` at the start; there were none. The brief's PR heads matched GitHub at 18 Dec, on reading.

Explainer: this PR merges six waiting pipeline changes at once: the finish list, the 5-lane cap, the Enforcer's new checks, records-first priority with the founder-click label, and wip-cap counting approved PRs only. It also fixes four faults the Lead found while reading them.

## Review
* **Round 1** (`2d394ff`, fresh reviewer): Changes, 1 Important. When the conflict was resolved, two of #7755's mutation cases in `check-queue-rules.py` were moved to swapped indexes: "records-first counts a product file" changed pipeline-first, and "pipeline-first loses its clause" changed records-first. Both still showed as "caught", so the suite stayed green while two breaks went untested. Fixed: records-first is `[2]`, pipeline-first is `[3]`, 207 passed. Nits left as they are: the recount step keeps `if: always()` as the brief asks, and "QA-12 fix" with no colon is not a lane (row titles carry the colon).
* **Lead 21's Must** (on `2d394ff`): `product/finish-list.txt` was empty, so the merge would have taken the label off the seven PRs the founder approved tonight. It now lists #7682, #7736, #7741, #7748, #7749, #7751 and #7753, exactly the seven open PRs that carry the label. `check` exits 0. `plan` against the 63 open PRs prints no line, where the empty file printed `remove` for all seven.
The six original diffs keep their own reviews. A fresh reviewer reads only the conflict resolutions and steps 2-5. The Reviewer line goes to `claude-pipeline-batch-1218.pr-comments.md` for the Lead to post (P-911).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTkC9QiE1v9kd6xk5s
