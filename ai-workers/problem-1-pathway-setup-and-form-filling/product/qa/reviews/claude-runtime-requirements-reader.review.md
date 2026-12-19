# Review: PS-1R REQUIREMENTS-READER (PR #7900)

I reviewed this independently and did not build it. Head reviewed: db37f905e772bfc5ae3c9da4d48a1d6373ee7387 (branch claude/runtime-requirements-reader), with the whole `git diff origin/main...HEAD` checked against brief `night/briefs/2026-12-19-21.md` (at bc71a8e449) and decision P-1122. Paths below are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/product/` unless they start with `AGENTS.md`.

## Done when: what I checked

| Item | Result |
|---|---|
| Tests cover each of the four lookups | Yes: `Lookup.test_1` … `test_4` in `tools/test_trace_requirements.py`. The 22 restored tests are unchanged apart from the `Base`/`Fixture` split and the `folder=` switch. |
| Scratch checkout with both copies gone and `XR_REQUIREMENTS` unset: `--check`, `--render`, `--gaps`, `--cite`, `task-spec.py PF-116` | All run. Exit codes: check 1 (the same as main), render 0, gaps 0, cite 0, task-spec 0. |
| `--render` the same as origin/main's tracer run with the copy | The written MVP-CHECKLIST.md is byte for byte the same (`cmp` exit 0). `--check`, `--gaps` and `--cite` are byte for byte the same too. |
| `XR_REQUIREMENTS` set to a folder: `--brief` gives the same text as today | Yes: `cmp` against main's `--brief PF-116` with the copy, exit 0. `task-spec.py PF-116` exit 0. |
| A check proves the index holds no text | `CommittedIndex.test_strict_lines_only` matches the head line, the column line and then `INDEX_ROW` (id, module, 8 hex characters). `read_index` also refuses any other line at run time. Every one of the 2392 lines below the head has 3 columns. Regenerating the index from the 2026-12-08 copy gives the committed file byte for byte. |
| `check-docs.sh` passes on the scratch checkout | Yes, exit 0. It also exits 0 with the copies present. |
| No `domain/requirements-*` deleted, no `.claude/` or settings change | Confirmed: the name-status grep finds nothing. |
| `--brief` with no text leaks nothing | Each id prints `## <id> @<hash>` and the private-copy line, with no file name, line or text. |

## Findings

### Important

