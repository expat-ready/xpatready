# PF-22s part 4 break report: Custom fields settings and record panel (R1.95)
Breaker: a fresh context, not the builder. PR #4876, branch `claude/fervent-babbage-zgcrjo`, commit `bf4ab7231c559dc4a5aae872f35694ffd2032124`. Date 4 Dec 2026.
Copy: isolated `pf22sbrk` on :4487 (`AI_LIVE=off PLATFORM_IDENTITY=local`, own database, never :4400), seeded with the pattern in `studio/tests/check_pf22s_custom_fields_browser.ts`; stopped after the run. US$0, no model call. Sample data only.
Scope: concept-draft §4 "Settings → Custom fields" and "Record panel", and the required-WARN change in `api/src/platform/custom-fields/service.ts`. Saved views, the "More filters" chip and drag reorder are other parts or *Not built*, so they are not findings.
Roles used: the Owner (user-R), a Case Manager (user-T), a Read-only person, firm B's Owner (sample-solo).

## Findings

### Major
**M1. A small number saved through the panel blocks every later save of that record's fields.**
* Steps: on a prospect, Edit fields → type `0.0000001` in a Number field ("Budget") → Save fields (200, stored as `1e-7`). Open Edit fields again, change only another field ("Note") → Save fields.
* Expected: the Note saves; the untouched Budget is left alone.
* Actual: the Budget box shows `1e-7` (`toDraft` uses `String(v)`, `web/.../custom-fields/contract.ts:57`). The port's number check refuses exponent text (`ports/custom-fields.ts:78`), so `changed()` counts the untouched field as changed (`record-panel.tsx:80`). Save stops with "One field needs a change. Nothing was saved." and "Type a number, for example 2500 or 2500.50." under a field the person never touched. Nothing saves until they retype a number they did not change. The read view shows "0.0000001", so the person cannot see why. Any |n| < 1e-6 does this.
* Evidence: probe output "budget draft 1e-7"; "after save w/ 1e-7 {problem: One field needs a change. Nothing was saved.}"; screenshot `scratchpad/brk/shots/1e7.png`.

**M2. Keyboard-only ordering loses focus on every Move up / Move down (and on Un-archive).**
* Steps: on /platform/custom-fields, Tab to "Move down: Budget" → Enter.
* Expected: focus stays on the moved row's Move button, so the next press continues the reorder. The concept's §4 says "Order by Move up / Move down buttons (keyboard)".
* Actual: `document.activeElement` is `<body>`. The pressed button is disabled while busy (`settings-page.tsx:207-208`, `disabled={… || !!busy}`) and the list is then redrawn. A keyboard user must Tab from the top of the page after every single step. Un-archive does the same: the button is disabled and the row then leaves the list, `settings-page.tsx:227`. Measured: "focus after Move down BODY"; "after unarchive focus <body>".

**M3. At 375 px the new "Required, not filled in" mark is cut off and the prospect page scrolls sideways.**
* Steps: open a prospect at 375 × 800 that has a required field with no value.
* Expected: no sideways scroll. The concept's §4 lists 375 px, and the mark is this item's approved warn state.
* Actual: `scrollWidth` 390 > 375. The pill reads "Required, not fill…" and is clipped at the card edge. The cause is the nowrap/shrink-0 pill in the fixed `minmax(8rem,14rem)` label column, `record-panel.tsx:54,57`. Screenshot `scratchpad/brk/shots/record-375.png`. 1024 px, 1440 px and 720 px (200 % zoom) held.

