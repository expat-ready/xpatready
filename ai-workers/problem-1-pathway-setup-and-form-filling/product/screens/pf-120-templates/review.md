# PF-120 part 3b (R1.120, our global templates and system emails): Templates page: review round 1

Reviewer: a fresh context that did not build it, 6 Dec. PR #5512, head `b791066aff6c175feb240be8aa7d9d600447de98`. Read: concept.md, build-brief 3b, challenge.md (and its Build discoveries), layout.html, PR body, `git diff origin/main...b791066aff`, the part 1 and 3a API. Ran my own isolated copy `pf120rv` on :4812 (live AI off, US$0, stopped after): `tsx studio/tests/check_pf120_templates_browser.ts 4812 xr_studio_pf120rv` **exit 0, 32/32**. Then my own Playwright probe (a scratch script, not committed) for the builder's five questions, widths and focus. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

**2 Important, 3 Nit, 1 Pre-existing.** Not a risky PR (no money, sign-in, schema, CI). **Verdict: Ship after fixes (Changes).**

## Findings
1. **Important: a draft is moved onto a newer version without the comparison, and then overwrites that version unseen.** Bug class: unseen overwrite (lost update). The page shows version 1. A colleague then publishes version 2 (a "legal fix"). Here, type and press Save draft (or "Save and publish"). The PUT re-bases the draft on version 2, and the page says "Draft saved. Firms still get the published version.". There is no out-of-date notice. Publish then gives "Changed since you opened it". Load the latest leaves the draft on version 2 with Publish offered, and the next Publish makes **version 3 = my text written on version 1**. Version 2's wording was never shown (probe: versions `[3 Published "My edit written on version one…", 2 Superseded "…critical legal fix", 1]`). This is the M3 case that BR-4 and B6b promise is closed. The Build discovery's line "the screen never does it without Compare and move" holds only for a draft saved *before* the newer version. Where: `web/src/modules/system/template-page.tsx:102-106`, where `save` ignores the answer's `baseVersion` against `saw.version`. Also `:76`, where `outdated` compares only the stored `baseVersion` with `cur`, and `:95-100`, where Load the latest moves `seen.version` forward. Fix: keep, per pane, the version the text was written on. When a save answers with a different `baseVersion`, show the out-of-date state (Compare and move, no Publish), and stop "Save and publish" before the publish. Load the latest must not clear that state. Add a B6c fail case: a version is published in a second tab, then Save draft here, and the test expects Compare and move. Root cause sits in the API (finding 6). This screen-side fix closes the screen's promise without touching api/.
2. **Important: focus is lost to the page body every time a dialog closes** (Cancel, Escape, a published version, a 409). Bug class: focus not returned (WCAG 2.4.3; EXPERIENCE §2 item 12 [M], BIC-20). Probe: `document.activeElement` is `BODY` after Escape and after Cancel on Send me a test, after the Publish 409, and after a successful Publish. Where: `template-page.tsx:248, 261, 277, 288`. None of the four dialogs passes `returnFocus`, and the shared `Dialog` has it for dialogs opened without a trigger (`components/ui/controls.tsx:79-80`; the Banner, Maintenance and confirm-its-you pages use it). Fix: return focus to the opener. When the opener is gone (Publish after a publish, a Roll back row), return it to the result notice or the heading. Assert it in the K case.
3. **Nit: Load the latest throws away unsaved typing without a word.** Bug class: silent edit loss. Typed text, then a Roll back meets a newer version, then Load the latest: the message box now holds the colleague's text (`template-page.tsx:98`). Fix: keep `edits[pane]` and show them as unsaved over the new basis, or say "Your unsaved changes were discarded".
4. **Nit: the DRAFT_OUTDATED notice shows the server's words**: "Save the draft again on the current version before you publish". On this screen Save draft is hidden in that state. Bug class: words contradict the screen. `templates-contract.ts:129-135` has no `DRAFT_OUTDATED` entry. Fix: add the screen's own line, for example `C.outdated(...)`.
5. **Nit: Publish and Roll back drop a typed note or reason on Escape or a click outside, with no confirm.** Bug class: missing discard guard. Other console dialogs pass `guard` (`banner-page.tsx:143`, `maintenance-page.tsx:83`). Fix: add `guard` at `template-page.tsx:248, 261`.
6. **Pre-existing: `PUT /api/system/templates/:key/draft` carries no expected version or draft token** (`api/src/platform/messages/platform-templates/service.ts:131-141`). Bug class: lost update. A save silently replaces a colleague's newer draft and re-bases it (root cause of 1). Logged for a runtime row: the PUT should take `expectedVersion` and `draft`, with 409 DRAFT_CHANGED or STALE_VERSION. This is the PR's Question 2. I recommend yes, because the screen-only fix in 1 is still read-then-write.

