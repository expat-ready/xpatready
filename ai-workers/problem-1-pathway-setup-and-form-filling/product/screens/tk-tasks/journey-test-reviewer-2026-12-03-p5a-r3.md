# Journey test, reviewer role: PF-29f part p5a (Tasks panel on records, Add a task, Edit…), whole head

Head `f913eacecb9b21b447636325c34a8c10cb8c5b95`, PR #4815 · isolated copy http://localhost:4812 (`xr_studio_p5chk`, PLATFORM_IDENTITY=local, live AI off) · 3 Dec 2026. Script (scratchpad, not committed): Playwright, headless (cloud session), Chromium via `acceptance/lib/launch-options.cjs`; screenshots taken at each decision point. Fresh records seeded per run (a person and lead owned by the Case Manager).

## Journeys (concept BR-9 the Tasks panel on a record, BR-8 actions follow keys, BR-3 Restricted parents stay nameless)
1. **Main, Case Manager on a lead:** "I want the officer to call about the passport." Add a task → "Call about the passport copy", "22 nov", "9:30", Case officer, High, Call → Add task (double-clicked).
2. **Error:** "31 Feb"; a time with no day; a 201-character title; then a long French/Japanese/Chinese title.
3. **Edit… with a race:** open the task → Edit… → Urgent, while another tab changes its details → Save.
4. **Done:** Done on the row; it folds away.
5. **Keyboard only:** Add a task, title, Tab to the date, Tab through the form, Enter.
6. **Screen sizes:** 400, 1024 px, and 1024 at 200 % (512 css px, scale 2); axe on panel and dialog.
7. **Wrong role:** Read-only on the lead page; the route by URL with a mismatched lead, no context, a CASE context on a person, no token, an extra parameter.
8. **Across the boundary:** the officer's My Tasks; the prospect page (lead-time task); the case page signed in and with no staff sign-in.

## What happened
| # | Result |
|---|---|
| 1 | Panel shown in 670 ms ("Tasks · 0 open", "No open task on this record. Add one for what needs doing next."). Focus starts on the title. Day read back "Mon, 22 Nov 2027" (3 Dec today: the next 22 Nov). "Who has it": Me, colleagues who see tasks, "No one yet (Unassigned)". Save 275 ms, "Task added.". **Database:** one row (the double click made one) on `fo_person` with context LEAD, due 2027-11-22 09:30 America/Toronto, HIGH, Call. The officer's My Tasks lists it. |
| 2 | "A date such as 22 Nov or 2026-11-22" and "Write what needs doing (up to 200 characters)" on their fields, focus on the first (`aria-invalid`, described by the message); "Give the day this time is on". Long non-English title saved, no sideways scroll. Escape with typed text keeps the dialog (guard). |
| 3 | Edit… opens as stored (title, 2027-11-22, 09:30). Save over the other tab's change: "This task changed. Reload to see it." with Reload; Reload shows the other change; Save → database URGENT with the other tab's details kept, version 3. Clearing the date in Edit… saves no due date. |
| 4 | "Done and cancelled (1)"; focus on the panel heading. |
| 5 | Tab order title → date → time → who → priority → category → details → Cancel → Add task (the calendar is pointer-only). Enter sends; focus lands on the new task's title. |
| 6 | axe 0 serious or critical at every size, panel and dialog; no sideways scroll; at 200 % the dialog scrolls inside with the footer kept (`j6-dialog-512x2.png`). |
| 7 | Read-only: list shown, no Add a task, no Done. Route: mismatched lead 404, no context 404, CASE context on a person 404, no token 401, extra parameter 422, context type without id 422. |
| 8 | Prospect panel lists the lead-time task with "On … · Lead L-…"; case panel lists its tasks, names a UTC task's zone, folds 198 closed; no staff sign-in → "Sign in as firm staff to see and add tasks." with the sign-in inline. |

## Findings (Blocker / Major / Minor)
* **Minor** the success Notice is titled "Done" above rows whose button is also "Done" (`tasks-panel.tsx:82`; `j1-after-1440.png`).
* **Minor** no "You can view these tasks" for Read-only on the panel (`tasks-panel.tsx:83-84`; BR-8 and the States list).
* **Minor, pre-existing (p4)** rows show no year (`contract.ts:78` `dueWords`): the task due 22 Nov 2027 reads "22 Nov, 09:30".
* Console: one "Failed to load resource: 409" during journey 3, the intended conflict (no page error).
* Break pass: double click (one row), two tabs (409 then Reload), wrong role by URL (404), long non-English text, Escape mid-entry: all held.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 3, 4, 5 end with the right row in the database |
| Next step obvious | 1 | Add a task beside the heading; empty state offers it |
| Plain words | ½ | "Done" title beside "Done" actions |
| Feedback and state | ½ | day read back, zone named, said lines; the row drops the year |
| Correct data | 1 | one row, exact values, version kept on the race |
| Error recovery | 1 | field errors with focus; 409 → Reload keeps both changes |
| Accessibility and sizes | 1 | axe 0 serious at 400/1024/1440 and 200 %; keyboard-complete |
| Speed | 1 | panel 670 ms, save 275 ms |
| Visual quality | 1 | team tokens, one filled button, wrapping titles |
| Trust and sources | 1 | each task names its record ("On …") and zone; no AI |

**9/10, pass** (no 0). To raise it: retitle the success Notice; show the year when it is not this year (follow-up row).

## Not tested
A visible headed browser (cloud session is headless; scripted with screenshots instead), a second full run, LCP/CLS with `JOURNEY_STRICT=1`, a real screen reader, an intended user's unaided walk (D17, D20 stay with the founder).
