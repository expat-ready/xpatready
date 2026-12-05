# PF-20s part 1 break report: Automatic messages and Advanced › Timings (R1.36)

Breaker, 5 Dec, at `0a879b8c50` (branch `claude/screens-pf20s-automatic-messages`), on the isolated copy :4671
(`xr_studio_screens_pf20s`; never :4400). Live AI and live sending off. Scope: concept "What gets built" (§2–§6) only; Ask me
first live, Approvals waiting, going-cold and Message many timings are split out (part 2) and are not findings. Paths are
under `prototype/studio/web/src/modules/platform/automation/`. Scripts (Playwright + fetch) lived in the session scratchpad.
The copy is left as found: the three follow-ups off, every step AUTO, the library waits (no-show 60 / 2880), subjects
unchanged, in both `sample-firm` and `sample-solo`. Three Sample leads ("Brk1-3 Test") remain, their runs ended.

**Counts: 0 Blocker · 4 Major · 4 Minor.**

## Major
**MA-1 A second tab's timing change is silently undone by a wait the person never touched.** `timings-page.tsx:235` fills each
section's drafts once (`useState` initialiser) and never re-syncs them. `:248` compares each draft with the *re-read* stored
value. *Steps:* tabs A and B on Timings. In B, set No-show message 1 to 3 hours and Save (stored 180,2880). In A, Save any change
to Post-consult (this re-reads every recipe; A's No-show field still shows "1 hours"). In A, change only No-show message 2 to 3
days and Save. *Expected:* only message 2 is sent, or A is told that the stored values changed. *Actual:* A sends
`PATCH steps/1 {"delayMinutes":60}` and `steps/2 {"delayMinutes":4320}`, shows "Saved.", and stores 60,4320. B's change is gone
and A never edited that field. The order check (M4) also ran against the stale value. *Fix:* keep each section's loaded values
as its baseline and send only fields whose draft differs from that baseline. When the re-read value differs from the baseline,
reset an untouched draft, or show "Changed elsewhere: now 3 hours" and leave it out of the save.

**MA-2 A partial save on Timings puts a later message before an earlier one, and the page says nothing was saved.**
`timings-page.tsx:247-251` saves steps one at a time, in position order, and stops at the first failure. *Steps:* No-show
1 hour / 2 days. Enter message 1 = 3 days and message 2 = 4 days (valid, in order). Message 2's PATCH fails (forced 500).
*Expected:* nothing saved, or a stored state that stays in order, plus words saying what was saved. *Actual:* stored 4320,2880,
so "Still interested?" now goes a day before "We missed you". Message 2's field says "Not saved. Try again." and nothing says
message 1 was saved. The row's sentence sorts the waits (`contract.ts:51`), "Sent 2 days after the start, then 3 days after the
start.", so the inversion is hidden on the Automatic messages page too. This defeats challenge M4 (order check) through a
failure path. *Fix:* order the PATCHes so that every intermediate state stays in order: when waits grow, save the last message
first; when they shrink, save the first first. Say which messages were saved ("Message 1 saved; message 2 not saved") and
re-sync the drafts. A server-side order rule stays the runtime lane's Build discovery (challenge M4).

**MA-3 With a stale people count, Off skips the warning dialog and stops people without asking.**
`automatic-messages-page.tsx:175` decides on `r.running` from the page's last read. *Steps:* switch No-show on and open the page
("0 people in it now"). Add a lead with an email and `POST …/leads/:id/follow-up {recipeKey:"fo.no_show"}` (201). Click Off on
the open page. *Expected:* BR-3: when people are in it, a dialog names them first. *Actual:* no dialog, `POST …/off` fires at
once, and the lead's run ends with both steps CANCELLED. The only sign is the after-the-fact line "Switched off: 2 queued messages
cancelled." The page never re-reads on its own (`refetchOnWindowFocus: false`, `web/src/lib/api.ts:52`), so on an open tab the
count can be hours old. *Fix:* before an Off, re-read the recipe (GET), or always fetch the count when Off is chosen, and show
the dialog whenever the fresh `running > 0`. Better still, the server refuses an Off with an `expectRunning` mismatch (FO-12b's
owner).

**MA-4 A Send automatically that fails partway says "Not changed" though some messages were changed.**
`automatic-messages-page.tsx:169` PATCHes steps one by one; `:103` maps any 5xx to "Not changed. Try again." *Steps:* No-show
off, both steps ASK through the API. Click Send automatically, with step 2's PATCH forced to 500. *Actual:* the row says
"Not changed. Try again." but step 1 is stored AUTO (stored AUTO,ASK). Here the recipe was off, so nothing sent. On a recipe
that is on with every step OFF (the row shows Off), the same failure leaves message 1 live and sending while the row says
"Not changed". That case is inferred from the same code path, not run. *Fix:* count the PATCHes that succeeded and say so
("Message 1 now sends automatically; message 2 not changed. Try again."). Alternatively, switch the recipe off first and on
last, so a half-done sequence never sends.

## Minor
**MI-1 Saving state is page-wide, so another row's click clears it.** `automatic-messages-page.tsx:152-153` hold one `busy` and
one `note` for the whole page. *Steps (on/off delayed 3 s):* Send automatically on Post-consult, then on Going-cold. Post-consult
loses `aria-busy` while its call is in flight; a second click sends a second `POST fo.post_consult/on`. Only one result line
survives (Going-cold's "Saved" is overwritten), and the first call's `finally` clears the second row's busy. *Fix:* keep busy and
note per key (`Record<string, …>`).

**MI-2 A false "Saved: sent automatically." after a second tab switched the row off.** `:170` reads `r.on` from the stale
render. *Steps:* Post-consult on, message 1 ASK (row "Set per message"). Tab B switches it Off. Tab A clicks Send automatically.
*Actual:* only the PATCH is sent, there is no `/on`, and the line reads "Saved: sent automatically." while the re-read row shows
Off pressed. *Fix:* always `POST …/on` (it is idempotent), or word the line from the re-read state.

**MI-3 A malformed hash crashes Timings.** `timings-page.tsx:290` calls `decodeURIComponent` on the hash unguarded.
`/platform/advanced/timings#%E0%A4%A` shows "This page could not be shown". *Fix:* wrap it in try/catch and ignore a bad hash.

**MI-4 Wrong words on two odd waits.** `contract.ts:69`: "1000000" minutes (a whole number) gets "Enter a whole number, 0 or
more." instead of "At most 365 days." `contract.ts:77-78`: with message 1 = 999999 days (refused), message 2 also shows "Must be at
least the wait of message 1 (999999 days)", an order error measured against a value already refused. *Fix:* parse any digit
string, then range-check. Skip the order check when the message before has its own problem.

## What held
* Roles and firms: the Case Officer gets 403 on GET, on, off and PATCH. In the UI there is no menu entry, the refusal words show
  on both pages, and Advanced shows no Timings link. `sample-solo`'s changes stay in its own firm and `sample-firm` is untouched.
* Server validation: -1, 1.5, "60", null, 525601, 1e20 and `mode:"auto"` give 422 with field words. Positions 0, 3 and abc give
  the one not-found. An unknown key gives 404. An empty body changes nothing.
* Ask me first: click, Enter, Space, the arrow keys, Home and End send no request. Arrow keys never switch a message (no radiogroup).
* Double click on Send automatically or Off sends one request. Alternating fast clicks on one row send one. A double click on
  Switch off sends one `/off`.
* Off dialog: names "1 person is in it now", the title is "Switch off No-show recovery?", Cancel is focused, Escape and Cancel
  send nothing, and focus returns to Off. Reload right after Switch off: stored off, 0 running.
* Timings fields: blank, -5, 1.5, "1,5", 1e2, Arabic-Indic and full-width digits are refused, and over 365 days is refused, with
  nothing sent. Leading zeros (007 → 420), padded " 2 " and 0 save correctly. Message 2 shorter than message 1 is refused with
  nothing saved. Equal waits are accepted. A unit change keeps the number (1 hours → 1 days, saved as shown). Enter twice sends
  one PATCH.
* "Change timings" lands on and focuses its section, and Back returns. Tab order is link, then the three choices, row by row.
* Layout: at 375, 512 (1024 at 200 %) and 1024 px there is no sideways scroll on either page. A 200-character unbroken subject
  and an Arabic subject wrap in the Timings legend. The choices stack at 375 and controls are at least 24 px (the only smaller
  targets are the inline "Change timings" links).

## Round 2 (re-check at `ca02332fc7`, same copy :4671; only the fixes and the diff)
**8 of 8 fixed. New: 1 Major, 2 Minor.** The copy is left as found (follow-ups off, steps AUTO, no-show 60/2880, going-cold
0/4320/10080). One more Sample lead ("Brk4 Test", run ended).
* **MA-1 Fixed.** Same two-tab steps. A now sends only `steps/2 {"delayMinutes":4320}` and B's 180 is kept (stored 180,4320).
  A's message 1 still shows "1 hours" after the re-read (see NEW-1).
* **MA-2 Fixed.** Lengthen both waits with message 1's PATCH failing: message 2 is saved first and stored 60,5760 stays in order.
  The page says "Saved message 2 only; the rest is not saved.", and a retry sends only message 1. Shortening both with message
  2 failing: stored 60,5760, in order, "Saved message 1 only".
* **MA-3 Fixed.** Page loaded at "0 people". Add a lead through the API, then click Off: the dialog says "1 person is in it now",
  no write is sent, and the row now reads "1 person".
* **MA-4 Fixed.** Recipe on with both steps OFF, step 2's PATCH fails: "Partly changed: message 1 set to send automatically; the
  rest is not changed." (stored AUTO,OFF; the row shows Set per message). A wording remnant is in NEW-2.
* **MI-1 Fixed.** While one row is saving, every other row is `aria-disabled`. Forced clicks on other rows (on/off delayed 2.5 s,
  and during Off's fresh read) send nothing.
* **MI-2 Fixed.** Repeated the MIXED row with tab B Off: `/on` is now always sent and the stored state is on, AUTO,AUTO. The line
  matches the pressed choice. The server treats an on for a recipe already on as a no-op (`engine.ts:134`).
* **MI-3 Fixed.** `#%E0%A4%A`: all 4 sections render, and `#fo.post_consult` still focuses its section.
* **MI-4 Fixed.** "1000000" minutes and "999999999" days give "At most 365 days." with no order words beside a refused wait.

**NEW-1 Major: a stale Timings form still saves a later message before an earlier one, and says "Saved."**
`timings-page.tsx:25-26` keep `base` and the drafts from first render and never refresh them on a re-read. `waitProblems`
checks order against the stale draft, and `savePlan`'s in-order guarantee (`contract.ts:84-87`) assumes `base` is what is
stored. *Steps:* tabs A and B on Timings (No-show 1 hour / 2 days). B saves 3 days / 4 days (stored 4320,5760). In A, which
still shows 1 hour, set message 2 to 2 hours and Save. *Expected:* refused ("Must be at least the wait of message 1 (3 days)"),
or A is told the stored waits changed. *Actual:* `PATCH steps/2 {"delayMinutes":120}`, "Saved.", stored 4320,120. "Still
interested?" now goes before "We missed you". The row's sorted sentence hides it ("Sent 2 hours after the start, then 3 days
after the start."). *Fix:* when a re-read brings new values, move `base` to them and reset each untouched draft (draft equals
old base), or flag "Changed elsewhere". Check order on the merged list: stored value for untouched fields, draft for edited
ones. Re-read before Save (`fetchQuery`, staleTime 0, as `offFresh` does).

**NEW-2 Minor: doubled refusal words.** `automatic-messages-page.tsx` (MA-4 catch) joins the part sentence with `words(e)`, so
a 5xx reads "…the rest is not changed. Not changed. Try again." *Fix:* use "Try again." after a partial change.

**NEW-3 Minor: a failed fresh read before Off blanks the whole page.** `offFresh` calls `qc.fetchQuery` with the page's own query
key, so a 500 on that GET puts the page in its load-error state: 0 rows, "Could not load the automatic messages". The intended
row line never shows. No write is sent. *Fix:* fetch under a separate key (or call `staffApi` directly) and keep the error on the row.

**Held in the diff:** savePlan's ordering is sound when `base` is what is stored (checked by hand on mixed shorten/lengthen
cases). Off's fresh read keeps Cancel focused and Escape returns focus to Off. Skeleton loading renders. No console errors.

## Round 3 (diff only, ca02332fc..3a4e7fe0d)
Breaker, 5 Dec, isolated copy :4677 (`xr_studio_screens_pf20s_brk`; never :4400 or :4671), live AI off, Playwright (Chrome) +
fetch from the session scratchpad. Scope: the diff in `timings-page.tsx`, `automatic-messages-page.tsx` and the browser test.
The copy is left as found (follow-ups off, New lead on, every step AUTO, no-show 60/2880). **3 of 3 fixed. New: 0 Blocker ·
0 Major · 2 Minor.**
* **NEW-1 Fixed.** Round 2's steps: tab A loaded at 1 hour / 2 days, B stores 3 days / 4 days, A sets message 2 to 2 hours and
  saves. A refuses it with "Must be at least the wait of message 1 (3 days).", message 1's field now shows "3 days", nothing is
  sent and 4320,5760 stays stored. A field changed and changed back (message 1: 3, then 1 hour) counts as untouched: with B's
  message 1 at 3 hours, A sends only `steps/2 {"delayMinutes":4320}` and 180,4320 is stored. Lengthening both with message 1's
  PATCH failing gives "Saved message 2 only; the rest is not saved." and keeps 60,5760. Then B sets message 2 to 10 days, and A's
  retry sends only message 1 (stored 4320,14400). A's message 2 field follows to "10 days". With nothing touched and B's message 1
  at 3 hours, A's Save says "Nothing changed.", sends nothing and shows "3 hours". When a refused field is set to the value B
  stored, A's Save says "Nothing changed." with nothing sent, which is correct.
* **NEW-2 Fixed.** A 5xx on step 2 reads "Partly changed: message 1 set to send automatically; the rest is not changed. Try
  again." A 422 ends with the server's own words. Stored AUTO,ASK, the recipe stays off, and focus stays on Send automatically.
* **NEW-3 Fixed.** With the GET before Off forced to 500, all 4 rows stay, there is no page-level error, and New lead's row says
  "Not changed. Try again.". No write is sent, the recipe stays on and focus stays on Off. Once the GET recovers, Off (0 people)
  sends one `/off` and the row says "Switched off.".

**R3-1 Minor: a refused Timings save now drops keyboard focus to the page body.** `timings-page.tsx:33` sets `busy` before the
re-read and the checks. `Button` turns `disabled` while busy (`components/ui/controls.tsx:37`), so the focused Save button loses
focus even when the save is then refused at `:49`. Before this diff a refusal returned before `setBusy`, and focus stayed on Save.
*Steps:* Timings, clear No-show message 2, Tab to "Save No-show recovery timings" and press Enter. *Expected:* focus stays on Save,
or moves to the refused field. *Actual:* the alert "Enter a whole number, 0 or more." shows, and `document.activeElement` is
BODY. The same happens with the stale-order refusal in NEW-1. Pressing Enter inside the field keeps focus, because the input is
not disabled. *Fix:* run the checks that need no server before `setBusy`, or after a refusal move focus to the first refused field.

**R3-2 Minor: a failed re-read blames message 1.** `timings-page.tsx:43` always puts the re-read error under message 1, and
marks that field `aria-invalid`. *Steps:* change only message 2 to 3 days, with the GET of recipes forced to 500, then Save.
*Actual:* message 1's field says "Not saved. Try again." and nothing is sent. Message 2, the one changed, shows no words. The
retry after the GET recovers saves correctly. *Fix:* show the re-read problem next to the Save button (the `data-timings-said`
line, or a section notice), not on one field.

**Residual, not findings (reduce to the known server gap, PF-20 part 2):** (a) If the stored waits change between the re-read
and the PATCHes, an out-of-order state is still stored. B set message 1 to 5 days inside A's PATCH of message 2 (3 days): stored
7200,4320, and A says "Saved." (b) Two Owners saved at the same moment, A message 1 = 2 days and B message 2 = 1 day. Each is
in order against the stored 60,2880, so both say "Saved." and 2880,1440 is stored. Only a server-side order rule closes these.
(c) Two `requestSubmit()` calls in the same tick send two re-reads and two identical PATCHes. Pressing Enter twice on Save sends
one, so a real person cannot cause it.

**Held in the diff:** the new browser-test cases match the UI behaviour seen here. `qc.setQueryData` after the re-read leaves
the other sections' drafts alone. There were no page errors in any run.
