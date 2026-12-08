Title: screens: PL-15 — one product name: a text scan of web/src finds no old names

**PL-15 NAME-ONE (P-945, round-2 UX audit #5142 fix 2; Lead 59 go for PL lanes, founder 8 Dec "run the parallel lanes").** No migration; no shared contract changed.

## Explainer
What changed: the app already says "ExpatReady" in the tab, the header and the sign-in page (BK-384, IR-9). The one old name left in `web/src` on main, "Product Studio" in a comment in `modules/platform/home/release-one-menu.ts`, now reads "Content (the configuration area)". The existing web/src scanner `tests/check_ir9_plain_words.ts` now also scans every file in `web/src` and `web/index.html` (code, styles, data and notes; comments included, any case) for "Product Studio", "Pathway Configurator" and "Expat Ready"; a new no-server check, `tests/check_pl15_one_name.ts`, confirms the tab title, the header's `APP_NAME` and the sign-in tab read "ExpatReady" (it reads those three files by name, so it adds no scanner to the suite selection). An old name cannot come back unnoticed.
Why: the audit's fix 2, one product name everywhere a person looks.
What could break: nothing a person sees (comment-only change in app code); a future PR that adds an old name to `web/src` fails this check.

## Plan
1. Find the remaining hits (done: one, a comment). 2. Remove it (done). 3. Text-scan check with a pass and a fail per rule (done). 4. Suites for the touched file, reviewer, staged Approve line.

## Done when; stop after 3 tries on any failing test
* `tests/check_ir9_plain_words.ts` passes its two PL-15 checks: a text scan of web/src (568 files) finds no "Product Studio", "Pathway Configurator" or "Expat Ready", and a planted fail is caught (21 checks, exit 0).
* `tests/check_pl15_one_name.ts` passes: tab, header and sign-in say "ExpatReady"; a pass and a fail per rule (6 checks, exit 0).
* `product/tools/check-select-suites.sh` passes: a page (web/src/pages/history.tsx) chooses fewer than 30 suites (29; 101 passed, 0 failed, exit 0).

Mutation: the old comment ("Product Studio" link) restored in `release-one-menu.ts` -> `tests/check_ir9_plain_words.ts` fails (1 check: "finds no Product Studio…", naming `release-one-menu.ts:21`; run here, exit 1)

## Checks and results
* `tsx tests/check_pl15_one_name.ts`: 6 pass, 0 fail (exit 0) at a20792dcf1.
* `run-suites.sh --changed origin/main..HEAD` selects all 324 suites (release-one-menu.ts is in the shell around every page), so per `/next` §4 the touched file's suites ran by their usage lines: the 14 no-server suites that read every file in web/src, each exit 0 (b148 13/13, b170c 44/0, bk2_fold_outs 16/16, bk3_frame 156/156, bk4a 22/22, bk4b 15/0, bk4c 16/0, contract_seams 125/0, demo_link 10/10, ir9 19/0, pfle 21/0, qa182 8/8, stand_ins 9/0); on an isolated copy (:4466, never :4400; live AI off) `check_bk384_names_browser.ts` 33/33 (exit 0) and `check_bk13_zero_code_run.ts` 45/45 (exit 0). The PR's GitHub check runs the rest.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: 413, the same as the base.

Duplicate check: searched BACKLOG.md (PL-15 only; BK-384 and IR-9 done the browser walk and "Expat Ready"), history/BACKLOG-done-*.md, open PRs (#5681 renames instruction titles in docs, not web/src; none touching web/src names), main's code and qa/BUGS.md; none.
Docs read: none (no new library API)
Card: `web/src/MODULE.rows/PL-15.md` (Tests `check_pl15_one_name.ts`).

On the demo: nothing changes on screen; the tab reads "ExpatReady", the header "ExpatReady · <area>", the sign-in tab "Sign in · ExpatReady" (as before).
Cost: US$0 (live AI off, no paid call). Context share: about 25%.

Review (fresh Opus reviewer, `screens/PL-15/review.md`): round 1 Approve on a20792dcf16936d6309660e56cedff9a228b95cd, 0 Important, 2 Nit (the test asserts one of three sign-in pages; the scan reads one plain space per line, none of `&nbsp;`/split lines exist today), 1 Pre-existing (the bare word "Studio" at `App.tsx:107` aria-label and `pages/start.tsx:35-36`, outside this row). Commits after a20792dcf1 are records only (review.md, this body file); Lead 60 checked them.

Round 3 fix (Lead 62, `fast` red on da6df7f59b, job 147195153721: check-select-suites "that page chooses fewer than 30 suites (30)"): the new check listed web/src itself, so it ran for every web file as a 30th scanner. The folder scan moved into the scanner that already did this for "Expat Ready" (`check_ir9_plain_words.ts`, widened to the three names and to every file type the old check read); `check_pl15_one_name.ts` now reads only the three named files. The limit is unchanged.

## Questions for the tech lead
1. **Branch:** this session's harness names `claude/determined-cannon-b34az1`; the row is on it rather than `claude/screens-<word>`. Recommended: keep it.
2. **"Studio":** the bare word is still read aloud (`App.tsx:107`) and shown (`pages/start.tsx:35-36`). Recommended: a small follow-up row, not this one (App.tsx is IR-1's until #5863 merges).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoub6bsDnMEKvMn28ss
