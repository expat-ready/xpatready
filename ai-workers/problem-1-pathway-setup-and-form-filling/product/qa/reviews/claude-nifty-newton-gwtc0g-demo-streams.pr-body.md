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

## Checks (on 4d48ad218, base 9441afefe; fresh isolated copies, live AI off, US$0)
* `check_qa908_demo_streams.ts --setup`: run 1 on :4472, 10/10, exit 0. Run 2 on :4474, 10/10, exit 0. Assess lists "Alberta: Opportunity Stream (AAIP) · release 1 Assessment only" and the other four the same way. The page made no write after sign-in.
* The tool run twice after Reset to the six (:4471): 6 → 11 combinations, 5 released (6 s). The second run left 11 combinations and 5 released (0 s).
* `start.sh` on this cloud container's own empty :4400 (not the founder's demo): exit 0, with the five 404 lines printed (the failure path). The success path on :4400 was not run here: resetting even the cloud :4400 is refused (never touch :4400). The tool's success path is proven on the copies above.
* eslint clean on both files; `tsc -p api/tsconfig.check.json` reports no error in them. count-any 413 at base 413. `graph.mjs --check` exit 0.

## After merge
demo-update.yml restarts :4400 with start.sh, and the streams load. qa then runs the check read-only on :4400 (the Lead or the desk on the Mac: `tsx --tsconfig api/tsconfig.json tests/qa/check_qa908_demo_streams.ts 4400 xr_studio_demo`), re-walks R1.107 on main's walks, and sets Works back.

On the demo: Assess on a lead offers the five provincial streams, each "Assessment only", beside the Visitor visa.
Cost: US$0.
