# PF-120 part 3b — Templates page and workspace: break report, round 1

Breaker: a fresh agent that did not build the screen, 6 Dec. Target: PR #5512, branch `claude/funny-einstein-etuhvp`, commit b791066aff6c175feb240be8aa7d9d600447de98, item R1.120 (our global templates and system emails), row PF-120 part 3b. Read: `concept.md` (BR-1 to BR-9, §5), `challenge.md` (with its build discoveries), the diff (`templates-contract.ts`, `template-page.tsx`, `templates-page.tsx`, `routes.tsx`, `check_pf120_templates_browser.ts`), and the API (`platform-templates/{service,routes,test-send,catalogue}.ts`).
Run: own isolated copy `pf120bk` on :4813 (never :4400), live AI off, US$0, no model calls. Stopped after use. Content publishers were seeded as the test file seeds them, and 104 catalogue entries were made through `POST /api/system/templates`. The browser was Playwright Chromium, driven from scratch scripts. Screenshots were kept in the session scratchpad, not committed. File paths below are under `prototype/studio/web/src/modules/system/`.
Scope (P-26): only concept §6b's capability list. Creating entries on screen, the 7-day notice, the firm side, AI edit and Retire are not findings.

## Findings

**M1 (Major): the screen's own Save draft quietly moves a draft onto a version the person never saw, and the next Publish then overwrites that version.** This breaks BR-4 ("DRAFT_OUTDATED never moves a draft silently") and M3 from the challenge.
- **Steps.** Tab A opens `bookings.bk.confirmed`; firms get version 1. From a second session, publisher 2 publishes version 2 ("V2 IMPORTANT FIX"). Tab A edits the message and presses Save draft.
- **Expected.** A is told that version 2 is newer, and no save happens without the comparison.
- **Actual.** The save passes. The server stamps `baseVersion 2`, so the draft line reads "on version 2". There is no out-of-date notice and no Compare. Publish then gives STALE_VERSION. "Load the latest" keeps the draft, and the draft is no longer out of date, so Publish now passes: version 3 is A's text, and version 2's fix is gone without anyone seeing it.
- **Cause.** `save()` (`template-page.tsx:102-106`) ignores the `baseVersion` that comes back in the save's answer, even though it differs from `saw.version`. The STALE notice at `:145-147` offers only Load the latest, never the published wording.
- **Second path.** Compare and move does the same (`:227-228`). With the Compare dialog open, a newer rollback (version 9) is published. "Move my draft onto version 8" saves the draft onto version 9 and says "Your draft now sits on version 8. Firms still get version 8.", which is false.
- **Third path.** "Save and publish" (`:203`) has the same gap when the screen is behind.
- Build-notes say the API moves a draft silently on a direct PUT. The screen hits the same problem through its normal buttons, so this is a screen finding, not only a runtime follow-up.

