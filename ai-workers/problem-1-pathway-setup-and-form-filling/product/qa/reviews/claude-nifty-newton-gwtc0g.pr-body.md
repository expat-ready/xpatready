Title: qa: capability R1.107 — reopened as Partial: the five provincial streams are not on the demo (QA-908)

**qa capability R1.107, lane Q-107 (Founder desk 3 for Lead 51, 7 Dec ~16:0x IST).** Records only: no app code.

## Explainer
What changed: `qa/CAPABILITIES.md` R1.107 Works → Partial; `qa/clauses.tsv` clause 1 confirmed → not; `qa/BUGS.md` new QA-908 (Gap, Major, runtime); report `qa/reports/2026-12-07-capability-R1.107-demo.md`.
Why: P-782 (1). The founder's 7 Dec human sample (Founder desk 3, journey-test on :4400, 11:49 IST) said not aligned: on the demo, Assess offers only "Visitor visa · release 2". The five provincial streams load only through `tests/runtime/setup_provincial_streams.ts` on isolated copies (it refuses :4400); neither the checkpoint nor `start.sh` loads them. The logic stays proven (qa walk by screens 32/32, j_107 23/23 on walks 47685170207).
What could break: nothing in the app. The board counts R1.107 as Partial until the demo-data step (runtime, a separate PR) merges and qa re-walks.

## Next
1. Runtime lane: a demo-data step loading the same five streams into the demo, idempotent (separate PR).
2. After it merges: qa re-walks on the demo (read-only) and on main's walks, twice, and sets Works back with the run links.

## Checks
* `python3 product/tools/clauses.py check`: 301 clauses, 110 R1 rows, 0 problems.

Live AI off, US$0.
