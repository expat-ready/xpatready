Title: screens: C1.4, C11.10 — QA-1313 (Configurator part): whole paths on cards, Retail in the place line, plain words on Visitor visa (shared: api/src/studio.ts, one sentence changed)
Base: main · Head: claude/screens-configurator-first-look · Draft

**What and why.** FILM-CONFIGURATOR, the tech lead's (Lead 3, 15 Dec) film-path row for the Configurator's first look: QA-1313 and QA-1303 from `qa/BUGS.md`. This PR fixes QA-1313's Configurator part and builds nothing for QA-1303, which goes back to the tech lead (Questions).
1. **Combination cards show their whole path.** Before, a card cut its path to one line with an ellipsis ("Retail › Temporary residence › Visitors › V…"). Now the path wraps at its spaces and is never cut, at 1440 and 390 px.
2. **The place line keeps "Retail".** A combination page's line read "Immigration programs › Temporary residence › Visitors › Visitor visa". It now starts with the Pathway type, as the card does: "Immigration programs › Retail › Temporary residence › …". Retail (or Corporate and employers) opens that type's whole list. The Pathway ("Temporary residence") now opens only that Pathway's combinations (`p=`); before, it opened the same whole list as the type does now.
3. **A Visitor visa reads in plain words.**
   - "Choose the checklist page: no page offers this yet" now reads "Choose the checklist page (available in a later update)". This is the setup strip's wording for every step no screen offers yet (PL-19).
   - "Sample: from the sample inputs; its setup has changed since they were loaded." now reads "Sample combination, changed since the sample was loaded."

**Plan (done).**
1. `web/src/pages/programs.tsx`: the card's `[data-trail]` loses `truncate` (wraps; `overflow-wrap: break-word` only for a single over-long word).
2. `web/src/pages/combination.tsx` `placeOf`: a "Pathway type" crumb from `PATHWAY_LABEL` (programs.tsx's one word set, P-104); the Pathway crumb links with `p=<key>`.
3. `web/src/components/setup-strip.tsx`: the not-yet-offered item's words.
4. `api/src/studio.ts` `basisNote`: the changed-since sentence (**shared file**, named in the title: one string, no logic or shape change).
5. Tests: new `tests/check_qa1313_configurator_first_look_browser.cjs`. The two suites that pinned the old words now pin the new ones: `check_screen02_slice1.cjs` (QA-42) and `check_x1_overview_strip_browser.cjs` (PL-19, which now also checks the old words are gone).

**Left for later (not in this PR).**
- **QA-1303 (one module name), all of it.** See Questions: it conflicts with a founder decision, and its header and tab-title lines are in `App.tsx`, which this lane may not touch.
- The case pages' "Content →" link (QA-1303's last part): waits for #7272 to merge (it owns `frame.tsx` and `runtime/cases.tsx`), as the tech lead asked.
- QA-1313's "Smart questionnaire (SQR)": kept. PRODUCT §4 names the module and tab "Smart questionnaire (SQR)" (P-271), so changing it is a founder product decision (Questions).
- QA-1313's Forms library "Founder P-171 · Sample" and Review and release "Named by the sample loader through the person's naming step …": the bug row routes them to the forms lane, and the tech lead's ask for this lane names only cards, the place line and the Visitor visa.
- The **List** view's trail still cuts at one line (`programs.tsx` List rows). The bug and the ask name the cards only; one line to change if the tech lead wants it.

