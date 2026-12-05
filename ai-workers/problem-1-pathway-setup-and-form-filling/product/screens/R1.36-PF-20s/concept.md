# PF-20s concept: the Automatic messages page and Advanced → Timings (R1.36, "Simple automation, message many with consent")

Status: concept for the tech lead's approval after an independent challenger (P-223 (4); no board). Builder: screens lane, 5 Dec.
Board: `design/board.html` (self-contained). Requirement text read only from `task-spec.py PF-20s` (AG-16-50, AG-16-51; P-604).

## 0. What is on main, what is not (read 5 Dec, origin/main 089c78936)
* **On main:** PF-20's engine and registry; FO-12b's routes (`api/src/front-office/automation/recipes/routes.ts`, "kept stable
  once reviewed; PF-20s and FO-12s build on it"): `GET …/recipes` returns **every registered recipe of every module** (the
  engine's `recipes()`, with `module`, `label`, `description`, `registered`, `on`, `running`, steps' `delayMinutes` and `mode`);
  `POST …/recipes/:key/on|off` (off ends runs and cancels queued steps: `check_pf20_engine` DW4); `PATCH …/steps/:position`
  `{ delayMinutes?, mode? }`. All need `agent/template:configure`. PF-19s Templates is merged (#3179).
* **Not on main:** (a) approving "Ask me first" — the engine parks such a step as `AWAITING_APPROVAL` (`engine.ts` line 8:
  "Later (PF-20 part 2): approving") and no route lists or approves them; (b) a read or write route for the two lead timings
  FO-12b registered as firm settings (`front_office.going_cold_open_days`, `front_office.marketing_frequency`); (c) the
  lead reply reminder, payment-reminder and signing timings (their features are not built). Booking timings have their own
  screen (FO-3st3b, Bookings → Settings → Timings).

## 1. Job and journey
An Owner or Admin sees, in one place, every message the firm sends by itself, chooses for each whether it is sent, and sees
when it goes; they change a wait on Advanced → Timings. Persona: Owner/Admin (holders of `agent/template:configure`).
Sources: AG-16-50 (labels "Send automatically" / "Ask me first" / "Off" on the Automatic messages page, enums internal; no
regulator code, no "violation", "breach of regulation", "non-compliant"), AG-16-51 (timings edited only on Advanced → Timings;
the row shows its timing read-only with a link there; no separate Reminders page).

## 2. Ten layers
Data, engine, API: existing (§0), nothing new server-side. UI new: `web/src/modules/platform/automation/` — `contract.ts`
(shapes, the timing sentence, the three labels), `automatic-messages-page.tsx`, `timings-page.tsx`. Wiring (three one-line
edits outside the row's folder, named here so nothing deviates silently): `platform/routes.tsx` (two routes),
`platform/account-sections.ts` (menu "Automatic messages", key `agent/template:configure`), `platform/settings/advanced-page.tsx`
(a "Timings" link). Team's code: no matching screen in the newest capture (Unverified: not re-searched this session).

## 3. Business rules
* BR-1 One row per automatic message = one registered recipe, grouped by its module ("Leads and prospects" for `fo`; an unknown
  module shows its own label from the recipe). Label and description are the server's words.
* BR-2 The row's choice is derived, never stored in the browser: recipe off → **Off**; on and every step AUTO → **Send
  automatically**; on and every step ASK → **Ask me first**; anything else → "Set per message" (no option checked; picking one
  sets every step).
* BR-3 **Off** calls `POST …/off`. When `running > 0` a dialog names the count first: "Switch off No-show recovery? 2 people are
  in it now. Their waiting messages will not be sent." (Cancel focused; Switch off right-most). The result line repeats the
  server's counts ("Switched off: 2 queued messages cancelled"). Underneath, DW4 is the proof that nothing queued is sent.
* BR-4 **Send automatically** sets each step whose mode is not AUTO to AUTO (`PATCH`, one per step), then `POST …/on` — so no
  step can send in a mode the person did not choose. A refused call stops the sequence, shows the server's words on the row,
  and the row re-reads the stored state.
* BR-5 **Ask me first** — see Question 1. Recommended: shown, not selectable, with the line "Approving waiting messages comes
  next. Until then, choose Send automatically or Off." (A row already in ASK shows it checked and can leave it.)
* BR-6 Timing in one plain sentence per row, from the steps' waits (minutes after the start; whole days, else hours, else
  minutes): "Sent at once." · "Sent 1 hour after the start, then 2 days after the start." Read-only, with "Change timings" →
  `/platform/advanced/timings#<key>` (AG-16-51).
* BR-7 A firm recipe no module registers (`registered: false`) shows "No longer offered. It does not send." and no controls.
* BR-8 Timings page: each automatic message's steps, each wait editable as number + unit (minutes/hours/days), saved with
  `PATCH { delayMinutes }`; range 0 to 365 days (the server's rule; its refusal shows on the field). Booking timings: one line
  linking to Bookings → Settings → Timings. Going cold and Message many's limit: Question 2.
* BR-9 Copy follows AG-16-50's ban list; the browser test greps the rendered text for the three banned phrases.
* BR-10 Without `agent/template:configure` the menu entry is hidden and the page shows the server's refusal words.

## 4. Layout (EXPERIENCE §3: Library list, no drawer) and states
PlatformFrame, title "Automatic messages", one line: "Messages your firm sends by itself. Choose for each one whether it is
sent." A card per module; inside, a row per message: label (h3), description, timing sentence + "Change timings", "2 people in
it now", and a three-option radiogroup (segmented at ≥1024, stacked at 375). Timings: same frame, title "Timings", a section
per automatic message with its steps' waits and one Save per message (UXL-01: one filled button per panel).
States: loading (skeleton rows), empty ("No automatic messages yet. They appear here when a part of the product offers one."),
error (server words + Try again), saving (row `aria-busy`), refused, conflict (re-read after any refusal), long label (wraps).

## 4b. Best in class (no new web research this session: named as such)
Settings lists in common CRMs show each automation with an on/off and a short "when" sentence; we keep that, add the third
choice the requirement names, name the people affected before an off, and keep timing edits in one place (AG-16-51).
## 4c. Scorecard BIC-01–20: N/A (a firm settings screen, not a case screen: §6 scope). UXL-01–14 answered in the build notes.

## 5. Copy
Menu "Automatic messages". Choice tooltip none (labels say it). Off dialog as BR-3. Saved: "Saved." Refusal: the server's
words. Read-only line BR-7. Timings field error: the server's words under the field.

## 6. Contract and tests — `tests/check_pf20s_automatic_messages_browser.ts` (isolated copy, live AI and sending off)
* J1 list: every registered recipe shows with its label and timing sentence (pass); a user without the key gets no menu entry
  and the refusal (fail).
* J2 Off with people in it: a lead enrolled via `POST …/leads/:id/follow-up`; keyboard-only Off → dialog names "1 person" →
  Switch off; `GET …/leads/:id` shows the step cancelled (pass); Cancel in the dialog changes nothing (fail).
* J3 Send automatically on an off recipe: on, every step AUTO (pass); a step PATCHed to ASK via API first → row shows "Set per
  message", choosing Send automatically sets it AUTO (fail-path).
* J4 Timings: change a wait to 3 days, the row's sentence reads "3 days" (pass); 400 days → the server's refusal on the field,
  nothing saved (fail).
* J5 keyboard-only for J2–J4; axe-core clean at 375/1024/1440 on both pages; no sideways scroll at 375; banned-phrase grep.
Run twice on fresh isolated copies.

## 6b. Capability or scaffolding
All elements are capability on existing routes. Ask me first (BR-5) is shown-but-disabled until approving exists: *Not built*.

## 7. Questions for the tech lead (recommendation first)
1. **Ask me first and "approvals waiting" have no backend** (PF-20 part 2). Recommend: this PR ships Send automatically and Off
   live and Ask me first shown-disabled (BR-5); a runtime row PF-20 part 2 (list waiting approvals, approve, skip) and a PF-20s
   part 2 (Ask me first live + "Approvals waiting" list) follow. Else: offering it now would park messages no one can approve.
2. **Going cold and Message many's limit have no settings route.** Recommend: a small runtime row (GET/PUT for the two
   front-office timings, key `agent/firm-capability:manage`) and PF-20s part 2 adds them to Timings; this PR lists neither.
3. **Three one-line wiring edits outside the row's folder** (§2). Recommend: allowed as part of this row.

## 8. Definition of ready
Acceptance test: `tests/check_pf20s_automatic_messages_browser.ts` J1–J5. Row text: BACKLOG PF-20s. Decisions: Questions 1–3
answered by the tech lead on the PR after the challenge.
