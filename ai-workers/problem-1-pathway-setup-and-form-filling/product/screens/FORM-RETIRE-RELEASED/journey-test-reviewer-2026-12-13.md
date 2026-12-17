# Journey test (reviewer): FORM-RETIRE-RELEASED, head fe8d556c731cbfda75558b7001e4b9a5e4f8c692

Run 13 Dec 2026 on an isolated copy `rvfrr` on :4452 (forms lane port range, never :4400). The sample came from `POST /api/demo/load` as setup data only; the steps themselves ran on the product's own Form library screen. Chrome headless through Playwright. The copy was stopped afterwards. US$0.

## Journeys
| # | Persona · goal | Steps | Expected | Result |
|---|---|---|---|---|
| J1 main | Content publisher: "get rid of IMM 1295, we no longer use it" | Shared library › Forms → search 1295 → read the row's action | One action, Retire, greyed, naming what still uses it | **Held.** `data-action=RETIRE`, aria-disabled. The reason reads "Still used: … With an LMIA; … With an LMIA · release 1." |
| J2 keyboard | Same, keyboard only | Tab from search to the row's Retire (7 Tabs), Enter | Focus reaches it; the reason is spoken (aria-describedby); Enter opens nothing | **Held.** The description is the reason plus "See where used"; 0 panels opened |
| J3 why Delete is refused | Same: "why can't I just delete it?" | `GET /library/forms/IMM 1295/uses` (what a Delete request and its 409 return) | Names the uses, says remove it there first, then retire it; never "retire it instead" while Retire is refused | **Held.** "Still used: … Remove it there first, then retire it: its approved official file is kept, never deleted." Main said "…retire it instead" here |
| J4 where used | Same | ⋯ → See where it is used | The drawer lists the combination and its release | **Held** (drawer shows Definition, field map, where used) |
| J5 unused released (alternate) | Same, form no longer used | `formCan` with no uses, and the row (`check_forms_minor_f1.ts:64-67`) | Retire is open, not greyed | **Held** (check line, not walked: no released, unused form in the sample) |
| J6 screen sizes | Same | Widths 1440, 1024, 400 | No sideways scroll; axe WCAG 2.2 A/AA 0 | **Held** at all three |

## Data underneath
No write path changed: `formCan` is a pure function. The uses endpoint returns the same `uses` list before and after. Only the `can.delete` words differ. Suites with database checks still pass: s4_finder 145/145, s4_runs 91/91, w1_structure_r3 41/41.

## Break it (short)
Edge inputs to `formCan`: retireOk-only uses, a pending change, retired + used (cannot be reached: `form-lines.ts:48` refuses the attach), a latest release as the only use. No contradiction between Delete and Retire was found. One wording point: a release use gets "remove it there first" (review Nit 2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J3: a person learns what blocks the form and what to do |
| Next step obvious | ½ | Retire's reason names the uses. "Remove it there first" is loose for a release (Nit 2) |
| Plain words | 1 | No codes or IDs. The full trail is long but correct |
| Feedback and state | 1 | Greyed with visible reason; nothing opens on a greyed action |
| Correct data | 1 | Uses match the database's lines and releases (suites) |
| Error recovery | 1 | The refusal says the fix, never a dead end, which is the row's point |
| Accessibility and screen sizes | 1 | axe 0 at 1440, 1024 and 400; keyboard reach; aria-describedby |
| Speed | ½ | One budget miss, 1058 ms against 1 s at load 1.1, then 114/114 on rerun. Not caused by this diff |
| Visual quality | 1 | Row unchanged; no sideways scroll |
| Trust and sources | 1 | "its approved official file is kept" matches the drawer's official-copy line |
| **Total** | **9/10** | **Pass** (8 or more, no 0) |

To raise it: Nit 2's wording (next step), and a quiet machine for the timing budget.

## Could not test
A real screen reader. An intended user's unaided walk (D17 and D20 with the founder). The Delete 409 in the browser: no Form library control sends Delete for a released row, so I read it through the API.
