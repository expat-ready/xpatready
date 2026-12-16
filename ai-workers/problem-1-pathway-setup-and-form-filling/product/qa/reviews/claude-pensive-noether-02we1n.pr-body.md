Title: pipeline: PIPE-247a night go — PROPOSAL (refused in a runtime copy by P-314): the night list, night-list.py and the desk's Night go, reviewed and approved, for the tech lead to apply

Pipeline path (`.github/workflows/ci.yml`, `.claude/skills/desk/SKILL.md`): the founder merges it, ahead of the queue (P-214, P-973). No migration, no shared contract, no app code.

## A safety check refused this copy: quoted, not routed around
The night go was built in a copy bound to the runtime lane (the brief: "/next runtime PIPE-247a"). The copy's Stop hook (`tools/stop-check.sh`, P-314) refused it at the end of the work:
> Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead: .claude/skills/desk/SKILL.md .github/workflows/ci.yml ai-workers/problem-1-pathway-setup-and-form-filling/product/GLOSSARY.md ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-night-list.sh ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/night-list.py

Done as it says. The last commit undoes those files (and the `night/` and `rules/tech-lead.md` parts that go with them) on this branch; nothing was force-pushed and history was not rewritten. The whole change is kept two ways:
* as the patch `product/qa/reviews/claude-pensive-noether-02we1n.patch` (`git diff origin/main 6c05a68b0`, 434 lines; `git apply` it), and
* as commits c39780a7fe and 6c05a68b0a677951c616b6b77c20f986f0856575 on this branch (cherry-pick both).
So this PR on its own merges nothing of the night go. **Question for the tech lead:** P-973 asks for this row as a founder-merged pipeline PR, and P-314 refuses tool, skill and workflow edits from a builder copy. My recommendation: apply the patch from a copy that may change those files (the Lead's copy, or one you bind for pipeline rows), on a new branch. The reviewer's Approve below names 6c05a68b0, which is the patch's content exactly, and the founder merges it. Or rule that pipeline rows may be built in a builder copy, and I re-apply it here. I have not changed the hook and have not re-bound this copy to get past it.

The rest of this body describes the patch.

## Explainer
What changed: a night list. Each evening the Lead fills `product/night/NIGHT-LIST.md` (blank form: `night/TEMPLATE.md`) with one row per session to start overnight: fix lanes, qa lanes that poll their PR, and two standby Leads. Each row has a ready-to-paste brief in `night/briefs/`. A new script, `night-list.py`, checks the list is ready (`check`), prints what to start (`plan`), and after the start says whether any row was missed (`started`). The desk skill gains a "Night go" section: at the founder's last typed turn it runs `check`, starts every row from `plan`, records each session id in its own night-started file, and `started` must exit 0. A MISSED START line is the desk's red.
Why: P-973 (a), the founder on 9 Dec ~05:0x IST ("Yes, build all five now"): "the Lead writes a night list and brief, and at his last typed turn the desk starts it all (fix lanes, qa lanes that poll their PR, two standby Leads)".
What could break: nothing that runs today. A new file, a new script, one new line in ci.yml's tool checks, a new desk-skill section, a new `rules/tech-lead.md` rule and a `PIPE-` glossary row. The Lead's rule is in `rules/tech-lead.md`, not in the lead skill, because that skill is at its 10 KB limit (10,236 bytes on main; check-docs.sh, P-203).

## Plan
1. `night/TEMPLATE.md` + `night/NIGHT-LIST.md` ("Night: none" until the Lead fills it) + `night/briefs/`.
2. `tools/night-list.py` check / plan / started (`--ref` reads the Lead's `lead/<date>` branch through git, before its records PR merges; `--started` reads the desk's own file, since the desk never edits repository files, desk rule 6).
3. Desk skill "Night go"; Lead rule PIPE-247a in `rules/tech-lead.md`; `PIPE-` in GLOSSARY.md.
4. `tools/check-night-list.sh` (pass and fail cases), run by ci.yml's tool-check step.

## Done when; stop after 3 tries on any failing step
Done when (BACKLOG.md "24/7 fixes and QA automation", PIPE-247a, word for word): "the night list file exists with a template, the desk skill reads it, and one night runs from it with no missed start".
* "the night list file exists with a template": `check-night-list.sh` "the repository's night/NIGHT-LIST.md passes check", "the repository's night/TEMPLATE.md passes check".
* "the desk skill reads it": `check-night-list.sh` "the desk skill runs night-list.py check, plan and started on night/NIGHT-LIST.md" (fails if any of the three is dropped from the skill).
* "one night runs from it with no missed start": the rule is proven here: `started` exits 1 and names each row with no session (in the list's Started column or the desk's file), a refusal text or a malformed id is not a session, one session cannot cover two rows, and it exits 0 only when every row started (10 cases). **The run itself can only happen after merge:** the first night the Lead fills the list and the desk starts it, `night-list.py started --ref origin/lead/<date> --started <desk file>` exit 0 is the proof, quoted on this PR or in the Lead's morning records PR. Until then this part is not yet proven.

Mutation: night-list.py two standby Leads relaxed to one (`< 2` -> `< 1`) -> "one standby Lead is refused (two every night)" fails (exit 1)
Mutation: night-list.py any Started text counts as a start (no session-id match) -> "started: text in the Started column that is no session id is a missed start" fails (exit 1)
Mutation: night-list.py brief-check.sh --brief skipped -> "a brief brief-check.sh --brief refuses (no model line) is refused" fails (exit 1)
Mutation: night-list.py qa-poll brief need not say "poll" -> "a qa-poll brief that names its PR but never says it polls it is refused" fails (exit 1)
Mutation: night-list.py one session id may cover two rows -> "one session id for two rows fails (R1-I3)" fails (exit 1)

## Review findings, each answered once (round 1, fresh reviewer, whole diff, on c39780a7fec298b1d74602e8e735dfc9278713a1: Changes, 4 Important, 2 Nit)
All fixed in 6c05a68b0a677951c616b6b77c20f986f0856575, each with a failing case in check-night-list.sh:
* I1 two rows could share one number and pass check and started: check refuses a repeated or non-numeric row number; started refuses to count such a list.
* I2 a 4-cell row, or one with no leading `|`, was dropped without a word: any table line that is not 5 cells is refused.
* I3 the session id was loose ("refused session_limit" counted; one id could cover several rows): an id must start its cell and be `session_01` + 20 or more letters and digits or `local_<full uuid>`, with an end guard; one id on two rows is a missed start.
* I4 `plan --ref` printed a working-copy path, so the desk could paste main's stale brief: with `--ref` it prints `<ref>:<path>`, and the desk skill reads it with `git show`.
* N1 rows under "Night: none" passed: refused.
* N2 `./briefs/x` and `briefs/x` were two briefs: paths normalised before the duplicate check.
Round 2 (the same reviewer, the diff since c39780a7fe only, on 6c05a68b0a677951c616b6b77c20f986f0856575): **Approve**, 0 Important, 2 Nit. All six round-1 findings were confirmed fixed by running each. The Nits, owed by whoever applies the patch (not applied here, because the patch is exactly the approved content):
* Nit R2-1: the id end guard `(?![A-Za-z0-9-])` lets `_` through (`session_01<22>_x` counts). Fix: add `_` to the guard.
* Nit R2-2: the table header is found only as `# | Kind`. With a lowercase `kind`, `started` finds no rows and exits 0, but `check` refuses that list first, so no night gets through. Fix: match the header without regard to case, or have `started` exit 1 on a dated night with no rows.
Reviewer line for the patch: `Reviewer: Approve 6c05a68b0a677951c616b6b77c20f986f0856575`. This PR's own head (the undo commit) carries no Approve: it changes no behaviour.

## Checks
* `bash product/tools/check-night-list.sh` on 6c05a68b0: 38 passed, 0 failed, exit 0 (fix, qa-poll, standby-lead rows; each refusal once; plan; started pass/miss; `--ref` through git; the repository's own files; desk and Lead rules; one case per review finding).
* Each mutation above and each round-1 fix mutated back (repeated number allowed, broken line dropped, shared session allowed, plan --ref plain path, id end guard removed, loose session id, no normpath, rows under none allowed) run and reverted: 12 caught, exit 1. Two survived the first pass and one the round-1 pass; a case was added for each.
* `check-docs.sh`: docs OK, exit 0. `decision-impact.sh`: exit 0. `ci-and-lists.mjs`: exit 0. `check-workflow-security.sh`: 24 passed, 0 failed.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (`.github/workflows/ci.yml` is a shared file), so by `/next` §4 only the touched files' own suite ran here (`check-night-list.sh`, above); no app file changed, and the PR's check runs the rest. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base, exit 0.
* Not run: a walk at 1440 px (no screen; a records and tooling change).

Duplicate check: searched BACKLOG*.md, open PRs (records PR #6104 included) and main's tools and skills at origin/main 61972a74c at 05:04 IST for "night list", "night go", "night-list": none (the brief says the same: no Lead-side night list exists).
Docs read: none (no new library API: Python standard library and git show).
Cost: US$0 (no model call; live AI off).
On the demo: nothing to see (no screen).
qa/built: none (tooling row).
Questions: none for the tech lead. One note: the night list is read from the Lead's `lead/<date>` branch with `--ref`, so the Lead pushes it there before the founder's last turn; the records PR merges it to main as usual.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJojiu9VjeoCqN7VBLo
