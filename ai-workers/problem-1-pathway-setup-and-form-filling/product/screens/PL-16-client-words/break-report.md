# PL-16 CLIENT-WORDS: break report

Head `e91b06dff2` (branch claude/gracious-noether-pqh8x9). Isolated copy :4461, database `xr_studio_pl16`, configured checkpoint loaded, live AI off, US$0. Never :4400.
Scope: the PR body's claims (no `concept.md` for PL-16; the PR body's "Not in this row" items are not findings).
Cases used: Visitor visa `6ff902a6…` (Sample Applicant A `a1103c72…`, Sample Spouse A `e46b97ac…`, Sample Child T `a1372aef…`) and the four other `pl16-*` cases of the 01:4x load.

## Breaks

### B1 (Blocker): picking Israel or Taiwan from the new list hides IMM 5257's required passport follow-up for good
* Steps: as Client A, `PUT /api/runtime/cases/6ff902a6…/answers/a1103c72…/person.passport_country_of_issue` with each value, then read `GET …/questionnaire` (sqr).
* Expected: the passport issuer the client can now pick ("Israel", "Taiwan", the names `countryOptions` offers) asks "For this trip, will you use a National Israeli passport?" / the Taiwan PIN question.
* Actual: `Israel` → `person.national_israeli_passport` hidden=true; `ISR` → hidden=false; `ISR (Israel)` → hidden. `Taiwan` → `person.taiwan_passport_with_personal_id_number` hidden=true; `TWN` → hidden=false.
  The release's conditions are `{"op":"eq","field":"person.passport_country_of_issue","value":"ISR"}` and `"TWN"` (`section_question.predicate_json`, set by `api/src/features/checkpoint/combination/230-own-yes-no-follow-ups.ts:102`).
  The pick list never offers "ISR" or "TWN" (`engine/runtime/client-words.ts:27` strips the code), so after PL-16 a client can never meet the rule. The client's "Why we ask" still says "Asked only when the passport's country or territory of issue is Israel".
  IMM 5257's own script requires the box for code 206/203, which the filler now writes from "Israel"/"Taiwan" (`engine/runtime/mandatory.ts:64` then opens it as "needs an answer: check that answer"). Every Israeli or Taiwanese visitor gets a form copy that is never complete, with no question to answer.
* Not caught by `tests/check_pl16_client_words.ts`: it checks only that a name fills a box, never the conditions that read the same fact.

### B2 (Major, already there before PL-16; in the touched `codeFor` and the "(as saved)" claim): "CHN" fills Hong Kong
* Steps: `codeFor("CHN", IMM 5257 CountryTravelDocumentList)` (script run against `p1/inventory/imm5257e.inventory.json`). Saved by API as `CHN`, the client sees "CHN (as saved)".
* Expected: China (code 202), or a person fills the box by hand.
* Actual: 200 = "CHN (China (Hong Kong SAR))". This comes from the first-word match at `p5/transforms.ts:93` (`norm(l).split(/\s+/)[0] === norm(c)`): the list has three CHN lines (HK 200, Macao 198, China 202) and the first one wins.
  The passport reader still saves ICAO codes (`engine/runtime/mrz.ts:164`, `z.issuing_state`/`z.nationality`), so this is the usual path for a Chinese passport, not only "an answer saved before the list". The PR says the value "still fills as before": as before, it fills the wrong country.
* Also: `ISR`/`TWN` as citizenship and `DEU` anywhere fill nothing (go to a person). The pick list never turns a saved code into its name, so every passport read stays "(as saved)" for good.

### B3 (Minor): wrong pronoun case when the client answers for someone else
* Steps: read the sqr view as Client A. Spouse, child and Visitor visa parts of the five pathways.
* Expected: "them" after a verb or preposition.
* Actual: "If under 18: what is the custody arrangement for they?" (`person.custody`). "May IRCC, or an organization for it, contact they later for research…" (`person.consents_to_research_contact`, a DRAFTED line, `client-words.ts:83`, token `{you}` used as an object).
  Also "Country or territory of one government position held by they", "Start/End date of one government position held by they", "Activities carried out and/or positions held by they within one organization", "Length of stay of one trip, as stated by they".
  The cause is `toWhom` in `client-words.ts` (the last `\b${P}\b` → "they" has no object form). On the self view these read "you" and are correct.

