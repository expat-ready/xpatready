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


---

# Fresh reviewer (REVIEW.md §6), 13 Dec 2026, at 444f5880f92a05fdba14d4e682170566cc237fe9

A reviewer context with no earlier round on this PR. Scope: the whole change against main, `git diff 017dfa78b7..444f5880f9`
(20 files). I read the earlier rounds only after I formed my own view. Isolated copy fresh439 on :4590 (never :4400). I
started it fresh at head and stopped it afterwards. Live AI off, US$0. **Not risky** (no money, permissions, schema,
migration, CI or merge rules). It is a fix PR and it fixes the **root cause**: one person rank shared by the engine and
the client's page, a screening tier in `decidersFirst`, the parts' base order, and the gates and placements as cited
data. It does not patch only the screens the bug report named.

**Summary: 0 Important, 2 Nit, 1 Pre-existing** (new; round 1's P1-P3 still stand and are not repeated). Journey score
**8/10** (pass, no 0).

## What I re-ran (head)
* **Pure checks:**
  * `check_qa439_deciders_first.ts` 21/21
  * `check_qa439_asked_beside.ts` 8/8
  * `check_b107_form_field_gates.ts` all passed
  * `runtime/check_pl17_grouping.ts` 32/32
  * `tsc --noEmit -p web` exit 0
* **Fresh copy fresh439:**
  * `tests/qa/check_qa439_deciders_first.cjs` at 1024: **18 PASS, 0 FAIL**, no page errors.
  * `tests/qa/check_qa445_save_and_continue.cjs`: all passed (both families, 10 presses each).
* **Data underneath:**
  * `section_question`: `person.full_name` and `person.studies_six_months_or_more` sit in `personal_details`. The second
    is still `rule_only = t` and `client_questionnaire`.
  * `audit_event` has each move as "Configuration author placed … in personal_details (client_questionnaire; draft v1)",
    after its original placement.

## What the caller asked me to check
* **P-319 (no form number, combination key or program branch in engine code): met.** The `engine/` lines this diff adds
  hold no IMM/IRM number, combination key or program test:
  * `case.ts:536,713`: the rank call and one tier, `parts.some(screening)`.
  * `client-parts.ts:72-91`: `PartMap.order` and `inBaseOrder`.
  * `person-rank.ts`: role words only (`principal`, `case`).

  The program facts sit in `samples/asked-beside.json` and `samples/form-field-gates.json`. `098-asked-beside.ts` names
  no fact.
* **Cited gates against the official PDFs: met.** I extracted the XFA from both files in `official-sources/ircc/forms/`.
  The sha256 hashes match the `file` lines (`394c7455…47d09`, `d6e314a7…a253e`).
  * **IMM 1294 (06-2026) E:**
    * The `expensesPaidBy` exit script is quoted word for word. The "…" leaves out the `rawValue == null` branch, which
      empties b) too; that agrees with "cannot tell, keep asking".
    * The spoken help "Question 6 B. If you replied with Other to Question 6A…" is on the form.
    * `ExpensesPaidBySPList` is Myself, Parents, Other, with `lic` equal to the label, so `"value": "Other"` is what is
      stored.
    * The box path `form1[0].Page3[0].Contacts_Row1[0].expensesPaid[0].Other[0]` is in the form's bindings.
  * **IRM 0002 (03-2021) E:**
    * The root `IRM_0002`, `Page1`, `existingDocument` and `document/documentSelection` all exist.
    * The checkbox `existing` reads "request a change in sex or gender identifier".
    * Its only script is the click that clears `temporary.TRV` and `permanent.PRV`, as the cite says. The gate rests on
      the printed sentence, and the cite says so.

  Both entries are marked Sample, Unconfirmed: expert.
