# PF-22s part 5 follow-up (custom fields and saved views: Views menu, More filters), reviewer round 1
PR #4918, a follow-up to the merged #4880 (R1.95, custom fields and saved views). Head `24a537068c23b3f5b9782e70ae19ff537a211cf1`. Diff read: `git diff 7cc8d243b..24a537068` (6 files). I did not build this screen.

**1 Important, 1 Nit, 0 Pre-existing**

## Done when
* **"`tests/check_pf22s_views_browser.ts` passes on a fresh isolated copy":** held. My copy `rev_pf22f` (:4541, `PLATFORM_IDENTITY=local`, fresh database, live AI off) gave **49/49 passed**, exit 0. The copy was stopped and removed afterwards.
* **"A line that fails on the old `contract.ts` for the NUL, lone-surrogate, over-500 and over-100 values":** only partly held. See Important 1. The NUL, lone-surrogate and 101-value cases each fail on the old code. The over-500 case (`"x".repeat(501)`) does not: the old field rule already refuses it (more than 200 characters).
* Not risky (REVIEW.md §5): no money, permission, schema, migration or CI change.

## The points asked
1. **The page now matches the server exactly.**
   * `storable` (`contract.ts:68`) is the same expression as `ports/custom-fields.ts:37`, character for character.
   * The order is the same as the server's. The list query's zod check (`filter.ts:24-25`: `max(500)`, `refine(storable)`, `array().max(100)`) runs before `condition`. `cfProblem` (`contract.ts:77`) now refuses the same values before the field's own rule.
   * zod 4.6.7 `max` counts UTF-16 code units, the same as `.length`.
   * **Probe against the real list route** (`GET /api/front-office/prospects`, own TEXT and MULTI_SELECT fields). I compared "the page refuses" with "the server says 422" on 14 inputs:
     * 200, 201, 500 and 501 `x`;
     * NUL;
     * 200 emoji (400 units) and 251 emoji (502 units);
     * 500 and 501 units that trim to `abc`;
     * 20, 21, 100 and 101 values.
   * All 14 agree. One more input, 100 values plus an empty one, differed only because my probe sent the empty value. The page drops empty values before it checks and before it sends (`hooks.ts:22`, `:36`), so that case agrees too.
   * A lone surrogate cannot come from the address, because `URLSearchParams` decodes it as U+FFFD. It can come from the dialog. Before this change, `encodeURIComponent` would have thrown on it in `useSavedList` (`hooks.ts:36`); now it is held back first. That is a side benefit.
2. **The page holds the value back. I checked this by walking it, 1440 px, as the Owner (Representative (Sample)).**
   * I opened `/front-office/pipeline?view=list&cf.<text field>=a%00b`.
   * The page showed the notice "This filter could not be used · This value for “Probe note …” is too long, has too many parts, or holds characters that cannot be used. The other filters are applied." with **Remove it**.
   * All three prospects were still listed. The only list request was `200 /api/front-office/prospects?type=INDIVIDUAL` (no cf word), and there was no whole-list error.
   * Remove it, reached by keyboard focus and Enter, took the word out of the address and the notice went.
   * A value of 501 `x` gave the same result, with no sideways scroll.
   * There were no console errors or page errors.
3. **The records hold no personal names (AGENTS rule 5)** and each says what it did:
   * the two reviews, with head, copy, port and run counts;
   * the journey record, with personas by role and copy `rev_pf22j`.
   * "Jiya" in the journey record (J1) is the earlier reviewer's made-up sample prospect, like Ana, Ben and Cleo in the check. It is not a person.
   * The PR body states the change, the Done when line and the stop rule.

## Findings
1. **Important: the over-500 limit is claimed as proven but no test proves it (bug class: test proves nothing).**
   * **Where:** `tests/check_pf22s_views_browser.ts:58`, the case `[text, ["x".repeat(501)]]`.
   * **The problem:** the field's own rule already refuses that value (more than 200 characters after trimming, `contract.ts` default branch). So the line passes with or without `v.length > 500` at `contract.ts:77`.
   * **Failing scenario:** I deleted `v.length > 500 ||` from a copy of `contract.ts` and ran the line again. It still **passed**. With that copy, `cfProblem(text, [" ".repeat(300) + "abc" + " ".repeat(198)], "t")` returns `null`. That value is 501 units and trims to 3 characters. The page would send it, and the list would answer 422 "This is too long: at most 500 characters." This is the same whole-list error the PR exists to prevent. On the real head, my probe shows both the page and the server refuse that value.
   * **Fix:** use a value that only the 500 rule refuses: `[text, [" ".repeat(300) + "abc" + " ".repeat(198)]]`. Add the kept boundary beside the 200-`x` case: `cfProblem(text, [" ".repeat(300) + "abc" + " ".repeat(197)], "t") === null`. Then show that the line fails without the 500 check.
   * **Root cause or symptom:** the fix itself fixes the root cause. Only its proof is missing.
2. **Nit: one notice for three reasons (bug class: vague error words; rule 99, business language).**
   * **Where:** `contract.ts:77`.
   * **The problem:** "is too long, has too many parts, or holds characters that cannot be used" leaves the person to guess which reason applies. The server names it ("This is too long: at most 500 characters." / "Use letters, digits and punctuation only.").
   * **Fix:** return one sentence per reason, for example "… is longer than 500 characters." / "… has more than 100 values." / "… holds a character that cannot be used."

## Screen review (skill), scoped to this diff
* **D1 concept fit:** Met. Frame L ("This filter could not be used", Remove it, the rest applied) now also covers the request-check limits (walk above).
* **D3 words:** Partly (Nit 2).
* **D4 keyboard:** Met. Remove it can be reached and works with Enter.
* **D5 sizes:** Met at 1440 px (walk) and 375 and 1024 px (check).
* **D6 axe:** Met (check).
* **D7 data:** Met (14 of 14 page/server agreements).
* **D2, D8-D16:** unchanged by this diff.
* **D17 and D20:** simulated only; they stay with the founder.
* **BIC scorecard (EXPERIENCE §6):** N/A. This is not a case-side screen (concept §4c).
* **Graph:** `graph.mjs --check` G1 0 · G2 0 · G4 0 · G5 0. No new page, route or capability.
* **Judgement rules (REVIEW.md §9):** none breached beyond Nit 2's wording.

## Journey test (reviewer role): 9.5 / 10, a pass
* Full report: `journey-test-reviewer-followup-2026-12-04.md`.
* Plain words is ½ (Nit 2).
* Error recovery and plain words go up from the earlier record's ½ and ½, because J4 is now held back.

## Could not check
* A real screen reader.
* An intended user's unaided walk.
* LCP and CLS under `JOURNEY_STRICT=1`.
* A headed browser: the walk ran headless. The screenshots are in my scratch folder and are not committed.

## Questions (P-582)
* None new. The earlier Pre-existing (the number filter's lenient parse at `filter.ts:61`, and the review-views-fresh Pre-existing 3 and 4) stay for a later row.

**Verdict: Changes.** Fix list: Important 1 (one test value). Nit 2 is optional.

Reviewer: Changes 24a537068c23b3f5b9782e70ae19ff537a211cf1
