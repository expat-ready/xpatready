records: N-LIFT lift-readiness count (R1.80, P-249 (4))

Records only: one new report, `product/reports/n-lift-2026-12-10-ERv2-sanitized-2bcde9c-2026-10-28.md`. No code, no schema, no shared contract.

## What and why
N-LIFT (R1.80, P-249 (4)): the team's own gates, from the newest `code/` capture (ERv2-sanitized@2bcde9c, 28 Oct), run read-only against our engine folders. The count sizes the lift refactor rows.

| Gate | engine + contracts | ports (context) |
|---|---|---|
| 1. Content neutrality | **46** (43 regulator name in words, 3 fixed currency or time zone) | 13 |
| 2. Hard-coded cloud region | **0** | 0 |
| 3. Vendor-SDK import ban | **0** | 0 |
| 4. Personal-data classification | **1 Restricted field (3 sites), 0 tags, no tag column in the schema** | 0 |
| Extra: country literals | 12 | 25 |
| Extra: database client in the engine (P-249 "no database calls") | 5 files | n/a |

Each hit has its file:line in the report. Four refactor rows are proposed there, about 5 days in total, not added: LIFT-WORDS M, LIFT-RULES S, LIFT-CLASS M, LIFT-NODB S–M.

**P-504:** no ER v2 specifics are in git. The report has our numbers and file:line hits only, with the gates named by what they check. The runner and the raw JSON are in the side-session notes folder `n-lift-2026-12-10/`, for the founder's private home.

## Plan
1. Read the capture's four gates. 2. Run them unmodified from a scratch copy (red arm first: the gates' own bad samples fail and good samples pass). 3. Count per gate and folder, with file:line. 4. Write the report and size the rows.

## Checks and results
* Gates 1, 2 and 4 (+ country extra): `node --import tsx/dist/loader.mjs run-gates.ts <worktree>`: exit 0. Red arm: each gate's own bad samples fail and good samples pass.
* Gate 3: ESLint 10.15.0 core `no-restricted-imports` with the team's options: exit 0. Red arm: a sample importing banned SDKs is caught. 0 parse errors on 265 files.
* `bash product/tools/check-docs.sh`: exit 0 ("docs OK").
* Install (founder "Yes, install", 10 Dec ~09:2x IST): ts-morph 28.0.0 in the scratch folder only, integrity matches the team's pin. Nothing in the repository.

Done when: the report lists each gate with its violation count and file:line evidence, check-docs exits 0, and the PR link is sent to the current Lead. Met.
Stop after 3 tries on any failing step.
Duplicate check: searched `product/reports/`, `BACKLOG*.md` and open PRs at origin/main c9d33d85cf and 1fb7ca287c; none (also Lead 90's check, 9 Dec 23:5x IST).
Docs read: none (no new library API in the product; the scratch runner used ts-morph's and ESLint's APIs exactly as the team's gates call them).
Mutation: n/a (records only).
Explainer: n/a (records only).

On the demo: nothing changes (records only).
Cost: US$0. Context share: ~35%.

## Questions
Question for the tech lead: should the four proposed LIFT rows go into BACKLOG, and in which milestone (P-249 (4): likely M3–M4)? My recommendation: LIFT-RULES and LIFT-NODB now (small, no founder question). LIFT-WORDS next. LIFT-CLASS waits for the founder's OK on the classification levels.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
