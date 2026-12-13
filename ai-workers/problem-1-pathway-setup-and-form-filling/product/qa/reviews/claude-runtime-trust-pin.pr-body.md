Title: runtime: IR8-PIN-CHECK — the Trust page's pinned qa statuses are checked against qa's list (CR-833, CR-834; TRUST-N1)

Tooling and one test's pinned values. No app code, schema, contract or shared file. US$0, live AI off. **Founder merge:** it touches `product/tools/check-docs.sh`, a guard script that Claude Approvals never approves (`.claude/approvals.yml`), as the row's touch list names.

## Explainer
What changed: a new records-side tool, `product/tools/trust-pin-check.py`, reads the statuses `tests/check_ir8_trust_claims.ts` pins in `PINNED` and the Status column of `qa/CAPABILITIES.md`. It names each pinned row whose status differs from qa's, or that is not in qa's list. `check-docs.sh` runs it and prints a WARN line on a mismatch.
Why: IR-8 BR-1 says the Trust page never says more than qa says. The test pins qa's statuses on purpose (so a qa verdict stays a records-only change), but nothing noticed when qa moved a pinned row. The tool caught exactly that on main: R1.1 and R1.3 are Works in qa's list (10 and 11 Dec) but still pinned Partial. This PR updates those two pins.
What could break: nothing in the app. `check-docs.sh` stays exit 0 on a mismatch (a WARN only); it fails only when the tool itself is broken (exit 2, for example PINNED is gone).

## What and why
* `trust-pin-check.py` (standard library): exit 0 when every pinned row agrees, 1 with one `TRUST PIN:` line per mismatch or missing row, 2 when a file or PINNED cannot be read. `--test`, `--caps` or `TRUST_PIN_TEST` / `TRUST_PIN_CAPS` point it at scratch copies.
* `check-docs.sh`: one block before its summary. A mismatch prints `WARN  trust pin: …` and keeps the exit. A crash goes to the failure list, like the start-read and glossary blocks.
* `check_ir8_trust_claims.ts`: `PINNED` R1.1 and R1.3 changed from Partial to Works (qa's list on main), and the comment names the tool. The claims file is unchanged. Its two BR-1 refusal cases (a planted Proven on R1.3, a Proven card's sentence on R1.3) used to pass by default once R1.3 was Works. They now run on a copy of the pins with R1.3 held at Partial, so they stay real tests whatever qa says later (review r1, I1).

## Plan
1. Tool, then its fail-first run on main (exit 1, naming R1.1 and R1.3). 2. Update the two pins. 3. Test file with a mutation, a missing row, a broken PINNED, and check-docs's WARN. 4. The check-docs block.

## Done when; stop after 3 tries
On main the tool exits 0. A scratch copy of `qa/CAPABILITIES.md` with R1.4 changed to Partial makes it exit 1 naming R1.4 (mutation, in the tool's test). A pinned row missing from qa's list also exits 1. check-docs prints the WARN line in that case and stays 0 on main. Proof: `python3 -I product/tools/test_trust_pin_check.py`.

## Checks and results
* Fail-first: `trust-pin-check.py` on main's files before the pin update: **exit 1**, `TRUST PIN: R1.1 is pinned Partial … qa says Works` and the same for R1.3.
* After: `trust-pin-check.py` **exit 0** ("15 pinned rows agree"). `test_trust_pin_check.py`: **7 tests OK** (main agrees; R1.4 → Partial names R1.4 only; R1.88 removed → "not a row"; no PINNED → exit 2; check-docs WARN with the same exit as without the mismatch; check-docs fails on a broken check; a row wider than its header is not read).
* `check-docs.sh`: **exit 0**, "docs OK", no trust pin line.
* `check_ir8_trust_claims.ts`: **10 passed, 0 failed**.
* Mutation of the IR-8 suite (review r1): with both "Proven on a non-Works row" checks in `problems()` turned off, `check_ir8_trust_claims.ts` is **8 passed, 2 failed** (it passed 10/10 before the fix). Restored: 10/0.
* `run-suites.sh --changed origin/main..HEAD` at 27e56b4dc6: **exit 0**. `graph.mjs --check`: **exit 0**. `count-any.mjs --against origin/main`: **exit 0** (413 = 413).

Mutation: CAPABILITIES.md R1.4 Works -> Partial in a scratch copy -> trust-pin-check.py exits 1 naming R1.4, and check-docs.sh prints "WARN  trust pin: R1.4" (test_trust_pin_check.py)
Duplicate check: searched BACKLOG.md (IR8-PIN-CHECK and TRUST-N1 are one row, shaped once), history/BACKLOG-done-*.md, open and closed PRs ("IR8-PIN-CHECK", "TRUST-N1"), remote branches (pin, trust), `git grep PINNED origin/main` (only the test and records), qa/BUGS.md; none
Docs read: none (no new library API)

On the demo: nothing changes on :4400 (tooling and a test's pins).
Cost: US$0. Context share: small.

## Review
* Round 1 on 76930636be (`qa/reviews/trust-pin-review-r1.md`): Changes. I1 (the R1.3 pin switched off two BR-1 refusal tests): fixed in 27e56b4dc6. N2 (C rows read the wrong cell: the header is one cell short): fixed in 27e56b4dc6, rows whose width differs from their header are skipped, with a test. N3 (check-docs crash path untested): fixed in 27e56b4dc6, with a test. Pre-existing P4 (qa's C table header is one cell short, `qa/CAPABILITIES.md:7`): left for qa.

## Questions
1. **The Trust page's own claim for R1.1 and R1.3 (recommendation: a follow-up row for the claims owner).** qa moved both rows to Works, and this PR updates only the pins. Whether the walls card, or any other line, should now read Proven is a claims change (`web/src/modules/platform/trust/claims.ts`) with its own review, so it is left out of this row.
2. **The tool's test in CI (recommendation: one line in ci.yml's tools list, in a founder pipeline PR).** The row names the test file but not a CI line. `check-docs.sh` runs the tool on every ci run, but `test_trust_pin_check.py` runs only by hand until `.github/workflows/ci.yml` lists it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
