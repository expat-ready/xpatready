# PL-16b review, round 1 (R1.80: suites and the finished story pick the Sample family's country)

Reviewed: branch `claude/nifty-noether-5aomuc`, head `2e5dbd70c768b13a0ecd93a66bddafce6b6fb0a6`, diff `git diff origin/main...HEAD`
(base `c9d33d85cf`), 8 files, +46 −9. Rules: root `REVIEW.md` and `product/rules/review-judgement-rules.md` (none of the 18 is breached).

**2 Important, 2 Nit, 1 Pre-existing**

Fix PR: this fixes the **root cause** for the six places the row names. The answer for a pick list is now chosen deliberately
(`option()` in `acceptance/lib/m3.ts:185`, `familyOption()` in `api/src/finished-story.ts:38`) and no longer
depends on how a list happens to be sorted. Six other first-entry pickers are left out; they are named under Questions.

## What I checked (the four asks)

1. **`.cjs` suites importing `m3.ts` under plain `node`: works.** Node v22.23.5 runs TypeScript files without a flag.
   From a `.cjs` script, `await import(<abs>/acceptance/lib/m3.ts)` loads, `option` resolves and `client-words.ts` loads.
   `option` gives: citizenship India, birth country India, passport issuer IND, a non-IRCC list its first entry.
   `package.json` has `"type": "module"`, so `m3.ts` loads as ESM. The relative specifier in a `.cjs` dynamic import
   resolves against the suite file, so `../../acceptance/lib/m3.ts` is correct.
   **Side effects of `m3.ts` at load time: none that matter.** `PORT`/`DB` are read from `argv[2]`/`argv[3]`, and `client()`
   only builds closures, with no connection and no `psql` call. `recorder()` only allocates. `FAMILY_ANSWERS` is one JSON read.
   The late imports at `m3.ts:422` (`validated.ts`, `fixtures.ts`) only define constants.
   `check_runtime_r1d.ts` and `check_qa_*` read `argv` in the same positions, and `check_case_engine.ts` never uses `call`.
   One more proof: the builder's `r1c.log` has 134 lines and 0 FAIL so far, past the import.
2. **Non-IRCC pick lists keep their first entry.** `irccList()` is true only when *every* key is on IRCC's list for that
   fact (`COUNTRY_LIST_OF`: `person.birth_country`, `person.citizenship`, `person.passport_country_of_issue`).
   Marital status, codes and a release's own country lists (keys like `afghanistan`) therefore go down the `[0]?.key` branch.
   `m3.sample`'s behaviour is the same as before: the old `irccList(q) ? picked(q) : q.options[0].key` was folded into `option`.
   `familyOption` uses the same test.
3. **No import cycle.** I followed the non-type imports from `api/src/sample-case.ts` through 77 files: none reaches
   `finished-story.ts`. Run with `--tsconfig api/tsconfig.json`, `tsx` loads `finished-story.ts`.
   `familyOption` gives IND for the issuer and `01` for a one-entry non-IRCC list. `sampleFamilyFile()` reads
   `SAMPLE_CASE.answers` = `samples/sample-family-imm5257.json`, the same file `m3.FAMILY_ANSWERS` reads, so the story
   and C10.2-12's `picked()` agree on India/IND.
4. **C10.2-12 checks the right thing, but whether it fails on main is not shown** (I1). `countryFacts.length > 0` is
   asserted. The value is compared with `picked()` over IRCC's list, so both `Afghanistan` and a release-list `afghanistan` fail it.

`grep -n "options\[0\]"` on the six files finds nothing (exit 1). The touch list matches the row: the six places plus `m3.ts` and `C10.2.test.ts`.

## Findings

**I1 — Important — test proves nothing (unproven). `acceptance/C10.2.test.ts:90-94`.**
The PR body says "C10.2-12 fails on main's first-entry rule, Afghanistan", but also "Mutation: not run".
On release 1 the Sample file already answers every person's three country facts with India/IND
(`api/src/sample-case.ts:151`; confirmed on a copy in `product/screens/PL-16-client-words/review-reland-2.md:27`).
The finished story's `valueOf` (`finished-story.ts:153-158`) runs only for a question with no answer, so the old
`options[0]` line could put Afghanistan only on a country fact first asked by **release 2**. That would be IMM 5645,
the family form added at `api/src/features/checkpoint/130-release-two.ts`, for example a sub-person `principal/mother` or a group row.
If release 2 asks no such fact, C10.2-12 passes on main too and does not prove the second Done-when.
*Fix:* show it bites. Run C10.2 once with only `finished-story.ts:157` set back to `q.options[0].key` and paste the FAIL line,
or paste the story result's "by kind" list naming a birth, citizenship or passport-issuer fact.
If no country fact is filled by the story, say so in the PR and put it to the tech lead; do not keep a check that cannot fail.

**I2 — Important — Done-when not yet met (claim the runs do not show).** The first Done-when is "each of the five suites … passes on a fresh isolated copy".
The runs in the builder's scratchpad at review time:
* `check_case_engine.ts`: 86/86, as the PR body says. Passed.
* `check_runtime_r1c.cjs`: still running, 0 FAIL so far.
* `check_runtime_r1d.ts`: never ran. `r1d.log` shows a `tsx` transform error at `api/src/core.ts:91` ("Parameter decorators only work when experimental decorators are enabled"); see P1.
* `check_qa_golden_2.cjs`: crashed twice before STEP 4, the part this PR changes. `golden2.log` timed out on "Draft with AI" at `:98`; `golden2b.log` hit a strict-mode `getByLabel('Name')` matching 3 elements at `:163`.
* `check_qa_r1d_walk.cjs`: no log.
* `C10.2.test.ts`: stopped after C10.2-2 (job started), so C10.2-12 has no result.

