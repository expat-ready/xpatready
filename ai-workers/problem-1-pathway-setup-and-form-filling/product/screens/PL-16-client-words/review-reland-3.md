# PL-16-RELAND review, fresh reviewer 3 (whole head 9ae7d5a3e5ab295483d39367349b6593fb3b5c32)

PR #6041, branch `claude/busy-maxwell-91l9xj`. This is a fresh reviewer's whole-head review (REVIEW.md §6, "Fresh reviewer"). The task named head
`e55759f470`. The builder then pushed `9ae7d5a3e5`, which changes only `product/qa/reviews/claude-busy-maxwell-91l9xj.pr-body.md` (checked with
`git show --stat`), so this review covers that head. Most attention went to `e55759f470` and `acceptance/lib/m3.ts` (`sample` / `picked` / `irccList`).

**0 Important, 1 Nit, 0 Pre-existing** (new ones; earlier rounds' P1 and the five-suites question still stand and are not repeated).

Verdict (screen skill): Ship. No open Important.

## The question asked: is a release's own list keeping Afghanistan acceptable?
Yes. It does not bring back the row's bug on any path the Done-when covers. Evidence:
* **The two kinds of list are separate.** `engine/runtime/case.ts:179-185` `optionsOf` shows the release's own `answer_list` first and IRCC's list
  (`countryOptions`) only when the field has neither a list nor choices. The row's bug was `sample()` putting IRCC's first entry
  (Afghanistan / AFG) where checks expect the Sample family's India. That happened on the configured checkpoint, whose library has no country list.
  `irccList` (`acceptance/lib/m3.ts:179-182`) is true exactly there: every option key is on `countryOptions(fact)`, which `optionsOf` returns unchanged.
* **The release's own list is the Visitor visa pack's** (`tests/runtime/setup_visitor_visa.ts:195-213` links each IMM 5257 choice field to the form's
  own list, keys such as `afghanistan`). On main, `sample()` already answered it with its first entry. The committed saved paid review (run b4936d0b)
  was recorded on that answer. So `e55759f470` gives main's behaviour back on that path, and no suite there checks for India (they passed on main).
* **The app still reads back what is saved.** The client can pick India from either list. The helper's choice changes only which Sample value the
  test packs put on a case.
* **Root cause or symptom:** root cause. `e55759f470` narrows the helper's pick to the list the PL-16 change introduced. It does not patch the four
  suites' expected values.
* **The test fails without the fix:** `tests/check_pl16_client_words.ts:90-94` asserts that `sample()` gives `afghanistan` on a library-keyed
  citizenship and passport list, and that `irccList` is true on IRCC's lists. With the previous head's `Object.hasOwn(COUNTRY_LIST_OF, …)` rule,
  `picked()` matches the label "India" and returns `india`. So the assertion fails (the builder's mutation run gave 59/60).

Does anything else depend on the old behaviour? I found nothing new. Suites that use `setup_visitor_visa.ts` with their own copy of `sample`
(r1c, r1d and the others in the earlier question) never called `picked()`. The configured-checkpoint suites still get India / IND.
A release list made only of IRCC's own keys (a subset) still gets India, which is correct.

## Re-run on my own isolated copies (live AI off, US$0; ports 4472 and 4473; both stopped after)
* `check_c75_saved_run_tripwire.ts` 22/22, then `check_vv_prepare_api.ts` 40/40 on the same copy (`rv6041tw`, :4472). The prepare suite skipped
  its own release step because the tripwire had already made release 1; the builder's 42/42 was on a fresh copy.
* `check_pl16_client_words.ts` 60/60, then `check_qa395_q8a_counts.ts` 9/9 (`rv6041pl`, :4473).
* Walk j_77's red on CI: `tests/journeys/j_77.ts` and `web/src/runtime/case-decision.tsx` are the same as origin/main (`git diff --stat origin/main HEAD`
  is empty for both). So that red is not this PR's. The builder's question to the tech lead on the PR stands.

## Whole-PR pass (the rest of the diff, reviewed in #5900's three rounds and two fresh reviews)
I read `case.ts` (client wording, `youAre`, `gateWords`, `optionsOf`), `questionnaire.tsx` ("Why we ask", the off-list saved value),
`p5/transforms.ts` `codeFor` (travel-document lines), `api/src/runtime.ts` (`youAre: own`), `contracts/runtime.ts` (`official`, optional) and
r1c's locator. They hold, and the pl16 suite's API and browser parts (1440 and 375 px, axe) pass on this head. No migration, no permission
or money path: this is not a risky PR (§5).

## Findings
1. **Nit (stale claim in records), `product/qa/reviews/claude-busy-maxwell-91l9xj.pr-body.md:14`.** The line "What could break: a pack that relied on
   a country pick list being answered "Afghanistan" (none found; every such check expects India)" is no longer true. Four suites, through the saved
   paid review, relied on the Visitor visa release's own list answering Afghanistan, and line 11 now says so. Fix: reword it, for example "the
   Visitor visa pack's release-owned list keeps Afghanistan as on main (the saved paid review); no check on IRCC's lists expects it".

## D1–D20, BIC-01–BIC-20
Unchanged from fresh review 2 (`review-reland-2.md`): the last two commits change only a test helper, a test and a records file, with no screen
change. Not re-scored item by item.

## Journey score (reviewer role)
**9/10**, `journey-test-reviewer-2026-12-09-reland-3.md`.

## What I could not check
A human-like headed walk this round: I used scripted replays only (see the journey report). A real screen reader. D17 and D20 remain simulated only.
I did not run the full CI set or the r1c 1 s budget line. CI on the head decides those.

Reviewer: Approve 9ae7d5a3e5ab295483d39367349b6593fb3b5c32
