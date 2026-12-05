# PF-20s concept: the Automatic messages page and Advanced → Timings (R1.36, "Simple automation, message many with consent")

Status: for the tech lead's approval after the challenge (P-223 (4); no board). Screens lane, 5 Dec. Board `design/board.html`.
Requirement text only from `task-spec.py PF-20s` (AG-16-50, AG-16-51; P-604).

## 0. What is on main, what is not (read 5 Dec, origin/main 089c78936)
* **On main:** FO-12b's routes (`api/src/front-office/automation/recipes/routes.ts`): `GET …/recipes` (every registered recipe
  of every module: `module`, `label`, `description`, `registered`, `on`, `running`, steps' `delayMinutes`, `mode`); `POST
  …/recipes/:key/on|off` (off ends runs, cancels queued steps: `check_pf20_engine` DW4); `PATCH …/steps/:position`
  `{ delayMinutes?, mode? }`; all `agent/template:configure`. PF-19s Templates merged (#3179).
* **Not on main:** (a) approving "Ask me first" (steps park as `AWAITING_APPROVAL`; `engine.ts` line 8: "Later (PF-20 part 2)");
  (b) a route for the going-cold and Message many settings; (c) reply-reminder, payment and signing timings. Booking timings
  have their own screen (FO-3st3b).

## 1. Job and journey
An Owner or Admin (`agent/template:configure`) sees every message the firm sends by itself, chooses for each whether it is sent,
sees when it goes, and changes a wait on Advanced → Timings. Sources: AG-16-50 (the three labels on this page; enums internal;
no regulator code, "violation", "breach of regulation", "non-compliant"), AG-16-51 (timings edited only on Advanced → Timings;
the row shows its timing read-only with a link there; no separate Reminders page).

## 2. Ten layers
Data, engine, API: existing (§0), nothing new server-side. UI new: `web/src/modules/platform/automation/` — `contract.ts`
(shapes, the timing sentence, the three labels), `automatic-messages-page.tsx`, `timings-page.tsx`. Wiring (three one-line
edits outside the row's folder, named here so nothing deviates silently): `platform/routes.tsx` (two routes),
`platform/account-sections.ts` (menu "Automatic messages", key `agent/template:configure`), `platform/settings/advanced-page.tsx`
(a "Timings" link, shown only to holders of `agent/template:configure`, m5). Team's code: no matching screen in the newest capture (Unverified: not re-searched this session).

## 3. Business rules
* BR-1 One row per automatic message = one registered recipe, grouped by its module ("Leads and prospects" for `fo`; an unknown
  module shows its own label from the recipe). Label and description are the server's words.
* BR-2 The row's choice is derived, never stored in the browser: recipe off, or on with every step OFF → **Off**; on and every
  step AUTO → **Send automatically**; on and every step ASK → **Ask me first**; anything else → "Set per message" (none
  pressed; picking one sets every step). **Control (challenge M2):** three toggle buttons (`aria-pressed`), each a Tab stop,
  acting only on click, Enter or Space; never a radiogroup, so an arrow key can never switch a live message off.
* BR-3 **Off** calls `POST …/off`. When `running > 0` a dialog names the count first: "Switch off No-show recovery? 2 people are
  in it now. Their waiting messages will not be sent." (Cancel focused; Switch off right-most), plus "Switching on again does not restart them." (m2). The result line repeats the
  server's counts ("Switched off: 2 queued messages cancelled"). Underneath, DW4 is the proof that nothing queued is sent.
* BR-4 **Send automatically** sets each step whose mode is not AUTO to AUTO (`PATCH`, one per step), then `POST …/on` — so no
  step can send in a mode the person did not choose. A refused call stops the sequence, shows the server's words on the row,
  and the row re-reads the stored state.
* BR-5 **Ask me first** — see Question 1. Recommended: shown, not selectable (`aria-disabled`, no request on any key), with
  one line at the top of the page (m8): "Ask me first comes next, with approving waiting messages. Until then, choose Send
  automatically or Off." (A row already in ASK shows it pressed and can leave it; messages already waiting for approval stay
  waiting until PF-20 part 2: Not built, m3.)
* BR-6 Timing in one plain sentence per row, from the steps' waits (minutes after the start; whole days, else hours, else
  minutes): "Sent at once." · "Sent 1 hour after the start, then 2 days after the start." Read-only, with "Change timings" →
  `/platform/advanced/timings#<key>` (AG-16-51).
