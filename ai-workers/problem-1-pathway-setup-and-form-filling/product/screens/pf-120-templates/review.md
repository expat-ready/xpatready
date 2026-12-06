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

## Round 2 (diff only, P-277: no new scope)

Reviewer: the same fresh context as round 1, 6 Dec. Reviewed **`f0771f0a85f9ae55791742406c68e41a2578fa9b`** against round 1's `b791066aff`. Read only `git diff b791066aff..f0771f0a85 -- ':!*.md'`, the round 1 review, `break-report.md` (round 1) and the builder's PR comment. Line numbers below are at f0771f0a85.

**Run.** While I was reviewing, the shared checkout moved on to `4a3478fc91` ("breaker r2"). My first isolated copy had been built from that newer tree, so I threw its results away. Then I made a detached worktree at f0771f0a85, started `pf120rv2` on :4815 from it (never :4400; live AI off, US$0; web/dist rebuilt from f0771 at start), and stopped it after.
* `tsx studio/tests/check_pf120_templates_browser.ts 4815 xr_studio_pf120rv2`: **exit 0, 38/38**.
* My own Playwright probe (scratch, not committed) for P1 to P5 below.

**2 Important, 0 Nit, 0 Pre-existing new.** The two Importants are round 1's I1 and I2, still partly open. No new finding. Pre-existing 6 (the PUT takes no token or version) stands as in round 1.

### Round 1 findings and breaker Majors at f0771f0a85
1. **I1 (unseen overwrite) and breaker M1: partly fixed, still open. Important. Symptom fix, not root cause.**
   * **What is fixed.** In the same tab, a draft or typing written on an older version now stays out of date until Compare and move:
     * "Save and publish" stops after its save (`:245`; B6c passes).
     * Load the latest no longer clears the out-of-date state (P4).
     * Compare and move no longer says "now sits on" when a version came out while the dialog was open (`:276`; P2).
   * **What is still broken.** The save still writes before it checks the version. `save()` (`:129-135`) PUTs first, so the server re-bases the draft onto the newest version. The "written on version N" state then lives only in this tab's memory. Probe P1:
     1. I open the template; version 1 is published.
     2. A colleague publishes version 2 ("LEGAL FIX").
     3. I type and press Save draft.
     4. The page shows two contradicting lines. The draft line says "…on version 2. Firms still get version 2.". The out-of-date notice says "This draft was written on version 1".
     5. I reload. The notice is gone and Publish is offered.
     6. Publish makes **version 3 = my text written on version 1**. Server: `[3 "Mine on version one…", 2 "Version two LEGAL FIX…", 1]`. Version 2's wording was never shown.
   * **Other paths.** "Save and publish" (B6c) and Move during a newer rollback (P2: the server draft ends up "on version 4", a version never compared) leave the same server state. Any other session, or a reload, then sees a current draft.
   * **Bug class:** lost update across sessions (BR-4 "never moved unseen").
   * **My part in it.** My round 1 fix ("when a save answers with a different `baseVersion`, show the out-of-date state") was itself only a symptom fix. The builder did what I asked.
   * **Fix.** `save()` already reads the template at `:130`. Compare that read's newest version with the version the text was written on, and stop **before** the PUT: nothing saved, out-of-date notice, Compare and move. Compare and move's own save then checks against the version shown in the comparison. Then assert in B6c that the server draft is unchanged and still on the old base (or absent). Also assert that a reload does not offer Publish.
   * **Note.** Commit `4a3478fc91` (after the SHA I reviewed) appears to do exactly this ("Breaker r2 M1… Nothing is saved"). I have not reviewed it.