## The builder's five questions
* **Seen tracking:** it blocks *publishing* a version or a draft the person did not see (B6 re-run passes; DRAFT_CHANGED follows from `saw.draft` at `:202,205`). It does not block a *save* that writes over or re-bases (1, 6).
* **Save succeeds, publish fails:** with a refusal, the fields show the words and the draft stays as typed (correct). With STALE, the draft has already been re-based, which leads to 1.
* **Out-of-date draft:** correct when the draft predates the newer version. No Save draft, no Publish, and Compare shows version N and its rollback note before the move (B6b passes).
* **Focus after dialogs:** finding 2. **Words against concept §5:** the subtitle, empty state, read-only line, draft line, test queued and unsaved lines, rollback hint, NO_DRAFT, VERSION_NOT_FOUND and SAME_VERSION are word for word. No requirement ids on screen: the refusal words in `catalogue.ts` carry none, and PLATFORM_OWNER_ONLY is mapped. Exception: finding 4.

## D1–D20 (1–5)
D1 4: every BR is present, but BR-4's "never moved unseen" leaks (1) · D2 3: concurrent saves are not refused (1, 6) · D3 5: reuses the part 1 and 3a shapes, one contract file · D4 N/A · D5 3: edits lost on Load the latest (3) · D6 4: versions show who, when and the note · D7 N/A (no AI) · D8 4: Templates › A template crumb (Build discovery), name and key in the header · D9 4: one filled action per state · D10 5 · D11 4: draft line, Unsaved, the 409 notices · D12 4: team controls, one tab row; facets are selects, not chips (Build discovery, accepted) · D13 3: no sideways scroll at 400, 1024 and 200 % zoom (512 css px), and axe-core is clean, but focus is lost (2) · D14 4 · D15 4: one GET for the list, no request per row · D16 4: each case has a pass and a fail, but no test for 1 · D17 and D20: simulated only · D18 4: "Firms get version N" is kept apart from the draft · D19 N/A (console).

## Scorecard (BIC)
Concept §4c: N/A as a whole (our console, not a case-side screen). In-spirit checks: BIC-11 Met (one filled next step) · BIC-13 Met (refusal on the field plus a summary, text kept; my run of B1) · BIC-18 Met (empty, no match, not found, no key, loading) · BIC-19 Met ("Not published" in orange; screenshot list-1440) · BIC-20 Partly (finding 2).

## Journey test (reviewer, the one score for this check)
Journeys (Content publisher unless named): J1 main: filter, open, draft, refusal, fix, publish v1, Save and publish v2, test, inbox, Roll back (B1–B4 re-run, pass) · J2 ExpatReady email as Content publisher, then as Owner (B5, pass) · J3 no key and unknown key (N, pass) · J4 a second tab publishes, then Load the latest (B6, pass) · J5 a colleague publishes, then I save and publish (**fails**: finding 1) · J6 a keyboard-only walk and closing dialogs (**focus lost**: 2) · J7 type, a stale rollback, Load the latest (edit lost: 3) · J8 400, 1024 and 200 % zoom (pass, no sideways scroll). Data underneath: versions, notes and drafts were checked through the API after each step, and B2's single ALLOWED line and inbox row were confirmed.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 to J4 pass |
| Next step obvious | 1 | one filled button per state |
| Plain words | 1 | §5 word for word |
| Feedback and state | ½ | the "Draft saved" notice hides the re-base (1) |
| Correct data | ½ | J5: version 2 overwritten unseen |
| Error recovery | ½ | J7: edits lost |
| Accessibility and screen sizes | ½ | axe-core clean, widths OK, focus lost (2) |
| Speed | 1 | no wait over 1 s seen; one list GET |
| Visual quality | 1 | team look (list-1440, workspace-1024) |
| Trust and sources | 1 | "Firms get version N" apart from the draft; no AI |
**7.5 / 10, below the pass mark of 8.** Fixes, most valuable first: 1 (correct data, feedback), 2 (accessibility), 3 (recovery).

## Could not check
A real screen reader. An intended user's unaided walk (D17, D20). LCP and CLS under `JOURNEY_STRICT=1` (my probe did not set it). run-suites.sh (the builder's). The demo inbox is seen only through the builder's B2.

## Questions (left-out work, REVIEW §1)
The server-side draft check (6) needs a runtime row. "Completes: R1.120" is the tech lead's call (the PR's Question 1).

Reviewer: Changes b791066aff6c175feb240be8aa7d9d600447de98
