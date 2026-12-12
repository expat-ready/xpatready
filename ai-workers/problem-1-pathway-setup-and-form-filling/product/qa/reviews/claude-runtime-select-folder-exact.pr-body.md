Title: runtime: SELECT-FOLDER-EXACT — an exact file name in a suite is a name link, not a folder link (founder merge)

**Founder merge.** This changes `product/tools/select-suites.mjs`, which is a gate file in `.claude/approvals.yml` (guard scripts: `claude: blocks`). The Claude Approvals check never passes on it, so the founder merges it by hand (one click). Nobody edits the limit.

**What and why.** BACKLOG row SELECT-FOLDER-EXACT unblocks expat-ready/xpatready#6564 (IJ-3, GJ13). Several suites start their own copy with `join(STUDIO, "tools", "isolated.sh")`. The reference graph read the `"tools"` string as a folder use, so each of these suites got a folder link to every file in `studio/tools/`. That let them reach `c75-pack-case.ts`, and through it `prototype/p1/xfa_texts.py`, though none of them use it. #6564 adds one more such suite (`check_ij3_no_actor_header.ts`), which put the xfa_texts count over the limit in `check-select-suites.sh`.

**As built:**
- `select-suites.mjs` `graph()`: in a `join(…)` or `resolve(…)` call, a last argument that is the plain quoted name of a file the repository has (no glob, no `${}`) makes the call one exact path. The file keeps its name link, because the name scan runs before this. The call's folder words go only to the file's own words (`segOf`), never to the folder links (`segs`). A dynamic last argument (`` `${f}.json` ``) or a glob still gives a folder link.
- `check-select-suites.sh`: one new line, "a suite naming tools/isolated.sh by join() reaches isolated.sh only, not tools/c75-pack-case.ts (check_qa621)". It fails on origin/main because qa621 is selected for c75-pack-case.ts there, and it passes on this branch.
- `check-select-suites.sh`, the `--packs` any-baseline.json line: C11.8 (`join(STUDIO, "tools", "isolated.sh")`) and C3.2/C11.13/C11.14/C11.17 (through `sources.ts`' `join(STUDIO, "tools", "read_form.py")`) reached it only through the same folder guess, which select-suites.mjs's own comment already called "the graph's guess". No pack reaches it now. The line used to fail on an empty list because of the `grep -v` quirk, so it now accepts 0 packs. The upper bound (6) and the "every chain names it" condition are unchanged.
- **The xfa_texts limit line (`[ "$n" -lt 94 ]`) is unchanged.** `git diff origin/main` has no `+` or `-` line containing `-lt 94`.

**Done when** (row SELECT-FOLDER-EXACT and the Lead's brief):
- check-select-suites.sh: a suite naming tools/isolated.sh reaches isolated.sh only (the new self-test line), and the whole self-test passes.
- tools/select-suites' selection for prototype/p1/xfa_texts.py counts 94 or fewer (smoke set aside), and check-select-suites.sh's limit line is unchanged.
* Stop after 3 tries.

**Count for `prototype/p1/xfa_texts.py`, smoke set aside** (`echo …/xfa_texts.py | node product/tools/select-suites.mjs | grep -v $'\tsmoke$' | grep -c .`):

| Tree | Before | After this change |
|---|---|---|
| origin/main 880cefae76 | 93 | 73 |
| #6564's head 1651da77f1 (this select-suites.mjs copied in) | 94 (fails `-lt 94`) | 73 |

The 20 suites that dropped all reached xfa_texts.py only through a folder link. `SELECT_DEBUG=1` shows each chain going through `c75-pack-case.ts`, `c75-made-up-run.ts` or `check_assemble_p2.ts` by `(folder)`, or, for check_c10_1_configured.ts, through `"p1"` beside one exact file, `join(…, "p1", "inventory", "imm5476e-2021.inventory.json")`. None imports or names xfa_texts.py or a file that uses it.

Mutation: remove the `t = t.replace(EXACT_PATH, …)` block → the new self-test line fails (check_qa621 is selected for c75-pack-case.ts) and the xfa_texts count goes back to 93 on main and 94 on #6564's head.

**Checks and results** (12 Dec, this copy, commit 59cf4c2537):
- `bash product/tools/check-select-suites.sh`: exit 0, 106 passed, 0 failed (origin/main: 105 lines; this branch adds one).
- `run-suites.sh --changed origin/main..HEAD`: selects every suite ("product/tools/select-suites.mjs: decides how the suites run"). Following `/next` §4, only the touched files' own suite ran (the self-test above), and the PR's GitHub check runs the rest. The started full run was stopped, and its one isolated copy was stopped and removed.
- `node product/tools/graph.mjs --check`: exit 0.
- `count-any.mjs --against origin/main`: 413, the same as the base.
- No app code, schema, screen or money path is touched, so there is no breaker and no isolated-copy pack. The row's pack is the self-test.

Duplicate check: searched open PRs (titles, branches and bodies for "SELECT-FOLDER"), remote branches, and BACKLOG*.md (only the SELECT-FOLDER-EXACT row). Found none. Read origin/main 880cefae76 at 17:22 IST.
Docs read: none (no new library API; node:path and String.replace only).
Deletes: none.
Card unchanged: no module card lists product/tools.

On the demo: nothing changes on :4400 (pipeline only; the demo copy is not touched).

Cost: US$0 (no model call; live AI off). Context share: about a third of this session.

**After merge:** a re-run of fast on #6564 is due (posted there).

**Questions for the tech lead**
1. The row's Done when says "the limit lowered with it" (back to 93). The brief says the limit line stays unchanged, so I left it at `-lt 94`. Lowering it (the count is now 73) is a separate founder-merge change, if you want it. Recommendation: leave it as it is until IJ-3 merges, then shape a small row if the bound should be tighter.

Size: S.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQXrQcjKgW6aFpE8PT
