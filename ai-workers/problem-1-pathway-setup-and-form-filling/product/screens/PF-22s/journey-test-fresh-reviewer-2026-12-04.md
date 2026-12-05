# Journey test: PF-22s part 5 (custom fields and saved views): Views menu and More filters, fresh reviewer, 4 Dec 2026
Head `c0c040fdb5ad329f380f018e4862a0d43f3ce083`, PR #4880. Run on my own isolated copies on port 4543: `fresh_pf22s` for the builder's test, and `mut_pf22s` from a scratch worktree for the mutation run and the break pass. The browser was headless Playwright, and I read the data through the API and SQL.

## Journeys
1. **Case Officer (who sees only their own prospects): filter, save and reopen.** The Case Officer opens the Pipeline List, uses More filters to set "Referral partner is Maple Law", and saves the view "My referrals". After a reload they open it again from Views.
   * Held: the filter appears as a chip; the list shows Ana and not Ben; the view is listed under Your views (test lines 131-148).
2. **Owner: share a view.** The Owner saves "Walk-ins" and shares it with the firm.
   * Held: every staff member sees it under Shared with the firm. For the Case Officer, "Everyone in the firm" is off with the reason, and the API answers 403 (lines 162-170).
3. **Case Officer opens the shared sources view on the List and on the Board.**
   * Held: none of their own prospects appear. The screen says "None of the prospects you may see match this view", plus the shared-view line. Before the views have loaded, no card is drawn (lines 176-182 and 262).
4. **A view naming a removed stage.**
   * Held: "1 filter part no longer applies" names the stage, and the source still applies (line 193).
5. **Two tabs change the same view.**
   * Held: the stale rename is refused with 409, "Changed since you opened it" is shown with Reload, and after Reload the rename goes through (lines 204-212).
6. **Owner on the Board.**
   * Held: a sources-only view applies on the Board. A stage view opens the List, says so, and offers Back to the Board (lines 285-292).
7. **Keyboard only, at 375 px, with a long name in non-Latin scripts.** Focus Views, press ↓, Enter on "Save current filters…", type an 80-character Turkish, Chinese and Russian name, press Enter.
   * Held: the view is saved and announced.
   * Broke: the page then scrolls sideways by 175 px. See finding 1.
8. **Break pass.**
   * An address naming a deleted view: "That saved view is not available" is shown, and the rest of the address applies. Held.
   * Custom fields fail to load (500): the List is still filtered by the server, and the chip shows the raw key. Acceptable.
   * A Board address naming a stage view: the Board shows the view as "Changed" instead of opening the List. Nit.

## Findings
1. **Major (Important): sideways scroll at 375 px, and at 1024 px with 200 % zoom, when a view has a long name.** `views-menu.tsx:127-129`: the Button's `whitespace-nowrap` stops the name from wrapping. Screenshot `fresh-long-375.png` (in the scratch shots folder, not committed).
2. **Minor: a Board address naming a non-sources view does not open the List.** `views-menu.tsx:156-161`.
3. **Pre-existing (from the API on main):**
   * "No lead you can see…" appears on the prospects list (`saved-view-lists.ts:69`).
   * A removed stage is named by its key (`saved-view-lists.ts:77`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-6 completed through the screens |
| Next step obvious | 1 | "Opened in the List" with Back to the Board; Changed with Replace view, Save as a new view and Discard changes |
| Plain words | ½ | "lead" on the prospects list and the stage key (Pre-existing) |
| Feedback and state | 1 | Saved, renamed and deleted are announced; there are lines for empty, error and dropped parts |
| Correct data | 1 | SQL reads in the test; one row per save (`requestId`) |
| Error recovery | 1 | Reload after a 409, Remove it on a refused filter, Try again when views fail to load |
| Accessibility and screen sizes | ½ | axe is clean and the keyboard path works, but finding 1 |
| Speed | ½ | Not measured against the STANDARDS §9 budgets (no `JOURNEY_STRICT=1`) |
| Visual quality | 1 | Screenshots at 1440 and 1024 px match the house look |
| Trust and sources | 1 | No AI is used. The line "This view shows only the prospects you may see" says where the limit comes from |
| **Total** | **8.5 / 10** | **Pass** (8 or more, and no criterion at 0) |

What would raise the score: fix finding 1, run the test with `JOURNEY_STRICT=1`, and have the server words use "prospect" and the stage label.

## Not tested
* A real screen reader.
* An intended user walking it unaided (D17 and D20 stay with the founder).
