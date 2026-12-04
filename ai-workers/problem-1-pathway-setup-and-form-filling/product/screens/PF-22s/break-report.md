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
