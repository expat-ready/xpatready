Title: runtime: PS-1R REQUIREMENTS-READER — the requirements tracer and task-spec keep working when the requirement copies leave this public repository (committed index of ids and hashes, no text)

**What and why.** Brief `product/night/briefs/2026-12-19-21.md` (Lead 21), decision P-1122 (supersedes P-1000 (2); basis P-1022). The requirement copies move to expat-ready/private. Today `trace-requirements.py` reads only the newest `domain/requirements-*` and stops with "no requirements copy" without one, and `task-spec.py` calls it for every lane's row. This makes them work with no copy here, before the deletion PR (Sun 20 Dec after 22:00 IST).

**What changes.**
1. **Where the copy is found** (`tools/trace-requirements.py`, `find_requirements`), in this order: `--requirements DIR`; the folder named by `XR_REQUIREMENTS`; the newest `domain/requirements-*` folder; else no text.
2. **New committed `product/requirements-index.tsv`**, written by the new `--index` option from the copy: a head line `# requirements-YYYY-MM-DD` (the copy's folder name, which `--render` and `--gaps` print today), the column line `id	module	hash`, then one row per id. **No requirement text, title or file name.** Reading it, any other line stops the tool ("not an index row").
3. **With no text**, `--cite`, `--check`, `--gaps` and `--render` answer from the index, with the same output as with the copy. `--brief` prints the row's other sources as today and, for each team id, `## <id> @<hash>` and "text is in the private copy; the Lead puts it in your brief". It exits 0, so `task-spec.py` still works. `--index` needs a folder and says so (exit 2); `--refresh` takes its two folders as before.
4. **`tools/sync-requirements.sh TARGET [snapshot]`** takes a target folder and refuses one inside this repository (exit 2, before anything else). It then says to run `--refresh` and `--index`.
5. **AGENTS.md rule 3:** the copy lives in the private repository; cloud lanes get the text they need in their brief; the index here holds ids and hashes only (P-1122).
6. **`tools/test_trace_requirements.py`** is back (removed with the custom gate on 3 Dec, `1c18d1a69f`; its 22 tests pass unchanged), plus 10 new: each of the four lookups, the index's strict lines, outputs equal without text, `--brief` without text, `--index` with no folder, a text line in the index refused, the committed index strict and equal to the newest copy when one is here.
7. `task-spec.py`: its header says how the copy is found; no code change (the child process inherits `XR_REQUIREMENTS`).

**Not in this PR:** deleting any `domain/requirements-*` folder (the next, pure deletion PR).

**Checks and results:** filled in below as they run.

Duplicate check: origin/main f1eb0db6e8 (19 Dec). Open PRs naming trace-requirements: only https://github.com/expat-ready/xpatready/pull/7669 (records: a requirements copy 2026-12-18). If it merges first, the index must be rewritten from that copy (`--index`); the committed-index test says so ("stale: run tools/trace-requirements.py --index").

Docs read: none (Python standard library only).

Card unchanged: no module card covers `product/tools/` or AGENTS.md; no app code changes.

Part of PS-1R (one row, REQUIREMENTS-READER). This PR stays a draft: it changes AGENTS.md and guarded tools, so only the founder marks it ready and merges it.

Source: P-1122, P-1022, P-1000 (2) (superseded), P-595, P-604. Live AI off, US$0.

Explainer: the requirement copies are leaving this public repository. The tool that checks backlog rows against requirements now finds the copy wherever it is, and when there is none it uses a small committed list of requirement ids and fingerprints instead, which holds no requirement text. Every check gives the same answer as before; a builder's brief now says the text comes from the Lead.
