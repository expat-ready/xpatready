# PL-16 CLIENT-WORDS: journey test, reviewer role (fresh reviewer), 8 Dec 2026

Head `cb330a5a7a3baa7399e71a63cd6fc67997c858d0`. Isolated copy `fr_pl16` on :4491, configured checkpoint, live AI off, US$0.
I walked in Playwright with `acceptance/lib/browser.ts` and `JOURNEY_STRICT=1`. My scripts are in the scratchpad, outside the repository. Screenshots are on this copy and are not committed.

## Journeys
1. **Main path (Client A, 1440 px, Visitor visa).** Goal: "tell them where I'm from". Open the questionnaire and go to part 7, Personal details. Questions read "you": "Country or territory where you currently reside", "Have you ever used another name …?". Citizenship, birth and passport issuer are lists. Picked Israel as the passport issuer, and "For this trip, will you use a National Israeli passport?" appeared. Saved.
2. **Keyboard.** Focus on Country of citizenship, typed "India": the list picked India. Tab to "Why we ask", press Enter: it opens on "Form IMM 5257 asks for it." and the form's own words.
3. **Another person's part (spouse).** Part 22 reads "they": "Country or territory from which they are submitting the application".
4. **Recovery.** Reloaded the part: India and Canada stayed. The saved passport code from the check, "ISR", shows as "Israel". An off-list "Atlantis" shows as "Atlantis (not on the list)" and is never lost.
5. **Incomplete part.** Save and continue with required answers left blank: the page stays on the part with "Check these answers". The picked values were saved anyway (database).
6. **Wrong role.** As Client A, `GET …/questionnaire?mode=agent` returns 403.
7. **Staff.** The case officer's case page and Agent view show IRCC's words ("Whether the person …") and no "Why we ask".
8. **Screen sizes.** 400, 1024 and 1440 px: no sideways scroll, axe-core 0 violations (the PL-16 check adds 375 px).
9. **Across the screen boundary.** The picked passport key "ISR" meets the release condition. A script showed every picked key filling its box on IMM 5257, 1294, 1295, 1344, 5710 and 0008, except "EUE" off IMM 5257 and the IMM 0008 DEP spellings, which the PR body names.

## Data underneath
After saving, there is one live answer row per fact: `person.citizenship` "Israel", `person.passport_country_of_issue` "ISR", `person.birth_country` "Canada", all DECLARED. My first database read came before the save finished (the button was still busy). A second read after the save completed confirmed the values.

## Break pass (15 min)
* An off-list value saved by the API: kept and marked.
* A passport code saved into a names list: shown by the country's name.
* "CHN" fills mainland China, never Hong Kong (the check).
* The client asking for the Agent view: refused.
* No Blocker or Major found on the journeys. The review's I1 is a standards and design finding, not a journey failure.

## Findings
* N1 (review): "Why we ask" quotes the form's version of the gating question, which differs from the client's ("Do you have …" / "Do you hold …").
* N2 (review): "form subject" and "as stated by you" still appear in client labels.
* With 3 or more questions per part, a "Why we ask" under every question makes the 400 px page long (6,461 px for part 7). Judgement only, not scored down.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Countries picked and saved; the Israeli question appears |
| Next step obvious | 1 | Save and continue; "Check these answers" lists what is open |
| Plain words | ½ | Questions read "you" or "they"; some labels keep staff phrasing (N2) and noun forms ("Description of the status … when it is 'other'") |
| Feedback and state | 1 | Saved values shown; off-list and as-saved states named |
| Correct data | 1 | One live row per fact, exact values; conditions met |
| Error recovery | 1 | Reload keeps values; an off-list answer is never lost |
| Accessibility and screen sizes | 1 | axe 0 at 400/1024/1440; keyboard pick and fold-out |
| Speed | 1 | Questionnaire 1.2 s to settle; save 136 ms; client pages within the LCP/CLS budget |
| Visual quality | 1 | Team Select and FoldOut, consistent (`j1-israel-1440.png`) |
| Trust and sources | ½ | The form's own words one tap away; the drafted wordings are Sample with no mark per question, and the list's IRCC source is not shown to the person |

**9/10: pass (no criterion at 0).** To raise it, most valuable first:
* Put N1 and N2 through the client rule.
* Mark the drafted wordings as Sample, or have them accepted as content (review I1).

## Could not test
* A real screen reader.
* An intended client's unaided walk (D17, D20 stay with the founder).
* 200 % zoom as such: the 400 px width stands in for it.
* The officer case page failed strict mode once on CLS > 0.1. It is outside this diff, and I did not compare it against the base.
