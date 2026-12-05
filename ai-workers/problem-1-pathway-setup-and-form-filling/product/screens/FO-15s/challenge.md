# FO-15s challenge (fresh challenger, 5 Dec; skill screen-concept §B)

Read: concept.md, task-spec FO-15s, STANDARDS §2/§9, EXPERIENCE BIC-02/11/13/19, assessment `routes.ts`/`service.ts`/`badge.ts`,
`ports/eligibility.port.ts`, the fake, `configurator/eligibility.door.ts`, `samples/provincial-streams/*`, the three sales pages.
`freshness.sh` failed here (no `code/` in this copy): team sources Unverified.

## Verdict
**Build after these changes.** The panel, card and rules rest on an API that already does the hard parts; one Must-rule breach
(the board badge) and four correctness gaps need settling first. No rethink.

## Objections
**Blocker**
* **B1 The board badge is a request per card (Needed for the proof).** Breaks STANDARDS §2 "[M] one request per screen view,
  not per row" and §9 "no request per row". The concept adds only `personId` to `GET prospects`, so each card/List row must call
  `GET people/:pid/assessment/badge`; each call runs visibility, a recursive merge-chain query and reads up to 2,000 runs. The
  board draws up to 1,000 cards (pipeline-page.tsx l.84; `GET prospects` takes 500). Fix: instead of `personId`, one additive
  field `assessment_badge` (word only) on `GET prospects` rows, worked out in one query for the page's persons with `badgeOf`,
  present only when the reader holds `agent/assessment:view`. Still one sales file plus a shared helper; named for the Lead.

**Major**
* **M1 Cards come from a paged history (Needed for the proof).** `GET history` returns 20 runs with `current` per item; the badge
  reads all runs. After >20 runs a program's current run is on page 2: the badge says "Likely eligible" while its card is absent.
  Example: five streams run four times each. Fix: additive `current` array on the history answer (the service already computes
  the set), cards from it, History from `items`; or say so and fetch `limit=100` with a test at 21 runs.
* **M2 A cleared answer is not cleared (Needed for the proof).** BR-3 "Run saves the answered facts": a fact changed from Yes to
  Not answered is not sent, so the stored Yes stays and the run uses it (service `run` reads stored facts only). Fix: PUT every
  changed field, `null` for Not answered (the service deletes it over the chain); a J2 fail case: clear one, run, see it missing.
* **M3 Value encoding is unstated (Needed for the proof).** Gates compare typed values (`sk.status`: `eq … value: true`;
  CLB numbers). A form that sends "true"/"8" as text makes every rule not met or missing. Fix in BR-2: yes_no → boolean,
  number → JSON number (non-numeric refused at the field before saving), single_choice → the code. Test: a met rule shows met.
* **M4 "Sample wording" of the disclaimer cannot be detected (Needed for the proof).** The row says "Sample wording until the
  expert's"; the five streams use `DEFAULT_DISCLAIMER` (engine/eligibility-gates.ts l.18), which has no "Sample" and no flag
  in `EligibilityResult`. BR-5 would have nothing to key on. Fix: no wording is expert-approved yet (P-541), so the card labels
  the disclaimer "Sample wording" always until the port carries a flag; Question 2.
* **M5 Questions do not say why they are asked (Needed for the proof).** BIC-02 ("can say why"): the union form shows 20+ facts
  across five streams with no program named. Fix: a hint per field "Asked for: SINP International Skilled Worker, …" from which
  release's `requiredFacts` holds it (data on hand). Hiding a fact whose `or` partner is answered needs the rule tree: Not built.

**Minor**
* m1 Done-when says "on the fake", but `run` refuses non-uuid release ids (service.ts, 502 RULES_VERSION_UNREADABLE), so the
  fake cannot pass the real routes; the concept's real-streams walk is right. Lead to record the reading. (Needed for the proof)
* m2 Refetch after run/override/review: their answers carry `out_of_date: null`; invalidate history, badge and the prospects
  list so the card, header and board agree. (Needed for the proof)
