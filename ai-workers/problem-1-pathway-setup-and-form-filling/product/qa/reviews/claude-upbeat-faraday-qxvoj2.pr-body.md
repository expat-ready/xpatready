Title: forms: C6.2, C4.9 — QA-439 each person's deciding answers first, each gate before its details (QA439-DECIDERS-FIRST)

No migration. No shared contract changed (`contracts/workspace.ts` unchanged). `api/src/studio.ts` unchanged.

**Open Major bug QA-439 (client questionnaire order).** Row `QA439-DECIDERS-FIRST` (forms + runtime; Item C6.2 client questionnaire, C4.9 who fills). Live AI off, US$0.

Fixes: QA-439

## What changed, in plain words
In the client's questionnaire each person's list now starts with their Personal details (the date of birth and marital status the forms wait for), the application's own parts come right after the principal's, and each yes/no or choice question comes before the details it opens. Before: Client A's list began "National identity document, Signature" (Study permit: "National identity document, US PR card"); the Study permit child's began "Details of intended study in Canada"; a child born 2024 and Single kept "Statutory declaration of common-law union"; "The type of IRCC document" came before the request it belongs to, "Details of who pays" before "Who will pay"; the Study permit minor's "Custodianship declaration" came before Client A's date of birth.

1. **Test-only first commit** (ec8ad0321b): `tests/qa/check_qa439_deciders_first.cjs` matches split part names ("Personal details (1 of 8)", "Signature · US PR card", "…: list") and the client's own question words (PL-16: "Is this a request to change…", "Are you 17 or younger…"). Real failures stayed red: **10 PASS, 8 FAIL**. Its old exact match had hidden one: check 4 passed only because "Custodianship declaration" was inside a joined part name.
2. **Engine order** (`engine/runtime/case.ts` decidersFirst): a person's part that holds a screening question (an answer a form waits for) comes before the sections the author chose; those keep their own order after it (a chosen section that holds a screening question too keeps its place among them). Read from the release, nothing per program (P-319).
3. **Client order** (`web/src/runtime/questionnaire.tsx` byPerson, overview): the application's parts come right after the principal's, as the engine already orders them (Lead 26 "main applicant first"). The web put the application first, so the minor's custodianship came before Client A's date of birth. The Agent view and its tabs keep the application first (`staff`).
4. **Cited gates as data** (`samples/form-field-gates.json`, B107): IMM 1294 (06-2026) 6 b) "Other" is written only when 6 a) is Other (the form's own exit script); IRM 0002 (03-2021)'s document choice only when the request is ticked (its printed sentence; the form has no script for it, said in the cite). #1643's M2 rule reads these gates, so "Who will pay" and the request come before their details. Sample, Unconfirmed: expert.
5. **Two questions asked beside the person's own** (`samples/asked-beside.json`, new checkpoint step `098-asked-beside.ts` with its pure reader `_asked-beside.ts`, through Studio.placeField as the author): "full name" beside the given names (the library had put it in IMM 5409's section, so the 2024 child kept the common-law part for their name alone; QA-440's note), and the Study permit child's "studies six months or more" beside the date of birth (it decides most of the child's Personal details and sat alone in the chosen section). Still rule only, so only the people its rule decides are asked it (`engine/render.ts:342`). Only the section changes; who fills, words and conditions are kept.
6. **Parts keep their place while the client answers** (`engine/runtime/client-parts.ts`): the client's parts keep the order they had with no answers (`PartMap.order`). Before, a part whose first questions an answer took away (Married takes the common-law questions out of "Statutory declaration of common-law union · Military service") was sorted again behind "Military service: list". `check_qa439_question_order_api.ts` found it (30/32 → 32/32). The PL-17 check gains a property and a fixed case with a fail-before.
7. **Two checks follow the new order** (test changes, with reasons): `check_qa445_save_and_continue.cjs` opens "Details of visit to Canada" from the overview, because the application no longer comes first for the client; `check_qa445_every_part_browser.cjs` mirrors the client's order (the application after the principal); `check_qa446_confirm_counts_browser.ts` picks a free-text answer of the application, not a coded choice (`case.service_language`), which the moved order put first. On main each passed; each passes here.
8. **Review round 1 (49e3b537c6, Changes)**, fixed in 80b12b85ed and the commit after it:
   * I1: the application's parts came between the principal and the principal's own parents (+0.25 against a relative's +0.5; B128). Now one rule, `engine/runtime/person-rank.ts`, read by the engine (`case.ts`) and the client's screens (`questionnaire.tsx` personAt): the application comes after the principal and theirs (+0.75). Staff views keep the list's order. The two CommonJS checks keep a copy at +0.75 (Nit N1: they cannot import the `.tsx`); `check_pl17_grouping_browser.ts` now imports the shared rank (it kept the old application-first order, and at +0.75 compared the wrong parts: 21/22 → 22/22).
   * I2: a part an answer adds was untested; a fixed case now places it right after the part before it (the reviewer's mutation, `k: 1e9 + step`, fails it: 31/32).
9. **Review round 2 (35d9b8e3ba, Block: R2-I1)**: the shared rank put a subject not on the people list (the Agent view's "The representative") last, where the screens' `findIndex` had put it first; the Agent view's tabs and QA-417's "to confirm" tabs moved. Fixed: `personRank(people, caseFirst, unknownAt)`; the screens pass -1, the engine keeps `people.length`. Pure lines added (21/21); on a fresh copy the Agent view's tabs read "The representative [active] | The application | Sample Applicant A | Sample Spouse A | Sample Child T", as on main.
   * Pre-existing, not changed here: P1 `/api/demo/status` 403 on a client load; P2 each person's sex-identifier questions are asked before the application's "Is this a request…" (same class as QA-439, needs its own row); P3 as below.

10. **Full check, part 4 (65dc08690a): `check_bk16_family_forms_api.ts` 21/30.** That check compares the four other combinations' releases with a capture of main's (`tests/fixtures/bk16/other-combinations-main.json`). Change 5 moves "full name" into Personal details in the shared library on purpose, so each release differs by exactly that one placement (the CI log: placementsGone `statutory_declaration_of_common_law_union | person.full_name`, placementsAdded `personal_details | person.full_name`; sections and forms unchanged). Fix: the fixture is re-captured on a fresh copy of this branch, as PL-16c did on 12 Dec (d34cd6d883): the four placements lists, `release_fingerprint` and `snapshot_sha256`; `status_may_differ`, sections and forms unchanged; a `recaptured_qa439` note says why. Before 21/30 (as in CI), after 30/30, on the same fresh copy.

11. **Full check on f01186dfb4: parts 14 and 17.** Two browser checks took the application's first part as the client's Part 1. Since change 3, the principal's own parts (Personal details) come first. Both checks are fixed to find the application's part by its place; what each proves is unchanged:
    * `check_qa441_next_not_done_browser.cjs` (part 14; a STOP twice, waiting for "Funds available for the stay" on Part 1): (1) and (2) now edit the part that holds the funds (Part 29 on the finished story), not Part 1. In (2), Save and continue from it still reaches the part that needs fixing (Client A's Contact information, Part 22) past the done parts between, now going on and wrapping round (97 done parts). (3) and (4) are unchanged. One `no-unused-vars` suppression in `eslint-suppressions.json` goes with the unused `first`. Fresh copy: 14/14.
    * `runtime/check_runtime_r1c.cjs` (part 17; 12/15): a new step checks that Start opens Part 1, the principal's own. The walk then finds where the application's parts start (Part A, a step checks A > 1) and numbers its parts from A, so `Part 1/2/3/4` read `Part A/A+1/A+2/A+3`; every answer, error, Back and list step is unchanged. The R1 group run as CI does (setup_visitor_visa, then r1c, r1d, r1a on one fresh copy): r1c 144/144, r1d 98/98, r1a 100/100.

## Done when; stop after 3 tries
The row's own Done-when, word for word: "The check's match accepts the split part names (a test-only first commit, which leaves the real failures red: about 7 of 16), then the fix turns `check_qa439_deciders_first.cjs` 16/16 on a fresh isolated copy twice, at 1024 and 375; gate-b C6.2 and C4.9 packs stay green; `check_qa427_client_card.cjs` 12/12."

The full check has 18 lines: the row's 16 came from a run that stopped at check 4's old question words. Tries used: 2 on the row's check (the first fix left the Study permit child at 17/18); 1 on the parts-keep-their-order regression; 1 on review round 1; 1 on review round 2; 1 on the full check's BK-16 fixture; 1 on the full check's parts 14 and 17.

| Done-when line | Test | Result |
|---|---|---|
| test-only first commit leaves the real failures red | `check_qa439_deciders_first.cjs` at 1024 on ec8ad0321b | 10 PASS, 8 FAIL, exit 1 |
| the fix turns it all green, fresh copy, 1024 | same on a fresh isolated copy after round 1's fix (g439a) | **18 PASS, 0 FAIL, exit 0** |
| the fix turns it all green, fresh copy, 375 | same on a second fresh copy after round 1's fix (g439b) | **18 PASS, 0 FAIL, exit 0** |
| gate-b C6.2 and C4.9 packs stay green | `node tools/gate-b.mjs --kind code` after round 1's fix | exit 0; C6.2-application-type 8/8; C4.9 has no pack (NOT TESTED, as on main) |
| `check_qa427_client_card.cjs` 12/12 | fresh copy after round 1's fix (g427) | **12 PASS, 0 FAIL, exit 0** |

Also: walk at 1440 (the same check, fresh copy forms_walk): 18 PASS, 0 FAIL, exit 0. Pure checks: `check_qa439_deciders_first.ts` 21/21 (7 new), `check_b107_form_field_gates.ts` all passed (6 new, QA439-1..6), `check_qa439_asked_beside.ts` 8/8 (new), `check_pl17_grouping.ts` 32/32 (4 new; with the base order taken out 28/30; with an added part sent to the end 31/32). `graph.mjs --check` exit 0; `count-any` 413 (base 413); typecheck: no new type errors (15 known). Gate B's setup `setup_vv_m3.ts` printed 44/46 (S2w IMM 5476 signer, S7a fees route): neither reads a changed file.

Mutation: the application at +0.25 again fails the person-rank line (18/19). Taking `inBaseOrder` out of `clientParts` fails the 2 new PL-17 lines (28/30). The test-only commit is the fail-before (8 FAIL on main 017dfa78b7); each new rule has a fail-before line (`fail-before: with no screening question the author's chosen sections come before Personal details`; QA439-2, -4).

## Explainer
What changed: the order of the client's parts and of questions inside a part; two Sample gates; two questions' sections in the Sample library.
Why: QA-439 (Major), the founder wants Major bugs at 0.
What could break: a test that expects the application's parts first in the client's walk, or "full name" or "studies six months or more" in their old sections. Suites run on fresh copies: listed below.

Suites of the touched files (`--changed` selected every suite, because a step folder changed): each on its own fresh isolated copy (after round 1's fix where marked †):
* † `check_qa439_question_order_api.ts` 32/32 (main 32/32; 30/32 before change 6)
* † `check_qa446_confirm_counts_browser.ts` 45/45 (main 45/45)
* † `check_qa445_every_part_browser.cjs` 24/24 (a first run with 8 copies at once stopped on a fetch timeout; alone 24/24), † `tests/qa/check_qa445_save_and_continue.cjs` all passed (9)
* † `check_pl17_grouping_browser.ts` 22/22, `check_m3_c1_expected_lines.ts` 13/13, `check_c102_copy_values.ts` 19/19, `check_b107_representative_copies.ts` 28/28, `check_qa808_merged_messages.ts` 15/15, `runtime/check_runtime_r1d.ts` 98/98
* `runtime/check_qa296_imm5475.ts` 9/17 here and **9/17 on main** (017dfa78b7) with the same setup (setup_visitor_visa, then setup_vv_m3): the same 8 lines fail on both (its setup has no IMM 5475 for the principal; Client A may not save a name the officer enters), not this change.

Card unchanged: no module card names these files' entry points, tables or tests (`module-cards.py pr`: 0 modules touched; its one FAIL, `api/src/MODULE.cases.md` 41 lines, is on main).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs and branches (none name QA439 or DECIDERS), main's code and qa/BUGS.md; found PL-16-RELAND (#6041, the questions' words, not their order) and QA-388 (the jumping total), as the row says: none duplicate.
Docs read: none (no new library API)

On the demo: Demo › Load the configured checkpoint, open a Visitor visa family case as Client A (Client questionnaire): the list starts with Personal details for each person; "Request for a change of sex or gender identifier" asks the request before the document.
Cost: US$0.

## Seen, not changed here (for qa)
* IRM 0002's document choice shows as one option holding all five documents ("1 Certificate … / 2 Permanent Resident Card / …").
* The overview says "82 parts" while a part says "Part 30 of 76" (QA-388's total, Minor).

## Questions
1. **Answered by the tech lead (Lead 5, 13 Dec):** keep both "asked beside" moves here (the row's Done-when needs them); QA-440 stays open for its other questions, the life-insurance question unchanged.

## For qa: overlap with QA-440
Retest QA-440 against the new order: "full name" is now asked in Personal details beside the given names, so after Married the principal no longer gets a lone common-law part for it; the Study permit child's "studies six months or more" is asked beside the date of birth. QA-440's other questions (life insurance) are not changed here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowsNxQd4BFmt7QysxV
