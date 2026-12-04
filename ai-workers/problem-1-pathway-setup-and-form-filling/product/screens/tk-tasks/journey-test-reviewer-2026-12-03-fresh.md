# Journey test: PF-29f part p4 (Tasks page, Tasks menu count, Home "My Tasks"), the fresh reviewer, 3 Dec 2026

Commit b7fe96fddeb65140bf89251352f8196eebf7c5b5 (branch claude/elegant-ramanujan-6vxx42), isolated copy http://localhost:4801 (db xr_studio_tk6), never :4400.
Walked headless with Playwright as a person would (click, type, keyboard), then read the API under each step. People: user-O (Case Officer) and user-T (Case Manager) only. user-R and the Read-only person were left alone, because another agent was signed in as user-R.
Sample data: I made firm-host tasks titled `JT…` through the API as user-T, so that I changed no shared rows.

## Journeys (concept r2.1 §1; at most 10, the main path first)
| # | Persona, goal | Steps | Result |
|---|---|---|---|
| J1 | Case officer: "what is due today?" | Home → "My Tasks · 6 due today or overdue" → see all → Done on one row | Holds. "see all" opens `/tasks?due=today` and the line under the table says 6 match, the same 6 as Home. Done showed "Task done." in 141 ms; the API answers COMPLETED. Focus moves to the next row's title. |
| J2 | Case manager: "give this unassigned task to the officer" | Tasks (count "14 unassigned tasks") → Unassigned tasks → title → panel → Assign to → Assign | Holds. "Task reassigned."; the API names the officer as assignee; the count drops. |
| J3 | Case manager: bulk | tick 2 → Priority High → Set | Holds. "Priority changed (2 tasks)."; both are HIGH in the API; the bar goes away. **axe: 3 serious** with the bar open (finding 1). |
| J4 | Case officer on Unassigned | the tab is drawn, Take it on each row, no ticks (no `:bulk`); the Unassigned cases tab shows its empty words | Holds (BR-4, BR-6, BR-8). |
| J5 | Empty and filtered | Priority Low + On Cases | "No tasks match these filters." Holds. With "Assigned by me" alone and nothing to show, it also says "No tasks match these filters." (Nit) |
| J6 | Race (BR-5) | officer and manager press Take it on the same row | "You have this task now." / "Case officer (Sample) already has this task". Holds. |
| J7 | Error recovery | Cancel task… → Enter with no reason → a reason → Enter | "Give a reason for cancelling" shows on the field (aria-invalid); then CANCELLED in the API. Holds. |
| J8 | Recovery | reload with the panel open; Escape | The list comes back. Escape returns focus to the row's title. Holds. |
| J9 | Sizes | 1440, 1024, 375, and 720 (200 % of 1440) on Unassigned | No sideways scroll; Take it is visible at every width; axe shows 0 serious with no bar open. |
| J10 | Keyboard only | Tab from the top of the page | Order: menu → tabs (the arrow keys move between them) → switch → Due today → Priority → On → Status → table → each title and its Done. Everything can be reached. |

## Findings (details and fixes in `review-p4-fresh.md`)
1. **Major.** The bulk bar's Assign to, Priority and Due date controls have no accessible name: axe reports `select-name`×2 and `label`×1. `tasks-page.tsx:93,95,97` puts each control inside a `<span>`, so `Field` gives its id to the span and not to the control. TK6-10 never runs axe with the bar open.
2. **Major.** The list asks for `limit=100` and drops the `next` cursor (`tasks-page.tsx:41-43`). Above 100 rows, the page says "Showing 100." and offers no way to reach the rest.
3. **Major (concept).** The column reads "Assigned to", not "By" (S1). In "Assigned to me" every row repeats my own name, at 1024 px over 3 lines. The PR's reason for the change (no name for the maker) no longer holds: this same PR adds `createdByPerson`.
4. **Minor.** The Restricted and count tooltips are only `title` attributes, so a keyboard user cannot open them (BIC-14).

## Score (QUALITY "Journey score"; 0, ½ or 1 each)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J8 completed with the screen alone; no scaffolding |
| Next step obvious | 1 | Done or Take it on each row; "see all" from Home; the panel lists the allowed actions |
| Plain words | 1 | The concept §5 copy is used; one odd empty line (J5) |
| Feedback and state | 1 | A notice after every action; the lost race names the winner; busy state; focus is kept (J1, J6) |
| Correct data | 1 | API reads after J1, J2, J3, J6, J7 match the screen; Home equals My Tasks with the filter on |
| Error recovery | 1 | Field error on the reason; 409 → Reload; race; reload with the panel open |
| Accessibility and sizes | ½ | No sideways scroll at 375, 720, 1024 and 1440, and the keyboard reaches everything; but the bulk bar has 3 serious axe errors (finding 1) and the tooltips are hover-only (finding 4) |
| Speed | 1 | Home 520 ms to its section; actions 141 ms. Not measured: LCP and CLS (I did not run with JOURNEY_STRICT) |
| Visual quality | ½ | Team look. At 1024 px the "Assigned to" column repeats my name on 3 lines in every row (finding 3) |
| Trust and sources | 1 | No AI; times name the office zone; who made the task is shown |
| **Total** | **9 / 10** | **Pass** (8 or more and no 0). Ways to raise it: label the bulk bar's controls, then show the concept's "By" column |

## Not tested
A real screen reader. Read-only and Owner walks (the Read-only person and user-R were off limits; TK6-6 covers Read-only). The BR-2 fixed clock (a server rule, `check_tk3_task_queues.ts`). An intended user's unaided walk (D17 and D20 stay with the founder). I did not rerun `check_tk6_tasks_browser.ts`: it signs in as user-R, so the "17/17" is the builder's run.