* BR-7 A firm recipe no module registers (`registered: false`) shows "No longer offered. It does not send." and no controls.
* BR-8 Timings page: each automatic message's steps in send order, each named by its subject (m6), each wait editable as
  number + unit (minutes/hours/days), saved with `PATCH { delayMinutes }`; range 0 to 365 days (the server's rule; its
  refusal shows on the field). **Order (challenge M4):** a wait shorter than the message before it is refused on the field,
  "Must be at least the wait of message 1 (1 hour)", and nothing is saved. **Who is moved (challenge M1):** under the page
  title, "Changes apply to people added from now on. People already in an automatic message keep their times." (the engine
  fixes each send time at enrolment, `engine.ts` enrol/schedule). Booking timings: one line
  linking to Bookings → Settings → Timings. Going cold and Message many's limit: Question 2.
* BR-9 Copy follows AG-16-50's ban list; the browser test greps the rendered text for the three banned phrases.
* BR-10 Without `agent/template:configure` the menu entry is hidden and the page shows the server's refusal words.

## 4. Layout (EXPERIENCE §3: Library list, no drawer) and states
PlatformFrame, "Automatic messages", "Messages your firm sends by itself. Choose for each one whether it is sent." A card per
module; a row per message: label (h3), description, timing sentence + "Change timings", "2 people in it now", the three
toggle buttons (side by side at ≥1024, stacked at 375). Timings: same frame, a section per message, one Save each (UXL-01).
States: loading (skeleton rows); empty ("No automatic messages yet. They appear here when a part of the product offers one.");
error (server words + Try again); saving (`aria-busy`); refused (the row re-reads); long label (wraps). No conflict state (m4).

## 4b–5. Best in class, scorecard, copy
No new web research this session (named as such): CRM settings lists show each automation with an on/off and a "when"
sentence; we keep that, add the third choice, name the people affected before an off, and keep timings in one place. BIC-01–20
N/A (a settings screen, not a case screen: §6 scope); UXL-01–14 in the build notes. Copy is in BR-3, BR-5, BR-7, BR-8 and §4;
saved: "Saved."; refusals: the server's words.

## 6. Contract and tests — `tests/check_pf20s_automatic_messages_browser.ts` (isolated copy, live AI and sending off)
* J1 list: every registered recipe shows with its label and timing sentence (pass); a user without the key gets no menu entry
  and the refusal (fail).
* J2 Off with people in it: a lead enrolled via `POST …/leads/:id/follow-up`; keyboard-only Off → dialog names "1 person" →
  Switch off; `GET …/leads/:id` shows the step cancelled (pass); Cancel in the dialog changes nothing (fail).
* J3 Send automatically on an off recipe: on, every step AUTO (pass); a step PATCHed to ASK via API first → row shows "Set per
  message", choosing Send automatically sets it AUTO (fail-path).
* J4 Timings: the "people added from now on" line shows; change a wait to 3 days, the row's sentence reads "3 days" (pass);
  400 days → the server's refusal on the field; message 2 shorter than message 1 → the order error; nothing saved (fail).
* J5 keyboard-only for J2–J4; an arrow key on the choices sends no request; axe-core clean at 375/1024/1440 on both pages,
  with the Off dialog open and with a field error; no sideways scroll at 375; banned-phrase grep.
* J6 Ask me first cannot be chosen: click, Enter and Space send no request (pass); a step PATCHed to ASK by API shows it
  pressed and Send automatically leaves it (fail-path).
Run twice on fresh isolated copies.
## 6b. Capability or scaffolding: all capability on existing routes; Ask me first disabled until approving exists (*Not built*).
## 7. Questions for the tech lead (recommendation first)
1. **Ask me first and "approvals waiting" have no backend** (PF-20 part 2). Recommend: ship Send automatically and Off live, Ask
   me first disabled (BR-5); split the row: runtime PF-20 part 2 (list, approve, skip waiting messages) and PF-20s part 2 (Ask me
   first live, "Approvals waiting"). Offering it now would park messages no one can approve (challenge M3).
2. **Going cold and Message many's limit have no settings route.** Recommend: a small runtime row (GET/PUT, key
   `agent/firm-capability:manage`); PF-20s part 2 adds them to Timings.
3. **Three one-line wiring edits outside the row's folder** (§2). Recommend: allowed as part of this row.

## 7b. Challenge answered (challenge.md): M1, M2, M4 fixed (BR-8, BR-2, BR-8); M3 is Question 1. Minors taken: m1, m2, m4, m5,
m6, m8; m3 Not built (BR-5); m7 (the going-cold description against its steps) goes to FO-12b's owner.

## 8. Definition of ready: acceptance test `tests/check_pf20s_automatic_messages_browser.ts` J1–J6; row text BACKLOG PF-20s;
Questions 1–3 answered by the tech lead on the PR.
