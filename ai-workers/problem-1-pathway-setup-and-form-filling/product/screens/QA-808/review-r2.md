# QA-808 review, round 2 (diff only, P-277: round 2 reads only the diff)

PR #4529. Round 1 approved 0a455a10d7bd53a5212d312658959a6827d73341 (`review.md`). This round reads only `git diff 0a455a10d..5ff376c24 -- . ':!*/product/screens/*'`, which is one file: `prototype/studio/tests/check_qa808_merged_messages.ts`, 5 lines added and 5 removed. The screens/ files are records and were not reviewed.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** The fix goes to the root cause: the usage line was not in the form run-suites.sh parses, so CI's pr-suites part 4 failed with "names isolated.sh but not as …" (LR-110). It is not a symptom patch.

## What changed
- Line 15-16 (usage comment): now `zsh studio/tools/isolated.sh q808 4476 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa808_merged_messages.ts 4476 xr_studio_q808`. The `--ttl 30`, the `trap … stop` and the `--tsconfig` are gone, and the comment says to stop the copy afterwards. run-suites.sh stops the copy itself (run-suites.sh:418).
- Lines 30-32: the arguments are now `<port> <database>` (argv[2], argv[3]) instead of `<name> <port>`. `DBNAME` comes from the argument rather than being built as `xr_studio_${NAME}`. The test refuses :4400, and any database name that does not match `^xr_studio_[a-z0-9_]+$`, with exit 2.
- Nothing else in the test changed. The diff has exactly these two hunks. `NAME` had no other use, and `DBNAME`/`PORT` are used at lines 34 and 36 as before.

## Checks run
1. **Parse without a prefix.** I fed the committed usage line through run-suites.sh's regex and arg handling (copied from run-suites.sh:407-414) in `/tmp/claude-0/-home-user-xpatready/c00cda1a-243e-545e-8802-7c0d0625272e/scratchpad/sim808.sh`. Result: MATCH, name=q808, port=4476, env=PLATFORM_IDENTITY=local, tool=tsx, args=` 4476 xr_studio_q808`.
2. **Parse with a prefix** (PREFIX=ci3, SLOT=2). Result: name=ci3_q808, port=15476, args=`15476 xr_studio_ci3_q808`. Both the port and the `xr_studio_<name>` argument are renamed, so the test reads its own lane's copy.
3. **Refusals.** I ran the test directly with each argument pair below. Each printed the refusal line and exited 2 before touching any database:
   - `4400 xr_studio_q808`
   - `4476 q808`
   - `4476 xr_studio_Q808`
   - `4476 xr_studio_q808;drop`
   - `4476 postgres`
   - `4476 xr_studio_` (empty copy name)
4. **Suite run.** `bash product/tools/run-suites.sh --only "check_qa808_merged_messages.ts"` gave PASS 13/13 in 16 s, exit 0. Log: `/tmp/claude-0/-home-user-xpatready/c00cda1a-243e-545e-8802-7c0d0625272e/scratchpad/qa808-r2-rerun.log`.

## Findings
1. **Nit.** `prototype/studio/tests/check_qa808_merged_messages.ts:31`. Bug class: guard too wide. The name check still accepts `xr_studio_demo`, the shared demo database, when it is paired with a port other than 4400. The round-1 code allowed the same thing through `NAME=demo`, so this is not a regression. Fix if wanted: also refuse `DBNAME === "xr_studio_demo"`.

No earlier Important was open: round 1 was an Approve. The diff raises none.

Journey score: unchanged from round 1 (`journey-test-reviewer-2026-12-01.md`). This diff touches only a test's argument handling and has no user-facing path.

**Verdict: Approve.** No open Important.

Reviewer: Approve 5ff376c24cc4309c66c82540aea7ffe0a8696d5a
