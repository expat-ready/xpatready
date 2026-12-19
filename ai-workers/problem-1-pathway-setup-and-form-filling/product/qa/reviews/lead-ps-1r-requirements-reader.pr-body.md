Title: records: PS-1R REQUIREMENTS-READER — the requirements tools keep working when the requirement copies leave this public repository

**What and why.** The founder wants no requirement text in this public repository (P-1122, P-1022). Today `trace-requirements.py` stops when no copy is here, and `task-spec.py` calls it for every lane. This change lets both work without one, so the copies can be deleted on Sunday 20 December after 22:00 IST.

**For the founder: only you mark this ready and merge it**, by Sunday 20 December 18:00 IST. It changes AGENTS.md and the Lead's tools. Merging deletes nothing; the deletion is a separate PR.

**Where it comes from.** Built in https://github.com/expat-ready/xpatready/pull/7900 by a runtime lane. The Stop hook there (P-314) keeps the Lead's files out of a lane's branch, so the lane handed the change over as a patch (sha256 cfe2d072878efce93dbe4c28307f7a3e626b5127bc92b1363d68e2c70a485006) and it is applied here unchanged. This PR replaces #7900.

**What changes**
1. `trace-requirements.py` looks for the copy in this order: `--requirements`, `XR_REQUIREMENTS`, the newest `domain/requirements-*`. With none, it answers from the new index.
2. New `product/requirements-index.tsv`: the copy's date, then one line per requirement with its id, module and fingerprint. No text, title or file name; any other line stops the tool.
3. `--brief` without a copy names each id and says the text is in the private copy; the Lead puts it in the brief.
4. `sync-requirements.sh` needs a target folder and refuses one inside this repository.
5. AGENTS.md rule 3 says where the copy now lives.
6. `check-docs.sh` takes a link to a file in a requirements copy as moved. `task-spec.py`: a comment only.
7. `test_trace_requirements.py` is back, with 34 tests.

**Checks, run by the Lead on this exact tree**
* `test_trace_requirements.py`: 34 OK with the copies; 34 OK (2 skipped) without them.
* `check-docs.sh`: exit 0 with and without the copies. `task-spec.py PF-116` without them: exit 0.
* The lane compared `--render`, `--check`, `--gaps` and `--cite` without a copy against main's tool with one: the same output, byte for byte.
* A fresh reviewer approved it in #7900 after one round of changes (review file included).

**Known and left:** a bad `XR_REQUIREMENTS` makes `task-spec.py` exit 1, not 2; the tests are not yet run in CI (a pipeline change); public history keeps the old copies until the repository is private.

Duplicate check: origin/main f1eb0db6e8 (19 Dec); https://github.com/expat-ready/xpatready/pull/7900 is the source and is replaced by this PR.

Docs read: none (Python standard library only).

Card unchanged: no module card covers `product/tools/` or AGENTS.md; no app code changes.

Source: P-1122, P-1022, P-1000 (2) (superseded), P-595, P-604. Live AI off, US$0.

Explainer: the requirement texts are leaving this public repository. The tools that check our work against them now use a list of ids and fingerprints when the texts are not here, and give the same answers as before.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