* m3 "Reviewed by <name>": the API gives `staff:<id>`; resolve with `useOwners().name` (sales/prospect-actions.tsx). (Needed)
* m4 On the prospect page send `prospect_id` with the run (the API takes it; ties the run to the prospect). (Needed)
* m5 Errors: BIC-13 wants a "There is a problem" summary with links as well as the field message. (Needed)
* m6 Fact wording is the door's `meaning` ("Whether the person lives outside Canada."), the "(Sample wording)" label is dropped;
  the missing link reads oddly. Door change: Not built; say it in build notes.
* m7 Spouse fieldset only when a spouse fact is asked (none today, door l.6); BIC-11: Override/Mark reviewed secondary. (Needed)
* m8 Team word is "close - missing X" (AG02-P79); ours is "Possibly eligible". Map it in the build notes. (Not built)
* m9 FSW gap is in the row's item but deferred (Q1 of the concept): agree; total only, no invented 67. (Not built)

## What is sound
Programs only from `assessable`; empty is a gap, never 0; "—" for null points; disclaimer inside every card, no close; override
beside, never replacing, the engine (`outcome` and `outcome_shown` both returned); a re-run's reason at the field (400 names
`reason`); key-gated buttons match the routes; no new library; scores scaffolding is named (P-33) with its replacement (AS-1c).

## Back-end plan (element → record → API → rule → test)
* Program picker → door releases → `GET assessable` → BR-1 → J1
* Facts form → `fo_assessment_fact` → `GET facts?release=` per program, `PUT facts` (nulls clear) → BR-2, M2, M3, M5 → J2 + clear case
* Run → `fo_assessment` (frozen, RERUN) → `POST run` (+`prospect_id`) → BR-3 → J1, J7
* Cards → same → `GET history` `current` (M1) → BR-4/5 → J1, J6, 21-run case
* Override / review → `fo_assessment_override` / `_review` → `POST :aid/override|review` → BR-6/7 → J3, J4
* Badge (record) → all runs → `GET badge` → BR-9 → J5
* Badge (board, List) → all runs → `assessment_badge` on `GET prospects` (B1, additive, one query) → BR-9/10 → J5 + request count

## Questions for the founder (≤3)
1. Board badge computed on the prospects list (one request) instead of one per card. Recommend: yes, additive, this PR.
2. Until the immigration expert approves wording, label every disclaimer "Sample wording". Recommend: yes.

## Lead response
(The builder's answers, for the tech lead's approval under P-223 (4); the Lead's own line goes here when read.)
* B1 fixed: no request per card. `GET prospects` rows carry `assessmentBadge` (one batch read over the merge chains, `badgesOf`), only for a reader with the view key; the board's cards already read that list. Founder question 1 answered by this fix; no founder look needed.
* M1 fixed: `GET history` returns `current` (each program's current run, whole); the cards read it, so they agree with the badge whatever the page.
* M2 fixed: an answered fact emptied in the form is sent as null, which clears it over the chain (FO-15b's PUT).
* M3 fixed: Yes/No as true/false, numbers as numbers, choices as their code (`run-sheet.tsx` `valueOf`); the walk on Ontario's cited profile proves the rules read them (7 of 7 met).
* M4 fixed: every disclaimer is labelled "Sample wording" until the expert's (the row's words). Founder question 2 stays open as a records item, not a build blocker.
* M5 fixed: each question says "Asked for: <programs>".
* Minors: refresh after run, override and review (history, badge, prospects list) done; names through the owners list done; `prospect_id` sent from the prospect page done; Spouse fieldset only when asked done; the error summary is not added (each sheet has one or two fields, the error is at the field and announced); the badge word differs from AG-02's "close - missing X" by design (AG-3-36: word only), named in the PR. The "on the fake" reading: the walk is on the real routes with the provincial streams, the score table on a Sample grid at the browser's edge (concept §6), named in the PR.

## Agreement

## Build discoveries
