Title: records: SHAPE-SE — BACKLOG ready rows SE-1 to SE-5, the production-like Sample estate (founder A629; design/sample-estate-2026-12.md)

**Records lane SHAPE-SE (13 Dec).** One file changed in product: `BACKLOG.md` gains one section, "Ready rows, shaped SHAPE-SE", with five rows SE-1 to SE-5 shaped from `design/sample-estate-2026-12.md` §4, in the form of the W3-7 section (item, Done when with a test, duplicate check, touch list, waits on, size, migration, decisions). Shaping only: no app code, no new decision, no immigration value (P-170: everything not already cited is labelled Sample; legal points none). Read on origin/main f573c2568.

## Rows
| Row | Size | Waits on |
|---|---|---|
| SE-1 visible Sample specimens | S | founder Q1; the `finished-story.ts` baton (QA1081 #6765 holds it) |
| SE-2 front-office and accounts person (ADMIN + BILLING_FINANCE) | S | founder Q2; FD-2 split |
| SE-3 two more Visitor visa cases (four in four stages) | M | SE-1; founder Q1; the baton |
| SE-4 staging sign-ins for the estate's people | concept S, then L in parts | #6788 / #6782 (R15-C4: same job); SE-2 |
| SE-5 the estate on staging (extends L-PIPE11) | 5a M, 5b M, 5c L | L-PIPE11 #6763; founder Q3; SE-4; 5c: SE-1, SE-3; #6799 for 5a |

Gaps stated, not hidden: SE-4 is a **concept** row (its build parts SE-4a.. are named by the concept, so they are not ready rows yet); SE-5 is one row of three one-PR parts, and 5c rests on a design point the Lead settles first (in-process service calls instead of persona-header routes on AWS; design page §4 SE-5).

## Duplicate check
Searched `BACKLOG*.md`, `history/BACKLOG-done-*.md`, `qa/BUGS.md`, the 44 open PRs (one list, 13 Dec) and remote branches. **Found:** FD-2 (its `firms.json` part overlaps SE-2), L-PIPE11 (#6763: SE-5 extends it), STAGING-SEED 2/2b and STAGING-DEMO-FIRM (SE-4 reuses the job shape), QA1081-FAMILY-READY (#6765), QA1080-GUARDRAIL-SEED and QA1082-WON-PROSPECT (#6799) (same files: baton, not duplicates). Each is named in its row.

## Questions for the tech lead
1. **The design page's three founder questions are not answered on main** (no DECISIONS row; STATE A629 is "Open"). Q1 which form (recommended: keep IMM 5257) gates SE-1 and SE-3; Q2 the fifth seat (recommended: one person with both roles) gates SE-2; Q3 where the estate lives on staging (recommended: `sample-firm`) gates SE-5. Will you take them to the founder (grilling), or rule that Q1 is already covered by A629's "one form" and the finished story's program?
2. **FD-2 split (P-526):** SE-2 takes only FD-2's `samples/firms.json` part, as one person; FD-2 keeps its walk routes and reads this person. Which copy stays?
3. **Baton on `api/src/finished-story.ts`:** proposed order QA1081-FAMILY-READY (#6765) → QA1080-GUARDRAIL-SEED → SE-1 → SE-3. Agree?
4. **SE-5 design point:** settle it before 5c starts, or let 5c open as its own concept?

Files: `product/BACKLOG.md`, this body. check-docs (P-756) passes on BACKLOG: SE-4's concept page is named by folder, not as a path to a file not yet written. Records only: goes through the records queue by its files.