2. **I2 (focus not returned, WCAG 2.4.3): partly fixed, still open. Important.**
   * **What is fixed.** Cancel on Publish gives focus back to Publish. So does Escape (P3), and the K case asserts it for the test dialog. After a successful publish, focus goes to the heading.
   * **Still open: after the Publish 409** (Changed since you opened it), focus lands on **BODY** (P3). Round 1 named this path.
   * **Cause.** `shut()` (`:70`) focuses `back()` on a 0 ms timer, before `await refresh()` (`:254`). At that moment the opener still exists. The refetch then makes the draft out of date, Publish unmounts, and focus falls to the page.
   * **Same race elsewhere.** The `:245` "Save and publish stops" path and the Roll back STALE path.
   * **Bug class:** focus not returned.
   * **Fix.** Move focus after the refresh. When the opener is gone, send it to the trouble notice's action or the heading. Add a K or B6 assertion on `document.activeElement` after the 409.
3. **Nit 3 (Load the latest drops typing): fixed.** P4: typing kept, still out of date, words unchanged. Dropped only after another person's draft, and the DRAFT_CHANGED notice says so (`C.draftChanged`).
4. **Nit 4 (DRAFT_OUTDATED words): fixed.** `CODE_WORDS.DRAFT_OUTDATED` holds the screen's own words.
5. **Nit 5 (no discard guard): fixed.** Publish and Roll back pass `guard`. P3: Escape with a typed note asks "Discard your unsaved changes?".
6. **Breaker M2 ("Save and publish" replaced another person's draft): fixed on screen.** `save()` reads the server's draft first and stops with DRAFT_CHANGED (`:130-134`). B7 passes both ways. It is still read-then-write; a direct API call is still not covered. That is Pre-existing 6, already logged for a runtime row, not a new finding.
7. **Breaker minors.** All five are fixed:
   * m1: asks before unload; seen in the browser as `beforeunload`.
   * m3: B7 "Nothing to send yet", Send disabled.
   * m4: `max-h-96` on the preview.
   * m5: P5 shows `{{ client-name }}` as a refused field mark ✕.
   * m2: same as Nit 3.

**The fixes added nothing wrong otherwise.** The setState during render (`:88`) only follows the newest version when there is no draft and no typing. The B6 test change (the second tab now rolls back instead of publishing) still covers STALE_VERSION.

### Journey test (reviewer, round 2: the one score for this check)
Re-ran J1 to J8 through the check (38/38) and P1 to P5:
* J5 (a colleague publishes, I save): fails across a reload (P1).
* J6 (closing dialogs): fails after a 409 (P3).
* J7 (stale rollback, then Load the latest): passes (P4).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 to J4, B7 |
| Next step obvious | 1 | Compare and move is the only action when out of date |
| Plain words | 1 | §5 words; DRAFT_OUTDATED in the screen's own words |
| Feedback and state | ½ | P1: the draft line "on version 2" contradicts "written on version 1" |
| Correct data | ½ | P1: after a reload, version 2 is overwritten unseen |
| Error recovery | 1 | P4: typing kept |
| Accessibility and screen sizes | ½ | focus to BODY after the 409 (P3) |
| Speed | 1 | no wait over 1 s |
| Visual quality | 1 | preview capped, team look |
| Trust and sources | 1 | "Firms get version N" kept apart |

**8.5 / 10.** That is above the pass mark, but two Importants are open, so this is not an Approve.

### Could not check
* `4a3478fc91` (pushed during this review): not reviewed. A diff-only look at it needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer (REVIEW §6).
* A real screen reader, and an unaided user walk (D17, D20).

**Verdict: Block** (round 2 limit; the tech lead decides). To fix: I1 (stop before the PUT when the newest version is not the one the text was written on) and I2 (focus after the 409 and other refresh paths).

Verdict: Block f0771f0a85f9ae55791742406c68e41a2578fa9b

## Fresh reviewer (whole head d04768665e)

Reviewer: a fresh context with no earlier round on this PR (REVIEW §6), 6 Dec. Reviewed the whole change, `git diff origin/main...d04768665e` (code, test, card, qa/built note, challenge Build discoveries), against concept.md, build-brief 3b, challenge.md, layout.html, the PR body and comments. Earlier rounds read as context only. I ran a detached worktree at d04768665e and my own isolated copy `pf120fr` on :4817 (never :4400; live AI off, US$0). Both were stopped and removed afterwards.
* `tsx studio/tests/check_pf120_templates_browser.ts 4817 xr_studio_pf120fr`: **exit 0, 39/39**.
* My own Playwright probe (scratch, not committed): P1 to P6 below. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* Not a risky PR: no money, sign-in, schema or CI change. The server decides every key.

**1 Important, 3 Nit, 1 Pre-existing.** Verdict: Changes.

### Earlier Importants at this head
* **r2 I1 (save before the check): fixed at the root on the screen side.** `save()` reads the template again and stops before the PUT when the newest version is not the one the text was written on (`template-page.tsx:139-146`). Probe P1: a colleague publishes version 2, then I type and press Save draft. **Nothing is saved** (the server has no draft), the out-of-date notice shows, Publish is hidden, and focus goes to Compare and move. B6c asserts `!draft`. The remaining read-then-write window is Pre-existing 6 (below).
* **r2 I2 (focus after the 409): fixed.** B6 asserts focus after the Publish 409. Probe P4 (a rollback lands while Compare is open, then Move) puts focus on Compare and move. Probe P5 (Roll back STALE) puts focus on its opener. Never on BODY.

### Findings
1. **Important: after Load the latest, a colleague's current draft is called out of date, labelled "Your draft", and Move saves it again under my name.**
   * **Bug class:** stale client state (wrong attribution).
   * **Probe P2:**
     1. Version 1 is published and my draft is on version 1. I open the page.
     2. A colleague publishes my draft as version 2, then saves their own draft on version 2.
     3. I press Publish and get 409 "Version 2 is now published (you saw version 1)". I press Load the latest.
     4. The draft line says "…by Platform Owner (Sample), on version 2". The notice says "This draft was written on version 1; version 2 is published now". Compare says "Your draft was written on version 1". Publish is hidden.
     5. The only way on is Move. By code (`:290-292`, then `service.ts saveDraft` sets `author: actor(me)`), Move PUTs the colleague's text unchanged and re-stamps it as mine.
   * **Same contradicting state as r2 I1's P1.** This one comes from Load the latest. It is new code in this PR, not a re-raise of an earlier finding.
   * **Cause:** `latest()` keeps the old seen version whenever a draft exists (`template-page.tsx:133`: `d || (...) ? (s[pane]?.version ?? v) : v`). `behind` (`:98`) then marks a draft written on the newest version as behind, and `writtenOn` (`:100`) says version 1.
   * **Fix:** when no typing is kept, take the draft's own base: `version: edits[pane] && !dropTyping ? (s[pane]?.version ?? v) : (d ? d.baseVersion : v)`. Your own old draft stays out of date through `draft.baseVersion !== cur` (`:99`), so B6's case still holds.
   * **Test:** add a B7 fail case for P2. After Load the latest: no out-of-date notice, Publish offered, the draft's author unchanged.
2. **Nit: "written on version 0".** Probe P3: nothing is published, a colleague publishes version 1 while I type, and I press Save draft. The page says "This draft was written on version 0" (`C.outdated`, `C.compareLead`, `templates-contract.ts:123,125`). Bug class: words for a missing value. Fix: when `base === 0`, say "before anything was published".
3. **Nit: B6c's check name says "Save and publish saves the draft and stops"** (`check_pf120_templates_browser.ts:262`). Since 4a3478fc91, nothing is saved, and the assertion checks `!draft`. Bug class: test name contradicts its check. Fix: "saves nothing and stops".
4. **Nit: at 1024 px the versions table cuts "Roll back to 1" in half** (my 1024 screenshot of the workspace). It scrolls inside its box, which is allowed, but the row's only action is half hidden at a common width. Bug class: clipped action. Fix: let the Change note column wrap narrower, or stack "Published by · when".
5. **Pre-existing: `PUT /api/system/templates/:key/draft` takes no token or version** (round 1's 6, unchanged). The screen's checks are read-then-write. Logged for a runtime row.

### Concept fit, D1–D20, BIC (concise)
Every BR-1 to BR-9 element in "What gets built" is present and behaves as written, except BR-4's out-of-date state in finding 1. Words follow §5. No requirement ids on screen. Facets as selects and the crumb "A template" are recorded Build discoveries, which I accept.

**D scores (1–5):** D1 4 (1) · D2 4 (screen-side checks hold; 5 is server) · D3 5 · D4 N/A · D5 4 · D6 4 · D7 N/A · D8 4 · D9 4 · D10 5 · D11 4 (1) · D12 4 · D13 5 (axe clean at 1024 and 1440; no sideways scroll at 400, 1024 and 512@2x; focus returned) · D14 4 · D15 4 (one list GET) · D16 4 (a pass and a fail per case, none for 1) · D17 and D20 simulated only · D18 4 · D19 N/A.

**BIC (in spirit; concept §4c: N/A as a whole):** BIC-11 Met · BIC-13 Met (B1) · BIC-18 Met · BIC-19 Met (list-1440) · BIC-20 Met (P4, P5, K).

### Journey test (reviewer; the one score for this check)
**Journeys**, as a Content publisher unless named:
* J1 main path: filter, open, draft, refusal, fix, publish, Save and publish, test to own inbox, Roll back. Ran as B1 to B4; pass.
* J2 an ExpatReady email, as a Content publisher and then as the Owner (B5); pass.
* J3 no key, and an unknown key (N); pass.
* J4 a second tab publishes, then Load the latest (B6); pass.
* J5 a colleague publishes while I type: Save draft and Save and publish (P1, B6c); pass.
* J6 a colleague's draft lands on a newer version, then Load the latest (P2); **fails** (finding 1).
* J7 Compare is open while a rollback lands (P4); pass.
* J8 widths 400, 1024 and 512@2x (P6); pass.

**Data underneath:** I read the API after each probe step. P1 left no draft; P4 left version 3 and no draft.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 39/39; J1 to J5 |
| Next step obvious | 1 | one filled action per state |
| Plain words | 1 | §5 words (Nit 2 aside) |
| Feedback and state | ½ | P2: the draft line and the notice contradict each other |
| Correct data | ½ | P2: Move re-stamps a colleague's draft as mine |
| Error recovery | 1 | typing kept; leaving asks first |
| Accessibility and screen sizes | 1 | axe 0; no sideways scroll; focus never on BODY |
| Speed | 1 | no wait over 1 s seen |
| Visual quality | 1 | team look (list-1440, ws-1024; Nit 4) |
| Trust and sources | 1 | "Firms get version N" kept apart from the draft; no AI |

**9 / 10.** That is a pass, but finding 1 is open. Most valuable fix: finding 1.

### Could not check
* A real screen reader, and an intended user's unaided walk (D17, D20).
* `JOURNEY_STRICT=1` LCP and CLS.
* `run-suites.sh`, which I was told not to run. The PR body still reads "RESULT_PENDING" and cites b791066aff's 32/32, so before labelling, the builder should put the head's results in the body.
* Probe screenshots stayed in my scratchpad.

### Questions (left-out work)
* Pre-existing 5 needs a runtime row: a server-side draft token on the PUT.
* "Completes: R1.120" is the tech lead's call.

Verdict: Changes d04768665e254e89cf7ea96ac165a54431c38673

## Fresh reviewer 2 (whole head 5cc2540851)

The tech lead asked for a second fresh reviewer on the whole head, REVIEW.md §6. I had no earlier round on this PR. I read `git diff origin/main...5cc2540851` (11 files: `templates-page.tsx`, the new `template-page.tsx` and `templates-contract.ts`, one route line, two checks, the card fragment, `qa/built/R1.120.md` and records). I judged it against concept.md, brief 3b, challenge.md (Build discoveries) and layout.html. I worked in a detached worktree, on my own copy (`isolated.sh pf120fr2 4819`, live AI off, US$0). The copy is now stopped and the worktree removed.

**Summary: 0 Important, 3 Nit, 1 Pre-existing.**

### What I ran
* `tsx studio/tests/check_pf120_templates_browser.ts 4819 xr_studio_pf120fr2`: **exit 0, 40/40**. It covers B1 to B7b, N and K. axe found 0 issues at 1024 and 1440, and there was no page error.
* I ran my own Playwright probes (in my scratchpad), signed in as the Owner.
  * Open a template: 214 ms.
  * French with no English version published: the screen gives the NO_ENGLISH_BODY words on the Message field and in the summary.
  * A 10,050-character message: "at most 10000 characters" shows on the field, and nothing is saved.
  * French, Japanese and Arabic text, and a 180-character name: no sideways scroll on the list or the workspace at 1440, 1024, 400 or 512@2x (200 %).
  * The search filters on Enter (`?q=` in the address).
  * Finding 2 below comes from one of these probes.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

### Earlier Importants, checked on this head
* The fresh reviewer's I1 (Load the latest left a colleague's newer draft marked out of date) is fixed at its root cause. `latest()` now takes the draft's own `baseVersion` unless typing is kept (`template-page.tsx:137`), and B7b proves it.
* Round 1 and 2's I1 (no unseen re-base) is fixed. `save()` refuses when the newest version differs from the one seen (`:150`), and B6c proves it.
* Round 1 and 2's I2 (focus) is fixed: `land()` and `focusSoon()` at `:73-80`, proved by K.
* The earlier Nit 2 ("version 0") is fixed (`templates-contract.ts:124,126`). The earlier Nit 3 (the test's name) is fixed (`check_pf120_templates_browser.ts:264`).

### Code read (screen-review step 5)
* The server decides every rule. The screen only hides buttons using `/api/system/me` keys (`mayOn`, `templates-contract.ts:66-70`), and B5 shows a forced POST gets 403.
* The list makes one GET and filters in the browser. No call is made per row.
* Every text is rendered through React, so nothing comes from user HTML. The preview shows fields as chips, using the server's field pattern.
* Send is disabled while a send runs, and the server makes a new idempotency key for each request (`test-send.ts:95`).
* A refusal shows on its field and in a summary, and the typing stays.
* The tests fail when their rule is removed: every B case has a pass and a fail.
* No schema change, no migration, no api/ change, so this is not a risky PR (§5).

### Findings
1. **Nit: at 1024 px the versions table still cuts "Roll back to N" off, and now breaks words in the middle of a letter run** ("Rollba ck of 1", "secon d"). See screenshot `ka-1024` in my scratchpad: the button's right edge is at 1053 px and its box ends at 1000. The cause is `template-page.tsx:242-249` (`[overflow-wrap:anywhere]` on the Change note cell, a 5-column dense table in half the width). This is the earlier fresh review's Nit 4, still open. Bug class: clipped action. Fix: let the cell break only at words (`break-words`), or put "Published by · when" under the version number at `lg` width.
2. **Nit: your own Roll back does not mark your unsaved typing as out of date.** Probe: version 2 is published, I type in the message, then roll back to 1 (version 3). Afterwards there is no out-of-date notice and Publish is offered. "Save and publish" would publish text written on version 2 over the rollback, with no Compare. The cause is `template-page.tsx:284`: it sets `seen.version` to the new version, so `behind` (`:99`) turns false. A saved draft in the same case does read as out of date, through `baseVersion`. Bug class: inconsistent stale-state rule. It is low risk, because it is the person's own act in the same tab and the text is on screen. Fix: keep `seen.version` as it was when `edits[pane]` is dirty, or turn off Roll back while there are unsaved changes.
3. **Nit: the proof numbers are stale.** `qa/built/R1.120.md` and the PR body say "32/32 on b791066aff", and run-suites says `RESULT_PENDING`. The head gives 40/40. Bug class: stale evidence. Fix: put the head's numbers and the run-suites exit code in both before labelling.
4. **Pre-existing: `PUT /api/system/templates/:key/draft` takes no token or version.** This includes the narrow race between the screen's read and its save (`:143-155`). It is known, a runtime row, and not this PR's.

### Concept fit, D1–D20, BIC
BR-1 to BR-9 are present and behave as written. The words follow §5, and no requirement ids show on screen. Three things differ from the concept, and I accept all three because they are recorded in challenge.md: the facets are drop-down lists, the crumb reads "A template", and an out-of-date draft offers only Compare and move. Everything on the "Not built" line is absent, as it should be.

**D (1–5):** D1 5 · D2 4 (the screen's checks hold; the server's token is Pre-existing 4) · D3 5 · D4 N/A · D5 4 · D6 4 · D7 N/A · D8 4 · D9 4 · D10 5 · D11 4 (Nit 2) · D12 4 · D13 4 (axe 0; Nit 1) · D14 4 · D15 5 (one GET; 214 ms) · D16 5 · D17 and D20 simulated only · D18 4 · D19 N/A.

**BIC (in spirit; concept §4c: N/A as a whole):** BIC-11 Met · BIC-13 Met · BIC-18 Met · BIC-19 Met · BIC-20 Partly (Nit 1).

### Journey test (reviewer; the one score for this check)
Journeys, as a Content publisher unless named:
* J1 main path: filter, open, draft, refusal on the field, fix, publish, Save and publish, test to my own inbox, roll back.
* J2 an ExpatReady email, as a Content publisher and as the Owner.
* J3 no key, and an unknown key.
* J4 a second tab publishes.
* J5 a colleague publishes while I type.
* J6 a colleague's draft, then Load the latest.
* J7 French before English.
* J8 long, non-English text at 400, 1024 and 200 %.
* J9 my own roll back with unsaved typing.

J1 to J8 pass, through the check's B and K cases plus my probes. In J9 the typing is not marked (Nit 2). For the data underneath, I read the API after each step: one draft, the versions and notes as entered, and one ALLOWED line per test (B2).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 40/40; J1 to J8 |
| Next step obvious | 1 | one filled action per state; Compare and move or Load the latest in each notice |
| Plain words | 1 | §5 words; NO_ENGLISH_BODY and the length limit in words |
| Feedback and state | 1 | "Firms get version N" kept apart from the draft line (Nit 2 aside) |
| Correct data | 1 | API reads after each step; no unseen re-base (B6c, B7, B7b) |
| Error recovery | 1 | typing kept on a refusal; leaving asks first |
| Accessibility and screen sizes | ½ | axe 0 and no sideways scroll, but at 1024 the row's action is cut off (Nit 1) |
| Speed | 1 | open in 214 ms; no wait over 1 s |
| Visual quality | ½ | team look; words broken mid-word in the versions table (Nit 1) |
| Trust and sources | 1 | draft and published kept apart; tests to my own address only; no AI |

**9 / 10: pass** (8 or more, no 0). The most valuable fix is Nit 1.

### Could not check
* A real screen reader, and an intended user's unaided walk (D17, D20).
* `JOURNEY_STRICT=1` LCP and CLS. The browser logs "Failed to load resource 422" for the refusals the screen expects, which a strict console rule would count.
* `run-suites.sh`, which I was told not to run (Nit 3).

### Questions (left-out work)
* Pre-existing 4 needs a runtime row: a draft token on PUT draft.
* "Completes: R1.120" is the tech lead's call.

Fresh reviewer: Approve 5cc2540851cd1602a36c381ff1263d7bbcc2da2e
