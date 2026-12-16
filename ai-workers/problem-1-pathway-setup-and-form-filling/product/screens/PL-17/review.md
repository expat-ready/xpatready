# PL-17 SHORT-FAMILY-Q: review round 1

Head reviewed: `0c0db6b725a5c89ce5da9ee27738f38f1f797a59` (branch `claude/hopeful-hopper-huuemq`), diff `067b82831f..0c0db6b725`.
Row: PL-17 (R1.80, the compressed plan; UX-12, the UX audit's plan-to-9 item; CR-360). Copy: isolated :4430, finished story, never :4400. US$0.

**1 Important, 1 Nit, 1 Pre-existing.** Verdict: Ship after fixes. Not a risky PR (no money, permissions, schema or CI).

## What I checked and how (round 1, condensed)
* Code: `client-parts.ts`, the `caseView` hook in `case.ts`, the notice in `questionnaire.tsx`, both tests, and every reader of the
  client ("sqr") view's section keys (`api/src/runtime.ts` clientView, linkView, documentChecks, saveNoneApply, re-confirm;
  `person-link.ts` progressOf; `preview.ts` questionsFor; add-row, none-apply, partChecks, the QA-445 pin, nextNotDone). All good.
* Tests: `check_pl17_grouping.ts` 20/20, `check_case_engine.ts` 86/86. Live: each of 95 parts' `missing` = its required, shown,
  unanswered questions; no repeated label in a part, no fact twice for a person; summary 467 / 312 / 0.
* Journey test (reviewer role): `journey-test-reviewer-2026-12-11.md`, **8.5/10, pass**; axe clean at 375, 1024 and 1440 px.