**M2 (Major): "Save and publish" overwrites another person's saved draft and publishes over it.** This makes the DRAFT_CHANGED check (BR-4) dead code whenever the person has unsaved changes. It is the "two sessions saving the same record" case.
- **Steps.** A opens the template and types (unsaved). Publisher 2 saves a draft, "C's careful draft". A presses Publish, which reads "Save and publish", and confirms.
- **Expected.** The 409 DRAFT_CHANGED words with Load the latest, because the draft A read is not the one on the server.
- **Actual.** Version 6 is A's text. C's draft is gone. No message to anyone.
- **Cause.** `:202-205` saves first, then publishes with the new token, so the token from what A saw (`saw.draft`) is never checked.
- **Plain Save draft.** The same overwrite happens with no warning: in the run, A's draft replaced C's (the API's PUT takes no token, `service.ts:131-141`). C does get DRAFT_CHANGED at her own Publish, so here the loss shows up only later. Minor on its own; M2 is the publish path.

**m1 (Minor): unsaved edits are lost on leaving the page, with no prompt.** Typed text in the message box; clicked "← Templates" (`:199`). Expected a warning before leaving. Actual: the page changed; Back showed the saved draft, and the typed text was gone. Browser dialogs during this: 0. Reload behaves the same.

**m2 (Minor): "Load the latest" throws away unsaved edits without saying so.** Typed unsaved text, then a Roll back got STALE_VERSION from the other tab. Load the latest replaced the editor with the other person's wording ("Z …") (`:98`). Expected: keep the typed text, or say it will be discarded.

**m3 (Minor): the Send me a test copy reads wrongly when there is nothing to send, and Send stays enabled.** This was a WhatsApp template with nothing saved and nothing published. The dialog says "Sends nothing yet: save a draft first in ExpatReady's email layout with Sample details, marked [Test]." (`:224` joined into `testLead`, `templates-contract.ts:115`). Send is enabled and only then answers NOTHING_TO_SEND, with correct words.

**m4 (Minor): the preview has no height limit.** With a 10,000-character draft, the Preview pushes "Versions" and Roll back about 7,000 px down at 1024 px (screenshot `ws-1024.png`; `template-page.tsx:180`). The Roll back dialog's `Wording` caps itself at `max-h-64`; the preview does not. This follows from the concept's own "long body" state.

**m5 (Minor): the preview and the server read field marks differently.** The preview reads `{{ X }}` with `[A-Za-z0-9_]` (`templates-contract.ts:78`). The server's check and fill use `[a-z][a-z0-9_]*`. Seen: `{{ client-name }}` shows as plain text in the preview, but Publish refuses it ("Remove the lone {{ or }}"). This is from reading the code; there is no screenshot.

## Attempts that held
- **Roles.**
  - Support (no template keys): 403 MISSING_PERMISSION on list, open, draft, test-send and rollback, and the screen shows the no-key words.
  - No token or a bad token: 401. A firm-side actor (`x-actor`): 401.
  - Content publisher on an ExpatReady email: sees the read-only words; no Publish (even with unsaved edits) and no Roll back. A forced POST gives 403 PLATFORM_OWNER_ONLY. The Owner's publish passes.
- **Races.**
  - Double-clicking Publish made one version.
  - Two tabs rolling back at once: one new version (a rollback of 2); the other tab gets STALE in words and the dialog closes.
  - With no unsaved edits, DRAFT_CHANGED shows the publisher's name and Load the latest.
- **Save and publish with a refused draft:** the save passes, the publish is refused, the refusal shows on the field and in the summary, the editor keeps the text, and nothing is published (BR-4a, BR-5).
- **Send me a test (BR-8).**
  - A body with `to` gets 422 "not allowed".
  - A double-click on Send delivered one mail, to the own demo inbox only. Copy said "Test on its way to …".
  - Unsaved changes disable Send and show the save-first words.
  - The must-keep refusal shows in the dialog.
  - A French test without English is refused with NO_ENGLISH_BODY in words, and so is the French Publish (BR-9).
- **Hostile text.** `<img onerror>` in a name is shown as text in the heading and the list, and escaped in the test mail's html. No alert fired. Keys like `..%2F`, a 5,000-character key, `%3Cscript%3E`, NUL and RTL characters each give "We can't find this template.".
- **Input checks.** Names over 200 characters and keys with capitals or spaces are refused at create (422). Long 200-character names wrap.
- **Unsaved edits across switches:** kept per pane when switching language and channel (m7 layout: one tab row plus a language switch).
- **Budgets.** 104 entries: the API list answers in 25 ms, and the page shows all 104 rows in about 230 ms.
- **Layout and accessibility.** axe-core found 0 violations on the list and the workspace at 375 px, 1024 px, and a 512×384 viewport at scale 2 (my stand-in for 200 % zoom). No sideways scrolling, and the Publish dialog fits.
- **Keyboard only.** Tab order runs: header, Send me a test, facts, channel tab (roving tabindex, arrow keys), English/French, subject, message, insert-field buttons. The Publish dialog focuses the note; Escape returns focus to Publish.
- **Out-of-date draft:** no Save draft and no Publish; Compare shows the published wording, rollback-of included, beside the draft (B6b holds when nobody publishes while it is open).

Verdict: Changes b791066aff6c175feb240be8aa7d9d600447de98

## Round 2 (head f0771f0a85f9ae55791742406c68e41a2578fa9b)

Breaker, same agent, 6 Dec. Read: the builder's answers on #5512 and `git diff b791066aff..f0771f0a85 -- ':!*.md'` (`template-page.tsx`, `templates-contract.ts`, the browser test). Run: own isolated copy `pf120bk2` on :4816 (never :4400), live AI off, US$0, stopped after. Playwright Chromium from scratch scripts. "Publisher 2" was the Platform Owner, acting through the API. Lines below are in `template-page.tsx` at head.

**M1-r2 (Major): M1 is fixed only inside the open tab. A reload, leaving and coming back, or a second tab, still publishes over a version nobody saw.**
- **Steps.** A opens a template on version 1 and types. Publisher 2 publishes version 2 ("V2 IMPORTANT FIX"). A presses Save draft. A's tab now correctly shows "written on version 1; version 2 is published now", with no "saved", no Save draft and no Publish. A then reloads.
- **Expected.** The draft is still out of date, and Publish waits for Compare and move (BR-4).
- **Actual.** There is no out-of-date notice. The draft line reads "on version 2", Publish is shown, and A's publish makes version 3 = "A text written on v1". Version 2's fix is gone, and no one saw it.
- **Same result by other routes.**
  - "Save and publish" stops correctly. But after "← Templates" and Back, Publish is offered again.
  - Compare and move with a rollback (version 4) landing while the dialog is open: the tab says "written on version 3; version 4 is published now", which is right. After a reload the draft sits on version 4, with no notice and Publish offered.
- **Cause.** `save()` already reads the template again before the PUT (`:129-130`), but it checks only the draft token, never the newest version against `saw.version`. The PUT still runs, and the server stamps the newer `baseVersion`. The only record that the draft is behind is the page's memory (`seen`, `:88`, `:276`). That memory is lost on reload, on leaving the page, and in any other tab or other person's session.
- **Not only the server gap** (`PUT …/draft` takes no version): the screen saves through its own buttons just after reading that a newer version exists. Before the reload the pane also contradicts itself: the draft line says "on version 4", the notice says "written on version 3".

**m6 (Minor): unsaved edits are still lost when leaving inside the app (round-1 m1 is only partly fixed).** A reload asks first ("beforeunload" fired once). But clicking "← Templates" (`:235`) or the console menu's Templates link leaves the page with no prompt: 0 dialogs in each case. Back then shows "V1 original", and the typing is gone. The beforeunload handler (`:97`) does not cover router navigation.

**m7 (Minor): focus falls to the page body in two cases (WCAG 2.4.3).**
- Save draft lands on a newer version: the button disappears because it is out of date (`:205`), and focus goes to BODY.
- Load the latest after DRAFT_CHANGED: the notice and its button unmount (`:183`), and focus goes to BODY.
- Dialogs themselves held (see below).

**Residual, the known Pre-existing gap (not counted against this PR): a draft saved between the screen's check and its save is still replaced.** I held A's PUT with `page.route` and saved "C draft in the gap" as Publisher 2 in that window. A's save then replaced C's draft, and the page said "Draft saved. Firms still get the published version." Nobody was told. The window is the time between `:130` and the PUT. Only the server-side token (the runtime row) closes it.

### Round 2: what held
- **M2 fixed.**
  - A types, then Publisher 2 saves "C careful draft". A's "Save and publish" stops with "Platform Owner (Sample) saved this draft after you opened it … Nothing was saved." Versions stay at 1, and C's draft is kept.
  - Load the latest shows C's draft in the editor, as the notice says.
  - Plain Save draft over a newer draft also stops with the same words, and C's second draft is kept.
- **M1 inside one tab.** Save draft on a newer version shows the out-of-date notice, no "saved". "Save and publish" saves and stops, nothing published, focus on the heading. Compare and move with a rollback landing while open no longer says "now sits on"; the draft stays out of date.
- **Dialogs and keyboard.**
  - Publish opens with focus on the note.
  - Escape after typing a note asks "Discard your unsaved changes?" (guard). Accepting it returns focus to Publish, and the next Tab goes to "Catalogue facts".
  - After the M2 stop, focus is on Publish.
- **m4 fixed.** A 10,000-character body at 1024 px gives a preview capped at 384 px, with no sideways scroll (scrollWidth 1024).
- **m5 fixed.** The preview's field pattern is now the server's `FIELD_RE` (`registry.ts:44`).
- **m3** (Send disabled with nothing to send) is covered by the builder's B7. I did not run it again.

Verdict: Changes f0771f0a85f9ae55791742406c68e41a2578fa9b
