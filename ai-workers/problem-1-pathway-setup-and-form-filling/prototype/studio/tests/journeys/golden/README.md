# Golden-journey walk kit (GJW-1, R1.80)

A golden journey (GJ1-GJ15, scorecard `product/qa/golden-journeys-2026-12-11.md`) is proved by several walks and checks
in a fixed order. `gj-packs.json` keeps that order, one pack per journey; a pack is added the day its journey passes
(P-999 (2)). Ids and our own words only (P-1000).

## Replay a journey on your copy

From `prototype/` after `bash product/tools/cloud-setup.sh` (cloud) or on the Mac:

```bash
node studio/tests/journeys/golden/run-gj.mjs GJ4
```

* Starts ONE isolated copy for the journey (`gj4` on :4904, GJ<n> on 4900 + n, never :4400) with live AI off and every walk's own settings, then resets it
  with `tools/demo-golden.sh 4904` (the finished story, residue swept, checked).
* Runs each step in order on that copy: a walk (`tests/journeys/j_<n>.ts`) against the copy, a check
  (`tests/check_*.ts`) on its own scratch database, or a pack (`acceptance/<id>.test.ts`, GJW-2) against the copy, given
  its port and database (`xr_studio_gj<n>`) as its run line documents. Each step is recorded as `walk.mjs` records a walk
  (`record.ts`). A pack that needs the configured checkpoint loads it on the copy itself (`ensureCheckpoint`), so put
  such a pack first.
* A walk marked `"own"` in the pack runs instead through `walk.mjs` on its own header copy (fresh database, only its
  header's settings), because its data cannot follow the shared copy's earlier steps; the pack says why. Its line says
  `[own copy]`. Checks run with the caller's environment, as ci runs them. Ctrl-C still stops the copy.
* Prints one line a step, `PASS|FAIL  GJ4 3/10 j_106 (11 PASS 0 FAIL 0 HELD, exit 0, …)`, then a total line.
  Exit 0 only when the reset and every step pass; 1 a step failed; 2 usage or a bad pack; 3 the copy or reset failed.
* Stops the copy at the end, whatever happened (it also stops itself after the pack's ttl, 240 min).

Other modes: `--list` (each pack and its steps), `--nightly-ids` (the walks of passing packs, for walks.yml).

## Watch a recording

Everything lands in `studio/var/gj/<GJ>/` (git-ignored): `gj.json` (the verdict, per step), `gj.log`, `reset.log`, and
one folder a step (`03-j_106/`) holding `step.log`, `video/*.webm` (open in any browser), `trace-1.zip`
(`npx playwright show-trace trace-1.zip` from `prototype/studio`, or drop it on trace.playwright.dev), `steps/` (a
screenshot per step) and `requests.jsonl`. A check step has a recorded step board instead of screens.

## Nightly

A cloud scheduled task ("GJW-1 nightly golden-journey walks", daily 02:00 IST, a fresh session each time; it lives in
the account, so its steps are kept here) dispatches, every night on main,

```bash
gh workflow run walks.yml --ref main -f journeys="$(node studio/tests/journeys/golden/run-gj.mjs --nightly-ids)"
```

Its steps: (1) read gj-packs.json on main with `gh api …/contents/…?ref=main`; (2) the ids as `--nightly-ids` prints them
(stop if empty, over 20, or not `j_<n>`); (3) `GH_REPO=expat-ready/xpatready gh workflow run walks.yml --ref main -f
journeys="<ids>"` (a refusal is reported, never worked around); (4) the newest walks.yml dispatch run after it; (5) one
comment with the run link on the GJW-1 PR; nothing else is changed. To re-create it, give a scheduled task those steps.

walks.yml walks each id on its own copy (one job a journey), so the nightly proves each walk still passes on main; the
ordered replay on one copy is `run-gj.mjs`. Checks and packs are not walks: ci, gate B and the nightly full set run them. No workflow
file is changed (a cron in walks.yml would be a pipeline file the founder merges).

## Add a pack

When a journey passes, add `"GJ<n>": { "title", "passing": true, "passedOn": "<sha>", "scorecard", "steps": [...] }`
(each step one of `{ "walk": "j_<n>" }`, `{ "check": "check_<name>" }` or `{ "pack": "C<n.n>[-part]" }`, with `"what"`),
then `tsx studio/tests/check_gj_packs.ts` (every file exists, one shared copy can serve every walk's settings, the
nightly list stays at 20 walks or fewer) and `node studio/tests/journeys/golden/run-gj.mjs GJ<n>`.
