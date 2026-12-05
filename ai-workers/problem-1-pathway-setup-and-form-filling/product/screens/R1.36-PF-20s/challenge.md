# PF-20s challenge: Automatic messages and Advanced → Timings (R1.36)

Independent challenger, 5 Dec (did not draft the concept). Read: `concept.md`, `design/board.html`, `task-spec.py PF-20s`
(AG-16-50, AG-16-51), engine/registry, FO-12b routes/service/library, `check_pf20_engine.ts`, the platform menu, routes,
Advanced page, Bookings Timings page and PF-19s Templates. `ai-workers/tools/freshness.sh` failed in this copy (no `code/`
folder), so the team's code stays **Unverified**. Paths below are relative to `prototype/studio/`.

## Verdict
**Build after these changes.** The mapping onto the engine holds and nothing new is needed server-side. But four Majors would
mislead an Owner or switch messages off by accident. Each is fixed in copy, a control pattern or the tests. None needs new scope.

## Objections
**Major**
* **M1 A timing edit does not move messages already waiting, and nothing says so.** *Fact (high confidence):* `enrol` fixes
  each step's `dueAt = now + delayMinutes` when the person is added (`api/src/platform/automation/engine.ts:186`). `editStep`
  states it: "a queued step sends the new words; its time was set at enrolment" (`engine.ts:223`). *Example:* the Owner changes
  No-show message 2 from 2 days to 5. The 2 people in it now still get it after 2 days. *Fix:* one line under each Timings
  section and under BR-6's sentence: "Changes apply to people added from now on. People already in it keep their times." This
  follows the house pattern (`web/src/modules/platform/settings/advanced-page.tsx:5`, "applies only to deadlines missed after it").
  J4 asserts the line. *Needed for the proof.*
* **M2 An arrow key can switch a live message off.** A radiogroup checks the option on arrow, and BR-3/BR-4 act as soon as an
  option is checked. With Ask me first disabled, → from "Send automatically" lands on **Off**. With 0 people in it, no dialog
  shows, so POST /off fires. ← fires PATCH ×n and /on. *Example:* an Admin tabbing through the page stops "New lead: thanks
  email" for every new lead. *Fix:* a `role="group"` of three buttons with `aria-pressed` (Tab moves between them, Enter or
  Space acts), or keep the radios and act only on Enter or Space. J5 presses an arrow key and proves no request was sent.
  *Needed for the proof* (the Done when is keyboard-only).
* **M3 The item text includes "approvals waiting", and this PR does not deliver it.** The row reads "...Send automatically / Ask
  me first / Off ... approvals waiting" (task spec, Item). Shipping Ask me first disabled is right on the engine's facts:
  `engine.ts:344` parks the step as AWAITING_APPROVAL, and no route approves it (`engine.ts:8`). Live, it would hold runs
  RUNNING forever (`engine.ts:334`), so the person is refused a new run as "already running". But closing PF-20s on this PR
  would claim a Done when it does not meet. *Fix:* before merge, split the row in BACKLOG: PF-20 part 2 (runtime: list,
  approve, skip) and PF-20s part 2 (Ask me first live, approvals waiting). This PR names itself part 1. Founder Q1:
  narrowing a requirement is the founder's call (AGENTS rule 2), not only the tech lead's. *Needed for the proof.*
* **M4 Timings can put a later message before an earlier one, and BR-6's "then" would be wrong.** Each step's wait counts from
  the start, not from the step before (`api/src/platform/automation/registry.ts:19`, `engine.ts:186`). The server accepts any
  0..365 days for each step (`engine.ts:62`). *Example:* No-show message 1 set to 3 days, message 2 left at 2 days. "Still
  interested?" then goes first, and the row reads "1: 3 days, then 2 days". *Fix:* on Timings, a field error "Must be at least
  message N's wait (X)". BR-6 also lists the steps in send order. J4 adds this fail case. Server enforcement is a Build
  discovery for the runtime lane. *Needed for the proof.*

**Minor**
* m1 **The derived label for "on, every step OFF" is wrong.** BR-2 shows it as "Set per message", but nothing sends (`engine.ts:343`). Fix: when
  the recipe is on, ignore OFF steps when deriving the label, and show Off when every step is OFF. *Needed.*
* m2 **The Off dialog leaves out that switching on again does not resume.** Ended runs stay ended (`engine.ts:330`, review M1).
  Fix: add "Switching it on again will not restart them." *Needed.*