## Findings (round 1)
**I1, Important: parts drop and questions move between parts after an answer (unstable partition; a claim the tests do
not prove).** Client A Married → Common-law dropped "Your parent 1" and Arjun Nair's 1-box "Military service" and moved their
questions; total 95 → 96. Root causes: runs built on the interleaved order (a relative splits a person's run) and joins by
running size (an added section re-cuts later parts). Fix: cut on the no-answer questionnaire, keyed by (person, fact); a
question only an answer adds goes to its own part; a `caseView` case where a form starts to apply.
**N1, Nit: a list part's title does not name the list (ambiguous heading).** `client-parts.ts:99`. Fix: name the list.
**P1, Pre-existing:** `GET /api/demo/status` returns 403 for the client and the officer (the demo frame), console errors in a walk.

## Questions for the tech lead (left out, P-582)
1. "One part per relative" and "≤ 5 boxes per part" cannot both hold (a parent has 7 questions, siblings 8, jobs 7); the cap is
   met outside relatives and lists. Named in the PR; the Lead decides the follow-up row.
2. Touch list: `case.ts` and `questionnaire.tsx` changed instead of `questionnaires.ts` and `modules/portal/`; reason accepted.

## D1–D20 and BIC (round 1, condensed)
D1 4 · D2 5 · D3 5 · D4 4 · D5 3 (I1) · D6 n/a · D7 n/a · D8 4 · D9 5 · D10 3 (N1) · D11 4 · D12 5 · D13 5 · D14 5 · D15 4 ·
D16 3 (I1) · D17 simulated only · D18 n/a · D19 4 · D20 simulated only. BIC: 01, 02, 04, 11, 13, 14, 18, 19, 20 Met; 10 Partly (I1);
03, 05–09, 12, 15–17 N/A. Could not check: `graph.mjs` (rewrites GRAPH.md), `check_preview_sets.ts` (own copy), 200 % zoom, a
screen reader, `JOURNEY_STRICT=1`, two tabs saving the same part.

**Verdict: Block** until I1 is fixed (in REVIEW.md's words: Changes, an open Important with a clear fix).

Reviewer: Changes 0c0db6b725a5c89ce5da9ee27738f38f1f797a59

## Round 2 (diff only: `0c0db6b725..37f711e286`; REVIEW.md §6)
Head reviewed `37f711e2867ba7d8e42572f0d59f8fc39e4192c4`. **0 Important, 1 Nit, 0 Pre-existing** (new). Verdict: Ship.
* **I1: fixed, root cause.** Parts cut once on the no-answer questionnaire (`noAnswerParts`) and kept per (person, fact) (`byBase`).
  Married → Common-law → Married: 107 → 108 → 107 parts, 0 questions moved, 0 keys gone, back identical; mutation without the
  base fails "caseView 4". **N1: closed** ("Personal details: list").
* **N2, Nit: the per-person run is not proved by a test (a claim no test proves).** `client-parts.ts:86-87`; relative-split runs
  still pass 26/26. Fix: a case with a relative between two short own sections, asserting they share one part.
* Tests: `check_pl17_grouping` 26/26, `check_case_engine` 86/86, browser walk 21/21. Question 2 (107 parts, short ones): accept.
* Journey (reviewer role) round 2: **9.5/10, pass**. Answers set back.

Reviewer: Approve 37f711e2867ba7d8e42572f0d59f8fc39e4192c4

## Fresh reviewer (whole head; REVIEW.md §6)
Head reviewed `de2c2efce48cbd86ab784151e94b44bf1cc9c2f2`, whole diff `067b82831f..de2c2efce4`, isolated :4430 (finished story)
and my own copy :4437. **0 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship. Not a risky PR.
* **Order change (QA-439, `client-parts.ts:128-132`): right.** Within a person the order equals the old `byBase` order (bucket
  creation = first question in the person's view order); it only changes the API's order across people, which the page re-sorts
  by person (`questionnaire.tsx:421` `byPerson`), so the client's "Part n of N" sequence is unchanged. Live, Married → Common-law:
  one part added (`other_documentary_evidence~1`), 0 questions moved, every other part keeps its relative order; Married again gives
  the first read exactly (keys, titles, facts, order). `check_qa439_question_order_api.ts 4437`: **32/32** on this head.
* **Screening cut (`client-parts.ts:113`, `case.ts:613`): right.** Only the no-answer cut uses it, so parts stay steady; Client A's
  date of birth and marital status are now in "Personal details (1 of 8)" (Part 6). Pieces stay ≤ 5.
* **Claims hold live (user-P, 107 parts):** keys unique; own non-list parts ≤ 5 boxes (sizes 1:4, 2:14, 3:15, 4:23, 5:18); 9
  relatives, one part each; longest part 8 (a list); no fact twice for a person; checks 0 dangling; every part's `missing` = its
  required, shown, unanswered questions; summary 467 / 312 / 0. QA-388 (the total does not jump): N = 107 on every part opened.
* **Test edits.** `check_qa441_next_not_done_browser.cjs:83,92,97`: not weakened (the email's part found by its fact; the target
  must still start "Contact information" and the landing must equal its number and title). QA-445: see N4.
* **N3, Nit: the engine test pins neither new rule (a claim only a slow suite proves).** In a scratch copy, removing the sort
  (`sections = out`) or the screening split each still pass `check_pl17_grouping` 26/26. They are proved only by the QA-439 API
  suite (32/32 here; the commit says it failed before, not rerun by me on the old code). Fix: a `caseView` case with a screening
  question late in a 6+ question section (asserting it lands in piece 1) and two people whose sections interleave.
* **N4, Nit: QA-445's setup answers outside the part pressed (test setup broader than its header).**
  `check_qa445_every_part_browser.cjs:46` matches `<key>~*`, so on a bare-key part (e.g. "Personal details: list") it answers all
  eight pieces, later ones too; the header (lines 8-9) says the part's own questions. Assertions are unchanged, but those later
  pieces are then skipped as done and never walked as "parts that pass". Fix: exact key (every part has its own key now), or say why.
* N2 (round 2) stays open, unchanged.
* **P2, Pre-existing: "Date you married or began the common-law relationship" comes before "Current marital status"** inside
  Client A's Part 6 (the case view's own order; QA-439 point 3 and QA-447 W4, already open). This head puts both on one screen.
* **Tests by me:** `check_pl17_grouping` 26/26, `check_case_engine` 86/86, `check_b128_relatives` 20/20,
  `check_pl17_grouping_browser.ts 4430` 21/21 (B0 runs only when it loads the story: the builder's 22), QA-439 API 32/32.
  Not rerun by me: QA-445, QA-441, pl16, c44 browser suites (the builder is running them).
* **D1–D20:** as round 2 (D5 and D16 at 4: steady parts proved; D17, D20 simulated only). **BIC:** as round 1, 10 now Met.
* **Journey (reviewer role): 9.5/10, pass.** 375 px: overview 0.5 s, a part 0.3 s; every part a keyboard button; axe clean at
  375, 1024, 1440 px (walk). Speed ½ (`JOURNEY_STRICT=1` not run). Console: P1's 403 only. Answers set back (identical read).
* Could not check: 200 % zoom, a screen reader, `graph.mjs` (rewrites GRAPH.md).

Fresh reviewer: Approve de2c2efce48cbd86ab784151e94b44bf1cc9c2f2

## Fresh reviewer (test edits, 2b40701ef5; diff de2c2efce4..HEAD on the two suites only)
0 Important, 2 Nit, 0 Pre-existing. Not weakened: every `step`/`ok` is kept with the same values (c44: the five types, the tier-1
fail, gap words, both data checks, officer; pl16: "Atlantis … not on the list", pick list > 200, "Israel (as saved: ISR)"). c44's
data checks still read stored answers by API after the per-part "Save and come back later", so they now also prove that save.
A missing question still fails loudly (pl16 `ok(citFound …)`; c44 the next `shows`/`evaluate`). Walk of ≤ 60 parts: fine (stops
on the first hit; reruns by me: c44 33/33 in 49 s, pl16 60/60 in 142 s).
* **N5, Nit: screenshot name no longer matches its state.** `check_c44_question_types_browser.cjs:111` still saves
  "client-new-types-empty", but by then four types are answered and only the history part shows. Fix: rename it, or take one per part.
* **N6, Nit: pl16's page checks now cover one part only.** `check_pl16_client_words.ts:212-220` ("Why we ask", axe, sideways)
  run on the birth part; if citizenship sits elsewhere, its part is no longer checked. Fix: run axe on the citizenship part too.

Fresh reviewer: Approve 2b40701ef5afce6b2849711bd5aa6b5c751621ff
