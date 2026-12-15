Title: screens: C1.4, C11.10 — QA-1313 (Configurator part): whole paths on cards, Retail in the place line, plain words on Visitor visa (shared: api/src/studio.ts, one sentence changed)
Base: main · Head: claude/screens-configurator-first-look · Draft

**What and why.** FILM-CONFIGURATOR, the tech lead's (Lead 3, 15 Dec) film-path row for the Configurator's first look: QA-1313 and QA-1303 from `qa/BUGS.md`. This PR fixes QA-1313's Configurator part and builds nothing for QA-1303, which goes back to the tech lead (Questions).
1. **Combination cards show their whole path.** Before, a card cut its path to one line with an ellipsis ("Retail › Temporary residence › Visitors › V…"). Now the path wraps at its spaces and is never cut, at 1440 and 390 px.
2. **The place line keeps "Retail".** A combination page's line read "Immigration programs › Temporary residence › Visitors › Visitor visa". It now starts with the Pathway type, as the card does: "Immigration programs › Retail › Temporary residence › …". Retail (or Corporate and employers) opens that type's whole list. The Pathway ("Temporary residence") now opens only that Pathway's combinations (`p=`); before, it opened the same whole list as the type does now.
3. **A Visitor visa reads in plain words.**
   - "Choose the checklist page: no page offers this yet" now reads "Choose the checklist page (available in a later update)". This is the setup strip's wording for every step no screen offers yet (PL-19).
   - "Sample: from the sample inputs; its setup has changed since they were loaded." now reads "Sample combination, changed since the sample was loaded."

**Plan (done).**
1. `web/src/pages/programs.tsx`: the card's `[data-trail]` loses `truncate` (wraps; `overflow-wrap: break-word` only for a single over-long word). It keeps its hover title (R-144).
2. `web/src/pages/combination.tsx` `placeOf`: a "Pathway type" crumb from `PATHWAY_LABEL` (programs.tsx's one word set, P-104), in the type's level colour (`LEVEL_TEXT.type`, `--lv0`); the Pathway crumb links with `p=<key>`.
3. `web/src/components/setup-strip.tsx`: the not-yet-offered item's words.
4. `api/src/studio.ts` `basisNote`: the changed-since sentence (**shared file**, named in the title: one string, no logic or shape change).
5. Tests: new `tests/check_qa1313_configurator_first_look_browser.cjs`. Four suites pinned the old behaviour and now pin the new: `check_screen02_slice1.cjs` (QA-42 words), `check_x1_overview_strip_browser.cjs` (PL-19 words; it now also checks the old words are gone), `check_screen01_browser.cjs` (P-50 place line, now with Retail) and `check_w1_visual_system.cjs` (VS-1: the path is whole, never cut). The first commit missed the last two; review round 1 found them (R1-I1).

**Left for later (not in this PR).**
- **QA-1303 (one module name), all of it.** See Questions: it conflicts with a founder decision, and its header and tab-title lines are in `App.tsx`, which this lane may not touch.
- The case pages' "Content →" link (QA-1303's last part): waits for #7272 to merge (it owns `frame.tsx` and `runtime/cases.tsx`), as the tech lead asked.
- QA-1313's "Smart questionnaire (SQR)": kept. PRODUCT §4 names the module and tab "Smart questionnaire (SQR)" (P-271), so changing it is a founder product decision (Questions).
- QA-1313's Forms library "Founder P-171 · Sample" and Review and release "Named by the sample loader through the person's naming step …": the bug row routes them to the forms lane, and the tech lead's ask for this lane names only cards, the place line and the Visitor visa.
- The **List** view's trail still cuts at one line (`programs.tsx` List rows). The bug and the ask name the cards only; one line to change if the tech lead wants it.

