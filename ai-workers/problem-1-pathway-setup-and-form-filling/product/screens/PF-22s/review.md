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

---
# Round 3 (diff only)
PR #4876 · head `2102f0cd9483146c6cfdb4cd216e986993a491c7` · read only `git diff 701935a03..2102f0cd9` (`a85135ad6` between them is records only) and the builder's comment 7401434123. Round 3 runs on the tech lead's Lead 15 comment (4 Dec: "change j_95 W2 in this PR … name it in your reviewer's diff-only round"). My own copy `j95rev` on :4497 (PLATFORM_IDENTITY=local, AI off, web rebuilt from the head; US$0), stopped after. Journey test: the round 3 section of `journey-test-reviewer-2026-12-04.md`.

**0 Important, 1 Nit, 0 Pre-existing.** Journey score **10 / 10** (pass; the Undo chip fix scored by reading). Not a risky PR: no money, permissions, schema or CI change in this diff.

## What was checked
* **j_95 (journey J-95, Custom fields and saved views) on my copy: 19/24**, the same as the builder's count. Every part-4 step passes: W1, the four W2 steps, the screen and route halves of W6, and the route half of W7. The 5 red steps all need part 5 (the Pipeline's More filters, the Views menu, the share panel), and W7's screen half needs part 5's view line. Its `onPanel:false` (the field is gone from Ana's page) is part 4's half and holds.
* `check_pf22s_custom_fields_browser.ts` on the same copy: **37/37**.

## (1) j_95 W2 says the tech lead's words
Held. `tests/journeys/j_95.ts`: only the header line (`:12-13`) and the W2 block (`:140-176`) changed.
* Screen: a Save with the field blank must close the panel, show "Saved. 1 required field is still empty." and mark the field "Required, not filled in" (`:152-153,163`).
* Underneath, on Bo: a blank save answers 200 with `missing` naming the key (`:168`).
* The fail case: "Someone else", a choice that is not listed, is refused with 422 and `fields[key]` matches /listed choices/ (`:169`). On my run the answer was "Choose one of the listed choice…".
* Would the steps fail without the change? Yes. The screen step depends on the empty PUT in (2): at 701935a an untouched Save closed in silence, so the line never showed. The route steps match the server's warn behaviour.

## (2) An unchanged Save now sends an empty PUT (`record-panel.tsx:91`)
No Important.
* **Audit lines:** the server writes nothing and records no audit line when no value differs. The guard is `service.ts:286` (`continue` on an equal value) and `:296` (`if (Object.keys(after).length)`). `PutValues` accepts `{}` (`service.ts:42`).
* **Stale version:** an out-of-date version answers 409. The panel stays open with "Changed by someone else" and the values saved meanwhile, and the next Save goes through. This is better than the old silent close over stale data.
* **Double submit:** the `sending` ref (`:85,92`) and `busy` still guard the request.
* **Permission:** Edit fields is drawn only when `canEdit` (`:48`), so a read-only person cannot send the request, and the server answers 403 anyway.

## (3) The round-2 nit and breaker minor fixes
No new Important.
* Review nit 1 / r2-4: the chip clears `undo` (`settings-page.tsx:90`). Fixed, root cause.
* Review nit 2 / r2-1: `maximumFractionDigits: 100` (`contract.ts:57,85`). Fixed, root cause. A pure test round-trips 1e-7, 1e-21, -2500.5 and 1e14 (`check…browser.ts:75-77`).
* r2-2: `origin` holds each box's saved label (`field-panel.tsx:26`). It is kept in step on Remove (`:102`), Add (`:108`, `null` for a new box) and a stale reload (`:62`). A new box typed as a choice in use is no longer locked, and an in-use box stays locked while its label is unchanged. A type change keeps the boxes, so `origin` stays aligned.
* r2-3: every failed list change sets an error and refreshes the list, then moves focus to the heading (`settings-page.tsx:76-78`). `invalidateQueries` does not throw, so `finally` still clears `busy`.
* r2-5: the server's words stay on fields still on the record (`record-panel.tsx:123`).
* r2-6: a stale save names a changed field that was archived meanwhile (`record-panel.tsx:109-111`).

## New findings (in this diff)
1. **Nit: four fixes have no test** (bug class: fix without a test). r2-2 (`field-panel.tsx:97`), r2-3 (`settings-page.tsx:76-78`), r2-5 (`record-panel.tsx:123`), r2-6 (`record-panel.tsx:109-111`) and the chip's Undo clear (`settings-page.tsx:90`) are proved only by reading. Only the number fix has a case. They were Minor or Nit findings, so REVIEW.md §7 does not require a failing test first. Fix: add one pass and fail case each to `check_pf22s_custom_fields_browser.ts` in a later push or row, or leave them as they are.

## Questions (left-out work, P-582)
* Round 3 runs on Lead 15's comment, not on the literal `Lead allows round 3:` line (REVIEW.md §6). If `review-rounds.py` looks for that line, the tech lead adds it.
* m5 and m3 from round 2 are still with the tech lead.

## Could not check
* A real screen reader; an intended user's walk (D17, D20).
* `maximumFractionDigits: 100` needs a 2023-or-later browser engine (Intl.NumberFormat v3). Older ones throw a RangeError, which would break the record section. No supported-browser line exists in STANDARDS to judge it against.

**Verdict: Approve.** No Important is open. The Nit may be left as it is.

Reviewer: Approve 2102f0cd9483146c6cfdb4cd216e986993a491c7

---
# Round 4 (diff only: a push after Approve)
PR #4876 · head `75fe7c1102a96bc40e1b53e3d0fcba1a8c8fe529` · read only `git diff a2f96aa3d..75fe7c110`: one file, `settings-page.tsx`, +2/−1. The `a2f96aa3d` commit holds only the round-3 records. CI's `fast` job had failed the BK-2 fold-out check (`tests/check_bk2_fold_outs.ts`): the "Show archived" button had `aria-expanded` but no arrow. This round counts past REVIEW.md §6's limit, so it stands only once the tech lead allows it.

**0 Important, 0 Nit, 0 Pre-existing.** No journey re-run, because the diff adds only one icon.

* **The BK-2 check passes on my run: 16/16** (FoldOut 45, FoldArrow 23, 13 listed exceptions). Root cause fixed: the button now shows the shared `<FoldArrow open={showArchived} />` (`settings-page.tsx:124`, import `:11`). It follows the same pattern as `activity-log-page.tsx:211` and `invoices/list.tsx:46`.
* **The accessible name is unchanged.** `FoldArrow` is a `ChevronRight` with `aria-hidden` and no title (`components/fold-out.tsx:13`). The name stays "Show archived (N)" or "Hide archived", so it still matches what j_95 and the browser check look for. `aria-expanded` is unchanged.
* The builder reports check_pf22s 37/37, check_aud4s 63/63 and gate B PASS. I re-ran only BK-2.

**Verdict: Approve.**

Reviewer: Approve 75fe7c1102a96bc40e1b53e3d0fcba1a8c8fe529

---
# Round 5 (diff only: Copilot's two findings)
PR #4876 · head `5252aab5b58d70829c745a43e868f7e3f9935690` · read only `git diff 75fe7c110..5252aab5b`. It changes `settings-page.tsx`, `record-panel.tsx`, the browser check, and the round-4 note in this file. On my copy (`j95rev`, :4497, AI off, US$0, stopped after), `check_pf22s_custom_fields_browser.ts` passed **39/39**. Both new cases pass, and they assert the new behaviour. I did not run the builder's mutation run (25/27 on the earlier web files). This round is past REVIEW.md §6's limit, so it stands only once the tech lead allows it.

**0 Important, 1 Nit, 0 Pre-existing.** Both fixes fix the root cause.

* **A failed Undo now keeps Undo on the page** (`settings-page.tsx:62,65`). `setUndo(null)` now runs only after the PATCH succeeds. The caller's own `setUndo(null)` (`:104`) does nothing more.
  * *A successful move or other change drops the Undo for an earlier archive.* Accepted. Earlier code did the same, the field stays one click away under Show archived, and an Undo kept across a later change would be ambiguous.
  * *Undo sends the current list's version* (`:104`). `listPath` reads with `archived=1`, so the archived field is in the list. If it is not there, the field as archived is used. The body is only `archived:false`, so the PATCH changes no other attribute. If someone renamed the field meanwhile, Undo restores it under their name and nothing of theirs is overwritten. The version check now protects only that flag, which is what a person pressing Undo means. Accepted.
* **The record section shows "Loading the custom fields…" while reads are pending** (`record-panel.tsx:27-33`). The words sit in a `role="status"` paragraph under a "Custom fields" heading. The loading block and the loaded section are never drawn together, so their shared heading id (`cf-section-h`) is never duplicated. There is no axe issue by reading; I did not run axe on this state.
  1. **Nit: on a record with no custom fields, the loading box now appears and then goes away** (bug class: layout shift on load). `record-panel.tsx:28`. Every record page of a firm with no fields now shows an empty "Custom fields" card of about 80 px for the length of the read. It then disappears, moving whatever is below it. This is the flash the builder gave as the reason for m5. For records with fields the shift is smaller than before, because the box grows instead of appearing from nothing. I did not measure CLS. Fix: show the loading box only after about 300 ms (the Doherty 400 ms line, UXL-12), or only when the firm's field list is known to be non-empty. EXPERIENCE §2 asks for skeletons; plain words are acceptable here.

**Verdict: Approve.** No Important is open.

Reviewer: Approve 5252aab5b58d70829c745a43e868f7e3f9935690

---

# Fresh reviewer (whole head 39020a93e)

Under REVIEW.md §6, on the Lead's choice (Lead 15). This review covered the whole `git diff origin/main...39020a93e` with no earlier round on this PR.

**0 Important, 2 Nit, 0 Pre-existing.** Journey score **9.5 / 10** (pass; from the scripted check plus the screenshots at 1440 and 375 px, with no walk by hand in the time limit). Not a risky PR: no money, permissions, schema, migration or CI change. `service.ts` only drops the check that refused a blank required field.

## What was checked
* **Run:** isolated copy `freshrev` on :4491 (AI off, local identity) ran `check_pf22s_custom_fields_browser.ts` and got **39/39 passed**. The copy is stopped and removed.
* **The server change** (`api/src/platform/custom-fields/service.ts:283`): a blank required field is no longer an error. `missing` is still computed by `read()` (`:247`) from the stored rows, so a value cleared to null (row deleted) is listed. A wrong value is still a 422 (`:281-284`). A save with nothing changed writes no row and no audit line (`:300`). No other code or test uses the old words "your firm requires it" (grep). `MODULE.rows/PF-22a.md` and `check_pf22a_custom_fields.ts` C3 match the change: the warn path, the wrong value still 422, and two audit lines.
* **j_95 W2 in the head:** yes (`tests/journeys/j_95.ts:139-176`). With the field blank, the panel closes and the page says "Saved. 1 required field is still empty." and "Required, not filled in". Underneath, a blank PUT is 200 with `missing`, and a choice that is not listed is still 422.
* **Record panel** (`record-panel.tsx`): the 409 STALE_VERSION path reads the record again and keeps the person's own changes; every other field takes the saved value, with a "Now saved: …" note under it. A field archived meanwhile is named. A person without canEdit gets no Edit button. Loading and error states are there. The embeds on the prospect page (prospect plus person or company) and the lead page (person) are one line each.
* **Settings** (`settings-page.tsx`, `field-panel.tsx`): Add, order (keyboard, focus kept), archive with no values plus Undo, the in-use confirm with the count read again, un-archive, type locked once a field holds values, a choice in use locked by its saved label, the limit, and the panel preview. All are covered by passing steps.
* **Screens:** `04-record-saved-warn-1440`, `05-record-stale-1440` and `10-record-375` read correctly. At 375 px the record shows the whole "Required, not filled in" mark and has no sideways scroll.
* The earlier rounds' findings (round 1 Important 1 and 2, Copilot's two) are fixed in the head and are not raised again.