1. **`tools/trace-requirements.py:157-164` and `:624-626`: `XR_REQUIREMENTS` (or `--requirements`) naming a missing folder is used silently.** `find_requirements` returns any path it is given without checking that it is a folder. `load_snapshot` then finds no files and returns an empty set of requirements. The results:
   - `XR_REQUIREMENTS=/nonexistent ... --index` prints `wrote ... (0 ids from nonexistent ...)` and **exits 0**. By default it overwrites the committed `requirements-index.tsv` with just `# nonexistent` and the column line. That head fails `INDEX_HEAD`, so once committed, every tool run without a copy (cloud lanes, after Sunday's deletion) stops with "not a requirements index". CI does not run `test_trace_requirements.py`, so nothing gates this.
   - `--cite`, `--brief`, `--gaps` and `--check` report every id as "not defined in nonexistent" instead of saying the folder is missing. `--brief` still exits 0, so `task-spec.py` writes a spec full of warnings.

   A misspelled environment variable is the likeliest mistake with the new lookup. Suggested fix, about 5 lines: when `given` or `env` is set but not a folder, stop with exit 2 and a message naming the folder, without falling through. Also have `cmd_index` refuse when it finds 0 ids or when the copy's name does not match `requirements-YYYY-MM-DD`. Add one test for each. (`--requirements` pointing at a missing folder behaves the same way on main, so that half is pre-existing. The new `--index` writer and the new `XR_REQUIREMENTS` input turn it into a way to overwrite a committed file.)

### Nit

2. **The index check is not in CI.** The strictness proof is a unit test that only a person runs, though `read_index` refusing bad lines does protect every run. A later job could run `tools/test_trace_requirements.py` in CI, but that is a pipeline file, so it is the founder's decision.
3. **`tools/sync-requirements.sh:18-22`: the guard refuses this checkout only.** I tested it with no target, a missing target, the root, the root with a trailing slash, `//`, a relative path inside, `domain/` with a trailing slash, and a symlink from outside into `domain/`, with and without a slash. All exit 2, before anything is removed or written. It does accept another clone or worktree of the same public repository; for example, `/home/user/xpatready` passed from this worktree passes the guard. Comparing `git -C "$TARGET" rev-parse --show-toplevel` and its origin URL with this repository's would close that gap. No test covers the guard; the PR body records only manual runs. `:24` and `:26-27` add a stray double blank line.
4. **`tools/test_trace_requirements.py:395`:** the `--refresh` half of `test_refresh_and_index_need_a_folder` only proves that argparse rejects one argument. That is fine (`--refresh` takes two folders by design), but the name claims more than the test checks.
5. **`tools/check-docs.sh:212`:** the exemption skips any missing `domain/requirements-<digit>…/…` reference, typos included. It runs only after the existence check, so links into a copy that is present are still checked. This is acceptable for records that name moved files.
6. **`AGENTS.md:5` (rule 3):** says the copy lives in the private repository, "never here (P-1122)", while two copies stay here until the deletion PR. This is consistent with P-1122 (1)-(3) once Sunday's PR lands, so no change is needed. The index's head line holds the copy's folder name (a date). The PR body discloses this, and it is not requirement text.

### Pre-existing

7. The committed `MVP-CHECKLIST.md` at this head (and on main) lacks the rendered block: `--render` adds 118 lines with both main's tracer and this one. This PR does not cause it.
8. `--requirements <missing folder>` reports every id as "not defined" on main as well (see 1).

`source-check.py` is unchanged (brief item 6). I did not re-run the PR's own proof of it.

## Commands run (exit codes)

The scratch worktree was `git worktree add --detach <scratch>/wt HEAD` (0), with both `domain/requirements-*` folders removed and `XR_REQUIREMENTS` unset. A second worktree, `<scratch>/wt2` at db37f905e7 (0), kept the copies. "main's tracer" means `git show origin/main:.../tools/trace-requirements.py`.

- scratch: `python3 -I tools/test_trace_requirements.py` → 0 (32 tests, 2 skipped)
- scratch: `--render` → 0; `--check <main BACKLOG.md>` → 1; `--gaps` → 0; `--cite AG-6-4 AG-2-84 SA-2-1` → 0 (`AG-6-4@374fb7a9, AG-2-84@ce158491, SA-2-1@011d988a`); `--brief PF-116` → 0 (5 ids, each with the private-copy line); `task-spec.py PF-116 --out …` → 0; `--index` → 2 ("needs a requirements copy"); `bash tools/check-docs.sh` → 0
- main's tracer with the copy: `--render --checklist <copy of the same checklist>` → 0, `cmp` with the scratch output → 0; `--check` → 1, `cmp` → 0; `--gaps` → 0, `cmp` → 0; `--cite` → 0, `cmp` → 0; `--brief PF-116` → 0
- scratch, `XR_REQUIREMENTS=<2026-12-08 copy>`: `--brief PF-116` → 0, `cmp` with main's → 0; `task-spec.py PF-116` → 0
- scratch, `XR_REQUIREMENTS=/nonexistent`: `--cite AG-6-4` → 1 ("not defined in nonexistent"); `--brief PF-116` → 0 with warnings; `--index --index-file <tmp>` → **0, wrote `# nonexistent` and the column line only**; `XR_REQUIREMENTS=` (empty) `--cite` → 0 (falls through to the index); `XR_REQUIREMENTS=<a file>` `--cite` → 1
- scratch: `--cite AG-6-4 --requirements /nope` → 1 (the same on main)
- wt2 (with the copy): `--index --index-file <tmp>` → 0, `cmp` with the committed index → 0; the same with `--requirements ../domain/requirements-2026-12-08/` (trailing slash) → 0, `cmp` → 0; `python3 -I tools/test_trace_requirements.py` → 0; `bash tools/check-docs.sh` → 0
- wt2: `sync-requirements.sh` with "" → 2; root → 2; root with `/` → 2; `domain/` → 2; symlink into `domain` → 2; the same with `/` → 2; `root//ai-workers` → 2; relative `../ai-workers` → 2; missing folder → 2; outside folder (with and without `/`) → 1 (passes the guard, stops at the missing name list); another checkout of this repository → 1 (passes the guard: Nit 3)
- `git diff --name-status origin/main...db37f905e7 | grep -E 'domain/requirements|\.claude/|settings'` → 1 (nothing found)
- `git grep -n domain/requirements` in `.claude/skills`, `.claude/agents`, CLAUDE.md, WAY-OF-WORKING.md and RULES.md → nothing found
- `git worktree remove --force` for both worktrees, after this file was copied out

Verdict: Changes db37f905e772bfc5ae3c9da4d48a1d6373ee7387

## Round 2 (same reviewer, the fix only, 19 Dec 2026)

Verdict: Approve (the fix to the six files, now carried as `claude-runtime-requirements-reader.patch` on the Lead's ruling of 19 Dec).

* Important (a missing folder used silently): fixed. `find_requirements` stops with exit 2 and "… which is not a folder" for a missing folder or a file given by `--requirements` or `XR_REQUIREMENTS`; an empty `XR_REQUIREMENTS` still falls through to the index. `--index` refuses, index unchanged, a folder not named `requirements-YYYY-MM-DD` or one with no ids. New tests cover the three refusals.
* Nit (the `--refresh` test): fixed; it checks argparse's exit 2 and that `--refresh OLD NEW` runs with exit 0. Stray blank line in `sync-requirements.sh`: gone.
* Commands: `test_trace_requirements.py` exit 0 with copies (OK) and without (OK, 2 skipped); `XR_REQUIREMENTS=/nonexistent --index` exit 2, index unchanged (md5 same); `XR_REQUIREMENTS=<a file> --cite` exit 2; no copy `--cite AG-6-4 AG-2-84 SA-2-1` exit 0, same hashes; `--render` byte for byte as main's tracer with the copy; `--index` from the 2026-12-08 copy with a trailing slash identical to the committed index.
* Nits left open (not blocking): with a bad `XR_REQUIREMENTS`, `task-spec.py` says why but exits 1, which its docstring keeps for "no Done when or no Source"; the `--refresh` OLD folder is not checked to be a folder; the index test is not in CI (a pipeline change, the founder's call); `sync-requirements.sh` passes another clone of this repository and its guard has no automated test; the `check-docs.sh` exemption is wide.