* **Test edits do not weaken checks: met.**
  * **`check_qa439_deciders_first.cjs`:** `firstIs`, `holds` and `inList` read PL-17's split names
    ("Personal details (1 of 8)", "Signature · US PR card", ": list"). The "gone" checks (`!inList`) are now stricter
    than the old exact match, which a joined name could slip past. The two question-word regexes accept the PL-16
    client words as well as the old ones; they do not loosen the order assertion.
  * **`check_qa445_save_and_continue.cjs`:** the claim is unchanged: Save and continue never stays on the part and
    opens the next part not done. The Study permit run still goes through Start. The `has()` guards skip only fields
    the visit's piece does not show.
  * **`check_qa446`:** keeps `!!edit` and narrows the pick to free-text answers (`options` is a real field).
  * **`check_pl17_grouping_browser.ts`:** now reads the shared rank.
  * **Other test files:** no assertion is removed.
* **Staff (Agent view) order unchanged versus main, a subject missing from the people list included: met.**
  * In `personRank(people, true, -1)`, the representative ranks -1, each listed person their index, and a relative
    +0.5. That is the old `findIndex` rule exactly.
  * On fresh439 (Visitor visa, principal, spouse and child) at 1440 and 400, the Agent view's tabs read "The
    representative [selected] | The application | Sample Principal F | Sample Spouse F | Sample Child F". This matches
    the order round 1 recorded at 49e3b537c6.
  * `toConfirmByTab` also passes `staff = true`.
  * Inside a person, the Agent view now follows the engine's new screening-first order. That is the row's intent: one
    engine order.
* **The client order matches the engine order: met.**
  * Both read `person-rank.ts`, with the application at principal + 0.75 and a relative at +0.5. They differ only in
    the fallback for a subject missing from the list (engine last, screens first). The client's view has no such
    subject: the representative's parts are agent-only (`case.ts:491`).
  * `cases.tsx:611` (FamilyStillNeeded's `?part=N`) and `link-page.tsx:158` call `byPerson` without `staff`, the same
    order as `Sqr`, so the part numbers still match.
  * Seen at 1440 and 400: "About Sample Principal F > About the application > About Sample Spouse F > About Sample
    Child F", each person's first part "Personal details…". There is no sideways scroll.
* **Step 098 and its data: met.**
  * The step moves a question only through `Studio.placeField` (the author duty, retired-item and lock checks, the
    who-fills lock and the background-section rule, and an audit line).
  * It carries over `collectedFrom`, `repeats`, `tier`, the words, the condition and `ruleOnly`.
  * It does nothing when the question is already beside its target. A failure is logged under "left", and the load
    does not stop.
  * Its order is right: after 085 (which placed "studies six months" alone) and 097 (who fills), before 110 (release 1).
  * The reader refuses unknown names, duplicates, non-keys, a fact beside itself and an empty reason. Each rule has a
    passing and a failing line.
  * The `why` texts name the forms and the retest; that is data, so it is allowed.

## Findings
1. **Nit: F-N1. Nothing guards the R2-I1 wiring.** Bug class: the test proves the helper, not the wiring.
   `check_qa439_deciders_first.ts:102` passes `-1` itself. If someone deletes `, -1` at `web/src/runtime/questionnaire.tsx:427`
   (`personAt`), every pure and browser check still passes: no check reads the Agent view's tab order. The behaviour is
   right on head (seen live, above). **Fix:** move the screens' call into `person-rank.ts` (for example
   `screenRank(people, staff)`, returning `personRank(people, staff, -1)`), have `personAt` call it, and test that
   function with the `representative` line.
