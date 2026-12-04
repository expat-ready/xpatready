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

## Checks and results
In progress.

Mutation: pending (each BR fail line run against a broken copy of the rule).
Explainer: none (no explainer page for the sales screens).
Docs read: none (no new library API: React Router `useSearchParams`, React Query, the team's Panel and Dialog as already used on these pages).

## On the demo
http://localhost:4400 → sign in as the Sample firm's Case Manager → Pipeline → List: Views › Save current filters as a view…; + More filters (once an Owner has added a custom field).

## Questions for the tech lead
None yet.

Cost: US$0 (live AI off). Context share: about 30 %.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsPjVVhSfxoChrWE6K
