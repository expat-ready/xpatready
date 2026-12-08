Title: screens: IR-6 — the case page opens on an Overview (title in words, readiness ring, next step, deadline), a sticky "On this page" index, the panels in its order

**IR-6 build (Lead 48; second track, from the merged concept `product/screens/IR-6/concept.md`, https://github.com/expat-ready/xpatready/pull/5589, and `product/design/second-track-IR-rows-2026-12-07.md`).** Case page files only. No migration; no API change; no shared contract changed. No overlap with IR-5 (merged https://github.com/expat-ready/xpatready/pull/5585).

## Explainer
What changed: the case page used to open on a long column of panels with the case number as the heading. Now it opens on an Overview a person can read in five seconds.
* Title in words (BR-1): "Client A family · Visitor visa" (more than one person, a person client), else "<client> · <program>"; the case number and reference stay, small and muted, after it.
* Three cards (`web/src/runtime/case-overview.tsx`):
  * Readiness (BR-2): a ring with the server's lowest filing figure (C7.10, the same number as the readiness pill, which moved here), the filings counted by their states as text ("1 submitted · 2 ready · 1 not ready"), and "How this is worked out" to Ready to file. Its own loading, error (with Retry; never 0 %) and all-submitted states.
  * Next step (BR-3): one sentence and the Overview's only primary button, in order: case closed; a government step overdue or due today; then the client card's own state (QA-427 `client-card.ts`: client answers, confirm, prepare, in review, approved, submitted); "Nothing to do on this case now" when none applies. The client card's old "Next:" line moved here.
  * Deadline (BR-4): the nearer of the current stage's deadline and the open government steps' due dates, with the server's days left; "Overdue" in words and colour; "No deadline set".
* One line under them (BR-7, BR-8): the people ("Client A, Partner, 2 children"), the notes ("3 notes · latest 6 Dec 2026", or "Sign in to see notes"), the questionnaire card's state.
* A sticky "On this page" index (`case-index.tsx`, BR-5, BR-6): Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes; one row, which scrolls on its own at 375 px; plain in-page addresses so Back works; the section takes focus; `aria-current="location"`; the jump offset grows by the index's height so no heading lands under either bar (WCAG 2.4.11). An address on load (#forms, #agent-view) is followed while the panels above it draw, and stops as soon as the reader scrolls, types or clicks.
* The panels in the index's order (`cases.tsx`); each panel is unchanged.
* Rules in one pure file (`case-overview-rules.ts`): `caseTitle`, `peopleLine`, `figureCounts`, `nearestDue`, `nextStepOf`, `CASE_SECTIONS`; nothing works out a figure or a date in the browser.

Why: the investor-ready audit's IR-6: a case should say who, where it stands and what is next before any panel.
What could break: a browser test that read the client card's "Next:" line (`check_qa427_client_card_browser.cjs`, `check_bk4c.ts`: both updated, pass) or the panel order (`check_c41_section_order_browser.cjs`: passes unchanged).

## Plan
1. Rules as a pure file, with a pass and a fail per rule (done). 2. Overview and index, the panels in order (done). 3. `check_ir6_case_overview_browser.ts`, the S1–S6 walk at 1440, 1024 and 375 px with axe (done). 4. The case page's browser suites, reviewer and breaker (Opus), staged Approve line.

## Done when; stop after 3 tries on any failing step
* `tests/check_ir6_case_overview_browser.ts` passes (46 checks, exit 0): the rules (a pass and a fail each); the title; the DOM order (Overview, index, then the sections in the index's order); ring = the server's case figure; the counts; the next step for client answers, an overdue government step (its button opens Government steps; confirm and prepare are walked by qa427); "No deadline set" then an overdue deadline; the notes line signed out and signed in after a note is written; each BR-5 hook once; axe with no serious or critical issue at 1440, 1024 and 375 px; an index jump moves focus and the address, Back returns; #forms and #agent-view on load; at 1024 the index is one row and works by keyboard; at 375 the Overview and index fit and the cards stack.

Mutation: nextStepOf's government-step-due rule removed -> `tests/check_ir6_case_overview_browser.ts` fails (run here: 39 passed, 1 failed, "IR-6 BR-3 pass: a government step overdue is the next step")

## Checks and results
* `npx tsx --tsconfig api/tsconfig.json tests/check_ir6_case_overview_browser.ts 4446 xr_studio_screens_ir6`: 40 passed, 0 failed (exit 0) at c716f70; 44 passed, 0 failed (exit 0) at a1e3ad6 (a check added for each round-1 Important); **46 passed, 0 failed (exit 0) at e4daa2f** (round 2's I-5 and N-4).
* Case page suites by their usage lines on the isolated copy: `check_qa427_client_card_browser.cjs` 17 passed, 0 failed (exit 0); `check_c41_section_order_browser.cjs` 29/29 (exit 0); `check_bk4b_handoffs_browser.cjs` 45/45 (exit 0); `check_bk3_client_browser.cjs` 75/75 (exit 0); `check_csc1s_decision_browser.cjs` 51/51 (exit 0); `check_csnt1d_panel_browser.cjs` 55/55 (exit 0) after its round-4 tip check shortens the window (the Overview moved the tips above the fold at 900 px); `check_bk4c_browser.cjs` 45/46 on the first try (it pinned the hand-off's old "Next:" words), fixed in 7a92021. Rerun on a1e3ad6 after review round 1, each on the isolated copy (exit 0): tests/qa/`check_qa427_client_card.cjs` 12/12 (qa's own check, now reading the Overview's Next step), `check_qa427_client_card_browser.cjs` 15/15, `check_qa445_every_part_browser.cjs` 24/24, `check_bk4c_browser.cjs` 46/46, `check_csnt1d_panel_browser.cjs` 55/55, `check_c41_section_order_browser.cjs` 29/29.
* `check_bk4c.ts` 16/16 (exit 0). `web` `tsc --noEmit`: exit 0.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (graph.json unchanged) · `count-any.mjs --against origin/main`: 413 explicit `any`, the same as the base.
* Walk at 1440 px: S1–S6 walked by the check above (it also walks 1024 and 375 px). The qa lane's own walk is the gate for the second track.

Duplicate check: no open PR names IR-6 (read 13:3x IST per Lead 48); the earlier draft https://github.com/expat-ready/xpatready/pull/5518 is closed; IR-5 (https://github.com/expat-ready/xpatready/pull/5585, merged) touched other files; BACKLOG.md and qa/BUGS.md name no other row on the case page's Overview.
Docs read: none (no new library API; `ResizeObserver` and `scrollIntoView` as the browser defines them, already used in the app).
Card: `web/src/runtime/MODULE.rows/IR-6.md` (Entry points `case-overview.tsx`, `case-index.tsx`, `case-overview-rules.ts`; Tests `check_ir6_case_overview_browser.ts`).

Touched files (all under `prototype/studio/`): `web/src/runtime/case-overview-rules.ts` (new), `case-overview.tsx` (new), `case-index.tsx` (new), `cases.tsx`, `web/src/styles/index.css` (one line: `scroll-padding-top` reads `--case-jump`), `web/src/runtime/MODULE.rows/IR-6.md` (new), `tests/check_ir6_case_overview_browser.ts` (new), `tests/check_bk4c.ts`, `tests/check_qa427_client_card_browser.cjs`. None of the brief's no-touch paths.

On the demo: open Cases → the Visitor visa family case: the Overview first ("Client A family · Visitor visa", the ring, "Client A answers on their phone, for everyone travelling.", "No deadline set", the people and notes line), then the "On this page" row; click Forms, then Back.
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 75%.

Pre-existing: at 375 px the Forms panel's "Validated in Adobe…" tag (`web/src/runtime/forms.tsx`, untouched) widens the page so it scrolls sideways; the IR-6 check scopes its 375 px fit to the Overview and the index. Recommended: a small later row.

## Questions for the tech lead
The concept's three questions had no answer on https://github.com/expat-ready/xpatready/pull/5589 or in DECISIONS.md, so this build takes each recommended option; each is a small change if you choose otherwise.
1. **Title (concept Q1):** client and program as the heading, the case number and reference small after it. Recommended: keep.
2. **Program name (concept Q2):** no API change: the name is the current stage's `combination` from the stages read the page already makes (better than the case list's workaround the concept named). Recommended: keep; a server field later if a case without stages needs it.
3. **Ring (concept Q3):** the server's lowest figure among filings not yet submitted (the pill's number), the counts as text. Recommended: keep.
4. **Wording deviation:** the concept's "Record <step>" next step reads "Answer the <step>: overdue." / "…: due today." (the person answers the government's request; Record is the button inside Government steps). Recommended: keep.

Review and break (Opus, `screens/IR-6/review.md`, `screens/IR-6/break-report.md`):
* Round 1 on c716f70: **Changes**, 4 Important (two pinned tests still read the card's "Next:" line; the Next step fed the nearest date, so a missed stage deadline could hide an overdue government step; after a jump to Notes the index marked "Steps"; at 200 % zoom the title squeezed into a 78 px column). The breaker found the same three screen defects, plus a malformed address (`#%`) crashing the page.
* All fixed in 498c1ab and a1e3ad6, each with a check: `urgentStep` feeds the Next step from the steps list; a clicked link stays current and the read counts each target's scroll margin; the header column keeps `min(100%, 26rem)`; the address read is guarded.
* Nits also fixed: "The case is closed." instead of "Case closed: closed."; "1 needs attention"; a 0 % ring draws no arc; the Deadline card has Retry; the Overview line shows the questionnaire state in words.
* Round 2 (diff only) on a1e3ad6: **Changes**, 1 Important. I-5: after an index click, the mark held until a wheel, touch or key press, so an Overview link or Back left it stale. Fixed in e4daa2f: a clicked mark holds only while its section sits where the jump put it. Checks added: a link after a click, Back, and #notes on load.
* Round 3 (diff only) on e4daa2f: **Approve**, 0 Important. Nits left open: N-5 (the overdue-step wiring in `cases.tsx` is tested on the rule only; no demo stage has a stage deadline to drive it in the browser) and N-6 (the check after the button could name "forms", not only "not Overview"; optional, left so the approved head does not move).
* Commits after e4daa2f are records only (this body file).

Question for the tech lead (5): round 3 was a third round of the same review (REVIEW.md §6.3). Each round ran in a fresh context, diff only. Please post `Lead allows round 3:` so it counts, or send a fresh reviewer on e4daa2f.

* CI on 1a36d97 was red in `types` (and `ci`, which only follows it; no shard ran). The API typecheck compiles `case-overview-rules.ts` through `check_ir6` and needs the relative import's extension (TS2835). Fix: 2fa8760 merges a fresh origin/main (no conflict), and beb12d2 makes the import `./client-card.ts` (one line, a type-only import; the form other shared web files use). `typecheck.mjs`: PASS, no new type errors (15 known).
* Suites on beb12d2, on a fresh isolated copy of the merged tree (exit 0 each): `check_ir6_case_overview_browser.ts` 46/46; `check_bk4c.ts` 16/16; tests/qa/`check_qa427_client_card.cjs` 12/12; `check_qa427_client_card_browser.cjs` 15/15; `check_qa445_every_part_browser.cjs` 24/24; `check_bk4c_browser.cjs` 46/46; `check_csnt1d_panel_browser.cjs` 55/55; `check_c41_section_order_browser.cjs` 29/29; `check_bk3_frame_browser.cjs` 431/431.
* Round 4 (a fresh reviewer, diff only: the merge and the type fix) on beb12d2: **Approve**, 0 Important. The merge touches none of IR-6's files. Commits after beb12d2 are records only (this body file and review.md).

Lead 50 allowed round 3 and kept questions 1 to 4 as recommended (https://github.com/expat-ready/xpatready/pull/5724#issuecomment-7477607073).

* Merge batch #5777 (run 47816092502) shard 17 failed `tests/runtime/check_runtime_r1c.cjs`: "axe: case-view-section-check … target-size (1)". **A real failure, not a flake:** alone on 8650012 it failed the same way (139/141). The cause: the Agent view's sticky sections list (`questionnaire.tsx`, `sticky top-4`) scrolled under IR-6's sticky "On this page" index, which covered part of one link (220 × 18 px). Fix c31ffe7: the list sticks at `var(--case-jump, 1rem)`, below the index on the case page and 1rem elsewhere as before. `check_runtime_r1c.cjs` alone with the fix: **141/141 (exit 0)**. (The first run's speed-budget line failed at machine load 1.6; it passes in CI and in the second run.)
* Round 5 (a fresh reviewer, diff only) on c31ffe7: **Approve**, 0 Important. Commits after c31ffe7 are records only.

* Merge batch #5829 (run 47862339977) failed three suites, read one by one:
  * shard 7 `check_k13_names_browser.cjs`: **this PR.** The Overview's line said "Questionnaire: …", which K13 counts as an old name. Fixed in f700cfb: "Client questionnaire: …". `check_k13_names_browser.cjs` alone on f700cfb: 125/125; `check_ir6_case_overview_browser.ts` 46/46.
  * shard 16 `check_c64_storage_api.ts` (C6.4 "a configuration person cannot request (403)"): **not this PR.** It is an API permission check, and IR-6 changes no API. Alone on this PR's head: 48/48.
  * shard 12 `check_csd6_reads_browser.ts` (a menu item outside the viewport; W3 on the 1st try, W1 on the 2nd): **not reproduced on this PR's head.** Alone: 19/19, and 19/19 again with the browser CPU slowed 4×; the row does not move after load. On the new head's CI it passes 19/19 (pr-suites run 47888181323).
* Full run on 1694ca5 (f700cfb, then records only): `ci` run 47888181387 green; pr-suites run 47888181323 green: 124 suites selected for the changed module, 124 PASS, 0 FAIL.
* Round 6 (a fresh reviewer, diff only) on f700cfb: **Approve**, 0 Important. Commits after f700cfb are records only.

Batch failures covered: run 47862339977: check_k13_names_browser.cjs (fixed, f700cfb), check_c64_storage_api.ts (not this PR, 48/48 alone), check_csd6_reads_browser.ts (not reproduced, 19/19 alone and in pr-suites run 47888181323)

Fresh reviewer: Approve f700cfbced86bc01a310b070951fe2cecb8349bd

Reviewer: Approve f700cfbced86bc01a310b070951fe2cecb8349bd

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKou6Dn5rDxoGYsJ8Azx
