# PL-16 CLIENT-WORDS: fresh review (round 1 of a fresh reviewer)

Head reviewed: `e91b06dff27c67c19b57ce122f3342fa79f7a6a0` (branch `claude/gracious-noether-pqh8x9`), diff `origin/main...e91b06dff2`.
Copy used: isolated :4461, database `xr_studio_pl16`, configured checkpoint, live AI off, US$0 (never :4400).

**5 Important, 2 Nit, 2 Pre-existing.** Verdict: Ship after fixes (Changes).

## What I checked and how
* Every client-view question on the 5 newest `pl16-*` cases (one per pathway, family of three) set beside the Agent view
  (`mode=agent`, user-O): 423 distinct (fact, official, client) triples, scripted in the scratchpad.
* All 43 `DRAFTED` wordings read against the official label each replaces (the library's meaning, which cites IRCC).
* Every rule-made wording (`yesNoQuestion`, `toWhom`) that differs from the official label, read by hand (~150 lines).
* `codeFor`: every option label in `p1/inventory/*.json` that matches the new `^[a-z]{1,3} \((.+)\)$` shape.
* Staff views: the callers of `caseView(…, "sqr")` and `useCaseView(…, "sqr")`, plus a live comparison of the views.
* `tests/check_pl16_client_words.ts 4461 xr_studio_pl16`: **37/37 passed, exit 0.** `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* Browser walk as Client A (journey test below), and a pick, save and database read.

## Findings
**I1, Important: object pronoun "they" (bug class: wrong pronoun case).** When the client answers for someone else, the
person in object position becomes "they", not "them". This is live in the client view on 4 pathways:
"what is the custody arrangement for they?" (`person.custody`), "held by they" (`person.government_position_*`,
`person.organization_activities_positions`), "as stated by they" (`person.trip_length_of_stay`), and the drafted
"May IRCC … contact they later …" (`person.consents_to_research_contact`). Causes:
`engine/runtime/client-words.ts:53` (the last `\bP\b` → `you` replace has no object form) and `:126` (`fromDraft` has no
`{them}` token; the draft at `:83` uses `{you}` as an object). This also breaks the PR's claim that "they" "takes the same
verbs as you, so one wording reads right for both". Fix: after a preposition or verb (`for|by|to|with|of|from|about|contact`)
map the person to `them`. Add `{them}` to `fromDraft` and use it at `:83`. Add a pure test that fails on `for they` / `by they`.

**I2, Important: drafted wording changes the question's meaning (bug class: wording changes meaning, P-170).**
`client-words.ts:104` `person.gender_identifier_differs_from_documents`. Officially the answer is compared with the
*current or earlier Canadian temporary resident document, and only with no Canadian document* with the passport. The client
reads "different from the one on your passport or earlier Canadian document". Someone whose Canadian document and
passport differ gets a different Yes/No, and "current" Canadian document is dropped. Suggested fix (20 words): "Is the
gender you choose different from the one on your Canadian visa or permit, or, if none, your passport?"

**I3, Important: consent narrowed (same class).** `client-words.ts:83` `person.consents_to_research_contact`. Officially
the client consents to contact "for research, performance measurement or evaluation". The client reads "for research"
only, so a Yes given here consents to more than the client was asked. Fix (18 words, with I1's `{them}`): "May IRCC, or
an organization for it, contact {them} later for research or evaluation of services {you} received?"

**I4, Important: scope of a background question narrowed (same class).** `client-words.ts:100`
`person.has_military_or_security_service`. The official clause "including non-obligatory national service, reserve or
volunteer units" exists so that reservists and national-service people answer Yes. "including voluntary service" drops
reserve and national service, and "civil defence" loses its noun ("unit"). Fix (20 words): "Have you served in any military, militia, civil defence unit, security or police force, including national service, reserves or volunteers?"

**I5, Important: "current" residence dropped (same class).** `client-words.ts:102` `person.lived_elsewhere_past_5y`.
Officially: a country "other than citizenship or **current** residence". The client reads "outside your country of
citizenship or residence", and a client may read "residence" as a former country of residence, which is exactly the case
this question exists to catch. That client answers No where the form's answer is Yes. Fix (18 words): "In the past five
years, have you lived over 6 months outside your citizenship and current residence countries?"

None of I2–I5 is caught by a test. The check counts words and the "Whether" opening, never meaning. The fixes are words
only. The meaning of each remaining draft is a Sample wording for the immigration expert (PR Question 1). I agree with
keeping them as Sample, but these four change the answer, so they are not left for the expert.

**N1, Nit: "(as saved)" option has no test** (`web/src/runtime/questionnaire.tsx:295`). It also now applies to every select
(any stale enum value), not just the three country lists. Fix: one browser check with a saved "IND" passport country.

**N2, Nit: inconsistent "you" on an adult's own link.** `case.ts:236` reads the application's questions as "they" when
`youAre` is set, while the drafted `case.*` words (`client-words.ts:116-122`) always say "you". This is read-only on the
link, so it is a Nit.

**P1, Pre-existing: the server stores any string for the three country facts.** The case shows "Atlantis", an HTML string
and "   " as a declared `person.citizenship`/`birth_country` (`client_canonical_answer`, case `6ff902a6…`, from earlier break
tests). The pick list is browser-only. This is for a later row (a server check against `COUNTRY_LISTS`, keeping
passport-read codes).

**P2, Pre-existing: official labels with jargon flow through unchanged.** Examples: "How the child is related to the
subject", "… between you and the form subject", "Your sex or gender marker". These are library labels, not this diff.

## The checks asked for
1. **43 drafted wordings:** 39 keep the official meaning; 4 do not (I2–I5); one has a grammar error (I1).
2. **Generic rules:** `yesNoQuestion` reads correctly on every live label I saw ("Do you hold…", "Is the residential address
   the same…", "Have they been issued…", "Is an interpreter requested…"); `toWhom` has the object-case bug (I1). Verb
   agreement ("you currently reside", "they intend") is correct throughout.
3. **`codeFor` (`p5/transforms.ts:91`):** no false match. The new clause is exact equality with the bracket's contents.
   Where the label is not that shape, `replace` leaves it as it was (the same as the existing `norm(l) === norm(c)`).
   Across all inventories, only the travel-document lists of IMM 0008, 1294, 1295, 5257 and 5710 have that shape, and
   each list has no duplicate inner name (Congo, Hong Kong and Macao are exact). The one other hit, `in (country)` in
   IMM 5409, is text, not an option.
4. **Staff views unchanged:** on all 5 cases the Agent-view `label` equals the client's `official` (0 mismatches), and no
   Agent view carries `official`. The representative review (`review.tsx:46`), eligibility (`eligibility.tsx:136`) and
   case page (`cases.tsx:397`) read `agent`. The case page's `sqr` read (`cases.tsx:408`) and `person-link.ts:136` use
   counts only. `QuestionField` with `officer` shows no "Why we ask" (`questionnaire.tsx:163`).

## D1–D20 and BIC (row-scoped)
No `concept.md` for this row: Done when is the bar. D17/D20 are simulated only. The checks this row touches:
BIC-02 (asked for a reason): Met, "Why we ask" on each visible question (33 on part 7) names the form or what it decides.
BIC-14 (help in place): Met, a titled "Why we ask" details element that opens by keyboard (Enter).
BIC-19 (cognitive load): Partly, part 7 holds far more than 5 inputs (pre-existing; not this row).
BIC-20 (accessible): Met for this change, axe 0 at 1440, 1024, 1024 at 200 % and 400 px; no sideways scroll; plain
words except I1. The other BIC checks are not touched by this diff (N/A).

**Journey score (reviewer's, one per check): 8/10**, in `journey-test-reviewer-2026-12-08.md` beside this file.
## Could not check
A real screen reader. An intended client's unaided walk (D17/D20, the founder's). The official PDFs themselves: I judged
meaning against the library's cited labels, which the Agent view shows.

Reviewer: Changes e91b06dff27c67c19b57ce122f3342fa79f7a6a0
