# PF-22s part 4 — screen review, round 1
PR #4876 · head `bf4ab7231c559dc4a5aae872f35694ffd2032124` · row R1.95 (Custom fields and saved views), backlog PF-22s part 4: Settings › Custom fields and the shared record panel. Concept `concept-draft.md` + `challenge.md` as the tech lead approved them on #3862 (4 Dec), with required fields WARN. Part 5 (Views menu) is out of scope.
Reviewer: a fresh context that did not build it. Isolated copy :4486 (`pf22srev`, AI off, US$0, stopped after). Journey test: `journey-test-reviewer-2026-12-04.md`.

**2 Important, 3 Nit, 2 Pre-existing.** Journey score **9 / 10** (pass).
**Verdict: Ship after fixes (Changes).** Not a risky PR (no money, permissions, schema, migration or CI files; `service.ts` relaxes a check, the tests cover it).

## What was checked
* Builder's check `check_pf22s_custom_fields_browser.ts` re-run on my copy: **32/32**. Read the diff in full; the warn change in `api/src/platform/custom-fields/service.ts:283` keeps 422 for wrong values and lists blank required fields in `missing` (computed in `read`, `:244`); `check_pf22a_custom_fields.ts` C3 now proves warn (200 + `missing`), a wrong value still 422 and the audit line count.
* My own walk (10 journeys): add with an 80-character Russian/Chinese/French label; all ten types on the record; errors at the field; required-blank save line; wrong role by URL; two-tab stale on Settings; 400 / 1024 px / 200 % zoom; lead page; double click. Database read underneath each.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0.

## Findings
1. **Important — keyboard focus is lost after Move up / Move down and after Archive** (bug class: focus lost on re-render). `web/.../custom-fields/settings-page.tsx:87-88`: both buttons are `disabled={… || !!busy}`, so the button a keyboard user just pressed is disabled while the PATCH runs and focus falls to `<body>` (seen live: Enter on "Move down: Referral partner" → `document.activeElement` = BODY; same for Move up). `:66` closes the panel, returns focus to the row's Edit button, then the list reload removes that row → BODY. Breaks EXPERIENCE §2.12 [M] "keyboard path for every task" and the concept §4 "Order by Move up / Move down buttons (keyboard)". Fix: use `aria-disabled` + an early return while busy (keep the element focusable), and after the list reloads focus the moved field's same button (or the other one when it reached the end); after an archive, focus the heading or the next row's Edit. Add a keyboard step to the browser check that asserts focus after a move.
2. **Important — no Undo after archiving an unused field** (bug class: concept element missing). `settings-page.tsx:66` pushes a toast "… archived. Find it under Show archived." with no Undo. Concept BR-5 pass line: "archive with 0 values archives at once, toast with Undo"; board `design/draft-settings-custom-fields.html:103,130` draws [Undo]; EXPERIENCE §2.8 [M] "undo where possible". The toast type (`web/src/lib/api.ts:73`) has no action, so: add an Undo action (PATCH `{archived:false, version}`) to the toast or a status line with an Undo button on the page; test: archive Note, Undo, Note is back in the list at its place.
3. **Nit — the import route's comment moved onto the new route** (bug class: misplaced comment). `web/.../platform/routes.tsx:61-62`: `// PF-10s: one import at its step …` now trails the Custom fields line. Put it back on line 61.
4. **Nit — a choice's in-use lock follows its index, not its label** (bug class: index-keyed state). `field-panel.tsx:94`: with choices [Northgate (unused), Maple Law (used)], removing Northgate shifts Maple Law to index 0, `start.options[0]` ≠ it, so its box and Remove unlock; the server then refuses with 409 OPTION_IN_USE, so no data is at risk. Fix: look up `current.optionUse[o]` only when `start.options.includes(o)`.
5. **Nit — Move up / Move down are icon-only (↑ ↓) with no tooltip** (EXPERIENCE §2.10). `settings-page.tsx:87-88`: they have `aria-label` only. Add a `title` or the house tooltip with the same words.
6. **Pre-existing — "1,000" is refused in a Number field** (`ports/custom-fields.ts:80`, PF-22a). Messy input with a thousands separator is common; log for a later row (EXPERIENCE §7 screen laws).
7. **Pre-existing — the graph does not see template-literal API paths**: `graph.json` gaps list GET/PUT `values/:kind/:id` and PATCH `/:id` as "no page uses it", although `record-panel.tsx:19` and `settings-page.tsx:49` call them and both checks test them. Tool gap (`product/tools/graph.mjs`), not this PR.

## D1–D20 (1–5)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 4 | BR-1…10 present and proved; warn per Lead 14; BR-5 Undo missing (#2) |
| D2 Data integrity | 5 | Double click → one field; stale saves refused on both panels; type and choice locks server-side |
| D3 Reuse | 5 | One `FieldInput` for record and preview; the port's `readValue` used by web and API |
| D4 Rule integrity | 5 | Required warns, wrong value refused, archived field absent from panel |
| D5 Stability | 4 | Stale and double click hold; focus loss on list actions (#1) |
| D6 Governance | 5 | One audit line per save, values only in before/after (C3) |
| D7 AI trust | N/A | No AI step |
| D8 Orientation | 5 | My account › Custom fields path; chips in the address |
| D9 Flow | 5 | Empty state teaches Add; Edit fields beside each group |
| D10 Language | 5 | Concept copy used; plain type names |
| D11 Feedback | 4 | Save line, required mark, stale notice; no Undo, record section has no loading placeholder |
| D12 Visual | 4 | Team tokens; Library list + 560 px panel |
| D13 Accessibility | 3 | axe clean on every state, sizes fine; keyboard reorder loses focus (#1) |
| D14 Team look | 5 | Same frame and controls as Offices / Import |
| D15 Speed | 5 | First view 326 ms, LCP 240 ms; one GET per record kind |
| D16 Testability | 4 | Each BR pass/fail in the browser check; BR-9 fails on main's service.ts (builder); no keyboard-focus or Undo test |
| D17 First use | — | Simulated only |
| D18 Provenance | 5 | Counts from the server; Sample only |
| D19 Closure | 4 | Settings → prospect → lead works; filters are part 5 |
| D20 Pain / wow | — | Simulated only |

## BIC-01–BIC-20 scorecard
N/A for all twenty: not a case-side screen (EXPERIENCE §6 scope; concept §4c says so).

## [M] lines (met unless named)
EXPERIENCE §2: 2.3 drawer edit, 2.4 preview beside the editor, 2.9 warn don't block — met. **2.8 undo (#2) and 2.12 keyboard path (#1) not met**; 2.10 tooltip (#5). §4 states: empty, normal, long content, error, read-only, conflict, limit — met; loading: Settings has a status line, the record section draws nothing while loading (folded into D11). STANDARDS: 409 with current values, field-level errors, server authorisation (Agent → 403/refusal, other firm → 404), axe on every state, no per-row requests — met.

## Graph and scaffolding
Every new element serves a capability of this screen; no demo step depends on a loader or script. Retrofit: one embed line each on Prospect and Lead, one menu line, one route.

## Questions (left-out work, P-582)
* `tests/journeys/j_95.ts` W2 (qa's file) still expects the old 422 refusal "your firm requires it" (`j_95.ts:155`); it will fail after merge. The Lead adds the row for qa to update it.
* Part 5 (Views menu, custom-field filter, BR-11…16) is not here, as briefed.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20); 375 px exactly (400 px checked).

Reviewer: Changes bf4ab7231c559dc4a5aae872f35694ffd2032124