### B4 (Minor): an adult's own link reads the application's questions as both "they" and "you"
* Steps: Client A answers the spouse's date of birth, sends the spouse their own link, opens it with the code and gives consent, then `GET /api/link/cases/6ff902a6…/people/e46b97ac…/questionnaire`.
* Expected: the adult's own questions read "you" (they do: "Have you ever used another name…?", "Your sex or gender marker"; held). The application's questions in the same view use one consistent voice.
* Actual: "Official language in which **they** want to receive service for this application" sits beside "Are **you** using a representative…?", "May IRCC and the CBSA share information from **your** file…?" and "Are **you** giving or withdrawing permission to share **your** file…?".
  The DRAFTED lines for case facts hard-code "you" (no token), while `youAre` in `engine/runtime/case.ts` gives "they" for the case subject on a link. The spouse is told "your file" and "are you using a representative" about the principal's application.

### B5 (Minor): an internal fact key reaches the client's "Why we ask"
* Actual: "Asked only when "Do you have a national identity document?" is Yes (waiting for person.has_national_id)", 52 times across the five pathways. Also `person.has_used_other_name`, `person.us_permanent_resident` and `person.passport_country_of_issue`.
  `clientWhy` rewrites "read by"/"decides whether" only; the "(waiting for <fact key>)" tail passes through to the client.

