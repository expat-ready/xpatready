Title: screens: R1.95 — PF-22s part 5: Views menu and More filters on Leads and Pipeline

## What and why
R1.95 (custom fields and saved views), BACKLOG PF-22s part 5: the **Views menu** (Save current filters as a view…, Your views, Shared with the firm; Rename, Replace with current filters, Share with the firm, Delete) and **More filters** (a custom-field filter as a removable chip) on the Leads and Pipeline filter bars. The API exists on main (PF-22v #3861, PF-22a #3860); the screens do not (QA-839: j_95 W3-W5 fail for want of them).

**Concept:** #3862 (`screens/PF-22s/concept-draft.md`, board `design/draft-views-menu.html`, `challenge.md`), **approved by Lead 14, 4 Dec 10:3x IST** (P-223 (4)): dropped parts named ("1 filter part no longer applies"); `empty: true` shows "None of the leads you may see match this view"; the Board applies a view only when it holds sources only, else opens the List (frame M); shared views changed by `agent/prospect:configure-pipeline` holders (question 3; P-896 (5)).

## Plan
1. `web/src/modules/platform/saved-views/`: `contract.ts` (shapes, the address as the filter), `hooks.ts` (one answer per list; `useSavedList` for a list page), `views-menu.tsx` (frames B-J, M), `more-filters.tsx` (frames K, L).
2. The embed in `leads-page.tsx` and `pipeline-page.tsx` (Board and List).
3. `tests/check_pf22s_views_browser.ts`: BR-11..BR-16, a pass and a fail each, keyboard, axe, 375/1024/1440.
4. Reviewer + breaker (new screen, permissions).

Done when: `tests/check_pf22s_views_browser.ts` passes and has a failing line per BR-11..BR-16 (view.own on a shared source view never sees all; a removed stage named dropped; a stale PATCH 409); the Opus reviewer's Approve on the exact head; labelled.
Stop after 3 tries on any step: then a "Question for the tech lead" on this PR and stop.

Duplicate check: searched BACKLOG*.md (PF-22s, R1.95), open PRs (#4876 PF-22s part 4 touches only `custom-fields/service.ts` and its test; #3862 the concept), main's code (`saved-views`, `ViewsMenu`, `More filters` under `web/src`: none) and qa/BUGS.md (QA-839, the gap this fills); none.

## What changed
* **New `web/src/modules/platform/saved-views/`:** `contract.ts` (the answer's shapes; the address is the filter: `filterOf`, `sameFilter`, `addressOf`, `?saved=<id>` names the view applied; the cf checks the server makes, said before the list is asked), `hooks.ts` (one answer per list under `["pf", "saved-views", list]`; `useSavedList` gives a list page its usable `cf.*` words, `ready`, and `nothing` = the view applied is `empty` and unchanged), `views-menu.tsx` (frames B-J, M: Save panel with Who sees it, Your views / Shared with the firm, each row labelled Yours or "Shared · made by …" / "a former staff member", row actions for whoever may change it, Changed with Replace view / Save as a new view / Discard changes, the dropped-part notice, the shared-view line, the 409 notice with Reload, the Board's sources-only rule with "Opened in the List" and Back to the Board; ↓ opens, ↑/↓ move, Escape closes back to Views; Find a view from 10), `more-filters.tsx` (frames K, L: a field by type, a removable chip, an unknown or unfit cf word held back with "This filter could not be used" and Remove it; on the Board it opens the List, challenge M1).
* **Leads and Pipeline (List and Board):** the `<ViewsMenu …/>` embed in each filter bar, plus (a stated deviation from "one-line embed") `useSavedList` so the list sends the cf words and shows "None of the leads/prospects you may see match this view." instead of the list when the view is empty (Lead's M3 ruling), and `keepViewWords` in Leads' `go()` (which builds its address afresh and would drop `?saved=` and `cf.*`). About 5 lines per page.
* No API, schema or contract change.
* **Copilot's review of d99898215, three findings fixed in `contract.ts`:** a date before year 1 is refused on the page (the server's `readValue` floor, `0001-01-01`); text and choices are trimmed the database's way (`trimText`: U+200B, U+0085 and the Unicode spaces), so a value of only such blanks is refused on the page, not 422 at the list; a Yes/no filter written `yes` or `TRUE` reads Yes. Three pure lines in the browser check compare the page's rules with the server's shared `ports/custom-fields.ts`; each failed on the old `contract.ts` and passes now. The fourth finding (an address with only `?saved=<id>`) is answered on its thread: by design.
* **`tests/check_bk2_fold_outs.ts` (CI `fast` sweep, red on 9d58cab68):** the Views button and a view's ⋯ button carry `aria-expanded` as menu buttons, not fold-outs; both are listed as non-fold-outs like the calendar's `data-more-menu`. The sweep failed with the change (15/16) and passes with the list (16/16).

## Checks and results
* `tests/check_pf22s_views_browser.ts` on an isolated copy (:4531, `PLATFORM_IDENTITY=local`, fresh database each run): **37/37 passed, exit 0**. BR-11..BR-16 a pass and a fail each, plus the stale rename (409, said, Reload, then it goes through), frame E (Changed, Discard), frame F (Delete asks), frame M (Board), keyboard (↓ opens, Escape closes, focus back), axe WCAG 2.2 A/AA on the List, Leads with the menu open, the save panel and the empty shared view; no sideways scroll at 375, 1024, 1440; no page error. The view.own viewer: the firm lets people see all and the test's own database takes `agent/prospect:view.all` off CASE_OFFICER (every seeded role holds it).
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `count-any.mjs --against origin/main`: 413 = 413. eslint and `tsc -p web` clean on the touched files.

Mutation: five mutations, each run on a fresh copy, each made the check fail (exit 1): BR-13 the empty-view guard removed (the view.own line fails: their own prospects shown); BR-14 the dropped notice hidden; BR-16 an unfit cf word sent to the list; the version left off the PATCH (the stale rename is not refused: the 409 wait times out); BR-12 the share choice always on.
Explainer: none (no explainer page for the sales screens).
Docs read: none (no new library API: React Router `useSearchParams`, React Query, the team's Panel and Dialog as already used on these pages).

## On the demo
http://localhost:4400 → sign in as the Sample firm's Case Manager → Pipeline → List: Views › Save current filters as a view…; + More filters (once an Owner has added a custom field).

## Questions for the tech lead
1. **`Completes: R1.95`:** j_95 (W1-W2) needs part 4 (#4876, Settings › Custom fields and the record panel), not merged yet. Recommendation: whichever of #4876 and this PR merges second carries `Completes: R1.95`; I add it here if #4876 merges first.
2. **"One-line embed":** each page needed about five lines (the cf words to the list, the empty-view line, Leads' address keeping the view). Recommendation: accept; the alternative (the menu rendering the list) would move the list into the platform module.
3. **H line (frame H):** the second sentence ("your role shows your own …") is said only to a person without `agent/prospect:view.all`; a firm with "everyone sees all" off narrows everyone, and the screen cannot tell that from `/platform/me`. Recommendation: accept for now; a `seesAll` on the saved-views answer would make it exact (PF-22v's owner).

Left out (named, P-582): drag order and a view's columns and sort (concept 6b: Not built); custom-field filtering on the Board itself (Lead M1: Not built; More filters there opens the List).

Cost: US$0 (live AI off). Context share: about 45 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsPjVVhSfxoChrWE6K
