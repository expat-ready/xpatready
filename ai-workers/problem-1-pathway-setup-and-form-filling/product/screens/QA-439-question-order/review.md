# QA-439 review, round 1: each person's deciding answers first (row QA439-DECIDERS-FIRST)

Reviewer: independent, fresh context, 13 Dec 2026, on branch `claude/upbeat-faraday-qxvoj2` at
**49e3b537c68b35babb7105496b1f928a9edc5138** (`git diff 017dfa78b7..49e3b537c6`, 16 files). PR body:
`product/qa/reviews/claude-upbeat-faraday-qxvoj2.pr-body.md`. The review of the earlier QA-439 PR (#1643, 12 Nov) that
was in this file is in git history. Isolated copy rev439 on :4560 (never :4400), stopped. Live AI off, US$0.
Not risky (no money, permissions, schema, migration or CI). Fix PR: it fixes the **root cause** (the engine's tier
order, the parts' kept order, the gates as cited data), not only the symptom.

**Summary: 2 Important, 1 Nit, 3 Pre-existing.** Journey score **8/10** (pass), report:
`journey-test-reviewer-2026-12-13.md`. Skill scale: Ship after fixes.

## What I re-ran
* Pure: `check_pl17_grouping.ts` 30/30, `check_qa439_deciders_first.ts` 16/16, `check_b107_form_field_gates.ts` all
  passed, `check_qa439_asked_beside.ts` 8/8.
* Browser, fresh isolated copy at head: `tests/qa/check_qa439_deciders_first.cjs` at 1024: **18 PASS, 0 FAIL**.
* Gates end to end (API, as Client A): answering "No" to "Is this a request to change the sex or gender identifier…"
  removes "The type of IRCC document…" from the view; the Study permit's "Who will pay" sits in part 1 of 4 and its
  "Details of who pays…" in part 2.
* Mutation: in `engine/runtime/client-parts.ts:89` I sent every part missing from the base order to the end
  (`k: 1e9 + step`): `check_pl17_grouping.ts` stays **30/30** (I2).

## What the caller asked me to check
* **P-319 (no form number, combination key or program branch in engine code):** met. The `engine/` diff adds one tier
  in `decidersFirst` (`case.ts:714`) and `PartMap.order` / `inBaseOrder` (`client-parts.ts:72-91`); its only words
  are comments ("date of birth", "a common-law declaration after Married"). Program facts are in `samples/*.json`.
* **Cites in `samples/form-field-gates.json` are honest:** met. Hashes match the manifest (`394c7455…47d09`,
  `d6e314a7…a253e`). From the XFA: IMM 1294's exit script on 6 a) is word for word (the "…" leaves out the
  `rawValue == null` branch, which also empties b); that agrees with "cannot tell, not written"). The list
  `ExpensesPaidBySPList` is Myself, Parents, Other with `lic` equal to the label, so `"value": "Other"` matches what
  is stored. "Question 6 B…" is in the spoken help. IRM 0002 (03-2021) is on the form and in the printed sentence,
  with the five choices word for word. The tick's only script is `temporary.TRV.rawValue = null; permanent.PRV.rawValue = null;`,
  as the cite says.
* **The qa445/qa446 test edits do not weaken what they prove:** met. QA-445's claim ("Save and continue never stays
  and opens the next part not done", press by press) is unchanged. The Visitor visa run now starts from the visit
  part, opened from the overview, and the Study permit run still covers Start. The `if has(…)` guards only skip
  fields a split part does not show. QA-446 still asserts `!!edit`, and `options` is a real field
  (`contracts/runtime.ts:254`), so excluding coded answers is a valid narrowing.
* **`inBaseOrder` for parts missing from the base:** correct by reading: such a part takes `last + step/1e4`, so it
  goes right after its predecessor in first-question order, and before any base part when it comes first. But no
  test proves it (I2).

## Findings
1. **Important: I1. The application is now placed between the principal and the principal's own parents in the
   client's walk.** Bug class: rank collision (fractional ranks). `web/src/runtime/questionnaire.tsx:430` gives the
   application `principal + 0.25`, and a relative (`<person>/parent_1`) is `+ 0.5`. The B128 (QA-153, "relatives
   after their person") rule in the same function's comment ("a parent … comes right after the person whose parent
   they are") now fails for the principal. On main the client saw application, principal, the principal's parents.
   On head, the seeded case's overview reads "About Priya Raman > About the application > About Priya Raman's first
   parent > … second parent". The two test copies of this rank (`check_qa445_every_part_browser.cjs:296`,
   `tests/qa/check_qa445_save_and_continue.cjs:416`) copy the formula, so no check can see it. The engine's
   `rankOf` (`engine/runtime/case.ts:536`) has had the same `+0.25` since #1643 (pre-existing there).
   **Fix:** put the application after the principal's relatives: `principal + 0.75` in `personAt` and in both test
   copies, and the same in the engine's `rankOf`, so both orders stay one (QA-445's root cause was two orders). Add
   one check line with a principal who has a parent part: the parent part comes before the application's first part.
2. **Important: I2. The branch for parts missing from the base order is untested.** Bug class: the test proves
   nothing. `client-parts.ts:86-91` claims that "a part it does not hold (one only an answer adds) [goes] right after
   the part before it". The mutant above (all such parts at the end, even after later people) passes every check:
   property 4 (review I1) in `check_pl17_grouping.ts:144` checks the parts' keys and questions, not where they sit.
   **Fix:** one fixed case in `check_pl17_grouping.ts`: a section an answer adds between two base parts of a person
   lands right after the part before it, with a fail-before line (the mutant fails it).
3. **Nit: N1. Two hand copies of `personAt` in the qa445 checks** (`check_qa445_every_part_browser.cjs:294-296`,
   `check_qa445_save_and_continue.cjs:414-416`). These are CommonJS files that cannot import the `.tsx`, so a
   comment naming `questionnaire.tsx personAt` is the best they can do. Already there; leave as is unless I1 changes
   the formula.
4. **Pre-existing: P1. `/api/demo/status` returns 403 on the client's questionnaire** (one console error on every
   load as Client A). Under `JOURNEY_STRICT=1` a journey would fail on it. Bug class: demo chrome calling a staff
   route. Not this diff.
5. **Pre-existing: P2. Each person's "sex on record" and "requested sex identifier" questions**
   (`person.sex_identifier_on_record`, `person.requested_sex_identifier`) are asked of every person before the
   application's own "Is this a request…?" is answered, and they stay after "No". This is the same class as QA-439
   (a detail asked before its gate), outside the row's named examples. For a later row.
6. **Pre-existing: P3. "Part 1 of 76" against "0 of 82 parts done"** (QA-388) and IRM 0002's five documents shown as
   one option. The PR already logs both under "Seen, not changed here". Listed here only so they are not lost.

## Judgement rules (REVIEW.md §9)
Rule 12: every file in the diff belongs to the row. Rule 92: each change names its evidence and root cause, with a
fail-before line. No breach found.

## Questions (left-out work, P-582)
* The PR's Question 1 (moving "full name" also changes QA-440's ground): I agree with keeping it here. QA-440 stays
  open for the life-insurance question.
* P2 needs a row (gate the per-person sex-identifier questions on the application's request).

## Could not check
axe (no `@axe-core` in `node_modules`), a real screen reader, 200 % zoom, and the founder's own unaided walk
(D17 and D20 stay with the founder). C4.9 has no gate-b pack (the same on main).

**Verdict: Changes**: fix I1 and I2. Then round 2 is diff only.

Reviewer: Changes 49e3b537c68b35babb7105496b1f928a9edc5138