**Checks and results** (each command and its exit code; each copy fresh, `isolated.sh screens_c1313 4461`):
- `node studio/tests/check_qa1313_configurator_first_look_browser.cjs 4461 xr_studio_screens_c1313`: 20/20, exit 0 (19/19 on the first run, before the no-error step counted the sample load). **Fail test:** the same check on main's code (my source changes stashed, web rebuilt, fresh copy): 9 passed, 11 failed, exit 1. Each QA-1313 finding fails at both widths: ellipsis and nowrap on every card, the place line without Retail, the old Sample sentence, "no page offers this yet".
- `check_x1_overview_strip_browser.cjs`: 29/29, exit 0. `check_screen02_slice1.cjs`: 63/63, exit 0. `check_w1_start_setup_browser.cjs` (its place-line colours step, m6): 43/43, exit 0. That copy was started with its own `STUDIO_AI_LIVE=approved STUDIO_FAKE_LAUNCHER=…`; a first run without them failed its 7 AI-finder steps, which this PR does not touch.
- `npm run typecheck`: PASS, no new type errors (15 known, 0 fixed).
- Browser check at 1440 and 390 px (lane rule): the new check walks both widths, including no sideways scroll, axe WCAG 2.2 AA on Immigration programs and the Visitor visa overview (0 violations), and no console errors. I looked at the screenshots myself: a long path ("Retail › Temporary residence › Work permits › Employer-specific work permit › With an LMIA") wraps to two lines on a 390 px card.
- `run-suites.sh --changed origin/main..HEAD` selected ALL (781 suites: `api/src/studio.ts` is a shared file), so only the touched files' suites ran (above); the PR's GitHub check runs the rest.
- `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as base (exit 0).
- Reviews: on the exact head, posted as PR comment lines (`Reviewer: <verdict> <full head SHA>`). No commit follows the last review (lane rule).

**Before and after:** before, the cards read "Retail › Temporary residence › Visitors › V…" and the line read "Immigration programs › Temporary residence › Visitors › Visitor visa". After, the cards read the whole path and the line reads "Immigration programs › Retail › Temporary residence › Visitors › Visitor visa". Screenshots are in `product/screens/QA-1313/screenshots/` on the lane's copy (git-ignored).

**On the demo:** at :4400, open Immigration programs and narrow the window to phone width: every card's path is whole. Open Visitor visa: the line starts "Immigration programs › Retail ›". Retail goes back to every Retail combination, Temporary residence only to its own.

**Cost:** US$0 (no AI call).

**Context share:** about 45% of this session.

**Risk:** low. Two words-only changes, one CSS class, one extra crumb; no route, schema or contract change. The one shared file (`api/src/studio.ts`) changes one sentence.

**How to revert:** revert this PR.

**Explainer**
What changed: in the Configurator, combination cards now show their whole path, a combination page's place line starts with Retail (or Corporate and employers), and two prototype-sounding sentences on a combination read in plain words.
Why: QA-1313 (film path, first look; EXPERIENCE §5 plain words).
What could break: a test or script that reads the old sentences ("no page offers this yet", "from the sample inputs …") or expects the place line's first level to be the Pathway. The two suites that did are updated here.

**Questions** (each with my recommendation):
- Question for the tech lead: **QA-1303 conflicts with a founder decision.** P-926 (founder, 5 Dec) says "Pathway Configurator" is an internal name only, never on screen; the app reads "ExpatReady · Content" (PRODUCT §4's words table). P-984 (9 Dec) kept "Pathway Configurator" as the module's name but said "on-screen app name stays ExpatReady with the area beside it … nothing on screen changes". QA-1303 says "PRODUCT names it Pathway Configurator", but PRODUCT §4 says not on screen. I built nothing for it. My recommendation: ask the founder one question. Either (a) keep "Content" and make the home and menu say "Content" too (one name, as QA-1303 asks, inside P-926), or (b) a new decision that "Pathway Configurator" goes on screen. Both change the header and tab titles in `App.tsx` (`title="Content"`, `tabName(…, "Content")`, the menu's "Immigration programs"), so the PR waits until #7272 merges (it touches `App.tsx`; so does draft #7245). I recommend (a): it fits P-926 and needs no new decision.
- Question for the tech lead: "Smart questionnaire (SQR)" stays (PRODUCT §4, P-271). QA-1313 lists it as not plain. I recommend keeping it unless the founder drops "(SQR)" from the agreed name.
- Question for the tech lead: `api/src/studio.ts` is "additive only" (WAY-OF-WORKING, Shared files). This PR changes one existing sentence in it (no logic). I recommend allowing it as a words-only change; otherwise the web page would have to rewrite the API's sentence.
- Note: draft #7245 (PL-22c) changes class names in `programs.tsx` and `combination.tsx`, on other lines than these. Whichever merges second may need a one-line merge.

**Duplicate check:** searched open PRs (REST search for "QA-1303", "QA-1313", "Pathway Configurator", "FILM-CONFIGURATOR", plus the files of every open screens PR), `qa/BUGS.md` and main's code. None. #7267 (F-10 film words) covers QA-1300/1304/1305/1306, and #7018 WORDING-SCREENS covers other rows.

Docs read: none (no new library API)

**Done when:** `tests/check_qa1313_configurator_first_look_browser.cjs` exits 0 on a fresh isolated copy, and exits 1 on main's code. It checks, at 1440 and 390 px:
- every combination card's path is whole (no ellipsis, no one-line cut, nothing past the card's edge), and a long path wraps at 390 px;
- the place line reads Immigration programs › Retail › Temporary residence › Visitors › Visitor visa, with Retail and the Pathway opening different lists;
- the Visitor visa shows "Sample combination, changed since the sample was loaded.";
- a step no screen offers yet reads "(available in a later update)".

Stop after 3 tries on the same test (lane rule; tries used: 1 on the new check, 2 on `check_w1_start_setup_browser.cjs`, whose first try was my copy's missing settings).
