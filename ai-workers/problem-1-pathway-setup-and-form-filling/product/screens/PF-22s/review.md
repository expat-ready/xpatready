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

---
# Round 2 (diff only)
PR #4876 · head `701935a036d3ba54f623aa7f0ecd80b12bc33f18` · read only `git diff bf4ab7231..701935a03` (the custom-fields web files, `routes.tsx`, `MODULE.rows/PF-22a.md`, the browser check) and the builder's answers (PR comment 7401208077). My own copy `pf22srev2` on :4488 (AI off, PLATFORM_IDENTITY=local, web rebuilt from the head, served bundle checked; US$0), stopped after. Journey test: round 2 section of `journey-test-reviewer-2026-12-04.md`.

**0 Important, 2 Nit, 0 Pre-existing.** Journey score **9.5 / 10** (pass). Not a risky PR.

## What was checked
* `check_pf22s_custom_fields_browser.ts` on my copy: **36/36** (32 before plus focus after move, Undo, M1, the field archived mid-edit, 375 px).
* My keyboard and mouse walk on the copy (scratch Playwright, people's keys and clicks only; database read underneath).
* Would the new cases fail without the fixes? By reading: `[data-cf-undo]` did not exist at bf4ab72; `String(1e-7)` is "1e-7", not the "0.0000001" the M1 case asserts; at bf4ab72 the focus was on BODY (round 1, live). I did not re-run the old web files; the builder reports they fail.

## Round-1 Important and breaker Major
| Finding | Fixed? | Evidence (live on :4488) | Root cause or symptom |
|---|---|---|---|
| Round 1 #1 / break M2: focus lost after Move up / down, archive, un-archive | **Fixed** | Enter on "Move down: Referral…" three times: each press moves one step; focus stays on the moved field's arrow and moves to the other arrow at the end ("Move up: Referral…"), so the next Enter moves it back. After archive: H1. Un-archive by keyboard: focus on "Edit Zed probe". A double click on Move up moved one step, no error. Test: "order: Move up by keyboard … focus stays". | Root cause: `aria-disabled` keeps the pressed button focusable (`settings-page.tsx:106-107`), and focus is placed after the list reloads (`:39-47`). |
| Round 1 #2 / break m4: no Undo after archiving an unused field | **Fixed** | The page notice "“Zed probe” archived" with **Undo** (`settings-page.tsx:100`), in a `role="status"` region; 5 Tabs from the heading. Undo put the field back in its place (order the same before and after), focus on its Edit, notice gone. Test: "BR-5 pass (Undo…)". | Root cause. |
| Break M1: 0.0000001 read back as `1e-7` blocked later saves | **Fixed** for every number a person types in practice | 0.0000001 reads back as 0.0000001 and a later save of another field goes through (check). Nit 2 below for values under 1e-20. | Partly root cause: the box now gets plain digits (`contract.ts:57`), but only down to 20 decimal places. |
| Break M3: 375 px clipped mark, sideways scroll | **Fixed** | Prospect "Bo" at 375 px: no sideways scroll, the whole "Required, not filled in" mark shows; label and value stack below `sm` (`record-panel.tsx:54,57`). Settings at 375 px with the Undo notice: no sideways scroll. Test: "sizes (break M3)". | Root cause. |

The other answers hold too. Round 1 #3 (the routes comment) and break m8 (the PF-22a module fragment now says "warns") are fixed. Round 1 #4 / break m2 (the choice lock) now goes by label, `field-panel.tsx:94`. Round 1 #5: `title` was added. Break m1 is fixed: on that 422 the panel reads the record again, drops the field with words and keeps the person's changes. Test: "break m1".

## New findings (in this diff)
1. **Nit: the Undo notice outlives a change of record type** (bug class: state not scoped to its view). `settings-page.tsx:88,100`. The chip's `onClick` clears `problem` but not `undo`. To reproduce: archive the prospect field "Zed probe", then click Companies. The Companies page says "It is hidden from companies and filters." Undo there un-archives the prospect field, the toast reads "… is back on companies.", and focus falls to BODY because "Edit Zed probe" is not on that list. Fix: `setUndo(null)` in the chip's `onClick`, or build the words from the field's own kind.
2. **Nit: a number under 1e-20 reads back as "0" and is silently saved as 0** (bug class: lossy round trip, value changed without an edit). `contract.ts:57`: `maximumFractionDigits: 20`. The port accepts "0.000000000000000000001" (`ports/custom-fields.ts:78`). The box then shows "0", the untouched panel counts as changed ("Discard your changes?" on Close), and Save stores 0. I ran it live: stored `0.000000000000000000001`, then `0` after a Save that changed nothing. Nobody types 21 decimal places into a budget field, so this is a Nit. Fix: `maximumFractionDigits: 100` (Node 22 and current browsers accept it), or keep the stored text when `Number(draft) === v`. The read view's `contract.ts:85` (en-CA, 20) is older code and shows "0" too.

## The builder's reasons for what is left as built
* **m3 (an archived field whose label is now taken cannot be un-archived): accepted.** The screen shows the server's words "already a field here", and there is a way out on the screen: rename or archive the active field of that name, then Un-archive. Renaming an archived row is not in the concept's "What gets built" (§4).
* **m5 (no loading skeleton on the record section): accepted as a stated deviation, not a finding in this round.** The concept §4 line "States drawn on the boards" lists "loading (skeletons)". The builder's reason is that a record with no fields must not flash an empty section. That is sound, but it departs from the approved concept. It was answered in the PR, not in `challenge.md`. The Lead decides whether to record it there (Questions).
* **m6, m7 (a zero-width space inside a label; lenient Phone and Web address checks) and round 1 #6 ("1,000" refused): Pre-existing, accepted.** They come from `ports/custom-fields.ts` (PF-22a part 2, last changed in 63f37280e). This PR does not touch that file (`git diff` from main: only `service.ts` in the API). They are logged for a later row, as round 1 #6 already was.

## D-score changes since round 1
D1 4→5 (Undo present). D5 4→5 (focus holds; two-person archive mid-edit handled). D11 4→5 (Undo, mid-edit words; the missing skeleton is the stated m5). D13 3→5 (keyboard reorder and archive keep focus; axe clean at 1024 px; 375 px clean). D16 4→5 (a case for each round-1 fix). The rest are unchanged.

## Questions (left-out work, P-582)
* Round 1's question still stands: `tests/journeys/j_95.ts:155` (qa's file) expects the old 422.
* m5: the Lead decides whether the dropped skeleton goes in `challenge.md`.
* m3: the Lead decides whether renaming an archived field is wanted in a later row.

## Could not check
A real screen reader announcing the Undo status; an intended user's walk (D17, D20).

**Verdict: Approve.** No Important is open. Nits 1 and 2 may be fixed in a later push or left as they are.

Reviewer: Approve 701935a036d3ba54f623aa7f0ecd80b12bc33f18
