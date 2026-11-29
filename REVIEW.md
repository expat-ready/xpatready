# REVIEW.md: how a code review runs here

Read by every reviewer, human or agent, before it reviews a pull request. Its aim: a review ends in **at most two rounds**
with a clear verdict, and every finding says how much it matters. Tool-specific steps (screens, journeys) live in the
reviewer's own skill; this page wins where they differ on severity, rounds or stopping.

## 1. What a review checks
* **The diff, against what it claims.** The PR's "Done when" lines: is each proved by a named test that would fail
  without the change? Logic errors, wrong data, missing authorisation, unsafe migrations, races, secrets, a weakened check.
* **The house rules** the diff touches (the repository's `AGENTS.md`, `CLAUDE.md` and the standards they point to).
* **Evidence, not taste.** Every finding names `file:line` (or a command and its output) and the fix.
* **Left-out work is named (P-582; judgement, Lead 19 on #4281).** Anything this PR leaves out is named under Questions,
  so the Lead adds the X-row or register row.

## 2. What it skips
Lockfiles, generated files, snapshots, records and history files, and anything a CI check already enforces (format,
lint, types, guards, size limits). New scope is never a finding; "I would have written it differently" is not either.

## 3. Severity: every finding carries one tag
| Tag | Means | Blocks Approve? |
|---|---|---|
| **Important** | A bug the change adds or makes worse, a broken rule, a claim the tests do not prove. (Blocker and Major in older words; Must in the screen skill.) | Yes, until fixed or resolved (§5) |
| **Nit** | Small and safe to leave: naming, wording, a cleaner form. **At most 3** per review; drop the rest. (Minor; Should.) | No |
| **Pre-existing** | A real bug the diff did not cause. Logged for a later row, never fixed in this PR. | No |

Each finding also names its **bug class** in two or three words (for example "missing auth check", "off-by-one",
"unescaped input", "test proves nothing"), so the same class can be found elsewhere. On a **fix PR**, say whether the
change fixes the root cause or only the symptom.

## 4. The summary and the verdict
* The summary's first line is the count: `N Important, N Nit, N Pre-existing`.
* **Never repeat a finding**: one entry per cause, however many lines show it; a finding already raised in an earlier
  round is referred to by its number, not written again.
* Verdict, last line: `Reviewer: <Approve|Changes|Block> <full head SHA>`. Approve = no open Important. Changes = open
  Important findings with clear fixes. Block = the approach is wrong, or the PR cannot be judged (does not build, no tests).

## 5. Risky pull requests
A PR that touches money, permissions or sign-in, the database schema or a migration, CI workflows or merge rules is
risky. On a risky PR every Important finding is **fixed, or resolved with a one-line reason** the reviewer accepts,
before Approve. (No repository-wide "require conversation resolution": too tight for the rest.)

## 6. Rounds and when to stop
1. **Round 1:** the full review on the exact head commit.
2. **Round 2: diff only.** Read only the commits since the SHA round 1 reviewed (`git diff <reviewed-sha>..HEAD`), and
   check that each round-1 Important is fixed. A new finding in round 2 must sit in that diff; nothing from the
   untouched code is raised again or newly.
3. **Stop.** After round 2 the verdict is Approve or Block (an Important still open after round 2 is a Block, and the
   tech lead decides). A third round only with the tech lead's written `Lead allows round 3:` line; otherwise the tech
   lead chooses a fresh reviewer: a reviewer context with no earlier round on this PR reviews the whole current head, and
   its verdict is posted as one line `Fresh reviewer: <Approve|Changes|Block> <full head SHA>`. Once the limit is reached
   that line starts a new count in review-rounds.py (round 1 of the fresh reviewer, one more round after it), so it needs
   no Lead line (Lead 17, 29 Nov). Never an Approve without a review of the current head.
* A push after Approve gets a diff-only review of that push; if two rounds are used, it is round 3 and needs the tech
  lead's line. A pure merge of the main branch that touches none of the PR's files keeps the approval.

## 7. The builder's side
A brief carries `Done when` (the test that proves it) and a stop rule (`stop after N tries`; a check refuses a brief
without one), and the PR repeats them; the builder fixes
every Important with a failing test first, answers each finding once (fixed in `<sha>`, or the one-line reason), and
asks for round 2 only when all are answered.

## 8. The reviewer is tested too
When this page, the reviewer agent or skill, its tools or its model change, the change's PR runs the reviewer test set
(our own shipped bugs, `ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/reviewer-eval.py`: pilot 2 cases, then the rest) and adds its line to
`reviewer-test-runs.md` beside it. One 16-case run is noisy (at 3 of 16, an unchanged reviewer scores 2 or fewer about
40% of the time), so the rate is reported, not judged: a finding on that PR is a case caught in the last run that is
now missed and stays missed on a rerun of that case. The scorer reads free text, so each run's score is checked by hand against the
answers before it is recorded, as the first run was.

## 9. Judgement rules: the reviewer's checklist (LR-155)
No code fully checks these 18 rules (audit 27 Nov, `design/memory-enforcement-audit-2026-11-27.md` §3, status J; some have a partial helper there),
so the reviewer does, on every PR a rule touches, records and founder-facing text included (this reaches past §2's skip). A breach is an
**Important** finding naming the rule ID and the line; every finding under 99 or 105b (wording) is a Nit, never blocking (§3). Audit row, then its sources.
* **12** Stage paths by name; check `diff --stat` after suites (memory scratch-worktree-push-and-staging): every file in the diff belongs to the row. · **29** A check or pipeline fix lands ahead, and a hand merge only while the queue is broken, each with its written reason (P-214, P-691; memory unblock-merge-flow-rule).
* **50** A message to a lane is confirmed as a bubble; Return, not Cmd+Return; one send per check (memory claude-ai-prompt-box-send). · **80** No new account, key or purchase by anyone but the founder (P-551, P-821): the diff signs up for nothing and adds no paid plan or key.
* **92** No hit-and-trial: evidence, root cause, a named framework (P-502; memory no-hit-and-trial, every-ask-framework). · **96** The founder gives product direction only; the Lead owns the pipeline; check RULES before saying "stays with you" (P-384, P-486; memory founder-product-only).
* **97** Consultant mode: decide what sources settle, ask only preference (P-390, P-628; memory consultant-mode). · **98** The strategy desk and the Lead talk directly; the founder never relays (P-511, P-514).
* **99** Business language; jargon explained (memory business-language-rule, communication-style). · **100** Visual pages keep all information; fewer words never cut detail (memory visual-review-style, keep-depth-in-visuals).
* **102** UX style, modern design, information first; test like a person; improvements go to the founder first (P-473; memory modern-design, test-like-human, lead-owns-outcome-and-ux, surgical-screen-by-screen).
* **103** Reuse POC research; claims about the team's design verified against sources (memory reuse-poc-research, verify-against-sources). · **104** Coach role, grill the founder; a missing tool is asked about and installed, never worked around (P-632; memory coach-role, missing-tools-ask-and-install).
* **105a** Tokens like money: filter output, no re-reads, no raw dumps (P-440b, P-440c; memory tokens-like-money). · **105b** Founder deck and plan wording; team roles by responsibility (memory founder-deck-wording, founder-plan-style, team-rr-mapping).
* **105c** Organised folders, never work out of Downloads (memory organised-folders-no-downloads). · **105d** The POC is production tech; readiness judged without tenants or environments (P-335; memory poc-production-scope). · **105e** Interview one question at a time, with a recommendation (memory interview-one-question, interview-selectable-questions).