* m3 **A row already in ASK that is moved to Send automatically leaves parked steps behind.** Those steps stay AWAITING_APPROVAL
  and keep the run RUNNING (`engine.ts:334`). Only an API PATCH reaches ASK today, because the library default is AUTO
  (`registry.ts:25`). Fix: build note only; PF-20 part 2 handles it. *Not built.*
* m4 **The "conflict" state has nothing behind it.** No version check exists: `updatedAt` is the recipe's, and `editStep` does not
  bump it (`engine.ts:236`). Fix: drop "conflict" from the states; keep "re-read after any refusal". *Needed* (no scaffolding, P-33).
* m5 **The Timings link on Advanced shows to everyone.** Advanced is visible to all staff (`web/src/modules/platform/account-sections.ts:19`),
  but GET recipes needs `agent/template:configure` (`api/src/front-office/automation/recipes/routes.ts:26`). Fix: show the link only to
  holders of that key. *Needed.*
* m6 **Timings names steps "Message 1/2" only.** That is not enough to recognise a message. GET returns each step's `subject`
  (`engine.ts:116`). Fix: label each step "Message 1 · We missed you today". *Needed.*
* m7 **Some server descriptions contradict the steps.** Going-cold says "then one more a week later" but has three steps
  (`api/src/front-office/automation/recipes/library.ts:96-100`), and the words go stale after any Timings edit. Not this row's
  to fix: Build discovery for FO-12b. *Not built.*
* m8 **The board repeats the "Approving waiting messages comes next" line.** Show it once, at the page head, and tie each
  disabled option to it with `aria-describedby`. *Needed.*

## What is sound
* Row Off maps to recipe off. That matches the Done when, which DW4 proves (`tests/check_pf20_engine.ts:131-138`). Off ends
  runs and cancels queued steps and outbox messages in one transaction (`engine.ts:124-145`). DW8 and DW9 cover the races.
* BR-4's order (PATCH the steps, then /on) is correct. A recipe that is off has no runs (`engine.ts:132`), so no step sends in a
  mode the person did not choose. A step job reads the mode at send time, under a lock (`engine.ts:316-344`). A failure part
  way through leaves the recipe off, and the row re-reads it.
* BR-6's "after the start" wording is correct: the wait is not counted from the previous step.
* Permissions match the server. Owner and Admin hold `agent/template:configure` (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:1182`),
  and Read-only does not (`tests/check_fo12b_recipes.ts:365`).
* BR-7 matches `recipes()` (`registered: !!def`), and an unregistered key cannot be switched (`engine.ts:126`).
* Deferring going cold and Message many (Q2) is honest: there is no route for them. The three wiring edits are named, not
  silent. The server's words are used, and there is a banned-phrase grep.

## Back-end plan (element → record → API → rule → test)
* Row list → `auto_recipe`, `auto_recipe_step`, `auto_run` → GET `/front-office/automation/recipes` → BR-1, BR-2 (m1), BR-7 → J1.
* Off → `auto_recipe.on`, runs ENDED, steps CANCELLED → POST `…/:key/off` → BR-3 (m2) → J2, plus DW4 underneath.
* Send automatically → `auto_recipe_step.mode`, `auto_recipe.on` → PATCH `…/steps/:n {mode}` ×n, then POST `…/on` → BR-4 → J3.
* Ask me first → none (PF-20 part 2) → BR-5 disabled → J6 (new): the option cannot be chosen; an ASK row can leave it.
* Timings → `auto_recipe_step.delayMinutes` → PATCH `{delayMinutes}` → BR-8, M1 line, M4 ordering → J4.
* Tests to add or extend:
  * J5: an arrow key sends no request (M2); axe also with the dialog open and with a field error.
  * J1 fail: the Advanced link is hidden for Read-only (m5).

## Questions for the founder (recommendation first)
1. **Ship Ask me first shown-disabled and split "approvals waiting" into PF-20 part 2 + PF-20s part 2?** Recommend yes (M3):
   offered live today, it parks messages nobody can approve and blocks those people from the recipe. Else: wait for the
   runtime row first, which holds the whole screen back.
2. **Should a timing change apply only to people added from now on?** This is the engine's behaviour today. Recommend yes,
   said on screen (M1), as Advanced's switches do. Else: the runtime lane reschedules queued steps on every edit (new engine work).

## Lead response

## Agreement

## Build discoveries