## Findings
1. **Nit: an empty band above "Edit fields" when the record has one group** (bug class: layout gap). `web/.../custom-fields/record-panel.tsx:203-205`. With one group, the title is `sr-only`, so the row holds only the Edit button. That button sits on its own line under the "Custom fields" heading, which leaves a blank band (screenshot 04 at 1440 px). Fix: in the single-group case, put Edit fields on the section heading's row.
2. **Nit: the concept still says the field is refused** (bug class: record out of date). `concept-draft.md` §3 row 9, the §5 copy ("Fill in Referral partner: your firm requires it.") and the §6 test row 9 still describe a refusal. The decision to warn instead is Lead 14's on #3862, and the code follows it. Fix: one line in the concept that points to that decision.

## Questions (left-out work, P-582)
* Only some types are driven on the screen: Number, Short text, Long text (through the type change) and Choose one. Date, Choose several, Yes / no, Email, Phone and Web address are covered by the contract helpers and the port's check, not by a step on the screen. The "all ten types" claim holds in the code (`field-input.tsx:133-150`). The Lead may want a browser step for each type in a later row.
* Part 5 (Pipeline filter chip, Views menu) is out of scope. It accounts for j_95's 5 red steps.

## Could not check
* A real screen reader, a by-hand walk at 1440 px, and an unaided walk by an intended user (D17/D20 stay with the founder).

**Verdict: Approve.** No Important is open.