2. **Nit: F-N2 (extends round 1's N1). The tests' copies of the client rank differ from the page at the edges.** Bug
   class: test mirror drift.
   * `check_pl17_grouping_browser.ts:61` uses the default fallback (`people.length`); the page uses -1.
   * The CommonJS copies (`check_qa445_every_part_browser.cjs:31-33`, `tests/qa/check_qa445_save_and_continue.cjs:25-27`)
     give the application its list index when there is no principal; `personRank` gives -1.

   Neither case comes up in the tested data: the client's view has no unlisted subject, and every case has a principal.
   **Fix:** pass `-1` in the browser check, and say in the CommonJS comment that the no-principal case is not mirrored.
3. **Pre-existing: F-P1. The application's first part is called "Personal details".** Bug class: unclear section name
   (the library's section reused for case-level facts). On the client's overview, "About the application" starts with
   "Personal details". That part holds `case.service_language`, `case.visa_type_requested`, `case.uses_representative`
   and `case.authorizes_release_to_designated_individual`: the library put these case-level facts in the
   `personal_details` section (the forms' sections, step 060). This diff does not move them. The screening tier now
   puts that part first for the application, which makes the name easier to see. Plain-words fix for a later row: give
   the case-level facts in `personal_details` a section of their own ("About this application").

Round 1's P1 (`/api/demo/status` 403: seen again, one console error per load for the officer and the client), P2 (per-person
sex-identifier questions before their gate) and P3 (QA-388 total, IRM 0002's single option) still stand. They are not
raised again.

## Judgement rules (REVIEW.md §9)
* **Rule 12:** every file belongs to the row.
* **Rule 92:** each change names its evidence, root cause and fail-before line. Item 9 of the PR body now holds for
  unlisted subjects (seen live).
* **Rule 99:** the PR body's words are plain.
* No breach.

## Journey test (reviewer role; one score for this check)
**Journeys:**
* **J1, Client A (main path):** opens the family questionnaire; each person starts with Personal details. Held, at
  1440, 1024 and 400.
* **J2, alternate:** the child's date of birth 2024 and Single drop the adult-life parts. Held: screen and API.
* **J3, gate before details:** visit purpose, sex-identifier request, who pays, marital status. Held.
* **J4, recovery and navigation:** Save and continue moves on, never stays. Held, for both families.
* **J5, Study permit, Client A alone:** custodianship comes after the date of birth and is gone after an adult date and
  No. Held.
* **J6, wrong role, across the screen boundary:** the officer's Agent view keeps the representative first and the
  application before the people. Held.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J5 green (18/18; QA-445 all passed) |
| Next step obvious | 1 | Each person's list opens on Personal details; Start goes to part 1 |
| Plain words | ½ | "About the application › Personal details" (F-P1) |
| Feedback and state | 1 | "Not started" on each part; "0 of 82 parts done" |
| Correct data | 1 | Moves stored once, with an audit line; rule-only kept; the child's date of birth stored as typed |
| Error recovery | ½ | Save, come back and Save and continue held; I did not do my own break pass (two tabs, a long text) |
| Accessibility and screen sizes | ½ | No sideways scroll at 400 or 1440; axe not run, no screen reader |
| Speed | 1 | Overview 0.7-0.8 s, Agent view 0.7-1.2 s |
| Visual quality | 1 | The 400 px overview is clean, with tap-sized rows |
| Trust and sources | ½ | Gates cited from the forms, marked Sample, Unconfirmed: expert; one console 403 per load (round 1's P1) |
| **Total** | **8/10** | Pass, no 0 |

**Could not check:** axe (not run here), a real screen reader, 200 % zoom, and the founder's unaided walk (D17/D20).
I did not re-run `gate-b`, `check_qa427_client_card.cjs`, `check_qa446`, `check_qa445_every_part_browser.cjs` or
`check_qa439_question_order_api.ts`.

## Questions (left-out work, P-582)
* I agree with the PR's Question 1: keep the "full name" move here, and leave QA-440 open for the life-insurance
  question.
* Rows still needed:
  * round 1's P2 (gate the per-person sex-identifier questions on the application's request);
  * F-P1 (a section of their own for the case-level facts now in Personal details).

**Verdict: Approve.** No open Important. F-N1 and F-N2 can stay as they are.

Fresh reviewer: Approve 444f5880f92a05fdba14d4e682170566cc237fe9
