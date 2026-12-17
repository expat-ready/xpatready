
## Round: diff 337ef78345..0c95437f4d
Diff-only review (P-277, round 2 is diff only) of the merge-queue fix after batch #7468 failed `regression`: two files,
`prototype/studio/acceptance/C6.14.test.ts` (C6.14-17's regex and title) and `product/qa/reviews/claude-nifty-mccarthy-hfx2j8.pr-body.md`
(new "Merge queue" section). Fix PR: **root cause**: C6.14-17 still read the provider words QA-1212 replaced on purpose
(`engine/runtime/case-checklist.ts:306-308`); the test, not the engine, was out of date.

**0 Important, 1 Nit, 0 Pre-existing.**

### Checks
1. **Same behaviour, not weaker.** C6.14-17 (`acceptance/C6.14.test.ts:107-108`) still asserts: one line; providers are exactly
   Sample Client C (`names(m[0].providers)`); the 17-year-old spouse is not among them; `providers_rule === "principal"`; the words
   say the principal applicant provides it, that the age "cannot be checked" and that the spouse "is 17 on". The only change is the
   words regex, which now matches the engine's unknown-age sentence (`case-checklist.ts:308`, "the principal applicant provides it
   once their birth date shows 18 or older"). The name left the sentence by design (QA-1212) and is still proved by the structured
   providers check, so who provides it for a principal of unknown age is still pinned. C6.14-18 (`:111`) still proves the turn to
   `type_roles` once the birth date shows 18.
2. **No other reader of the old words.** `grep "provides it"` and `"the principal applicant, provides"` across `acceptance/` and
   `tests/`: the only remaining match of the old form is `tests/check_bulk_minor_e.ts:117`, which is QA-1212's fail side for a
   principal of *known* age (18+), where the engine still says "<name>, the principal applicant, provides it"
   (`case-checklist.ts:308`): correct. `tests/check_c614_providers.ts:74,95` already read the new words. Other "provides it" hits are
   unrelated texts (dialog help, Who-provides drawer, sign-off notes).
3. **PR body accurate.** Commit 0723a4cb48 exists and is the regex fix; the quoted old and new words match the diff; the search
   claim matches my grep; 35/35 confirmed below. The `check_c75_review_page_browser.cjs` retry note touches no file of this diff
   (not checked further; qa's B122).

### Findings
* **N-1 (Nit, test strength)** `acceptance/C6.14.test.ts:108`: `/cannot be checked/` no longer ties the reason to the principal
  now that the name left the "provides it" clause; the live words carry "Sample Client C's age cannot be checked yet". Fix if
  wanted: match `/Sample Client C's age cannot be checked/` and `m[0].providers[0].once_18 === true`. Not blocking: the
  structured providers check already pins who provides it.

### Run
* `tools/isolated.sh rv614 4446 start --ttl 30` (PostgreSQL :54329), `POST /api/demo/reset` `{"confirm":"RESET"}` as user-A,
  `POST /api/demo/load` `{"sample":"configured"}` (ok, 136 s), then `npx tsx --tsconfig api/tsconfig.json acceptance/C6.14.test.ts 4446 xr_studio_rv614`:
  **35/35 passed, exit 0** (C6.14-17 and -18 PASS). Copy stopped by trap. Never :4400.
* Journey score unchanged at 9.5 / 10 (test-only and records diff; no screen change).

Verdict: Approve 0c95437f4d78d55d5ea1e285cb20902990587ffb
