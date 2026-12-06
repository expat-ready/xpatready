# FO-15s break report (independent breaker, 5 Dec)

Target: commit 89970405a0 (branch claude/peaceful-dirac-c7bj4b), concept BR-1..BR-10 and challenge.md. Isolated copy
`brk_fo15s` on :4565 (PLATFORM_IDENTITY=local, live AI off, US$0), data from `check_fo15s_assessment_browser.ts`
(45/45 passed here first), then my own API and Playwright probes. Scripts and screenshots stayed in the session scratchpad.
The copy has been stopped and its database removed.

## Verdict
**Fix before merge: 4 Major, 5 Minor, no Blocker.** The server holds every rule I attacked. What breaks is layout with long
text, the board badge once there are many runs, and the facts form rewriting values the person never touched.

## Major
**MJ-1 One long word in a note or reason widens the whole lead page to about 22,000 px (375, 1024 and 200 % zoom).**
Steps: run Ontario for a person; run it again with the reason `مرحبا` + 1,990 × "x"; Override with a 1,990-character reason;
Mark reviewed with the note 1,990 × "x"; open the lead and expand History. Measured `scrollWidth − clientWidth`: 22,625 px at
375, 22,496 px at 1024 and 22,280 px at 720×450 @2x (= 1440 at 200 %). The page H2 and the side column stretch with it
(screenshot: whole page shifted, "Enquiry" cut off). A pasted URL in a reason does the same thing on a smaller scale.
Cause: the override line, the review line and the History line have no `[overflow-wrap:anywhere]`
(`web/src/modules/front-office/assessment/assessment-panel.tsx:110`, `:111`, `:160-162`). The card title and rules already
have it. Should: wrap inside the card, with no sideways scroll at any width (concept §6).

**MJ-2 The board and List badge says "Not assessed" for an assessed person once the prospects' runs pass 20,000. The list also slows far past the budget.**
Steps: 499 Individual prospects (Sample), each person with 41 runs (20,468 runs in total, Sample clones); GET
`/api/front-office/prospects?type=INDIVIDUAL` as Owner. P-00001's row: `assessmentBadge: "NOT_ASSESSED"`. Its person's
`GET …/assessment/badge` says `POSSIBLY_ELIGIBLE`, and the lead's panel says the same. Cause: `badgesOf` reads
`take: 20000` runs newest-first across all rows (`api/src/front-office/assessment/service.ts:114`), so the oldest people's runs
are cut silently. Each run's full `result` JSON and its overrides and reviews are also loaded only to get one word, and
`by.set(k, [...by.get(k), r])` (`:116`) copies the whole array on every row. Timings for the same list: no view key 34–70 ms;
Owner with 5,000 runs 339–436 ms; Owner with 20,468 runs 1,278–1,672 ms. STANDARDS §9 sets a first view under 1 s. Should:
the badge must never disagree with the person's own badge. Work out each person's current run per program in SQL
(DISTINCT ON person/program) instead of truncating, and select only outcome, override label and missing facts.

**MJ-3 Running the form turns an unrecognised stored yes/no answer into "No" without anyone choosing it.**
Steps: `PUT …/assessment/facts` `{role: principal, key: <a yes_no key of Ontario>, value: "maybe"}` → 200 (FO-15b accepts
any JSON). Open Assess and choose Ontario. The field shows "Not answered" while its note says "Answered.". Press Run without
touching the field. The stored value is now `false`. Cause: `shown()` gives "maybe", which no `<option>` matches, so the
select shows the first option, "Not answered". The field still counts as answered, so the form sends it again, and
`valueOf` maps anything that is not "yes" to `false` (`run-sheet.tsx:16`, `:21`, `:73`, note `:148`). Should: a stored value
the field cannot show is flagged at the field and left unchanged unless the person changes it. Never send an invented "No"
into an eligibility run (BR-2: empty is a gap, never a "no").

