# PL-17 SHORT-FAMILY-Q: review round 1

Head reviewed: `0c0db6b725a5c89ce5da9ee27738f38f1f797a59` (branch `claude/hopeful-hopper-huuemq`), diff `067b82831f..0c0db6b725`.
Row: PL-17 (R1.80, the compressed plan; UX-12, the UX audit's plan-to-9 item; CR-360). Copy: isolated :4430, finished story, never :4400. US$0.

**1 Important, 1 Nit, 1 Pre-existing.** Verdict: Ship after fixes. Not a risky PR (no money, permissions, schema or CI).

## What I checked and how
* The code: `engine/runtime/client-parts.ts`, the `caseView` hook (`case.ts:608-611`), the notice in `questionnaire.tsx:688`, and both tests.
* Everything that reads the "sqr" (client) view's section keys:
  * `api/src/runtime.ts`: `clientView`, `linkView`, `documentChecks:678-686` (finds the part by fact, so it is right), `saveNoneApply:962` (group key kept), and the re-confirm at `:881`.
  * `api/src/person-link.ts:136` `progressOf` (counts parts) and `engine/runtime/preview.ts:116` (`questionsFor` counts section|fact; facts are unique per person, checked live).
  * In `questionnaire.tsx`: add-row and none-apply send `part.section`, which is still the group key; `partChecks`; the QA-445 pin; `nextNotDone`.
  * `case.ts` `noAnswerOrder` reads `partOrder:false`, which is not regrouped. All good.
* Tests run by me: `check_pl17_grouping.ts` **20/20, exit 0**; `check_case_engine.ts` **86/86, exit 0**.
* Live counts over all 95 client parts: each part's `missing` equals its required, shown, unanswered questions. No repeated
  label in a part, and no fact twice for one person. The summary has 467 questions, 312 answered, 0 missing.
* Journey test (reviewer role): `journey-test-reviewer-2026-12-11.md`, **8.5/10, pass**. 375 px walk; axe clean at 375, 1024 and 1440 px.

## Findings
**I1, Important: parts drop and questions move between parts after an answer (bug class: unstable partition; the
claim the tests do not prove).**
Steps on the finished story, as the client: change Client A's marital status from Married to Common-law (IMM 5409 now applies).
* The part "Your parent 1 (mother or father)" disappears; its questions join "Other documentary evidence (2 of 2)".
* Arjun Nair's 1-box part "Military service" (`military_service~1`) disappears; its question joins his
  "Statutory declaration of common-law union" part.
* The total goes from 95 to 96.

I set the answer back to Married and the parts matched the first read exactly. Before PL-17, an answer only ever added a section.
This contradicts the PR's "every part keeps its place" and the head comment at `client-parts.ts:10-11` ("never adds or
drops a part"). The tests prove that only for a SHOW condition (`check_pl17_grouping.ts:207`), not for a form that starts to apply.

Root causes:
1. `client-parts.ts:60-69` builds runs on the API's interleaved order, where a person's relatives sit between that
   person's own sections, and the inherited `inPartOrder` moves them after an answer. So a relative splits a person's run,
   while the client page shows them after the person (`byPerson`). Two 1-box parts the client sees side by side
   (Arjun's "Statutory declaration…" and "Military service") are therefore never joined.
2. `client-parts.ts:96` joins neighbours by running size, so a section an answer adds re-cuts every part after it.

Effects: the parts the client passed on this device lose their mark (`markPassed` is keyed by part), and "Part n of N"
shifts for the later parts.

Fix (root cause):
* Build each person's runs from their own sections only, with relatives always last, as `byPerson` shows them.
* Take the part boundaries from the questionnaire with no answers given (already worked out as `noAnswerOrder`), keyed by (person, fact).
* Put a question that only an answer brings in into its own section's part, or a new part of its own, without re-cutting the others.
* Add a `caseView` case whose answer makes a form apply, and show that every earlier part keeps its key and its questions.

**N1, Nit: a list part's title does not name the list (bug class: ambiguous heading).** `client-parts.ts:99` titles a
person's own list with its section title alone. At 375 px, "Personal details" (Part 35, Arjun Nair) follows "Personal
details (6 of 6)", and the page says only "Entries" (previous countries of residence). Fix: use the list's words, for
example "Personal details: previous countries of residence", from the group's first question or `listWords`.

**P1, Pre-existing:** `GET /api/demo/status` returns 403 for the client and the officer on every page, which gives console
errors in a walk. It comes from the demo frame, not this diff; it belongs in a later row.

## Questions for the tech lead (left out, P-582)
1. I agree with the PR's Question 1. On the finished story, "one part per relative" and "≤ 5 boxes per part" cannot both
   hold: a parent has 7 questions, siblings 8 and jobs 7. So the row's Done-when line "every client part has ≤ 5 answer
   boxes" is met only outside relatives and lists. The PR names this and does not hide it, so it is not a finding. The Lead decides the follow-up row.
2. The row's touch list names `engine/runtime/questionnaires.ts` and `web/src/modules/portal/`. The PR changes `case.ts`
   and `web/src/runtime/questionnaire.tsx` instead, and explains why. I accept the reason: the client's parts come from `caseView`.

## D1–D20 (1–5; one line each)
D1 4: does the row's job; the cap exception is named (Q1) · D2 5: same facts and answers, live and in property 3 ·
D3 5: one pure module, no copy of a fact · D4 4: hidden questions keep their part, but I1 · D5 3: I1 (parts move after
an answer); reload is fine · D6 n/a · D7 n/a (no AI) · D8 4: "Part n of N · title" · D9 5: Save and continue, and the
overview at the end · D10 3: N1 · D11 4: Saved and Done chips; I1 shifts N · D12 5 · D13 5: axe clean at 3 widths,
keyboard path · D14 5: team components · D15 4: a part in 0.4 s · D16 3: good properties, but none for a form that
starts to apply (I1) · D17 simulated only · D18 n/a · D19 4: the client view, the adult's link and the progress lines
share the parts · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6; case-side client screen)
BIC-01 ask once: Met (no fact twice for a person) · 02 asked for a reason: Met (Why we ask unchanged) · 03 no stale answers: N/A ·
04 incomplete normal: Met · 05–09: N/A · 10 task list: Partly (statuses right, but I1 moves the list) · 11 one primary action: Met ·
12, 15–17: N/A · 13 errors where they happen: Met (unchanged) · 14 help in place: Met · 18 states: Met (new "Nothing to
answer here for now") · 19 low load: Met (≤ 5 boxes outside lists and relatives) · 20 accessible: Met (axe, keyboard; 200 % not walked).
Evidence: the journey report; screenshots at 375, 1024 and 1440 px are in the reviewer's scratchpad (git-ignored).

## Could not check
* `graph.mjs`: it rewrites `qa/GRAPH.md`, and this review may write only its own two files.
* `check_preview_sets.ts`: it needs its own isolated copy (:4436).
* 200 % zoom, a screen reader, `JOURNEY_STRICT=1` (LCP and CLS), and two tabs saving the same part.

**Verdict: Block** until I1 is fixed (in REVIEW.md's words: Changes, an open Important with a clear fix).
To fix: I1. Optional: N1.

Reviewer: Changes 0c0db6b725a5c89ce5da9ee27738f38f1f797a59

## Round 2 (diff only: `0c0db6b725..37f711e286`; REVIEW.md §6)
Head reviewed `37f711e2867ba7d8e42572f0d59f8fc39e4192c4`; `c3388879b3` on top adds one records line (`pr-comments.md`), no code. **0 Important, 1 Nit, 0 Pre-existing** (new). Verdict: Ship.
* **I1 (unstable partition): fixed, root cause.** Parts are cut once on the no-answer questionnaire (`case.ts:611-614`, cached `noAnswerParts:661`) and each answered question keeps its base part (`client-parts.ts:132-155` `byBase`). Live on :4430 as user-P: Client A Married → Common-law gives 107 → 108 parts, 0 questions moved, 0 part keys gone, keys unique (one key comes back: `other_documentary_evidence~1`, 3 boxes); Married again gives parts identical to the first read (keys, titles, facts). Married → Single, and the spouse's "national identity" and "military service" Yes/No each No → Yes → No: 107 parts, 0 moved. The reviewer's other case is gone: Arjun Nair's 1-box "Military service" is now Part 50 "Statutory declaration of common-law union · Military service" (2 boxes, 375 px screenshot), the same after Common-law. Mutation (scratch copy): `clientParts(view)` without the base fails "caseView 4 (review I1)" (25/26). Checks: 0 point to a missing part or to a part without their fact (both reads). **N1: closed** ("Personal details: list", `client-parts.ts:72`; the page lists what each entry asks).
* **N2, Nit: the per-person run is not proved by a test (bug class: a claim no test proves).** `client-parts.ts:86-87` (a relative between a person's sections no longer splits the run; the PR body claims it under "Review"). Putting back relative-split runs still passes 26/26. Not Important: I1's steadiness comes from the base and holds without it; only the 1-box join is lost. Fix: a property or a caseView case with a relative between two short own sections, asserting they share one part.
* **No regression found:** keys unique on every read, relatives one part each (9), lists whole, summary 467/312/0 and back. The page's order is unchanged (`byPerson` sorts by person already). Cache key is the order's (`noAnswerKey`); adding a person makes a new base, as a new person did before.
* **Tests by me:** `check_pl17_grouping` 26/26, `check_case_engine` 86/86, `check_pl17_grouping_browser.ts 4430` 21 passed, 0 failed (N = 107 on all 107 parts at 375 px; axe clean at 375, 1024, 1440 px).
* **Question 2 (cost), my judgement: accept.** Own non-list parts by visible boxes: 1 → 9, 2 → 19, 3 → 20, 4 → 18, 5 → 8. A short part is one more tap; a total that jumps is QA-388, the client's own complaint. A later re-pack row (the PR's suggestion) is the Lead's call.
* **Journey (reviewer role) round 2: 9.5/10, pass.** Plain words and feedback rise to 1 (N1, I1); speed stays ½ (`JOURNEY_STRICT=1` not run). Score kept here: the round brief allows only this file.
* **Data:** my answers are set back (values equal the first read). The spouse's two Yes/No answers went from VERIFIED to DECLARED (a client re-answer); the officer can confirm them again.

Reviewer: Approve 37f711e2867ba7d8e42572f0d59f8fc39e4192c4
