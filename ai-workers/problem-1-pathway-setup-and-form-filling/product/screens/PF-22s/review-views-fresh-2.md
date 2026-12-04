# PF-22s part 5 (custom fields and saved views): Views menu and More filters, fresh reviewer 2 (REVIEW.md §6)
PR #4880, R1.95 (custom fields and saved views), head `d395e3dc907e0463aab35f05054f8293fa909073`. I did not build this screen and had no earlier round on it. The 2-round limit was used, so this is a fresh review of the whole head. It starts a new count.
I read `git diff origin/main...HEAD` for the studio files: saved-views/*, leads-page.tsx, pipeline-page.tsx, the browser check, the two fold-out lines and the MODULE row. I read the concept draft and `challenge.md`. I compared the page's rules with the server's: `ports/custom-fields.ts` and `api/src/platform/custom-fields/filter.ts`.

**0 Important, 1 Nit, 1 Pre-existing**

## Done when
* **The browser check passed on my own copy:** `tests/check_pf22s_views_browser.ts` on `rev_pf22s` (:4541, `PLATFORM_IDENTITY=local`, fresh database) gave **48/48 passed, exit 0**. The copy was stopped and removed. BR-11..BR-16 (the saved-view and filter business rules) each have a pass line and a fail line. This includes the stale PATCH that gets 409 and the removed stage that is named as dropped.
* **Other checks:**
  * `tsc -p web` is clean, and eslint is clean on the touched files.
  * `check_bk2_fold_outs.ts` (the fold-out sweep): **16/16** with the two new lines.
  * `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0.

## The five points asked
1. **The fold-out list (d99898215): agreed.**
   * The Views button (`views-menu.tsx:130`) and the ⋯ button (`:109`) are menu buttons. Their `aria-expanded` says that a popover is open, which is the same case as the calendar's `data-more-menu`.
   * Each entry names its file and its data attribute, so the exception stays narrow.
2. **The mirror of the server's rules (bed9f74): holds.**
   * `trimText` and `BLANK` in `contract.ts:64-66` match `ports/custom-fields.ts:29-32` character for character.
   * `realDay` (`contract.ts:61`) holds the same `0001-01-01` floor and the same calendar-day check as `readValue` DATE (`ports/custom-fields.ts:102-103`).
   * The CHECKBOX rule (`contract.ts:79`) is the same as `filter.ts:54-55`. So is `cfWords` (`:95`).
   * I ran a scratch comparison of 32 edge inputs against a copy of `condition` (`filter.ts:45-73`). Choices (trimmed, empty dropped, off-list refused), CHECKBOX, the NUMBER ranges (open ends, negatives, 2500.75, 1e15, a blank range) and the DATE ranges all agree.
   * Where they differ, the page is **stricter**: `1e3`, `.5`, `5.`, `0x10` and a U+200B end are refused on the page but accepted by the server. Stricter is the safe direction, and it matches the record panel's own number rule.
   * The page is **looser** in one place only: Nit 1.
3. **The record rename (d5f05403e): fine.** Records only.
4. **The merge of main (d395e3dc9): works.**
   * The merge changes `lead-page.tsx` and `prospect-page.tsx` (part 4's record panel), and none of this PR's files except `contract.ts`'s own commits.
   * Part 4's query keys are `["pf","custom-fields","defs"|"values",…]` and this part's is `["pf","custom-fields",<kind>]`, so they never collide.
   * Part 4's `invalidateQueries(["pf","custom-fields"])` (`field-panel.tsx:57`, `settings-page.tsx:39`) also refreshes More filters after a field is added or archived. That is correct.
   * The browser check above creates its field through part 4's API (`POST /platform/custom-fields`, `PUT …/values`) and filters on it end to end.
5. **Copilot's fourth finding (an address with only `?saved=<id>`): I agree it is by design.**
   * The address is the filter (`contract.ts:3`; `challenge.md:57`).
   * The screens always write the view's words with it (`addressOf`, `views-menu.tsx:81-82`). A pasted bare `?saved=` shows "Views: name · ● Changed" with **Discard changes**, which applies the view in one click.
   * Replace view and Save as a new view are off, because there is nothing to save. Nothing is widened: the default list is what the person already sees.
   * I walked it and checked it in a screenshot (journey J2). It is honest and recoverable.

## Findings
1. **Nit: a hand-typed `cf.` value the request check refuses is still sent, so the list fails instead of the value being held back (bug class: incomplete client mirror of server validation).** `contract.ts:73-89` (`cfProblem`).
   * The list query's zod `cfText` (`filter.ts:24-25`) refuses a value with NUL, a raw value over 500 characters, or more than 100 values. `cfProblem` checks none of these.
   * In the walk, `?view=list&cf.notes=a%00b` and 600 leading spaces + `express` each showed the list error "One field needs a change: cf.notes: … Nothing was saved. Try again". They did not show frame L's "This filter could not be used". The other filters were not applied either.
   * Recovery is there (the chip's × and Clear filters). Only a typed or hostile address reaches it: More filters caps text at 200 and offers choices as checkboxes. So this is not blocking.
   * The comment at `contract.ts:70-72` ("so the list never 422s") overstates the coverage.
   * **Fix:** in `cfProblem`, first refuse `values.length > 100 || values.some((v) => v.length > 500 || !storable(v))`, using `storable` mirrored from `ports/custom-fields.ts:37`. Add one pure line beside the three at `check_pf22s_views_browser.ts:47-52`.
2. **Pre-existing: the server's number filter accepts `0x10`, `1e3`, `.5` and `5.` (bug class: lenient parse).** `api/src/platform/custom-fields/filter.ts:61`.
   * `readValue(shape, Number(e))` passes a number, so `ports/custom-fields.ts:78`'s string rule is skipped. `cf.budget=0x10..` filters from 16.
   * The page refuses these, so a person never reaches it through the screen.
   * **Fix (later row):** pass `e` as a string to `readValue`.
* Not repeated: the earlier fresh review's Pre-existing 3 ("lead" on the Pipeline's dropped-source line) and Pre-existing 4 (stage named by key) still show. See `review-views-fresh.md`.

## Code check (what held)
* **Visibility is decided by the server (BR-13).** The List and the Board ask for nothing until `saved.ready && !saved.nothing` (`pipeline-page.tsx:55,58,140`; `leads-page.tsx:61`). The view.own lines and the slow-views Board line prove it.
* **Writes carry protection.** PATCH and DELETE carry `version`, a 409 shows Reload, and a create carries one `requestId` per panel opening. Another person's view gives 404 (also 404 in my walk, B4). A shared POST without the key gives 403.
* **No per-row requests.** There is one views read per list and one fields read per kind. There is no schema, migration, permission or CI-workflow change, so this PR is not risky (§5).
* **Judgement rules (REVIEW.md §9):** none breached.

## D1-D20 (short; D17 and D20 simulated only)
* D1 concept fit: Met. BR-11..16, frames B-M and Lead 14's M1/M3 answers are all present.
* D2 states: Met. Empty, loading, error with Try again, not available, dropped, changed, stale, empty shared view and Opened in the List.
* D3 words: Partly. See Nit 1's list error (raw `cf.notes`, "Nothing was saved" on a read) and the earlier Pre-existing 3 and 4.
* D4 keyboard: Met. ↓ on Views focuses "Save current filters as a view…", Enter opens it, typing a name and Enter saves, and Escape returns to Views (walk J1, test).
* D5 screen sizes: Met. No sideways scroll at 375/400, 1024 and 1440 px, including an 80-character view name (test plus walk).
* D6 axe: Met. Clean at 375/400, 1024 and 1440 px, with the menu open and in the save panel.
* D7-D9 data, authorisation, concurrency: Met.
* D10-D16: no gaps found.
* D17 and D20: simulated only; they stay with the founder.

**BIC scorecard (EXPERIENCE §6):** N/A. This is not a case-side screen (concept §4c).

## Journey test (reviewer role): 9 / 10, a pass
* Full report: `journey-test-fresh-reviewer-2-views-2026-12-04.md`.

## Could not check
* A real screen reader.
* An intended user walking it unaided.
* LCP and CLS under `JOURNEY_STRICT=1`. The walk timed the list load only: 414-565 ms.

## Questions (P-582)
* Unchanged from the earlier rounds: stop sharing a shared view, and custom-field filters on the Board itself. Both are Not built.

**Verdict: Approve.** There is no open Important. Nit 1 is optional.

Fresh reviewer: Approve d395e3dc907e0463aab35f05054f8293fa909073
