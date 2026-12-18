Title: runtime: SE2-TEAM-REFUSAL-WORDS (C6.11) — the case team's refusals name the missing duty and say when a person left

Words only; no rule change, no migration, no schema, no money, no API shape change. Live AI off, US$0.

## For the founder (three lines)
1. Choosing a representative of record who has a licence saved but not the representative duty now says exactly that, not "is not a licensed representative".
2. A person who has left the firm and tries to assign the case team is told they left, not that they "work on the case".
3. Who may do what is unchanged; a new check proves it for every kind of person.

## Explainer
What changed: two refusal messages in `prototype/studio/engine/runtime/team.ts`.
* `cannotRepresent` (m2): a person with a licence body and number saved but without the `represent` duty gets "<name> has a licence saved but does not hold the representative duty, so cannot be the representative of record." Every other refusal keeps its words (no duty and no licence, or the duty with no licence/body: "is not a licensed representative"; left: "has left the firm", read first).
* `cannotAssign` (m3): a non-admin who left gets "Only the firm admin assigns the case team; <name> has left the firm." An active non-admin keeps "… works on the case."
Why: SE-2 breaker round 3 on https://github.com/expat-ready/xpatready/pull/6896 (m2, m3), row SE2-TEAM-REFUSAL-WORDS in BACKLOG.md.
What could break: a test or screen matching the old words for these two cases. Searched: `check_c611_team.ts` matches "not a licensed representative" for user-O (no duty, no licence: words unchanged) and "Only the firm admin" (unchanged); `check_ag1_licence.ts` matches "has left the firm" (unchanged); `check_fo8f3_offer_principal_browser.ts` stubs its own text. No web file carries these words.

## Plan
1. Split the represent refusal: licence saved without the duty → name the duty.
2. The assign refusal: left → say they left.
3. New engine-only test `tests/check_se2_team_words.ts` (no server): pass and fail lines for m2 and m3, and a no-rule-change oracle (the old rules copied into the test) over 12 people for all three functions.

## Done when
* "The two cases (a saved licence with no represent duty; a deactivated person) each get words that name the real reason": SE2 m2 and SE2 m3 lines in `check_se2_team_words.ts`, **11 passed, 0 failed, exit 0** (`tsx studio/tests/check_se2_team_words.ts`).
* "the existing team checks pass": run-suites `--changed` below (check_c611_team.ts, check_ag1_licence.ts).
* "no rule changes (a test shows the same refusals and allowances as before)": the oracle line "for all 12 people the three rules refuse and allow exactly as before".
* Stop after 3 tries: passed on the first try.

## Mutation
* The test run against main's `team.ts` (the fix stashed): **4 FAIL** (both m2 word lines, both m3 word lines); the oracle and allowance lines still pass, as they should. Restored: 11/0.

## Checks
* check_se2_team_words.ts: 11/0, exit 0.
* run-suites, graph and count-any: in the Review section below once run.
* No walk at 1440 px: the words are the server's refusal text; no layout changes.
* `module-cards.py pr`: 0 modules touched (engine/ is in no card); its one FAIL, `api/src/MODULE.cases.md` at 41 lines, is on main already.

## Review
* Pending: a fresh screen-reviewer on the head.

Duplicate check: searched BACKLOG.md (only SE2-TEAM-REFUSAL-WORDS names it), history/BACKLOG-done-*.md, open and closed PRs ("SE2-TEAM-REFUSAL-WORDS": only #7021, the records PR that added the row), open PRs touching engine/runtime/team.ts (none), main's code (the old words still there at 0f66238cce) and qa/BUGS.md; none.

Docs read: none (no new library API).

Card unchanged: engine/runtime is in no module card; the new test is engine-only.

Touches: `prototype/studio/engine/runtime/team.ts`, `prototype/studio/tests/check_se2_team_words.ts`.

Cost: US$0.

Questions:
* Not in this row, for the tech lead: `cannotAssign` still says "works on the case" to an active person with no `case` duty (e.g. front office), and a person who left but still holds `firm_admin` is allowed by `cannotAssign` (sign-in is what stops them). Recommendation: one small follow-up row for the first; the second only if sign-in does not already refuse a person who left.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