### Minor
* **m1. A field archived while the panel is open traps the person.** Steps: Case Manager opens Edit fields; Owner archives "Due" (confirm); Case Manager changes Due and Note → Save. The answer is 422: "This field is not on this record (it may have been archived). Reload." Clearing Due does not help: it sends `due: null`, and that is refused the same way. The panel never reads the record again (the 409 path does, the 422 path does not, `record-panel.tsx:111`), so Close loses the Note. Expected: the panel drops the archived field and keeps the rest, or offers Reload.
* **m2. A choice in use loses its lock after an earlier choice is removed.** Steps: "Shift test" (Choose one: Alpha, Beta; Beta used on 1 prospect) → Edit → Remove choice 1 (Alpha). "Beta" moves to box 1, is now enabled, and loses its "Used on 1 prospect" line. The lock compares by index (`field-panel.tsx:94`). Renaming it is refused by the server ("“Beta” is used on 1 prospect, so it cannot be removed."), so the data held, but the screen offered it and the words say "removed" for a rename.
* **m3. An archived field whose label is now taken can never be un-archived from the screen.** Archive "Referral" → add "Referral" again (key `referral_2`, held) → Show archived → Un-archive gives 422 "“Referral” is already a field here." Archived rows have no Edit to rename (`settings-page.tsx:225-227`). The API's rename works, so there is no way out on the screen.
* **m4. Archiving a field with no values gives a toast without Undo.** The concept's BR-5 pass reads "archives at once, toast with Undo". The toast only says "Find it under Show archived" (`settings-page.tsx:186`).
* **m5. No loading state on the record pages.** While the values load, the section draws nothing (`record-panel.tsx:26-27`). The concept's §4 lists "loading (skeletons)".
* **m6. Look-alike labels are both accepted.** "Bu​dget" (a zero-width space inside) is accepted next to "Budget" (key `bu_dget`), and both read "Budget" on the record. The duplicate check trims only the ends (`ports/custom-fields.ts:32-34`).
* **m7. Lenient checks shared with PF-22a, seen through the panel.** A Phone takes `0142` (4 digits) although the copy asks for "its area code". A Web address takes `ftp://x.org` and stores `https://ftp://x.org`. `javascript:alert(1)` becomes the text `https://javascript:alert(1)`; it is shown as text, never as a link, so it is harmless. `ports/custom-fields.ts:99-100`.
* **m8. Records out of step.** In `web/src/modules/platform/routes.tsx:61-62` the PF-10s comment for `/platform/import/:id` moved onto the custom-fields line. `api/src/platform/MODULE.rows/PF-22a.md:3` still says "required refused on this save only", but the PR changed that to warn.

## What held
* **Roles.** Case Manager and Read-only: POST/PATCH are 403 MISSING_PERMISSION; Settings shows "Only an Owner or Admin…" with no Add; My account hides the entry. Firm B: PATCH of firm A's field, and GET/PUT of firm A's values, are 404; firm B's list is empty. A Read-only person sees the values with no Edit fields; PUT is 403. Without everyone-sees-all, the Case Manager sees and edits their own prospect and person (m10 of the challenge holds), and another person's prospect or person values are 404 on GET and PUT. A non-manager gets `valueCount`/`optionUse` null. A prospect id under `fo_person`, or an unknown kind, is 404.
* **Duplicates.** "budget", " BUDGET ", "Budget " and NFD "Café" are refused on the label. 8 concurrent creates of one label give one 201 and seven 422. The same label on another record type is allowed. Archive and re-add gives a new key `_2`. Arabic and emoji labels each get their own key (`field`, `field_2`, …). Label limits: 81 characters refused, blank refused.
* **Limit 50.** 5 concurrent adds at 49 gave one 201 and four 422 LIMIT_REACHED, leaving exactly 50. Un-archive at 50 is refused and the button is off. Add is off with "Your firm has 50 prospect fields, the most allowed. Archive one to add another." With 50 fields: Settings loads in 430 ms, the record in 355 ms, the panel opens in 102 ms.
* **Concurrency.** Two PUTs on one version give 200 and 409 STALE_VERSION. In two browser tabs, the second Save shows "Changed by someone else" and "Now saved: …" under each changed field, keeps the person's own Note, and takes the other person's Phone; a second Save keeps both. A stale field PATCH is 409. Archive without confirm against a first value being written ends archived with 0 values, or else asks: never silently loses a value. A type change racing a first value stays consistent.
* **Required WARN** (the approved change). A save with the required field blank answers 200 with `missing:["partner"]`. The line reads "Saved. 1 required field is still empty." and the record shows "Required, not filled in". A wrong value next to it is still refused with 422 on that field only.
* **Messy input by type.** Number: " 2500.50 " → 2500.5; "1,000", "1e3", "١٢٣" and 1e15 refused. Date: 2026-02-30, 15/12/2026 and 0000-01-01 refused. Email: "name@", "a@b" and "a..b@c.com" refused; José@exemple.fr accepted. Text: 501 characters refused, NUL refused; RTL text and `<script>` stored as text and drawn as text (no XSS). Multi-select: a repeated pick is collapsed; an unlisted pick or a single string is refused. Select is case-exact.
* **Double clicks.** A double-click on Move down moved one step. A double-click on "Archive field" in the confirm archived once, with no error. The `sending` refs guard both panels.
* **Archive confirm.** It names "1 prospect has a value in this field…", with focus on "Keep the field"; the count is read again from the server.
* **Keyboard on the record panel.** Enter opens it with focus in the first field; Tab walks the fields in order; Space toggles a choose-several box; Escape closes and returns focus to "Edit fields". A wrong email is said on Tab-out; an invalid Save focuses the field.
* **Widths.** 1024 px and 720 px (200 % zoom) have no sideways scroll on Settings, the field panel, the record or the record panel. 375 px has none on Settings or the field panel.
* **Lead page.** Shows Person fields.

