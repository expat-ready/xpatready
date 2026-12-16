Title: runtime: QA-908 — the demo loads the five provincial streams at start, so Assess on :4400 offers them (R1.107)

**QA-908 (R1.107 clause 1, P-782 (1); lane Q-107, Founder desk 3 for Lead 51).** The founder's 7 Dec sample on the demo found Assess offering only "Visitor visa · release 2". The five provincial streams were loaded only by `tests/runtime/setup_provincial_streams.ts` on isolated copies. This adds the demo-data step. No app route, screen, schema or migration changes.

## Explainer
What changed: `studio/start.sh` (run by demo-update.yml after every merge) now runs a new tool, `studio/tools/demo-provincial-streams.ts`, after the API is up. The tool loads the same five files (`samples/provincial-streams/*.json`) through the same `loadStream`: the same product endpoints and the same people (author, content reviewer, a different approver). A stream already released is skipped, so a restart with the data kept adds nothing. After Demo › Reset to the six, the next start loads the streams again.
Why: P-782 (1). A capability a person cannot reach on the demo is not Works.
What could break: (1) start.sh takes about 6 s longer the first time and under 1 s after that. (2) The step runs only on the demo database: no `DATABASE_URL` and port 4400. Isolated copies have their own `DATABASE_URL` (isolated.sh), so it never runs on them. (3) A refusal is printed (the last 8 lines) and the demo still starts. On an emptied demo (Reset, with no six) it prints five "That parent does not exist" lines. (4) It runs only on a local configuration (the simulated-person door is local only).

## Done when; stop after 3 tries
* The demo's Assess lists the five streams in a browser check: `tests/qa/check_qa908_demo_streams.ts <port> <db>`. It is read-only on the demo: it signs in as the Sample firm's Owner, opens a lead, presses Assess and reads the list. `--setup` prepares a fresh copy as the demo is, and is refused on :4400.
* The check passes twice; the fresh reviewer approves.

Mutation: tools/demo-provincial-streams.ts loads no stream (`streamFiles().slice(0, 0)`) -> check 4/10, exit 1: the five "Assess offers …" lines and "Assess offers the programs released" FAIL

## Checks (base 9441afefe; fresh isolated copies, live AI off, US$0)
* **On 577fca99d (the fast-job fix, Lead 53 on #5766 comment 7483564340).** CI's fast job was red because start.sh reached the contract graph: tools/demo-provincial-streams.ts imported tests/runtime/setup_provincial_streams.ts, which imports engine/source-register.ts. The fix:
  * the stream loader (STREAMS_DIR, factsOf, wordsFor, loadStream) moves whole to `tools/provincial-streams-load.ts`, and the test file re-exports it;
  * statesInDigits and statesValue move whole to a leaf, `engine/states-value.ts` (no imports), which source-register.ts re-exports;
  * the tool keeps its own copy of tests/runtime/api.ts's client and imports nothing from tests/.

  Results:
  * `check-select-suites.sh`: 101 passed, 0 failed (the contract case that was red now passes).
  * `run-suites.sh --only "check_g1_source_register.ts check_as2d1_pnp_cited.ts"`, twice: 53/53 and 56/56 each run.
  * `check_qa908_demo_streams.ts --setup`: 10/10 on a fresh copy (:4476); the tool's second run loaded nothing ("all loaded (0 s)").
  * eslint clean; tsc reports no error in the changed files; count-any 413 at base 413; `graph.mjs --check` exit 0.
  * The branch merged origin/main (adcb3060c5) first.
* On 91a021509 (app head after review round 1): `check_qa908_demo_streams.ts --setup` 10/10, exit 0 (:4475). Guards: the tool on 4475 with xr_studio_demo → refused, exit 2; the check `--setup` with xr_studio_demo → refused, exit 2. `zsh -n start.sh` clean; eslint clean.
* On 4d48ad218 (round 1):
* `check_qa908_demo_streams.ts --setup`: run 1 on :4472, 10/10, exit 0. Run 2 on :4474, 10/10, exit 0. Assess lists "Alberta: Opportunity Stream (AAIP) · release 1 Assessment only" and the other four the same way. The page made no write after sign-in.
* The tool run twice after Reset to the six (:4471): 6 → 11 combinations, 5 released (6 s). The second run left 11 combinations and 5 released (0 s).
* `start.sh` on this cloud container's own empty :4400 (not the founder's demo): exit 0, with the five 404 lines printed (the failure path). The success path on :4400 was not run here: resetting even the cloud :4400 is refused (never touch :4400). The tool's success path is proven on the copies above.
* eslint clean on both files; `tsc -p api/tsconfig.check.json` reports no error in them. count-any 413 at base 413. `graph.mjs --check` exit 0.

## After merge
demo-update.yml restarts :4400 with start.sh, and the streams load. qa then runs the check read-only on :4400 (the Lead or the desk on the Mac: `tsx --tsconfig api/tsconfig.json tests/qa/check_qa908_demo_streams.ts 4400 xr_studio_demo`), re-walks R1.107 on main's walks, and sets Works back.

On the demo: Assess on a lead offers the five provincial streams, each "Assessment only", beside the Visitor visa.
## Review
* Round 1 on 4d48ad218 by a fresh reviewer: Approve, 0 Important, 5 Nits. Nits 1, 3 and 4 were fixed in 91a021509: start.sh is red again when the API does not start; the tool and the check run on one copy only; the words say the check signs in. Nits 2 and 5 are existing loadStream behaviour: see Questions.
* Round 2 on the diff 4d48ad218..91a021509: Approve, 0 Important, 1 Nit (this body named only 4d48ad218: fixed here).

## Questions
1. **Question for the tech lead (review nit 2, existing behaviour):** if the demo-update job is cancelled in the middle of a stream's first load (cancel-in-progress, two quick merges), that stream keeps failing at every later start until Demo › Reset. The cause is a DRAFT fact or a SUBMITTED combination that loadStream does not resume. start.sh still starts. Recommendation: a later runtime row for a resume path in loadStream.
2. **Question for the tech lead (review nit 5):** if a stream's label is renamed on the demo, the next start adds a stray sub-category and prints a FAIL. Recommendation: accept this for the demo (Sample data), or match by key in a later row.

Cost: US$0.
