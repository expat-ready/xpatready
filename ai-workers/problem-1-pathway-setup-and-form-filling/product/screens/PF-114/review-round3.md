# Review round 3: PF-114 part 1 (platform banner, R1.114), PR #4929

Round 3, which Lead 17 allowed on #4929. Diff only: `git diff abd32a4567b049d7fd0d5951c4df38276181136c eb58a2b8ba7226d9c0662d112fece07eff47477c`.
In scope: `studio/api/src/platform/banner/contract.ts` (the `VISIBLE` refine) and `studio/tests/check_pf114_banner.ts` (one fail step).
The other files in the diff are PR-body and comment records, skipped under REVIEW.md §2. API contract only: no screen
change in this diff, so I ran no journey (the round-1 journey score stands).

**0 Important, 1 Nit, 0 Pre-existing**

## Checks
* Test rerun on eb58a2b: `npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf114_banner.ts` gave **32 passed, 0 failed**.
* I ran the same zod chain on its own (scratch probe, not committed) to check how the rules interact:
  * `""` fails `min(1)` and `VISIBLE`, both with "Write the English message.". `fieldsOf` (`api/src/platform/http/input.ts:57`) keeps the first message per field, and `fieldsIn` (`banner/service.ts:55`) maps a blank to `FIELD_WORDS` anyway, so the user sees one message.
  * `"​"`: the ODD rule fails first, so the user sees "Write it as ordinary text.", which is right. `VISIBLE` also fails, but that message is never shown.
  * 600 joiners: the user sees the length message first ("At most 500 characters."), which is right.
  * `"‍­‍"`: refused with "Write the English message." (the new test step).
* PATCH: `message(...).optional()` (`contract.ts:71-72`). A missing key still passes, and `"­"` is refused, so optional bodies behave correctly.
* Real messages are still accepted: "École fermée", "⚠️ Maintenance", "🇫🇷" (regional indicators are `\p{So}`), and text with spaces around it. A real message cannot be made only of marks (`\p{M}`): accents and vowel signs always sit on a base letter (`\p{L}`). A lone combining accent is refused, and that is correct.
* The error message reads well. The field is in effect empty, so the user gets the same words as for a blank field, which is consistent with breaker n1.
* This change fixes the root cause of the reported case: what counts as visible text is now checked, not only which characters are present.

## Findings
1. **Nit: blank letters and symbols still pass.** `contract.ts:49`. Bug class: allow-list by Unicode category.
   * The character categories that `VISIBLE` accepts (`\p{L}` letters, `\p{So}` symbols) contain blank-looking characters: U+3164 HANGUL FILLER, U+115F/U+1160/U+FFA0 (other Hangul fillers) and U+2800 BRAILLE PATTERN BLANK.
   * The probe accepts `"ㅤ"` and `"⠀"`, so the box can still show empty.
   * Only an owner can save a banner, and it takes a deliberate unusual character, so this is a Nit, the same level as the breaker's Minor.
   * Fix if wanted: before testing `VISIBLE`, drop `[ᅟᅠㅤﾠ⠀]` from the string, and add those characters to the new test step.

## Questions (left-out work, P-582)
* None. The web form shows the API's field message, so the new rule needs no client-side copy (that code is not in this diff).

Reviewer: Approve eb58a2b8ba7226d9c0662d112fece07eff47477c