Screenshots (not committed): `/tmp/claude-0/s/342054536202/scratchpad/brk/shots/` (1e7, stale, archived-during-edit, choice-shift, archive-confirm, settings/fieldpanel/record/recordpanel at 1024, 375 and zoom200, limit).

Breaker verdict: Changes bf4ab7231c559dc4a5aae872f35694ffd2032124

## Round 2 (commit `701935a036d3ba54f623aa7f0ecd80b12bc33f18`)
Copy: isolated `pf22sbrk2` on :4489 (`AI_LIVE=off PLATFORM_IDENTITY=local`, own database, bundle built from 701935a), stopped after. US$0, no model call, sample data only. Note: uncommitted edits to `contract.ts`, `record-panel.tsx` and `settings-page.tsx` appeared in the shared working tree after the build (04:32). They were not tested, and they are not part of this verdict.

### Round 1 re-tried
* **M1 fixed.** 0.0000001 and -0.0000001 read back as `0.0000001` and `-0.0000001`, and saving another field leaves them unchanged. Also held: 999999999999999, -999999999999999.9, 0.1, "1.10" → 1.1, "00012" → 12, "-0" → 0.
* **M2 fixed.** Enter on "Move down: Budget" keeps focus on it. Moving a field to the top moves focus to its "Move down", because "Move up" is now off. A keyboard Un-archive lands on "Edit P52".
* **M3 fixed.** At 375 px and 320 px, `scrollWidth` equals the width. "Required, not filled in" is shown whole, with its right edge at 158 px in a 359 px card.
* **m1 fixed.** Two fields (Due date, Size) archived while the panel was open: "2 fields were archived while you edited…". Both leave the panel and the Note is kept; the next Save stores it. **m2 fixed** for removal: after Alpha is removed, Beta keeps its lock and its "Used on 1 prospect" line. But see r2-2.
* **m4 fixed.** An unused field archived from its panel shows "“Extra” archived" with Undo. Focus goes to the heading, and Undo is reachable by Tab (heading → Add → chips → Undo). **m8 fixed.** The comment in `routes.tsx` is back on its line. `MODULE.rows/PF-22a.md:3` now says a blank required field warns.

### New findings (all Minor)
**r2-1. A number smaller than 1e-20 changes without warning when another field is saved.** (Minor)
* Steps: PUT `budget: "0.000000000000000000001"` (stored as 1e-21). On the prospect the read view shows "0". Edit fields → change only Note → Save. Expected: Budget unchanged.
* Actual: Budget is now `0`. In the same way, "0.0000000000000000000123" becomes `1e-20`. The cause is `maximumFractionDigits: 20` in `toDraft` (`contract.ts:57`) and in `valueText` (`contract.ts:85`). The rounded draft counts as changed and is sent.
* Seen through the panel (PF-22a storage): "123456.123456789012345678" is stored as 123456.123456789, with no word to the person.

