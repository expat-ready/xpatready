Title: runtime: IR-8 trust claims — PINNED R1.1, R1.3 Works as qa says; the BR-1 refusal tests hold whatever qa says (IR8-PIN-CHECK part, CR-833)

Test only: `studio/tests/check_ir8_trust_claims.ts`, plus review records. No app code, schema, contract or shared file. US$0, live AI off.

## Explainer
What changed: the Trust page's test (`check_ir8_trust_claims.ts`) pins qa's statuses in `PINNED`. qa moved R1.1 to Works on 10 Dec and R1.3 on 11 Dec, but the pins still said Partial. This PR updates the two pins. The test's two BR-1 refusal cases (a planted Proven on a Partial row; a Proven card's sentence on a Partial row) used R1.3 as the Partial row. With R1.3 at Works, they would pass without testing anything. They now run on a copy of the pins with R1.3 held at Partial, so they stay real tests whatever qa says later.
Why: IR-8 BR-1, the Trust page never says more than qa says. IR8-PIN-CHECK (Lead 71, #5631; TRUST-N1) asks for a check that notices this drift. I built it as `product/tools/trust-pin-check.py`, with a test and a WARN in `check-docs.sh`, as the row's touch list says. The Stop check (P-314, `stop-check.sh`) then refused: `product/tools/` is the tech lead's area for every lane but the Lead's. So those three files are reverted here and proposed to the tech lead (Questions, Q1). Their full text is on this branch at 5d2b7b580d.
What could break: nothing in the app. The claims file is unchanged, and the IR-8 suite passes 10/10.

## Plan
1. Built the drift tool; its fail-first run on main exited 1, naming R1.1 and R1.3 (the drift this PR fixes). 2. Updated the two pins. 3. Review r1 found that the refusal tests had stopped testing (Important), so they now use a pins copy. 4. The Stop check refused the tools half, so it is reverted and proposed.

## Done when; stop after 3 tries
For this PR's part: `check_ir8_trust_claims.ts` passes on main's claims with PINNED equal to qa's list for every pinned row. With both "Proven on a non-Works row" checks in `problems()` switched off, it fails (2 FAILs). The tool's Done when lines (exit 0 or 1, the R1.4 mutation, the missing row, the check-docs WARN) were met at 5d2b7b580d (7 tests OK) and wait on Q1.

## Checks and results
* PINNED against qa's list: all 15 pinned rows agree (the drift tool at 5d2b7b580d: "15 pinned rows agree"; before the pin update, exit 1, naming R1.1 and R1.3).
* `check_ir8_trust_claims.ts`: **10 passed, 0 failed**. Mutation, with both Proven checks in `problems()` off: **8 passed, 2 failed**. Restored: 10/0.
* At 5d2b7b580d: `run-suites.sh --changed origin/main..HEAD` **exit 0**, `graph.mjs --check` **exit 0**, `count-any.mjs --against origin/main` **exit 0** (413 = 413). After the revert, at 51e1338a4f: `run-suites.sh --changed origin/main..HEAD` **exit 0**, `graph.mjs --check` **exit 0**; the fresh whole-head review approved 51e1338a4f (0 findings).

Mutation: check_ir8_trust_claims.ts problems() with both "Proven on a non-Works row" checks set to false -> the two BR-1 refusal tests FAIL (8 passed, 2 failed)
Duplicate check: searched BACKLOG.md (IR8-PIN-CHECK and TRUST-N1 are one row), history/BACKLOG-done-*.md, open and closed PRs ("IR8-PIN-CHECK", "TRUST-N1"), remote branches (pin, trust), `git grep PINNED origin/main`, qa/BUGS.md; none
Docs read: none (no new library API)

On the demo: nothing changes on :4400 (a test's pins).
Cost: US$0. Context share: small.

## Review
* Round 1 on 76930636be (`qa/reviews/trust-pin-review-r1.md`): Changes.
  * I1, the R1.3 pin turned off two BR-1 refusal tests: fixed in 27e56b4dc6.
  * N2 and N3 were in the tool, which this branch now reverts.
  * P4 (qa's C table header is one cell short, `qa/CAPABILITIES.md:7`) is left for qa.
* Round 2 on c21e985333 (`qa/reviews/trust-pin-review-r2.md`): Approve, no findings. A confirm-only review then approved de16534aa8.
* The revert after the Stop check needs a new review on the new head.

## Questions
1. **IR8-PIN-CHECK's tool belongs in the Lead's `product/tools/` (P-314).** Recommendation: the tech lead takes `trust-pin-check.py`, `test_trust_pin_check.py` and the `check-docs.sh` block from 5d2b7b580d as they are. They were reviewed twice, with 7 tests OK. The row should also be re-labelled from "runtime lane" to the Lead's tooling, since a lane cannot edit those paths. `check-docs.sh` is also a guard script, so the founder merges it.
2. **The Trust page's walls card now that R1.3 is Works.** Recommendation: a follow-up row for the claims owner, deciding whether it reads Proven (`web/src/modules/platform/trust/claims.ts`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
