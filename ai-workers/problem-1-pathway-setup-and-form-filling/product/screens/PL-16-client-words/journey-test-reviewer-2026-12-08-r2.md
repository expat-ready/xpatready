# Journey test: PL-16 CLIENT-WORDS, reviewer role, round 2, 8 Dec 2026

Head `995bae4ccaee55a20826b86b6b8eadb0e01be056`. Isolated copy :4481 (`xr_studio_rv_pl16b`, stopped and removed
afterwards), live AI off, US$0. I walked it in headless Chromium through Playwright (`chromiumOptions()`) as Client A
(user-P), using only what is on the page, then read the data underneath. The scope is the round-2 diff only (P-277). The
scripts and screenshots are in the session scratchpad, not committed.

## Journeys
1. **Main path, passport from Israel (break B1).** Client A opens the Visitor visa case, part 7 "Personal details",
   chooses "Israel" under "Country or authority that issued the passport", and presses Save and continue, then comes back.
   Expected: the select shows Israel, the answer is stored as IRCC's code, and the Israeli-passport question is asked.
   Result: the select shows "Israel", and the current row is `"ISR"` (DECLARED). "For this trip, will you use a National
   Israeli passport?" sits under the passport fields (API `hidden=false`). India hides it (suite). **Held** at 400 and 1440 px.
2. **Answering for others (I1).** The spouse's and child's parts read "contact them about services they received",
   "custody arrangement for them" and "held by them". A scan of 5 pathways found 0 "for/by/to/contact … they". **Held.**
3. **Meaning (I2–I5).** I read each new drafted wording beside the form's own words. Gender identifier, research consent
   and lived elsewhere keep the meaning. The military question narrows "security organization" to "security force" (review
   R2-I1). **Failed once.**
4. **Error state: a value not on the list (B6, N1).** A saved "Atlantis" shows "Atlantis (as saved: not on the list,
   choose from it)". At 400 px the select cuts it to "…choose fro…" (review R2-N2). **Held, with a Nit.**
5. **Staff side.** The Agent view keeps IRCC's words: 0 mismatches over 1628 client questions (suite). **Held.**
6. **Sizes and accessibility.** After the save, at 400 and 1440 px: axe (WCAG 2.2 A/AA) found 0 violations, no sideways
   scroll, and no console or page errors. The suite also passed at 375 px. **Held.**

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Israel picked, saved, stored as "ISR", and its follow-up asked |
| Next step obvious | 1 | the follow-up appears right under the passport fields; Save and continue |
| Plain words | 1 | "them" in object position; 0 questions over 20 words; no fact keys in "Why we ask" |
| Feedback and state | 1 | the saved choice is shown on return; an off-list value says it is off the list |
| Correct data | ½ | codes and fills are right ("CHN" fills China, "ISR" fills IMM 0008); one wording narrows the answer (R2-I1) |
| Error recovery | 1 | the off-list value is kept and the client is told to choose |
| Accessibility and screen sizes | 1 | axe 0, no sideways scroll at 400 and 1440 px (and 375 px in the suite) |
| Speed | 1 | the part loads under 1 s; save plus reload about 3.3 s on the copy, mostly the reload |
| Visual quality | 1 | unchanged layout; the off-list text is cut at 400 px (Nit) |
| Trust and sources | 1 | the form's own words stay one tap away; codes from IMM 5257's own list (generator --check) |

**9/10, no 0: pass.** To raise it: fix R2-I1 (correct data).
Not tested: a real screen reader; an intended client's own walk (D17/D20 stay with the founder).