*Fix:* post an exit-0 run of each of the five suites and the C10.2 output with `PASS C10.2-12` and its fact count.
golden_2's two crashes come before the changed code. If they also happen on main, say so with a main run, and follow the row's stop rule ("Question for the tech lead" after 3 tries).
Do not count the suite as passed.

**N1 — Nit — unclear failure detail. `acceptance/C10.2.test.ts:94`.** When `countryFacts` is empty the detail printed is `[]`,
the same as for an all-match run, so a FAIL does not say which half failed. Print `{ n: countryFacts.length, wrong: … }`.

**N2 — Nit — duplicated rule. `api/src/finished-story.ts:38-46` vs `acceptance/lib/m3.ts:179-191`.** `familyOption`
copies `irccList` + `picked`. The API cannot import acceptance helpers, and the doc comment names the twin, so this is fine.
A later change to one alone would let C10.2-12 and the story disagree. Moving the rule to `engine/runtime/client-words.ts`
beside `countryOptions` would give one copy.

**P1 — Pre-existing — wrong run command. `tests/runtime/check_runtime_r1d.ts:5-6`.** The header's `tsx studio/tests/runtime/check_runtime_r1d.ts …`
fails before any check. The suite imports `api/src/fill-trials.ts`, which imports `core.ts` (NestJS parameter decorators),
and `tsx` finds no `tsconfig.json` with `experimentalDecorators` unless given `--tsconfig api/tsconfig.json` or run from `api/`.
The import is on main too; this diff did not cause it. It is a later row; for I2, run with `--tsconfig`.

## Questions (left-out work, P-582: Lead adds the row)

* Six other first-entry pickers remain outside this row's touch list. If they reach one of the three country facts, they put Afghanistan there:
  * `tests/qa/check_qa427_client_card.cjs:39`
  * `tests/qa/check_qa445_save_and_continue.cjs:37`
  * `tests/qa/check_qa446_confirm_rule.cjs:41`
  * `tests/check_qa446_confirm_counts_browser.ts:61`
  * `tests/check_qa445_every_part_browser.cjs:49`
  * `acceptance/C6.16.test.ts:63`

  The same `option()` would fix them. Recommendation: one follow-up row, PL-16c.
* The PR's own `Completes: R1.80` question is for the tech lead; I take no position.
* Journey test (`journey-test` skill): not run. The PR changes no screen; I was told not to start copies on the builder's ports, and never to use :4400.
  The demo step "Load the finished story → family case reads India" is covered by C10.2-12 once I1 and I2 are answered.
  No journey score for this round.

**Verdict: Changes.** Two Important findings (I1, I2), both with clear fixes; the code itself is sound.

Verdict: Changes 2e5dbd70c768b13a0ecd93a66bddafce6b6fb0a6

---

# Round 2 (diff only)

Reviewed: `git diff 2e5dbd70c7..6380bf4b39`, head `6380bf4b3937beb98ef0cacbf8679a01b0ad0a0f`. The diff has two commits:
`a28dd54061`, a one-line change at `acceptance/C10.2.test.ts:94` (N1), and `6380bf4b39`, which only adds this review file.
I read the builder's run logs in the session scratchpad; I started no copies.

**0 Important, 0 Nit, 0 Pre-existing new.** The round-1 findings are answered as follows.

* **I1: fixed.** The mutation run put `finished-story.ts:157` back to `q.options[0].key`. C10.2 then ends `14/15 passed`, with
  `FAIL C10.2-12 … {"found":18,"wrong":[{"fact":"person.birth_country","value":"Afghanistan","want":"India"},…]}`
  (`c102_mut.log`). With the fix it ends `15/15 passed` with `PASS C10.2-12` (`c102.log`, a run from before N1).
  So the check bites on main's rule and finds 18 country facts.
* **I2: resolved.**
  * Passed on fresh isolated copies:
    * `check_case_engine.ts`: 86/86.
    * `check_runtime_r1d.ts`: 98/98 (`--tsconfig api/tsconfig.json`, see P1).
    * `check_runtime_r1c.cjs`: 142/142, 0 FAIL.
    * C10.2: 15/15.
  * `check_qa_r1d_walk.cjs` fails at "setup: … IMM 5257 is ready to file". I diffed its PASS/FAIL lines against `walk_main.log`, a run of main's copy of the file on the same server: they are identical, so the failure is not from this diff.
  * `check_qa_golden_2.cjs` crashes at `:98` (step 2) and `:163` (step 3), before STEP 4.
    * This PR changes only two things in that file: the import at the top, which step 1 runs after, and the step-4 `sample` line. Neither can cause a step-2 or step-3 locator failure.
    * Reason accepted. No main run was shown, so the builder's question to the tech lead about these two crashes stays open as a pre-existing item, outside this row.
* **N1: fixed** in `a28dd54061`. The detail now reads `{ found, wrong }`, so an empty search and a wrong value are told apart.
* **N2: kept, reason accepted.** `api/` cannot import `acceptance/` (`m3.ts` carries the test client), and the two comments point at each other.
  Moving the rule to `engine/runtime/client-words.ts` would go beyond the touch list, so it is not asked here.
* **P1:** unchanged; still a later row.

The Questions from round 1 still stand: the six other first-entry pickers (PL-16c) and `Completes: R1.80`.

**Verdict: Approve.** No Important finding is open.

Verdict: Approve 6380bf4b3937beb98ef0cacbf8679a01b0ad0a0f
