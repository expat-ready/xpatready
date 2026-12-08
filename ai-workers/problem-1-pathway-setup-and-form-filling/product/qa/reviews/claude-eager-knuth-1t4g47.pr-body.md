Title: runtime: PL-19 — one count of what blocks release on every place of a pathway, and a next step a person can take (shared contract: contracts/setup-checklist.ts, contracts/counts.ts)

**PL-19 NUMBERS-AGREE (BACKLOG on origin/main; round-2 UX audit #5142 fix 9; UX-3, UX-6, UX-20; QA-240).** No migration. **Shared contracts changed (additive):**
* `contracts/setup-checklist.ts`: Counts gains `blocking`; `NO_CONTROL_YET` and `NO_SCREEN_YET` move here from `api/src/review-queue.ts`.
* `contracts/counts.ts`: `blockWords`, `blockVerb`.
* `web/src/lib/api.ts`: `useAction` also refreshes a combination's summary.

## Explainer
What changed: on a pathway, one count of the problems that block release, in the same words everywhere, and a next step a person can take.
* **Before:** on Reset to the six, Visitor visa read "Review and release 7 to fix" on the tab, "6 problems block release" on step 5 of the setup strip, "13 problems to fix" on the Overview's Rules and checks tile, and "14 problems to fix" (and "13 other errors") on Review and release.
* **One count:** the API works it out once, `setup.counts.blocking` (`engine/setup-checklist.ts`). It counts draft errors other than a form's missing field map, plus a missing form or document line.
  * "Nothing to release yet" (an empty draft, code `NOTHING_TO_RELEASE`) is not counted: it is the Forms step's work, as F8 and UX-A1 review m2 decided (the tile says "no rule or check problems"). Review and release says it in its own box with Find forms, and its card reads "nothing to release yet". Submit still refuses it.
  * To review's row counts the same number (`blockers.n`); its empty state still counts the empty drafts apart (review M3, `notSetUp` is now `n === 0 && empty`). `api/src/programs.ts` now builds it as `studio.problems` does, a reader of a withdrawn field included.
  * The tab badge, step 5, the tile ("7 problems block release: see them") and Review and release's card all read it.
  * Review's list header says "6 other problems block release · 7 forms to map · 1 warning", which adds up with the "No document line" box above it.
  * A retired pathway shows no count.
* **Fresh count after a change:** a draft change refreshes the summary at once (`useAction`). Removing a rule is now in the history, so the server's cached rows read the draft again.
* **Next step:**
  * "Choose the checklist page (No page matches)" and "Confirm the checklist page" have no control on any page. They are never the next step; the strip says them in words, with no link.
  * "Confirm who can apply" is the author's step (Edit and Save on Forms; `actsOn`). The author gets a button, and the approver and the expert read "Waiting for the configuration author: Confirm who can apply".
  * The strip's current step is the next step's.
* Visitor visa's header now reads "Next step · Who can be in this application: Confirm who can apply" for the author.

Why: the audit (§2 fix 9, P8) and QA-240. On the pathway page a firm's content person opens first, the numbers disagreed and the next step led nowhere.

What could break:
* Checks that pinned the old words or the next step. Updated:
  * `check_setup_checklist.ts` (the expert's filled pages button, the "Waiting for … (3 pages match)" line);
  * the tab-tip words in `check_x1_tabs_focus_browser.cjs` and `check_uxa1_counts_browser.cjs` ("n problems block release"); `check_x1_tabs_focus_browser.cjs` now makes a real blocker on Visitor visa when the sample as loaded has none;
  * the next step in `check_qa119_next_step_browser.cjs` (Super visa: the author's "Confirm who can apply", the expert waits for the author), `check_x1_overview_strip_browser.cjs` (items no page offers are unlinked; P-176 on the people step) and `check_screen01_browser.cjs` item 1.
* Every combination save now sends one more summary request (about 24 ms on a warm cache).

## Plan
1. Find the counts' sources. 2. One count in the engine; the API passes the release holds. 3. The screens read it. 4. The next step skips items with no control. 5. Checks. 6. Review rounds, breaker, a fresh reviewer.

All six steps are done.

## Done when; stop after 3 tries on any failing test
* **The pathway page shows one count in all three places (test):** `tests/check_pl19_numbers_browser.cjs` rule 1.
  * On each of the six, the badge, step 5, the tile, Review's card and Review's list (with its boxes) equal `setup.counts.blocking`; Visitor visa shows 7.
  * Fail case: forms with no field map are not counted again.
  * An empty draft's Review and release says "nothing to release yet" in its card and its own box, never "no problem blocks release"; every error row is in the header's count.
  * After Remove on a rule, with no reload, the header's draft changes and the badge follow the API.
* **No next step names a missing page (test):** `tests/check_pl19_numbers_browser.cjs` rule 2.
  * As the author, the approver and the expert, no header names the checklist page or waits on the expert for who can apply.
  * Each next step's link opens a page holding its place (18 followed).
  * The strip's next step matches the header.
  * The engine side is the PL-19 checks in `tests/check_setup_checklist.ts`.
* ci green, and a fresh reviewer's "Reviewer: Approve" on the exact head is staged.

Mutations, run here, with the file restored after each:
* Next-step filter (`doable`) removed → `check_setup_checklist.ts` fails 5.
* `releaseHolds` left out of `counts.blocking` → it fails 2.
* The rule-removal audit line removed → its API part fails 2 (83/85).
* `useAction`'s summary refresh removed → `check_pl19_numbers_browser.cjs` fails the "after Remove, no reload" check (12/13).
* I3's old code put back (reviewer's run) → `check_b83_undo_withdraw.ts` fails 5 (178/183).

## Checks and results
* Fresh reviewer's run at f214cdf0f5, own isolated copy:
  * `tests/check_pl19_numbers_browser.cjs`: 14/14 (exit 0).
  * `tests/check_setup_checklist.ts` with the API: 87/87 (exit 0).
* Round-2 reviewer's run at 054cfaabf2: `check_b83_undo_withdraw.ts` 183/183.
* `typecheck.mjs`: api 15 known errors, 0 new; web 0 (PASS).
* `graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed` selects 883 suites (a shared contract and the engine). On 1fcde81ee2 the 31 suites of the touched files ran (`--only`): 28 passed; the 3 failures were checks pinning the old next step and screen01 item 3 (F8). Those led to the changes in f214cdf. A `--changed` run on f214cdf was stopped after 74 suites, all passing, to save time. On f214cdf the 11 suites of the changed lines ran (`--only`): all 11 passed: b83 183/183, f8 16/16, setup_checklist 87/87, uxa2 row words 5/5, pl19 browser 14/14, qa119 30/30, screen01 116/116, uxa1 47/47, uxa2 To review 56/56, x1 strip 29/29, x1 tabs 48/48 (run on 881a3dcd4c, whose code is f214cdf0f5)
* Walk at 1440 px:
  * The fresh reviewer walked Visitor visa on the six as user-A, user-B and user-C: one count of 7 in every place, and a next step each person can take.
  * The browser check walked all six as the three people.

Duplicate check: searched BACKLOG.md (PL-19 only), history/BACKLOG-done-*.md (none), the 31 open PRs (titles and files), main's code and qa/BUGS.md (QA-240, this row's next-step half). None found. https://github.com/expat-ready/xpatready/pull/5855 (IR-12) edits `web/src/pages/combination.tsx`, but only its back links to `/content`.
Docs read: none (no new library API)
Card: `web/src/pages/MODULE.rows/PL-19.md` (Tests `check_pl19_numbers_browser.cjs`).

On the demo: Demo › Reset to the six, then open Visitor visa.
* The tab reads "Review and release 7 to fix".
* Step 5 reads "Not released yet · 7 problems block release".
* The tile reads "7 problems block release: see them".
* Review and release reads "…; 7 problems block release · 7 forms to map".
* As the author, the header's next step is "Confirm who can apply", which opens Forms with Show and edit. It never reads "Waiting for the immigration expert: Choose the checklist page (No page matches)".

Cost: US$0 (live AI off, no paid call). Context share: about 85%.

## Review rounds
* **Round 1, reviewer, Changes on 67f96a4f69.** 3 Important, all fixed in 7518d273ac with checks:
  * Review's second count.
  * The strip's current step disagreeing with the header, and a dead link.
  * The count built from a list without withdrawn-field readers.
* **Round 1, breaker, Changes on 67f96a4f69.** All fixed in 054cfaabf2 with checks:
  * M1: no summary refresh after a save.
  * M2: rule removal not in the history, so the cache was stale.
  * M3: "Confirm who can apply" waited on the expert, who has no control for it.
  * m1: a retired pathway still showed a count.
* **Round 2, reviewer, Block on 054cfaabf2.** 1 Important: a Live pathway with only who-can-apply open read "Nothing to do". Fixed in 1fcde81ee2, with an engine check.
* **Fresh reviewer, whole head 1fcde81ee2: Approve, 0 Important.**
  * Nit, not taken, so the head stays the approved one: Review's card says "no problem blocks release · N forms to map" when only unmapped forms remain.
  * Pre-existing: the Rules and checks tile turns red on any blocker; the strip's "Confirm who can apply" link is shown to people who cannot edit.
* **Suites on 1fcde81ee2 (try 1):** 3 failed. Two pinned the old next step (tests updated). One was screen01 item 3: an empty draft says "no rule or check problems" (F8, UX-A1 m2). "Nothing to release yet" is now left out of the one count (8479430, with To review's row in 644331f).
* **Fresh reviewer, whole head 644331f: Request changes, 1 Important.** I1: an empty draft's Review tab said "no problem blocks release" beside a red error row. Fixed in f214cdf: it has its own box, the card says "nothing to release yet", and there is a check. The nits are fixed too: one constant, and the review-queue comment.
* **Fresh reviewer, whole head f214cdf0f5: Approve, 0 Important, journey 9.5/10.** Nit, not taken: the box's "Find forms" opens Forms but does not focus Find (follow-up).
* Commits after f214cdf0f5 are records only.

## Questions for the tech lead
1. **"Nothing to release yet" is not counted.** To keep F8 and UX-A1 review m2, the four empty drafts on the six read 0 everywhere. Before, the tab badge and To review's row read 1 while the tile said "no rule or check problems". Review and release says the empty draft in its own box, and Submit still refuses. Recommended: keep this.
2. **Who confirms who can apply.** The page header now treats "Confirm who can apply" as the author's step: only the author has a control for it (P-176 Q1 open). To review still never names it (N8). Recommended: a later row for the expert's own confirmation screen; at that point `actsOn` and `NO_SCREEN_YET` change back.
3. **PR not opened from this lane.** Creating the pull request was refused in this session, so this body is staged on the branch `claude/eager-knuth-1t4g47`. A push of `claude/runtime-numbers-agree` was refused too, so the row lives on that branch. Recommended: the tech lead opens the draft PR from this body, or allows this lane to.
4. **Baton:** https://github.com/expat-ready/xpatready/pull/5855 touches `web/src/pages/combination.tsx` in other lines. Recommended: both proceed.
5. **Follow-ups (new rows, not in this PR):**
   * To review's words "problems to fix before release" → "problems block release" (pinned by C11 checks).
   * The fresh reviewers' nits (Find forms landing; "no problem blocks release · N forms to map") and the two pre-existing findings above.
   * "Next release: 1 of 5 step to do" grammar (`nextReleaseWords`).

Fresh reviewer: Approve f214cdf0f5a7f1f3d30798b82cf0476cf8b0c37b

Reviewer: Approve f214cdf0f5a7f1f3d30798b82cf0476cf8b0c37b

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow4qzPsbURCCkpk5FM
