# PF-22s part 5 (custom fields and saved views): Views menu and More filters, fresh reviewer (REVIEW.md §6)
PR #4880, R1.95, head `c0c040fdb5ad329f380f018e4862a0d43f3ce083`. I did not build this screen and had no earlier round on it. I reviewed the whole head: `git diff origin/main...c0c040fdb -- studio` (saved-views/*, leads-page.tsx, pipeline-page.tsx, the test, MODULE row), the concept draft, `challenge.md` and Lead 14's 4 Dec answers. The API (unchanged on main) was read for context only.

**1 Important, 1 Nit, 2 Pre-existing**

## Done when
* `tests/check_pf22s_views_browser.ts` on my own fresh copy (`fresh_pf22s`, :4543, PLATFORM_IDENTITY=local): **42/42 passed**.
* It has a fail line for each of BR-11..16: line 145 (BR-11), lines 169-170 (BR-12), lines 176, 182, 253, 262 and 271 (BR-13), lines 193 and 204 (BR-14: the removed stage is named as dropped, and a stale PATCH gets 409), line 225 (BR-15), lines 230 and 246 (BR-16).
* Mutation check, on a scratch worktree with no repository edit: `hooks.ts:136` with `view && unchanged && view.empty` replaced by `false` gave **39/42**. The BR-13 lines at 176, 182 and 262 FAIL. So the business rule that a shared view never shows more than the viewer may see (BR-13) is proved by the test, not only claimed.

## Findings
1. **Important: a long view name causes sideways scroll at 375 px and at 1024 px with 200 % zoom (bug class: layout overflow).** `web/src/modules/platform/saved-views/views-menu.tsx:127-129`.
   * The Views button uses the `whitespace-nowrap` of the shared Button (`components/ui/controls.tsx:12`), so the `[overflow-wrap:anywhere]` on the inner span has no effect. "▾ Views: <name>" stays on one line.
   * A legal 80-character name opened on the List or the Board at 375 px makes the page 550 px wide: `scrollWidth - innerWidth = 175`. The button is 534 px wide. Measured by my scratch run; screenshot `fresh-long-375.png`.
   * The same name at 1440 px and 1024 px gives 0. A short name at 375 px gives 0, so this PR adds the problem.
   * This breaks UXL-10 (no sideways scroll at 375 px) and BIC-20 (1024 px at 200 % zoom is about 512 px wide). The concept lists "long names" as a drawn state. The test's 375 px check (line 300) passes only because it opens the menu with no view applied.
   * **Fix:** give the button `h-auto max-w-full whitespace-normal text-left`, or truncate the name with a `title`. Then add one check that applies a view with an 80-character name at 375 px and asserts no sideways scroll.
2. **Nit: a non-sources view in a Board address is not opened in the List (frame M, address path only; bug class: missed entry path).** `views-menu.tsx:156-161` and `pipeline-page.tsx:54`.
   * Opening `/front-office/pipeline?saved=<stage view>` (no `view=list`) shows the whole Board with "Views: Stage only ● Changed".
   * If a source is chosen there, the "Replace view" button would save sources only over a stage view.
   * The screens never build this address ("Back to the Board" drops `saved`), so this is not blocking.
   * **Fix:** in `ViewsMenu`, when `board` is set and the active view has a part other than source, redirect the same way `apply` does.
3. **Pre-existing: on the Pipeline, the dropped-source line says "lead" (bug class: wrong noun in server words).** `api/src/front-office/sales/saved-view-lists.ts:69`.
   * The line reads "No lead you can see has the source …" on the prospects list. It is visible in `screenshots/pf22s-view-own-empty-1440.png`.
   * **Fix:** pass the list's noun into `check`. This belongs to a later row, not this PR.
4. **Pre-existing: a removed stage is named by its key, not its label (bug class: internal key shown).** `saved-view-lists.ts:77`.
   * The line reads 'The stage "CONSULT_GONE" was removed'. Concept §5 has 'the stage "Consult" was removed'.
   * **Fix:** keep the stage's label in the view, or look it up from the stage history. This belongs to a later row.

