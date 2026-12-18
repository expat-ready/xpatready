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
* `run-suites.sh --changed origin/main..HEAD` selects ALL (engine/runtime/team.ts is shared); it ran past this run's 25-minute cap (exit 124, no FAIL before the cap). As `/next` §4 says, the touched files' suites ran by their usage lines; the PR's check runs the rest: `run-suites.sh --only "check_se2_team_words.ts check_ag1_licence.ts"` at 85b366eb4c **exit 0** (ag1 28/0, se2 11/0).
* `tests/runtime/check_c611_team.ts` by its usage line (isolated copy, setup_visitor_visa.ts): 69/70, exit 1. The one FAIL ("C6.11 fail (ruling on #1072): never under the keys IMM 5475's designated individual reads…") **fails the same on main's team.ts** (main 0f66238cce, isolated copy runtime_m3b: 69/70, the same line). It is about IMM 5475 keys, not these words; the two word lines this change could touch (:33 "not a licensed representative", :49 "Only the firm admin") pass. Question for the tech lead below.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: 0 modules touched (engine/ is in no card); its one FAIL, `api/src/MODULE.cases.md` at 41 lines, is on main already.
* No walk at 1440 px: the words are the server's refusal text; no layout changes.

## Review
* Round 1, a fresh screen-reviewer on 3b5e3c9efa93743c2bb940d3fea27aae80f9c3b1: **Approve**, 0 Important, 1 Nit, 1 Pre-existing (`qa/reviews/claude-runtime-team-words.review.md`). It ran the test against main's team.ts itself (7/4, the four word lines) and on the branch (11/0).
  * CI note (not a finding, REVIEW.md §2): the test's `duties: ["front_office"]` is not a `Duty` (TS2322 under the api type check). Fixed in 85b366eb4c: that person now has no duties (same purpose: someone with no case duty); `tsc --strict` on the file is clean.
  * Nit 1 ("the representative duty" is an internal term): not taken. "represent" is the duty's own name in `team.ts` and the sample firms, and the row asks to "name the missing duty"; the Lead may reword in a follow-up.
  * Pre-existing 1 (an active front office person is told they "work on the case"): already under Questions.
  * The reviewer answered the second question: a person who left keeps no duties (`firms.ts:51-53`), so a departed firm admin cannot pass `cannotAssign`; that question is dropped.
* Round 2 (diff since 3b5e3c9efa: the test fix and this records commit): below, in the staged `.approve`.

Duplicate check: searched BACKLOG.md (only SE2-TEAM-REFUSAL-WORDS names it), history/BACKLOG-done-*.md, open and closed PRs ("SE2-TEAM-REFUSAL-WORDS": only #7021, the records PR that added the row), open PRs touching engine/runtime/team.ts (none), main's code (the old words still there at 0f66238cce) and qa/BUGS.md; none.

Docs read: none (no new library API).

Card unchanged: engine/runtime is in no module card; the new test is engine-only.

Touches: `prototype/studio/engine/runtime/team.ts`, `prototype/studio/tests/check_se2_team_words.ts`.

Cost: US$0.

Questions:
* For the tech lead: `cannotAssign` still says "works on the case" to an active person with no `case` duty (front office). Recommendation: one small follow-up row (words only, same file).
* For the tech lead: `check_c611_team.ts` has one FAIL on main (the IMM 5475 designated-individual keys line, 69/70 on 0f66238cce). Recommendation: a fix row for the runtime lane, or quarantine (P-205) if it is known.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