### B6 (Minor): a value that is not on IRCC's list is not marked
* Steps: as Client A, save `Atlantis` (birth country) and `"   "` (citizenship, accepted 200: `PutAnswer` refuses only `""`), then open part 22.
* Actual: shown as "Atlantis (as saved)" and " (as saved)". Nothing tells the client that the value is not on IRCC's list and will be filled by hand (IMM 5257 copy: birth country "Germany" → result "by hand", `"Germany" is not in the box's option list`).
  The API takes any string for these three facts (no check against `optionsOf`), so "picked, never typed" holds only in the browser.

## What held
* Every name on the three lists fills the **right** code, not just any code: each is checked against the line whose inner name equals it, on every inventory with the list (IMM 5257, 5257 SCH1, 1294, 1295, 1344, 5710, 0008).
  The result is 0 wrong; the only misses are "European Union" and IMM 0008 DEP, both declared under "Not in this row". Spot checks: "China (Hong Kong SAR)" → 200; "Germany, Federal Republic Of" → 024 on 5257 and 0008; "Taiwan" → 203; " India " and "india" → 205.
* A real copy, IMM 5257 for Sample Applicant A (copy `b1ebfa63…`): citizenship "Taiwan" and issuer "China (Hong Kong SAR)" are written.
* Saved codes and off-list values stay in place: "IND (as saved)", "Atlantis (as saved)" and "CHN (as saved)" are shown and kept after another answer on the part (Pune) is saved. Nothing is lost or overwritten.
* Picking "India" and pressing Save and continue stores `"India"`. The Agent view (`?mode=agent`, user-O) shows the official label and the value `India`, with no `official` field.
* The hostile value `<img onerror>` with Greek, Japanese and 300 characters is shown as text (React escapes it). The page says "Keep the answer to 120 characters".
* No client label is over 20 words or starts with "Whether" (411 distinct labels, five pathways). Parents read "they"; an adult's own link reads "you" for their own parts.
* Roles: a client asking for `?mode=agent` gets 403; no actor gets 401; a client cannot write the spouse once the spouse's link makes their answers private (403).
* Layout: no sideways scroll at 375, 512 and 1024 px, with every "Why we ask" open and with the 300-character "(as saved)" option.
* Keyboard only: Tab reaches every `<select>` and every "Why we ask" summary; Enter opens it, showing the reason and "The form's own words: …". Arrow keys change the select without saving.
* Staff screens: the case page uses the sqr view for counts only. `review.tsx` and `eligibility.tsx` read `mode=agent`.

Not tried: 100 programs / 400 combinations budgets, and two sessions on one record (the save path is unchanged by PL-16; `expectedId` 409 is untouched).

## Round 2 (head 995bae4cca)
Isolated copy `br_pl16b` on :4485 (`xr_studio_br_pl16b`, stopped after), configured checkpoint loaded by the PR's own suite (48/48), live AI off, US$0. Visitor visa case `1e760bc8…`, Sample Applicant A `6264ab4e…`. IMM 5257 copies generated per value; the written code read from each PDF's XFA data.

### Round-1 breaks: all fixed
* **B1 fixed.** As Client A, passport issuer `ISR` → "Israel" shown, Israeli question shown, IMM 5257 writes 206, readiness lists "national_israeli_passport: not answered". `TWN` → Taiwan question shown, 203. Keyboard only at 1024 px: Tab to the select, type "Israel", Enter on Save: stored `"ISR"`, the question appears on the part and after reload.
* **B2 fixed.** `CHN` → 202 (China); `CHN (China (Hong Kong SAR))` → 200; `CHN (China (Macao SAR))` → 198; `D` → 024. Pure run of every pick-list key (issuer, citizenship, birth) against every country list in every inventory (IMM 5257, 5257 SCH1, 1294, 1295, 1344, 5710, 0008, 0008 DEP): **0 wrong codes**; misses go to a person ("EUE" off 5257/5710; 0008 DEP's own spellings, both under "Not in this row"). No box anywhere has a code or label that the new travel-code step steals (0 clashes).
* **B3 fixed.** Every client label on the five pathways: no "for/by/of/contact they"; "custody arrangement for them", "held by them", "contact them about services they received".
* **B4 fixed** (code read, `case.ts:435`; link flow not rerun): case questions are "you" on any link.
* **B5 fixed for the reported text** (no "waiting for <key>" left on the five pathways). Remainder below (R2-m2).
* **B6 fixed.** Off-list values read "<value> (as saved: not on the list, choose from it)"; 300 characters with Greek and Japanese: no sideways scroll at 1024 px or 512 px (200 % zoom).

### Blocker
None.

### Major
None.

### Minor
* **R2-m1: an issuer saved as a name or in lower case writes Israel but never asks the Israeli question, and nothing flags it.** PUT `person.passport_country_of_issue` = `Israel`, `isr` or ` ISR` (a value typed before the list, or sent through the API): IMM 5257 writes 206 (Israel), while `person.national_israeli_passport` is hidden and IMM 5257's readiness lists nothing missing (`missing=[]`). The copy then has `IsraelPassportIndicator` empty with no by-hand line. Same with `Taiwan` (203, Taiwan PIN hidden). `codeFor` matches without regard to case or spacing (`p5/transforms.ts:90`), but the condition compares `"ISR"` exactly. The client page does say "(as saved: not on the list, choose from it)", so this mostly affects older data and API writes (P1, which the PR body reports).
* **R2-m2: the client "Why we ask" still carries engine tails.** `clientWhy` (`client-words.ts:157`) strips only `(waiting for <one key>)`. `render.ts:325` also writes `(false)` / `(true)`: live on 2 questions, e.g. "…issue is Israel, as IMM 5257 asks it only then (false)." It also writes `(waiting for a, b)` for two missing facts, and a pure run shows that passes through unchanged. Only hidden questions carry these tails, and the page does not show hidden questions (`questionnaire.tsx:552`), so today they are visible in the API only.
* **R2-m3: a Hong Kong or Macao SAR passport read fills mainland China.** The reader saves the zone's issuing state, which is "CHN" for both (ICAO practice; Unconfirmed here, no sample passport). That value now maps to 202 and shows "China". The reader cannot tell them apart; the value is under "expanded" review (no check digit), so the client sees it. Suggest a note on that proposal: "Hong Kong or Macao passport: choose it".

### Noted, not findings
* A passport read's citizenship (`CHN`, `D`, `GBR`, `ISR`) shows "(as saved: not on the list, choose from it)" yet fills correctly by name. The PR body declares this.
* `D<<`, `DEU`, `HKG`, `XXA`, `IND (Atlantis)` → by hand with the reason, never a wrong code (held).
* A pure call shows "Relationship of the person to the applicant" → "Relationship of them to them", but no released label has that shape.

### Held in round 2
Two-session `expectedId` save path unchanged. Roles unchanged from round 1. Hostile and very long text escaped. No client label over 20 words. The PR suite passes 48/48 on my copy.
Note: while I worked, someone else edited this checkout without committing (`client-words.ts`, `questionnaire.tsx`, the suite; 02:12). Everything above is about commit 995bae4 only. The uncommitted `[^)]*` change would remove the two-key tail in R2-m2 but not `(false)`.