## Code check (what held)
* **Visibility is decided by the server.** The web side only refuses to ask for a list when the view is empty, when views failed to load, or when a part is unused (`hooks.ts:126-139`). The Board and the List both wait for `saved.ready && !saved.nothing` (`pipeline-page.tsx:55, 60, 140`; `leads-page.tsx:61`), so an empty view never draws every card.
* **Concurrency and duplicates.**
  * PATCH and DELETE carry `version`, and a 409 shows "Changed since you opened it" with a Reload button (`views-menu.tsx:83-88, 168-169`).
  * A create carries one `requestId` per panel opening (`views-menu.tsx:206`).
  * Server-side authorisation (404 on another person's view, 403 SHARE_NOT_ALLOWED) is proved through the API at test lines 145 and 169.
* **Frame M** (the Board applies a view only when it holds sources only) is met at `views-menu.tsx:77-78`. A More filters choice made on the Board opens the List (`more-filters.tsx:280`). This matches Lead 14's answer.
* **Custom-field words:**
  * A value that is unknown or does not fit its field is held back and named (frame L).
  * The address still keeps the `cf.` words that Leads rebuilds (`contract.ts:55`).
  * When the custom fields cannot be read, the List still filters through the server, and the chip shows the raw key. That is acceptable.
* No per-row requests. One views read per list and one fields read per record kind. No schema change and no migration, so this PR is not risky (§5).
* **Graph (P-86):** `graph.mjs` rerun. The PR adds no new page or API route, and `GRAPH.md` has no entry for this screen.
* **Judgement rules (REVIEW.md §9):** none breached.

## D1-D20 (short; D17 and D20 simulated only)
* D1 concept fit: Met. BR-11..16 and frames B-M are present, plus Lead 14's three answers.
* D2 states: Met. Empty, loading, error with Try again, view not available, dropped part, changed, and stale are all present.
* D3 words: Partly. See Pre-existing 3 and 4.
* D4 keyboard: Met. ↓ opens the menu and puts focus on "Save current filters…"; Enter, typing the name and Enter saves (scratch run); Escape returns focus to Views (test line 299).
* D5 screen sizes: Not met. See Important 1.
* D6 axe: Met. Clean at 375, 1024 and 1440 px (test).
* D7 data correctness: Met (the test's SQL reads).
* D8 authorisation: Met.
* D9 concurrency: Met.
* D10-D16: no gaps found.
* D17 and D20: simulated only; they stay with the founder.

**BIC scorecard (EXPERIENCE §6):** N/A. This is not a case-side screen (concept §4c). The breach that BIC-20 would catch is raised as Important 1.

## Journey test (reviewer role): 8.5 / 10. Full report: `journey-test-fresh-reviewer-2026-12-04.md`.

## Could not check
* A real screen reader.
* An intended user walking it unaided.
* Timings against the STANDARDS §9 budgets: the test does not run with `JOURNEY_STRICT=1`.

## Questions (P-582)
* Not built, so the Lead can add rows if wanted:
  * Stop sharing a shared view.
  * Custom-field filters on the Board (marked Not built).

**Verdict: Changes.** Fix list: Important 1.

Fresh reviewer: Changes c0c040fdb5ad329f380f018e4862a0d43f3ce083

## Round 2 (diff only: `git diff c0c040fdb..9d58cab68`), head `9d58cab68cf21b2c7ca96096c2f504098efda148`
**0 Important, 0 Nit, 0 Pre-existing new** (Pre-existing 3 and 4 stay logged for a later row).
* **Important 1: fixed (root cause).** `views-menu.tsx:130`: the Views button now has `h-auto min-h-8 max-w-full whitespace-normal py-1 text-left`, which overrides the shared Button's `whitespace-nowrap`.
  * The new check lines at `tests/check_pf22s_views_browser.ts:303-313` apply an 80-character view at 375 px on the List and on the Board and assert no sideways scroll.
  * The builder reports that both lines fail with the wrap removed (43/45). I did not rerun that mutation; the lines assert exactly the overflow I measured in round 1.
* **Nit 2: fixed.** `views-menu.tsx:54-56`: when the Board address names a view with any part other than sources, the page is replaced with the List address that Views itself builds (`opened=board`, so "Opened in the List" shows).
  * The page goes to the List, so the ViewsMenu remounts without `board` and the effect does not loop.
  * New fail line at `tests/check_pf22s_views_browser.ts:291-293`.
  * For a moment before the redirect the Board may request the viewer's own cards. The server still limits them to what the viewer may see, so this is not a finding.
* **Test run:** my own fresh copy (`fresh2_pf22s`, port 4544) at `9d58cab68` gave **45/45 passed**, including both new 375 px lines and the frame M line for the Board address.
* The diff also commits my two report files unchanged. Nothing else is in the diff.
* **Journey score** after the fix: 9/10. Accessibility and screen sizes rises to 1; speed stays at ½ (still not measured against the STANDARDS §9 budgets).

**Verdict: Approve.**

Fresh reviewer: Approve 9d58cab68cf21b2c7ca96096c2f504098efda148
