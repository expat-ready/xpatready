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
Reviewer (round 1): Changes e91b06dff27c67c19b57ce122f3342fa79f7a6a0

## Round 2 (diff only, `git diff e91b06dff2..995bae4cca`)
Head reviewed: `995bae4ccaee55a20826b86b6b8eadb0e01be056`. Isolated copy :4481, database `xr_studio_rv_pl16b` (stopped and
removed afterwards), configured checkpoint, live AI off, US$0 (never :4400).

**1 Important, 2 Nit, 0 Pre-existing.**

### What I ran
* `tests/check_pl16_client_words.ts 4481 xr_studio_rv_pl16b`: **48/48 passed, exit 0** (was 37; 11 new checks).
* Filler suites that read `codeFor`: `check_forms_b81_not_on_form.ts` 41/41, `runtime/check_case_engine.ts` 86/86.
* `TRAVEL_DOCUMENT_LINE` probe: 212 codes, one short code (`D`, Germany); no clash with sex, yes/no or province codes.
  `GBR` and the other `GB*` lines do not match a name on the citizenship list, so `codeFor` falls through to the old path
  (it returns only on a hit).
* A scan of the client views on the 5 new `pl16-*` cases: 0 "waiting for", 0 fact keys in "Why we ask", 0 "for/by/to/
  contact … they".
* A browser walk (journey report `journey-test-reviewer-2026-12-08-r2.md`).

### Round-1 findings
| # | Status | Evidence |
|---|---|---|
| I1 (object pronoun "they") | Fixed, with a test | `client-words.ts:54-55` maps to "them" after a preposition or "contact"; `{them}` added to `fromDraft`. Pure test, plus a live scan with 0 hits. |
| I2 (gender identifier) | Fixed, with a test | "…on {your} Canadian document or, without one, {your} passport?" keeps the official order: Canadian document first, then passport. 19 words. |
| I3 (research consent) | Fixed, with a test | "research, performance measurement or evaluation" restored; reads "contact you about services you received" or "contact them about services they received". |
| I4 (military scope) | Partly fixed, see R2-I1 | national service, reserves and volunteers restored; "security organization" lost. |
| I5 (current residence) | Fixed, with a test | "outside {your} citizenship and current residence countries". |
| N1 ("(as saved)" untested) | Fixed, with a test | browser check at 1440 and 375 px on a saved "Atlantis". See R2-N2. |
| N2 (adult's link voice) | Fixed | `case.ts:436` makes the application's questions "you" in every view, matching the drafted `case.*` words. |
| B1 (Israel and Taiwan follow-ups) | Fixed, with a test | issuer keys are IRCC travel-document codes with names as labels (`client-words.ts:27-30`). API test: ISR shows the question and India hides it. In the browser, picking "Israel" stores `"ISR"` and shows "For this trip, will you use a National Israeli passport?". |
| B2 ("CHN" filled Hong Kong) | Fixed, with a test | `p5/transforms.ts:90-95` looks the code up in `TRAVEL_DOCUMENT_LINE` (the country's own line, `country-lists.mjs:27-32`) before the first-word match. "CHN" now fills 202, and the Hong Kong line is answered by its whole line. |
| B3 | Same fix as I1 | |
| B4 | Same fix as N2 | |
| B5 (fact key in "Why we ask") | Fixed, with a test | single-key form, see R2-N1. |
| B6 (off-list value not marked) | Fixed, with a test | "(as saved: not on the list, choose from it)". |

Staff views still use IRCC's wording. The test "Agent view keeps the official words" found 0 mismatches over 1628 client
questions, and its fail case still sees IRCC's long wording on the Agent view. The `codeFor` change only adds a lookup: a
miss falls through to the old path unchanged.

### New findings in this diff
**R2-I1, Important: the drafted military wording drops "security organization" (bug class: wording changes meaning,
P-170, same class as I4).** `studio/engine/runtime/client-words.ts:105`
`person.has_military_or_security_service` now says "…civil defence unit, security or police force…". The form's own
question (IMM 5257 schedule 1, 4 a) asks about service "in a security organization or police force", and the library's
label says "security organization" too. A "security force" reads as armed or uniformed service. Someone who worked for
an intelligence or state security agency, the case this background question exists to catch, can honestly answer No.
The sister wording at `:104` (`person.military_service`) keeps "security organization", so the two questions now
disagree. This came from my own round-1 suggested text, and I should have caught it then. The I2–I5 test at
`tests/check_pl16_client_words.ts:44` checks "civil defence unit" but not "security organization", so it passes.
Fix (20 words): "Have {you} served in any military, militia, civil defence, security organization or police force, including
national service, reserves or volunteers?" In the test, change `/civil defence unit/` to `/security organization/`. Both
the official label and the library's meaning say "civil defence", with no "unit".

**R2-N1, Nit: the "waiting for" strip covers one key only (bug class: partial pattern).** `client-words.ts:157` matches
`\(waiting for [\w.]+\)`, but `engine/render.ts:325` builds `waiting for ${c.missing.join(", ")}`. A condition that is
waiting on two facts would still show both keys to the client. I found 0 on the 5 pathways today. Fix: `\(waiting for
[^)]*\)`, and add a two-key case to the B5 test.

**R2-N2, Nit: a passport-read citizenship code is shown as "not on the list, choose from it" (bug class: misleading
message).** `web/src/runtime/questionnaire.tsx:327`. The passport read saves `person.citizenship` as the ICAO nationality
code (`engine/runtime/mrz.ts:164`, for example "ISR" or "D"). The citizenship list is keyed by name, so the client is told
to choose again, even though `codeFor` now fills "ISR" correctly (the new test at `check_pl16_client_words.ts:179`). At
400 px the select also cuts the text to "Atlantis (as saved: not on the list, choose fro…". Fix: show a saved
travel-document code by its list name (`TRAVEL_DOCUMENT_LINE` → inner name, when that name is on the citizenship list).
Or keep "(as saved)" for codes the filler accepts, and shorten the off-list text to "(not on the list)".

### Journey score (reviewer's, one per check): 9/10
In `journey-test-reviewer-2026-12-08-r2.md` beside this file. "Plain words" is now 1. "Correct data" stays at ½ because
of R2-I1.

**Verdict: Block** (round 2; an open Important goes to the tech lead). To fix: R2-I1. R2-N1 and R2-N2 are optional.

Reviewer: Block 995bae4ccaee55a20826b86b6b8eadb0e01be056
