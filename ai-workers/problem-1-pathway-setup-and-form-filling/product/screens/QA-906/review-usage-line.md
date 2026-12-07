# QA-906: review of the usage-line fix (diff only, REVIEW.md §6)

PR #5563, branch `claude/kind-ritchie-godve9`. This reviews a push made after the fresh reviewer approved 0e33a3aca6 (`fresh-review.md`).

**SHA note:** the brief names head `2bd64d1b1f4da14db1093eaf47658ab4deee3bb7`. That object does not exist in this clone or on origin after `git fetch`. The branch head, local and on origin, is **693ef0eadd** ("QA-906: check_qa906_input_browser's usage line in run-suites.sh's form (ci part 7)"), the only commit after 7a2c39996a. This review covers 693ef0eadd.

**Summary: 0 Important, 0 Nit, 0 Pre-existing**

## Scope checked
- `git diff 0e33a3aca6..7a2c39996a` changes records only: `product/qa/reviews/claude-kind-ritchie-godve9.pr-comments.md` and `product/screens/QA-906/fresh-review.md`. It touches no code.
- `git diff 7a2c39996a..693ef0eadd` changes one file, `prototype/studio/tests/check_qa906_input_browser.ts` (+3 −2).

## The diff
- Line 12 is the new usage line: `zsh studio/tools/isolated.sh qa906i 4475 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa906_input_browser.ts 4475 xr_studio_qa906i`. It matches the regex in `product/tools/run-suites.sh:401`. The name is `qa906i`, the port is `4475` and the environment is ` PLATFORM_IDENTITY=local`. The tool is `tsx` and the arguments are ` 4475 xr_studio_qa906i`. With a prefix, `run-suites.sh:406` renames both the port and `xr_studio_qa906i`. The old line failed for two reasons: it put `--ttl 30` after `start`, and it put `--tsconfig` between `tsx` and the path. The runner adds `--tsconfig` itself (`TSX`, `run-suites.sh:155`). The `trap … stop` was dropped, and the runner stops the copy (`run-suites.sh:410`). The form is the same as `check_fo15s_assessment_browser.ts:16`.
- Line 26 now reads `PORT = argv[2]` and `DBNAME = argv[3] ?? "xr_studio_qa906i"`. `NAME` was removed, and nothing else in the file used it (grep). `DBNAME` reaches `client()`, the `psql` helper and Prisma (lines 29, 32, 33), so the renamed database reaches every caller. The `:4400` refusal still applies to `PORT` (line 27).

## Run
`bash product/tools/run-suites.sh --only "check_qa906_input_browser.ts"` ran at commit 693ef0eadd. The runner used its own prefixed copy (`screens_*`, ports +11000). Result: **PASS, 28/28 passed, 33 s**. The PostgreSQL cluster at 127.0.0.1:54329 was still accepting connections afterwards, and :4400 was not used.

## Journey score
This round makes no change to the product or the UI, so there is no new journey. The reviewer's journey score from the full review still applies (`journey-test-reviewer-2026-12-07.md`, `review.md`).

**Verdict: Approve**

Reviewer: Approve 693ef0eadd (the brief named 2bd64d1b1f4da14db1093eaf47658ab4deee3bb7, which does not exist; the branch head reviewed is 693ef0eadd)
