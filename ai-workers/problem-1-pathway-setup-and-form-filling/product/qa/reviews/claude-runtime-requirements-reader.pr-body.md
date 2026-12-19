Title: runtime: PS-1R REQUIREMENTS-READER — the requirements tracer and task-spec keep working when the requirement copies leave this public repository (committed index of ids and hashes, no text)

**What and why.** Brief `product/night/briefs/2026-12-19-21.md` (Lead 21), decision P-1122 (supersedes P-1000 (2); basis P-1022). The requirement copies move to expat-ready/private. Today `trace-requirements.py` reads only the newest `domain/requirements-*` and stops with "no requirements copy" without one, and `task-spec.py` calls it for every lane's row. This makes them work with no copy here, before the deletion PR (Sun 20 Dec after 22:00 IST).

**Shape after the Lead's ruling (19 Dec, on this PR).** The six files below are the Lead's (P-314), so this branch no longer changes them. The whole change to them is `product/qa/reviews/claude-runtime-requirements-reader.patch`: one patch against origin/main; `git apply --check` exit 0 on a clean f1eb0db6e8. The Lead puts it on a lead branch as a draft PR, which only the founder marks ready and merges. This PR keeps `product/requirements-index.tsv` and the records. The items below describe what the patch does.

**What changes.**
1. **Where the copy is found** (`tools/trace-requirements.py`, `find_requirements`), in this order: `--requirements DIR`; the folder named by `XR_REQUIREMENTS`; the newest `domain/requirements-*` folder; else no text.
2. **New committed `product/requirements-index.tsv`**, written by the new `--index` option from the copy: a head line `# requirements-YYYY-MM-DD` (the copy's folder name, which `--render` and `--gaps` print today), the column line `id	module	hash`, then one row per id. **No requirement text, title or file name.** Reading it, any other line stops the tool ("not an index row").
3. **With no text**, `--cite`, `--check`, `--gaps` and `--render` answer from the index, with the same output as with the copy. `--brief` prints the row's other sources as today and, for each team id, `## <id> @<hash>` and "text is in the private copy; the Lead puts it in your brief". It exits 0, so `task-spec.py` still works. `--index` needs a folder and says so (exit 2); `--refresh` takes its two folders as before.
4. **`tools/sync-requirements.sh TARGET [snapshot]`** takes a target folder and refuses one inside this repository (exit 2, before anything else). It then says to run `--refresh` and `--index`.
5. **AGENTS.md rule 3:** the copy lives in the private repository; cloud lanes get the text they need in their brief; the index here holds ids and hashes only (P-1122).
6. **`tools/test_trace_requirements.py`** is back (removed with the custom gate on 3 Dec, `1c18d1a69f`; its 22 tests pass unchanged), plus 10 new: each of the four lookups, the index's strict lines, outputs equal without text, `--brief` without text, `--index` with no folder, a text line in the index refused, the committed index strict and equal to the newest copy when one is here.
7. `task-spec.py`: its header says how the copy is found; no code change (the child process inherits `XR_REQUIREMENTS`).

**Not in this PR:** deleting any `domain/requirements-*` folder (the next, pure deletion PR).

**Also changed (not in the brief's Touches, needed for its Done when):** `tools/check-docs.sh`. With both copies gone it reported `MISSING LINK … BACKLOG.md: domain/requirements-2026-11-02/01-techno-functional/03-Doc-1-Platform-Foundation.md` (rows PF-8cf, PF-8s, PF-4pa cite a file in a copy). It now takes a path under `domain/requirements-<date>/` as moved to the private repository, as it already does for moved records (PS-1b). The rows keep their words.

**The index's head line.** The brief asks for three columns only. The index also has the head line `# requirements-YYYY-MM-DD` (the copy's folder name; `--render` and `--gaps` print it, so without it `--render` would change) and the column line. Both are matched exactly, and the tests refuse any other line.

**Checks and results** (this cloud copy, 19 Dec; run with the patch applied, before the six files were restored; round 2's fix adds exit 2 for a path that is not a folder and two tests, 34 in all). The scratch checkout is a worktree at this branch's head with both `domain/requirements-*` folders removed and `XR_REQUIREMENTS` unset. "main's tracer" means origin/main's `trace-requirements.py` run in this checkout with the copy present (today's result).
* `python3 -I tools/test_trace_requirements.py`: 34 tests OK, exit 0 (2 skipped on the scratch checkout: the two that need a copy). With the copy present, 34 OK, none skipped. The patch applied to a clean origin/main plus the index: 34 OK, exit 0.
* Scratch checkout, no copy:
  * `trace-requirements.py --render`: exit 0. The written MVP-CHECKLIST.md is byte for byte the one main's tracer writes with the copy.
  * `--check <main's BACKLOG.md>`: exit 1, the same output byte for byte as main's tracer with the copy (rows already on main: BK-14 … PF-3; not this PR's).
  * `--gaps`: exit 0, the same output as main's.
  * `--cite AG-6-4 AG-2-84 SA-2-1`: exit 0, `AG-6-4@374fb7a9, AG-2-84@ce158491, SA-2-1@011d988a`, the same as main's.
  * `--brief PF-116`: exit 0, five team ids, each with "text is in the private copy; the Lead puts it in your brief".
  * `task-spec.py PF-116`: exit 0.
  * `XR_REQUIREMENTS=<the 2026-12-08 copy> trace-requirements.py --brief PF-116`: exit 0, the same text byte for byte as main's `--brief` with the copy. `task-spec.py PF-116` the same way: exit 0.
  * `check-docs.sh`: exit 0 (exit 1 before the change above).
  * `source-check.py --brief` on a brief stating "IMM 5257" with `Source: AG-6-4@374fb7a9`: exit 0 with no copy here. The same brief with no Source line: exit 1. `source-check.py` is unchanged (brief item 6).
* Real checkout, copy present: `--render`, `--check`, `--gaps`, `--cite` and `--brief` give the same output as main's tracer; `check-docs.sh` exit 0.
* `sync-requirements.sh` with no target: exit 2; with `../domain` (inside the repository): exit 2, "refusing … it is inside this public repository"; with a folder outside: it passes the guard and stops at the missing name list, exit 1 (the list is on the Mac only).

Duplicate check: origin/main f1eb0db6e8 (19 Dec). Open PRs naming trace-requirements: only https://github.com/expat-ready/xpatready/pull/7669 (records: a requirements copy 2026-12-18). If it merges first, the index must be rewritten from that copy (`--index`); the committed-index test says so ("stale: run tools/trace-requirements.py --index").

Docs read: none (Python standard library only).

Card unchanged: no module card covers `product/tools/` or AGENTS.md; no app code changes.

Part of PS-1R (one row, REQUIREMENTS-READER). This PR stays a draft: it changes AGENTS.md and guarded tools, so only the founder marks it ready and merges it.

Source: P-1122, P-1022, P-1000 (2) (superseded), P-595, P-604. Live AI off, US$0.

Explainer: the requirement copies are leaving this public repository. The tool that checks backlog rows against requirements now finds the copy wherever it is, and when there is none it uses a small committed list of requirement ids and fingerprints instead, which holds no requirement text. Every check gives the same answer as before; a builder's brief now says the text comes from the Lead.
