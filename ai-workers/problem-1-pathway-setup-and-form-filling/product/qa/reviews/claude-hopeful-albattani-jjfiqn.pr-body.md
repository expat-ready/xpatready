Title: screens: QA-860 (R1.102) — "/" opens the find box after moving between pages: only the shown workspace tab's box listens

**What and why.** QA-860 (Bug · Major; R1.102 "find a person or case", PF-30s BR-1: "/" opens the top bar's find box from anywhere). After moving inside the app (sign in on My account, then Home from the menu), "/" did nothing; after a reload it worked. j_102 failed 7 steps on the nightly (47493440539) and locally, every time.

**Cause (read in the browser, not guessed).** qa's read was right about the symptom: an earlier "/" listener handled the key first, prevented its default and focused an input that was no longer in the page, so the live box's listener saw `defaultPrevented` and returned. But that earlier FindBox **never unmounted**, so its effect cleanup never ran. PF-31's workspace tabs keep a page you moved away from mounted in its hidden tab, with its box out of the document (`components/workspace.tsx`, `TabPanel`: "React keeps everything in it while the tab is hidden, but only the shown tab's box is in the document"). Account › Home opens Home in a new tab, so the Account tab's FindBox stayed alive with its listener. A probe that logged every `document` keydown add and remove showed it: on main, listener 2 (Account's box) is never removed when listener 3 (Home's box) is added; with this fix, "RM 2" comes right before "ADD 3".

**The fix (root cause, P-502).** `find-box.tsx`: the "/" listener is added only while the box's workspace tab is shown (`useTabActive()`, the hook the notification bell already uses for the same reason), and the effect's cleanup removes it when the tab is hidden or the box unmounts. So exactly one box listens at a time: the one you can see. Going back to the Account tab adds its listener again. No retry, no delay, and `slashOpens` still honours `defaultPrevented`.

**Plan.** (1) Reproduce with qa's `tests/qa/check_qa860_find_slash_after_nav.ts` on a fresh copy (S2 FAIL). (2) Find the listener that stays (probe). (3) Fix in `find-box.tsx`. (4) New check `tests/check_qa860_find_slash_tabs.ts`; mutation run with the cleanup guard removed. (5) j_102 twice on fresh copies. (6) QA-860 marked Fixed in `qa/BUGS.md` for qa's retest. (7) Reviewer.

**Checks and results** (run 5 Dec in a cloud copy on branch head; each on its own fresh isolated copy, never :4400):
- qa's `tests/qa/check_qa860_find_slash_after_nav.ts`: before the fix exit 1 (S1 PASS, **S2 FAIL** `{"inBox":false,"active":"BODY"}`, S3 PASS); after: exit 0, 3/3.
- New `tests/check_qa860_find_slash_tabs.ts`: exit 0, 6/6 (T1 "/" on /account; **T2 "/" on Home after the menu link, no reload**; T3 back on the Account tab by the menu; T3s Home's tab in the workspace tab strip; T4 "/" typed in another field stays there; no page error).
- Mutation: the `if (!shown) return;` guard removed, web rebuilt on a fresh copy: exit 1, T2 FAIL `{"inBox":false,"active":"BODY"}`, the others PASS. Re-run after round 2's test change: exit 1, T2 and T3s FAIL, the others PASS.
- **Round 2 (CI `parts (4)` red on dbce0b6dc7, a code cause in this PR):** the new check's usage line carried `--ttl 20` and a `trap`, which `run-suites.sh`'s usage pattern does not accept, so the suite was refused. Fixed: the plain `isolated.sh <name> <port> start KEY=V && tsx …` form. Then `run-suites.sh --only check_qa860_find_slash_tabs.ts`: PASS, 6 checks passed. The same push carries the reviewer's and Copilot's two Nits (the Lead: Nits ride on a needed push): focus is awaited (at most 3 s) instead of fixed sleeps, and a new step T3s returns by the workspace tab strip.
- `tests/journeys/j_102.ts` twice, each on a fresh copy (`isolated.sh j102 4473 start … && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_102.ts j102 4473`): run 1 exit 0, 20/20; run 2 exit 0, 20/20 (qa: 7 FAIL on main).
- `tests/check_pf30s_find_box_browser.ts` (the find box's own suite): 95/98 on this branch; **the same 3 fail on main's code in this container** (F12 r5-2 "the placeholder is not cut off" at 768, 850, 1024 px: a width measure, nothing to do with keys; most likely this container's fonts). It runs on GitHub's runners in pr-suites.
- `node product/tools/typecheck.mjs`: exit 0 (no new type errors; web 0 errors). `graph.mjs --check`: G1 0, G2 0. `count-any --against origin/main`: 413 → 413.
- `run-suites.sh --changed` selects 271 suites (a web file), so I ran the suites of the files touched, as `/next` says; the PR's check runs the rest.
- `module-cards.py pr`: FAIL only on `api/src/MODULE.cases.md: 41 lines, over 40`, a card this PR does not touch; it is 41 lines on main too (pre-existing). This PR adds the row file `web/src/MODULE.rows/QA-860.md` (Tests line) for the web card.

**Before and after:** nothing visible changes; the keyboard path now works. Before: Account › Home › "/" leaves focus on the page. After: focus is in the find box.

**On the demo:** at :4400, sign in on My account, choose Home in the menu, click the page and press "/": the cursor is in the top bar's find box. Go back to My account in the tab strip and press "/" again: same.

**Cost:** US$0. Live AI off, no model call.

**Risk:** low. One effect in one component gains a condition; the box's typing, search and Escape behaviour is unchanged. A hidden tab's box no longer reacts to "/", which is the intended rule.

**How to revert:** revert this PR.

Mutation: the hidden-tab guard `if (!shown) return;` in find-box.tsx's "/" effect removed -> tests/check_qa860_find_slash_tabs.ts fails (exit 1: T2 and T3s)

**Questions** (each with my recommendation): (1) Question for the tech lead: should this PR carry `Completes: R1.102`? pr-rules warns when a screens title names an R1 row without one. j_102 passes 20/20 twice now, but whether R1.102 has other parts missing is the board's call, not this bug fix's. Recommendation: no `Completes:` here; qa's retest of QA-860 and its R1.102 walk decide. (2) For qa: the cause is the workspace tabs, not a missed unmount; other components that listen on `document` from inside a page (for example `views-menu.tsx`'s Escape and mousedown) may keep listening in hidden tabs too. Recommendation: qa looks for that pattern in its next explore round; nothing changed here beyond QA-860.

**Done when:** j_102 passes all its steps twice on fresh isolated copies (done here: 20/20 twice); `tests/check_qa860_find_slash_tabs.ts` passes and fails with the cleanup removed (done here); pr-suites and ci are green on GitHub; the reviewer's Approve line is posted; QA-860 is marked Fixed in qa/BUGS.md (in this PR); qa's retest closes it.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (no row names QA-860 or the find "/" key), open PRs (the desk checked at 21:2x IST: none names QA-860 or find-words.ts; re-checked here 5 Dec by GitHub search: 0 open PRs name QA-860, and the one hit for "find-box", #3421, is load-balancer keep-alive and touches none of these files), `main`'s code (one FindBox, one "/" listener per box; no app-level listener) and `qa/BUGS.md` (QA-860 only); none.

Docs read: none (no new library API; `useTabActive` is this app's own hook, already used by `notifications/bell.tsx`).

Card unchanged: web/src/MODULE.md's frozen lines untouched; the new test is listed in `web/src/MODULE.rows/QA-860.md`.

Stop rule: stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

Reviewer: required (screen-reviewer). No breaker: no money, schema or permissions change.