**r2-2. A choice box locks itself the moment its text matches a choice in use.** (Minor, new with the m2 fix)
* Steps: "Shift" (Alpha, Beta; Beta on 1 prospect) → Edit → "+ Add a choice" → type `Beta`. Expected: the duplicate is flagged and the box stays editable.
* Actual: the new box turns disabled, its Remove button is off, and focus drops to `<body>`, so Backspace does nothing. Save fails with "“Beta” is already a choice." The only way out is Close, which loses every other edit in the panel. The same happens when an unused choice is typed into the name of a used one. The lock tests `start.options.includes(o)` against the live text (`field-panel.tsx:94,98-99`).

**r2-3. A failed Undo removes the Undo button and drops focus to the page.** (Minor)
* `patch` clears `undo` before the request (`settings-page.tsx:61`) and sets no focus target when the request fails.
* (a) Label retaken: archive "Extra" and add a new "Extra" → Undo gives 422 "One field needs a change: “Extra” is already a field here. Choose another name." The page has nowhere to rename an archived field (round 1 m3 still open).
* (b) At the limit: archive P49 → another Owner adds a field (back to 50) → Undo gives 422 "A record type has at most 50 fields…". The list is not read again on a 422 (`settings-page.tsx:75-76`), so the "Limit reached" notice does not appear and Add stays on.
* (c) Stale: another Owner renames the archived field → Undo gives 409 "Someone changed this field…".
* In all three cases `document.activeElement` is `<body>`. Screenshots: `undo-retaken.png`, `undo-limit.png`.

**r2-4. The Undo notice follows the person to another record type and says the wrong words there.** (Minor)
* Steps: archive the prospect field "Temp" → click the People chip → the notice and Undo are still shown → Undo.
* Actual: the toast reads "Temp is back on people." Temp is a prospect field. Focus lands on `<body>`: "Edit Temp" is not on this page, and the people list did not change, so the focus effect never runs (`settings-page.tsx:39-47,88,100`). Screenshot `undo-kind-switch.png`.

**r2-5. When an archived field and a wrong choice are refused together, the panel says "save again" and drops the reason for the choice.** (Minor)
* Steps: the Case Manager has the panel open. The Owner archives Due date and Size and removes "Bronze" from Tier. The Case Manager fills Due, Size, Tier = Bronze and Note → Save.
* Actual: the first message says only "2 fields were archived… Your other changes are kept: save again." `setErrors({})` drops the server's words on Tier (`record-panel.tsx:119-120`). Only the second Save reveals that Tier needs a change.

**r2-6. When the record is stale and a field is archived at the same time, the typed value vanishes without explanation.** (Minor)
* Steps: the Case Manager types `a@b.com` into "Mail". Meanwhile the Owner saves Budget and archives Mail. The Case Manager presses Save.
* Actual: the 409 path shows "Changed by someone else" and "Now saved: 777." Mail and its typed value are gone, and nothing says Mail was archived (`record-panel.tsx:107`).

### What held (round 2)
* **Rapid and double presses.** Three rapid Enters on Move down while it was saving gave one step and no error, with focus kept. A double-click on Move down moved one step. A double-click on Undo un-archived once, with no error, and focus went to "Edit Extra".
* **Undo.** Undo stays valid after the field panel saves another field (renaming Due). Undo is gone after a reload. **Widths.** At 1024, 720 (200 % zoom) and 375 px the Undo notice causes no sideways scroll, and Undo stays inside the page. **Limits.** With 50 person fields the Add button is off and the limit notice shows.

Screenshots (not committed): `/tmp/claude-0/s/342054536202/scratchpad/brk2/shots/`.

Breaker verdict (round 2): Approve 701935a036d3ba54f623aa7f0ecd80b12bc33f18. All round 1 Majors are fixed; r2-1 to r2-6 are Minor.