**Checks and results** (each command and its exit code; each copy fresh, `isolated.sh screens_c1313 4461`):
- `node studio/tests/check_qa1313_configurator_first_look_browser.cjs 4461 xr_studio_screens_c1313`: 22/22, exit 0 on 76a9dd2417's code (20/20 on 9ef6da104d, before review N1's colour step). Try 1 of the colour step failed on my own assertion: it expected a colour different from the line's grey, but the Pathway type's level colour `--lv0` is that grey in light mode (levels.css). It now checks the crumb has `--lv0`. **Fail test:** the same check on main's code (my source changes stashed, web rebuilt, fresh copy): 9 passed, 11 failed, exit 1. Each QA-1313 finding fails at both widths: ellipsis and nowrap on every card, the place line without Retail, the old Sample sentence, "no page offers this yet".
- After round 1's fixes (each on a fresh copy, exit 0): `check_screen01_browser.cjs` 116/116, `check_w1_visual_system.cjs` 24/24, `check_setup_card_browser.cjs` 44/44, `check_w1_programs_s2.cjs` 90/90, `check_x1_overview_strip_browser.cjs` 29/29, `check_screen02_slice1.cjs` 63/63, `check_w1_start_setup_browser.cjs` (its place-line colours step, m6) 43/43. That copy was started with its own `STUDIO_AI_LIVE=approved STUDIO_FAKE_LAUNCHER=…`; a first run without them failed its 7 AI-finder steps, which this PR does not touch.
- `npm run typecheck`: PASS, no new type errors (15 known, 0 fixed).
- Browser check at 1440 and 390 px (lane rule): the new check walks both widths, including no sideways scroll, axe WCAG 2.2 AA on Immigration programs and the Visitor visa overview (0 violations), and no console errors. I looked at the screenshots myself: a long path ("Retail › Temporary residence › Work permits › Employer-specific work permit › With an LMIA") wraps to two lines on a 390 px card.
- `run-suites.sh --changed origin/main..HEAD` selected ALL (781 suites: `api/src/studio.ts` is a shared file), so only the touched files' suites ran (above); the PR's GitHub check runs the rest.
- `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as base (exit 0).
- `git merge origin/main` (0d4d597f17): only `.github/workflows/staging-content-staff.yml` came in, which touches none of this PR's files.
- **Review round 1 on 9ef6da104d** (whole head; PR comment `Reviewer: Changes 9ef6da104d…`). Reviewer: Changes (1 Important, 1 Nit, 1 Pre-existing; journey 8/10). Breaker: Approve (0 Important, 0 Nit, 2 Pre-existing). Answers, all fixed in 76a9dd2417:
  - R1-I1, four suites pinned the old behaviour: `check_screen01_browser.cjs` and `check_w1_visual_system.cjs` updated. The card path keeps its hover title, so `check_setup_card_browser.cjs` and `check_w1_programs_s2.cjs` hold unchanged. All four pass (above). Fail test: VS-1 and P-50 fail on 9ef6da104d's suite versions against this code, as the reviewer ran them.
  - R1-N1, the Retail crumb had no level colour: now `LEVEL_TEXT.type`, checked by the QA-1313 check's new step at both widths.
  - Pre-existing, for a later row (Questions): the place line squeezed at 390 px between Back and "Cases (as …) →" (`frame.tsx`, #7272's file); a long unbroken combination name scrolls the combination page sideways (`combination.tsx` h1); a long Pathway name widens /content at 390 px (`programs.tsx` Pathway chips).
- Round 2 (fresh reviewer, whole head 99ba1a171e): Approve (0 Important, 0 Nit, 0 new Pre-existing; journey 9/10). R1-I1 and R1-N1 were confirmed fixed, and no other suite pins the old behaviour.
- CI `gates` on 99ba1a171e failed: `eslint: 1 finding(s) beyond the baseline`. The new check's `ok ? pass++ : fail++;` is a bare expression (no-unused-expressions); the older suites carry it only in the baseline. Fixed with `if (ok) pass++; else fail++;`. `npx eslint` on every changed file exits 0, and the check is still 22/22 on a fresh copy.
- A fresh reviewer's whole-head review of the final head is posted as `Fresh reviewer: <verdict> <full head SHA>` (REVIEW.md §6). No commit follows it (lane rule).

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
- Question for the tech lead: one small row for the three Pre-existing overflows that review round 1 found. The combination page's h1 needs `min-w-0 [overflow-wrap:anywhere]`; the Pathway chips need `max-w-full h-auto min-h-8 [overflow-wrap:anywhere]`; the place line squeeze is in `frame.tsx`, after #7272. I recommend yes, in screens, after #7272 merges.
- Note: draft #7245 (PL-22c) changes class names in `programs.tsx` and `combination.tsx`, on other lines than these. Whichever merges second may need a one-line merge.

**Duplicate check:** searched open PRs (REST search for "QA-1303", "QA-1313", "Pathway Configurator", "FILM-CONFIGURATOR", plus the files of every open screens PR), `qa/BUGS.md` and main's code. None. #7267 (F-10 film words) covers QA-1300/1304/1305/1306, and #7018 WORDING-SCREENS covers other rows.

Docs read: none (no new library API)

**Done when:** `tests/check_qa1313_configurator_first_look_browser.cjs` exits 0 on a fresh isolated copy, and exits 1 on main's code. It checks, at 1440 and 390 px:
- every combination card's path is whole (no ellipsis, no one-line cut, nothing past the card's edge), and a long path wraps at 390 px;
- the place line reads Immigration programs › Retail › Temporary residence › Visitors › Visitor visa, with Retail and the Pathway opening different lists;
- the Visitor visa shows "Sample combination, changed since the sample was loaded.";
- a step no screen offers yet reads "(available in a later update)".

Stop after 3 tries on the same test (lane rule). Tries used: 2 on the new check (the colour step's own assertion, above) and 2 on `check_w1_start_setup_browser.cjs` (its first try was my copy's missing settings).
