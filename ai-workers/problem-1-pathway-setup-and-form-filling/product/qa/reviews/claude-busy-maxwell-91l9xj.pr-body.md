Title: screens: PL-16-RELAND — client words re-landed (questions as "you", ≤ 20 words, "Why we ask", three country pick lists) without #5900's India-reads-Afghanistan bug

**Changed shared contract:** `contracts/runtime.ts` `ViewQuestion` gains an optional `official` (the client view only), as in #5900. No migration; no new table, column or library. Also touches the shared form filler `p5/transforms.ts` (`codeFor`) and the shared test helper `acceptance/lib/m3.ts` (`sample`).

**PL-16-RELAND** (Lead 65's brief `lead65-brief-pl16-reland.md`; founder via desk 7, A603 "start lanes": desk 7 starts PL-16-RELAND). Rests on P-944, STANDARDS §3.1, §3.7, §3.8 and UX-10/UX-11. #5900 (PL-16 CLIENT-WORDS) merged at 04:30 UTC on 8 Dec and was reverted by #5971 (commit `20f7a44f5d`): after it, every PR's suites failed on country answers ("citizenship India read as Afghanistan", "Indian passport read as AFG").

## Explainer
What this PR does, in plain words:
* **#5900's client words come back unchanged** (commit `4bb0c05199`, a clean revert of the revert): the client reads every question put to "you" (or "they" when answering for someone else), in at most 20 words. Each question has "Why we ask", with the form's own words whenever the client's wording differs. Citizenship, country of birth and the passport's country of issue are pick lists from IRCC's own IMM 5257 lists (cited in `engine/runtime/country-lists.ts`). Staff views keep IRCC's wording. #5900's body (`qa/reviews/claude-gracious-noether-pqh8x9.pr-body.md`, restored here) has the full explainer, its three review rounds and their answers.
* **The bug, at its root:** the app never turned India into Afghanistan. India saved through the client's route reads back as India in the client's and the Agent views (tested below, on #5900's code too). What did it was the shared Sample answers every test pack puts on a case: `acceptance/lib/m3.ts` `sample()` answered **any pick list with its first entry** (`q.options[0].key`). Before PL-16 the country facts had no list, so `sample()` fell through to the Sample family's answer, India. PL-16 made them IRCC's lists, sorted A to Z, so `fillEverything` began putting the first entry, Afghanistan (passport: "AFG"). Every check that expects the Sample family's India then failed.
* **The fix, in the country mapping:** `picked()` (new, `acceptance/lib/m3.ts`) answers a country pick list with the Sample family's own country (`samples/sample-family-imm5257.json`: India, a passport issuer "IND"), found on the list by its key or its label. It never takes the first entry. An answer the list does not hold is sent as it is (the page shows it "not on the list"), never swapped for another country. Only the three facts with an IRCC country list (`COUNTRY_LIST_OF`: citizenship, birth country, passport issuer) are picked this way; every other pick list keeps its first entry as on main, including a release's own country list such as the LMIA inside-Canada work permit's residence list, which holds only Canada (fresh review 2, I1, fixed). So Sample answers change only for those three facts. And only where the question shows IRCC's own list (`irccList`): a release's own library list for one of those facts (keys such as `afghanistan`, shown before IRCC's by `optionsOf`) keeps its first entry as on main, because the saved paid review of IMM 5257 (run b4936d0b) was recorded on it and "IND" is not on it (CI on the ready PR, 9 Dec: `check_c75_saved_run_tripwire`, `check_c75_live_fake`, `check_bk19_upload_api`, `check_vv_prepare_api` red; fixed in `e55759f470`).
* **r1c's break was a second cause:** `check_runtime_r1c.cjs` looked for the client's criminal-history question by IRCC's words ("ever committed, was arrested"). The client now reads PL-16's wording ("Have you ever committed, been arrested for, charged with or convicted of a criminal offence?"). The locator takes either.

Why: re-land PL-16 (audit #5142 fix 5) without breaking the merge queue again. What could break: a pack that relied on a country pick list being answered "Afghanistan" (none found; every such check expects India).

## Plan
1. Fresh branch from origin/main (f4e7d4757); re-apply #5900 (done). 2. Reproduce: the four checks fail as on CI (done: qa395 "citizenship Afghanistan", qa165 T1 and R4 "country AFG", r1c timeout on the criminal-history locator). 3. Fix the root cause in the Sample country mapping (done). 4. New tests in `check_pl16_client_words.ts` that fail on #5900's code (done, mutation below). 5. The four checks green (done here; CI on the head). 6. Fresh Opus reviewer on the head, staged Approve line, then Ready.

## Done when; stop after 3 tries on any failing step
* `tests/check_pl16_client_words.ts` passes (60/60), including the new checks:
  * **India in, India back:** each of the three country questions on the Visitor visa case gets the value `sample()` gives it, saved through the client's route and read back in the client's and the Agent views. Expected: birth and citizenship "India", passport issuer "IND" shown "India", and no "Afghanistan" or "AFG" anywhere.
  * **A country neither first nor last:** Kenya (citizenship) and "KEN" (passport issuer), each at neither end of its list (checked), are saved and read back as themselves. "KEN" is shown "Kenya" and fills IMM 5257's own "KEN (Kenya)" line (`codeFor`).
  * **Pure:** `picked()` gives India / "IND" on IRCC's lists, and its fail case: an answer the list does not hold is sent as it is, never the first entry.
* The four checks #5900 broke pass on the PR head: `check_qa165_readiness_paths_api.ts`, `check_qa165_taiwan_israel_api.ts`, `check_qa395_q8a_counts.ts` and `runtime/check_runtime_r1c.cjs`.

Mutation: in `acceptance/lib/m3.ts`, `sample()` put back to #5900's `q.options[0].key` for every pick list (and `picked()` to the first entry) → `tests/check_pl16_client_words.ts` fails: 55/58, exit 1. "picked as India / "IND"" reads `["Afghanistan","AFG"]`, and "go in as India and read back as India" reads `{"person.birth_country":{"put":"Afghanistan",…,"client":"Afghanistan","shown":"Afghanistan"…`. Restored. Second mutation (fresh review 2, I1): `sample()` sending every country-typed pick list to `picked()` again → 58/59, exit 1, "a residence list holding only Canada gives \"Canada\"" reads `"India"`. Restored.

## Checks and results
* Before the fix (#5900's code re-applied, `4bb0c05199`), by `run-suites.sh --only`, each on its own fresh copy: `check_pl16_client_words` 54/54. Failed as on CI: `check_qa165_readiness_paths_api` ("C7.2 R4 pass: an Indian passport …"), `check_qa165_taiwan_israel_api` 10/11 (`{"country":"AFG",…}`), `check_qa395_q8a_counts` 8/9 (`{"person.citizenship":"Afghanistan",…}`). `check_runtime_r1c.cjs` 54/55 (TimeoutError waiting for `getByRole('group', { name: /ever committed, was arrested/ })`).
* After CI's red (`e55759f470`), `run-suites.sh --only` of the four CI-red suites, pl16 and the three India checks: exit 0. bk19 10/10, c75 live fake 19/19, c75 tripwire 22/22, vv prepare 42/42, pl16 60/60, qa165 readiness 9/9, qa165 taiwan-israel 11/11, qa395 q8a 9/9. Third mutation: picked for the three facts on any list → pl16 59/60, exit 1. Restored. Walk j_77's red is not this PR's (question on the PR, comment 7563988738).
* After I1's fix (fresh review 2), on an isolated copy: pl16 59/59; `run-suites.sh --only "check_qa395_q8a_counts.ts check_qa165_readiness_paths_api.ts check_qa165_taiwan_israel_api.ts"` exit 0 (9/9, 11/11, 9/9).
* After the fix (`8ade8c0a79`), live AI off, US$0: `run-suites.sh --only "check_pl16_client_words.ts check_qa395_q8a_counts.ts check_qa165_readiness_paths_api.ts check_qa165_taiwan_israel_api.ts"`: exit 0. pl16 58/58, qa165 readiness 9/9, qa165 taiwan-israel 11/11, qa395 q8a 9/9.
* `runtime/check_runtime_r1c.cjs` by its usage line (isolated `runtime_r1` :4430, `setup_visitor_visa.ts`): 140/141. The criminal-history walk passes. The one FAIL is the speed budget, "first view of the case page … under 1 s": 1048 ms here at load 1.5 on 4 cores. **origin/main fails the same line on this cloud machine** (1288 ms, load 3.0, 140/141), so it is this machine, not this change. CI on the head is the judge.
* Neighbours of the shared helper (`m3.fillEverything`) and the revert's fifth name, by `run-suites.sh --only`, exit 0: `check_fo3st3_types_browser` 56/56, `check_b162_no_copy_api` 7/7, `check_c73_parts_checkpoint` 6/6.
* `node product/tools/graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (exit 0). `count-any.mjs --against origin/main`: 413, the same as the base.
* #5893 (PL-1) also touches `engine/runtime/case.ts`: no conflict with origin/main today; rebase only on a real conflict.

Duplicate check: searched `product/BACKLOG.md` (no PL-16-RELAND row; PL-16 and PL-16c), `product/history/BACKLOG-done-*.md`, open PRs (#5893 PL-1 shares `engine/runtime/case.ts` only), main's code (no client wording or IRCC country lists since the revert), `qa/BUGS.md` (no India/Afghanistan bug); none.
Docs read: none (no new library API).
Card: `web/src/runtime/MODULE.rows/PL-16.md` and `api/src/MODULE.cases.rows/PL-16.md` (restored with #5900; Tests: the PL-16 check).
Migration: none.
Cost: US$0 (no model call; live AI off; the checkpoint's saved AI answers only).
On the demo: once merged, http://localhost:4400 → a Visitor visa case → as Client A, the questionnaire's Personal details. The questions read "you", "Why we ask" shows the form's own words, and the three countries are pick lists. Pick India and it stays India.


## Fresh review (Opus, whole head 4dc4b10fb61e85264697c93559a7b07331e80275): answers
Fresh reviewer 2 on `1f60321689` (whole head): Changes, 1 Important (I1: the country pick fallback reached a release's own one-entry residence list; fixed with a fail test), 1 Nit (N1: the "no other suite's answers change" claim; reworded), 1 Pre-existing (P1: `api/src/finished-story.ts:140` answers an unanswered pick list with its first entry; follow-up row proposed below). `screens/PL-16-client-words/review-reland-2.md`, journey test 9/10.

Fresh reviewer 1: Approve (0 Important, 2 Nit, 1 Pre-existing; `screens/PL-16-client-words/review-reland.md`, journey test 9/10 in `journey-test-reviewer-2026-12-08-reland.md`). It confirmed the root cause: no app path falls back to a list's first entry, and every country on the three lists fills its own line on 7 form boxes. It reproduced the mutation (57/58, exit 1) and re-ran the four checks on its own copies: 58/58, 9/9, 11/11 and 9/9, with r1c 140/141 (the same budget line, 1192 ms at load 2.1).
* **N1 (Nit), `type Q` repeats SampleQ's fields:** left as is. Types only, no behaviour; changing it would need a new review round for no gain at run time.
* **N2 (Nit), a fail case's name says more than it shows:** left as is for the same reason. The behaviour it names ("never the first entry") is proved by the mutation above.
* **P1 (Pre-existing), r1c's 1 s budget on a busy machine:** origin/main fails the same line here (1288 ms). CI on the head decides.

## Questions
* Question for the tech lead (from the fresh review): five suites keep their own copy of `sample` with `options[0]`, so they now put Afghanistan on country facts: `runtime/check_runtime_r1d.ts:170`, `runtime/check_runtime_r1c.cjs:406`, `qa/check_qa_golden_2.cjs:186`, `qa/check_qa_r1d_walk.cjs:32` and `runtime/check_case_engine.ts:162`. None checks for India, so all pass. Recommendation: a small follow-up row that points them at `m3.picked()`, rather than widening this PR. The same row should point `api/src/finished-story.ts:140` ("Load the finished story") at the Sample family's country for the three IRCC country facts (fresh review 2, P1).
* #5900's two questions for the tech lead (Sample drafted wordings; `p5/transforms.ts` touched from the screens lane) stand as answered on #5900. PL-16c (lists and wordings as release content) is still the follow-up row.

Touched files beyond #5900's (under `prototype/studio/`): `acceptance/lib/m3.ts`, `tests/check_pl16_client_words.ts`, `tests/runtime/check_runtime_r1c.cjs`; and this body file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow3SQkSzGXNwqFXR3D