**MJ-4 axe-core flags a serious WCAG 2.2 target-size problem on the "Answer:" links at 375 px.**
Steps: run Ontario with nothing answered (7 missing answers) and open the lead at 375×800. axe (`wcag22aa`) on
`[data-assessment-panel]`: `target-size` (serious) at `li:nth-child(7) > button[data-missing-link=
"person.months_cumulative_in_offer_position"]`. The links are buttons one text line high, stacked `gap-1`
(`assessment-panel.tsx:97`). The builder's walk axes British Columbia's 6 links and passes; 7 stacked links fail. Should:
axe clean in every state (concept §6, STANDARDS §7), e.g. at least 24 px per row or more space between rows.

## Minor
* **mi-1 A mistyped number deletes the stored answer without a word.** The fact `person.pnp_teer_category` is stored as 3.
  Reopen Assess, type "e" after the 3 (`value` "", `validity.valid` false), give a reason and Run. The panel closes, the run
  goes ahead, and the answer is deleted (`run-sheet.tsx:22`, `:73`, `:142`). Challenge M3 said "non-numeric refused at the
  field before saving". Should: refuse at the field and save nothing.
* **mi-2 When the server asks for a reason, focus does not move to the Reason field.** Steps: session A opens Assess on a new
  person and chooses Ontario, so no Reason field shows. Session B (Case Officer) runs Ontario through the API → 201. A presses
  Run → 400 naming `reason`. The field and message appear, nothing else runs, and only 1 run is stored, but
  `document.activeElement` is the dialog DIV (`run-sheet.tsx:84`). The same happens in mi-3. Should: focus the field the error
  names (BIC-13).
* **mi-3 "Run again" is worked out only from the History pages loaded so far.** Person: Ontario once, then 53 British Columbia
  runs. On a fresh load, Assess › Ontario shows no Reason field (0 found), and only the server's 400 brings it up. Cause:
  `ranBefore` comes from the paged `items` (`assessment-panel.tsx:374`), not from `current`, which the history answer already
  returns. Should: use `current`.
* **mi-4 "Show older" drops keyboard focus to the page body on the last page.** History holds 57 runs. Press Show older: the
  button unmounts and focus goes to BODY (`assessment-panel.tsx:166`). Should: move focus to the first newly loaded line, or
  to the summary.
* **mi-5 After MJ-3's "maybe", the field shows "Not answered" while its note says "Answered."** (`run-sheet.tsx:148`).
  The person gets two contradictory states for one answer.

## What held
* Wrong role through the API: Case Officer → Override 403. Billing and finance (no view key) → history 403 and run 403; its
  `GET prospects` rows carry `assessmentBadge: null` (0 of 1), and the builder's walk saw no `/assessment/` request.
* Wrong firm or person: a user of another Sample firm → history 404, and that firm's prospects carry no badge. Override of
  firm A's run through another person's path → 404.
* Reasons: a blank or invisible-only run reason is refused with 400 for all 9 variants tried (U+200B, ZWSP+ZWNJ+WJ, spaces
  and tab, U+00AD, U+FEFF, U+3000, U+2800, U+115F, U+3164), and so is an override with reason U+200B. An unknown override
  outcome → 400. The database CHECKs repeat these rules.
* Concurrent runs: two simultaneous runs of Ontario with no reason → 201 and 400 (`reason`); 1 run stored. Double-clicking
  Run in the browser → 1 run.
* Clearing an answer (challenge M2): Yes → Not answered + reason → the fact row is deleted, and the new card lists it as missing.
* Keyboard Override: Enter opens it with focus on Outcome. Escape closes it and focus returns to Override. Tab to Reason, type,
  Tab to Override, Enter → stored once, and focus returns to Override.
* Paging: 57 runs → 2 cards from `current` (challenge M1 holds), "History (50+ runs)" → Show older → 57.
* The badge is a word only: no digit on the card or in the List, as the builder's J5 checks also confirm.
* Merge chains: `badgesOf` roots match `chainOf` for a survivor; merges move prospects to the survivor (`duplicates/merge/service.ts:159-168`).
* Non-English text (Arabic, Cyrillic, CJK) is stored and shown; a 3,990-character CJK note wraps.

## Not tried or not applicable
* A missing-answer link on an out-of-date card (needs a second release).
* Merged-record answers in the browser (checked by reading the code only).
* Back and reload mid-action: my back step started from a direct load, so the result is not meaningful.
* Uploads and planted instructions: this screen has no upload, so they do not apply.
