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


---

# Round 2 (diff only), 13 Dec 2026, at 35d9b8e3baaee8a1e2d0d17d732e4016ff3c6181

Scope: `git diff 49e3b537c6..35d9b8e3ba` only (REVIEW.md §6), 11 files: `engine/runtime/person-rank.ts` (new),
`case.ts`, `questionnaire.tsx` personAt, five checks, and records. Isolated copy rev439b on :4580 (never :4400),
started fresh at head and stopped. Live AI off, US$0. Not risky. The I1 fix fixes the **root cause** (one rank for the
engine and the client's page, not two copies).

**Summary: 1 Important, 0 Nit, 0 Pre-existing.** Journey score **8/10** (round-2 section of
`journey-test-reviewer-2026-12-13.md`).

## What I re-ran (head, fresh copy)
* Pure: `check_qa439_deciders_first.ts` 19/19, `check_pl17_grouping.ts` 32/32, `check_qa439_asked_beside.ts` 8/8,
  `runtime/check_case_engine.ts` 86/86, `runtime/check_b128_relatives.ts` 20/20, `tsc --noEmit -p web` exit 0.
* Browser and API on rev439b: `tests/qa/check_qa439_deciders_first.cjs` **18/18 at 1024** and **18/18 at 375**;
  `check_pl17_grouping_browser.ts` 22/22; `check_qa439_question_order_api.ts` 32/32;
  `check_qa445_every_part_browser.cjs` 24/24. These match the PR body. I did not re-run gate-b, qa427, qa446 or
  qa445 save-and-continue.
* Mutants: `client-parts.ts:89` `k: 1e9 + step` makes `check_pl17_grouping.ts` **31/32** (fails the new line).
  `person-rank.ts:12` back to `principal + 0.25` makes `check_qa439_deciders_first.ts` **18/19** (fails the new line).

## Round-1 Important findings
* **I1: fixed.** `person-rank.ts:12` places the application at principal + 0.75, after the principal's relatives
  (+0.5) and before the next person. The engine (`case.ts:536`) and the client's page (`questionnaire.tsx:426-427`)
  both read it. The new line in `check_qa439_deciders_first.ts:90-93` fails on the old +0.25. The two CommonJS copies
  now use +0.75 (Nit N1 from round 1 stands as it was). `check_pl17_grouping_browser.ts:61` imports the shared rank.
* **I2: fixed.** The fixed case at `check_pl17_grouping.ts:184-193` fails on the reviewer's mutant (31/32).

## Was the staff order really unchanged? No (R2-I1)
For every person on the case's list, yes. `caseFirst` gives each person their list index, the same as the old
`findIndex`. The `staffOrd` line covers this. The engine's change from +0.25 to +0.75 cannot reach the staff screen,
because `byPerson(v, true)` sorts the parts again by person.

The change does reach the staff screen for parts whose subject is **not on `case.people`**:

1. **Important: R2-I1. The Agent view's "The representative" tab moved from first to last, and the Agent view now
   opens on "The application".** Bug class: changed fallback for unknown ids (behaviour change the PR denies).
   * **Cause.** Before this diff, `personAt` used `people.findIndex(...)`, so a subject missing from `case.people` ranked
     **-1** (first). `person-rank.ts:13` uses `at.get(own) ?? people.length` instead, so the same subject now ranks
     **last**. The engine's fallback was already `people.length`. The web's fallback was not.
   * **Which subject.** The Agent view's sections include `subjectId: "representative"`
     (Section B: appointment of representative, Contact information, Personal details). `case.people` is built from
     `c.participants` (`api/src/runtime.ts:533`), and the representative is not one of them.
   * **Seen on head.** On the configured checkpoint's family case, the Agent view tabs at 1440 read "The application
     [active] | Priya Raman | … | Kiran Raman's brothers and sisters | **The representative**". In round 1, at
     49e3b537c6, they read "The representative > The application > Priya Raman > …" (journey J6, held then). On the live
     agent view, the old staff rank puts `representative` first for both cases on the copy and the new one puts it
     last. Script: reviewer scratchpad `r2/staff.mts`.
   * **What else reads it.** QA-417's "to confirm" tab order (`toConfirmByTab`, `questionnaire.tsx:449`, read by
     `cases.tsx:444` for the household line) follows the same order.
   * **Why no test caught it.** The PR body (item 8) says "Staff views keep the list's order", but the `staffOrd` test
     (`check_qa439_deciders_first.ts:95-96`) has no subject that is missing from the list.
   * **Fix.** Keep the web's old fallback for unknown ids:
     * Option 1: a parameter, for example `personRank(people, caseFirst, unknownAt)`, where the web passes -1 and the
       engine keeps `people.length`.
     * Option 2: map unknown ids to -1 inside `personAt`.
   * **Test.** Add one line to the pure check: a staff order with an id that is not on the list (`"representative"`)
     comes first. It must fail on the current head.
   * **Client view.** No change needed: the client's view has no representative parts on this copy (0 of 105).

## Judgement rules (REVIEW.md §9)
Rule 92 (each change names its evidence): the claim "Staff views keep the list's order" in the PR body item 8 and in
`person-rank.ts:7` ("as before") is not true for unknown ids. This is the same cause as R2-I1, so it is not raised again
here. No other breach.

## Questions (left-out work, P-582)
None new. P2 (the per-person sex-identifier questions are asked before their gate) still needs its own row.

## Could not check
axe (not installed), a real screen reader, 200 % zoom, the founder's unaided walk (D17 and D20). gate-b, qa427, qa446
and qa445 save-and-continue were not re-run by me.

**Verdict: Block** (REVIEW.md §6: an Important finding is still open after round 2, so the tech lead decides).
To fix:
* R2-I1: restore the representative tab to first in staff views (the unknown-id fallback at `person-rank.ts:13`),
  with a staff-order test line that has an id missing from the list.

Reviewer: Block 35d9b8e3baaee8a1e2d0d17d732e4016ff3c6181
