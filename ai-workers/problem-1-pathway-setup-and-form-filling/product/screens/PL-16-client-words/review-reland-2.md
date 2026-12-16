# Review: PL-16-RELAND, fresh reviewer (REVIEW.md §6, whole head), PR #6041

Head `1f60321689443a3ef323b9dda61327af1ba124bd`, whole PR diff `git diff $(git merge-base origin/main HEAD)..HEAD` (26 files). No earlier round of mine on this PR. Earlier fresh review (`review-reland.md`, Approve 4dc4b10) read; this view is my own. Not a risky PR (no money, permissions, schema, migration, CI or merge rules).

**1 Important, 1 Nit, 1 Pre-existing**

**Verdict: Ship after fixes (Changes).**

## What I ran (own copy `rv2_pl16` on :4447, screens range; stopped afterwards; live AI off, US$0)
* Done-when: `tsx tests/check_pl16_client_words.ts 4447 xr_studio_rv2_pl16` → **58/58, exit 0** (including "India in, India back", Kenya/KEN mid-list, the `picked()` cases).
* `GATE_B_DATA=checkpoint tsx acceptance/C9.2.test.ts 4447 …` → 19/19 (it fills an inside-Canada work permit with `m3.fillEverything`: see I1).
* `node tools/country-lists.mjs --check` PASS · `node product/tools/graph.mjs --check` G1 0 · G2 0 · G4 0 · G5 0.
* Journey test (reviewer role): **9/10, pass**, `journey-test-reviewer-2026-12-08-reland-2.md`.
* Not re-run: the four checks #5900 broke, by `run-suites.sh` (the builder's and the first fresh reviewer's runs show them green; CI on the head decides), and the mutation (reproduced by the first fresh reviewer).

## Root cause or symptom (fix PR)
**Root cause, for the three IRCC lists.** The app never turned India into Afghanistan: India saved by the client reads back as India in the client's and the Agent views (checked by API and in the browser). The cause was `sample()`'s `q.options[0].key` in the shared test helper, and `picked()` fixes that for citizenship, birth and passport issuer. But the fix is wider than the cause: see I1.

## Findings
**I1 — Important — `prototype/studio/acceptance/lib/m3.ts:153` and `:172-176`. Bug class: fallback widened beyond its target (wrong Sample data).**
`sample()` now sends **every** country-typed pick list to `picked()`, not only the three IRCC lists PL-16 added. A country fact with its own release list that does not hold the family's country now gets an answer that is not on the list. Before, it got the list's (valid) first entry. Measured on my copy: on **With an LMIA – inside Canada** (`wp.lmia_inside`), `person.current_residence_country` is a one-entry list `[Canada]`. After `fillEverything` (via C9.2), the worker's residence is `"India"` with problem `["Choose one of: Canada."]`, and IMM 5710 readiness lists `needs a fix: Country or territory where the person currently resides`. On origin/main, `sample()` put `"Canada"`. So `fillEverything` can no longer reach "done" on that pathway: its exit test (`m3.ts:198`) accepts only "left empty on the form", so after four passes it returns false. This breaks the PR's claims "no other suite's Sample answers change" and "What could break: … none found". C9.2 still passes only because it never asserts `fillEverything`'s result or that pathway's readiness.
**Fix:** in `sample()`, use `picked()` only when the family's answer is on the list, or only for the facts in `engine/runtime/client-words.ts` `COUNTRY_LIST_OF`. Otherwise keep `options[0].key`. Add a failing-first case to `check_pl16_client_words.ts`, for example `sample({ fact: "person.current_residence_country", value_type: "country", options: [{ key: "Canada" }], … }) === "Canada"`. Keep the existing "sent as it is" case for `picked()` alone, or restate it. On the three IRCC lists India/IND is always on the list, so Afghanistan can never return.

**N1 — Nit — PR body, "Explainer", fourth bullet ("Other pick lists … keep their first entry, so no other suite's Sample answers change").** Bug class: claim wider than evidence. Once I1 is fixed, say "country lists that hold the family's country" so the claim matches the code.

**P1 — Pre-existing — `prototype/studio/api/src/finished-story.ts:140`. Bug class: first-entry fallback (same class as the root cause).**
Demo › Load the finished story answers every unanswered required pick list with `q.options[0].key`. #5900 (re-applied here) made the three country facts lists sorted A to Z, so any country fact the finished story answers itself would now be "Afghanistan" / "AFG". On release 1, every country fact of the story's family case is answered from the Sample file: India/IND, checked on my copy, `SAMPLE-VV-FAMILY-1`. I could not check release 2's new facts: the finished story runs only in the demo workspace, and I do not use :4400. Logged for a later row, not this PR. The first fresh review's "no app path falls back to a list's first entry" misses this line.

## Questions (left-out work, P-582)
* Five suites keep their own `options[0]` copy of `sample` (listed in the PR body): agreed, a follow-up row.
* P1 above: a row to point `finished-story.ts` `valueOf` at the Sample family's country (as `picked()`, with I1's guard), with a check on the loaded story.

## Screen review (screen-review skill; the row is the concept, PL-16 BACKLOG line 1356)
* Concept fit: no client question over 20 words (393 scanned on the Visitor visa family case; the check's scan covers every released pathway). The three country facts are pick lists (261/207/214 entries). Staff views keep IRCC's words (Agent view carries no `official`). "Why we ask" is on each question, with the form's own words. Met.
* Keyboard, widths: "Why we ask" opens with Enter. axe WCAG 2.2 A/AA 0 serious or critical at 1440, 1024 and 400 px. No sideways scroll. 200 % zoom not checked.
* Code: authorisation holds (Client B gets 404 on GET and PUT of Client A's case). A two-tab race gives one 200 and one 409 with the newer value. One live answer row per fact. No per-row requests added. No migration. `country-lists.ts` is generated and checked against the IMM 5257 inventory (sha256-pinned).
* Rule-removal: the PR's mutation (first fresh review: 57/58) shows the India test fails without `picked()`. No test fails for I1 (that is the finding).
* Graph: G1/G2/G4/G5 0; the PL-16 cards name the check.
* BIC-01–BIC-20 scorecard and D1–D20: unchanged from the PL-16 reviews on #5900 (`review.md`, `review-fresh.md`), since the screen code is a clean re-apply (`4bb0c05199`, checked: its diff equals #5900's). D17/D20 simulated only; they stay with the founder.
* §9 judgement rules: 12 (every file belongs to the row: yes), 80 (no account or key: yes), 92 (root cause with evidence: yes for the three lists, I1 aside). No breach.

## Could not check
A visible-browser walk by a person, a real screen reader, 200 % zoom, the finished story on release 2 (P1), and CI on this head.

Reviewer: Changes 1f60321689443a3ef323b9dda61327af1ba124bd
