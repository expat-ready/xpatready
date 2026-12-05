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
