# Review: UI-10, the tab row opens records only (R1.80), fresh reviewer round 4 on 11c2dbca

Fresh reviewer, 18 Dec. Branch `claude/ui-shell-c-ui10-tab-row`, head 11c2dbca9890068987cb405e9768ec58f9e26361 (draft PR #7779).
I had no earlier round on this PR. I read the whole change (`git diff origin/main...HEAD`), with most attention on `git diff e14184d..11c2dbca`, the round 3 fix.
Governing documents: the brief `lead17-speed-brief-UI-10.md`, concept §11.4, §11.5 F11 and §13 item 6, the mockups, STANDARDS and EXPERIENCE.
This is not a risky PR: it touches no money, permissions, schema, CI or merge rules. It is past the two-round limit, so REVIEW.md §6 applies: the builder posts the `Fresh reviewer:` line below.

**0 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship** (Approve).
Journey score: **10/10**, written in `journey-test-reviewer-2026-12-18-ui10-r4.md`.

## What was run
Isolated copy rv13 on :4823, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0. It was stopped afterwards, with its database removed.
* `tests/check_tab_row.ts 4823 xr_studio_rv13`: **63/63**, including the new R6b sign-out line.
* My own Playwright walk, from scratch scripts that I deleted afterwards:
  * **W2, sign-out with Undo showing (r3 I1).** The Owner opens 13 leads, and the Undo message shows. The Owner signs out, and the front door shows `/` with no notice and no earlier title. `user-T` signs in on the same tab through the stand-in form and opens a lead. There is no notice and no earlier title. The row is `['Lead · … Sample']`, and the stored list under the new owner's key holds only Home and that lead. **Fixed.**
  * **W2b, the new person's own Undo.** `user-T` then opens 12 more leads and gets their own message, naming their own lead, and Undo works. The fix did not break Undo for the next person.
  * **W3, dismiss at 1024 with the keyboard (r3 N1).** The button's name is "Dismiss message". Enter removes the message, and focus lands on the shown tab (`BUTTON` with `data-ws-path` = the active lead). **Fixed.**
  * **Row labels at 1024 and 1440** once pages have loaded: every tab reads "Lead · <name>", with an ellipsis where it overflows.
* Out-of-bounds files (`frame.tsx`, `runtime/cases.tsx`, `case-index.tsx`, `modules/platform/*`, `controls.tsx`): **untouched**. `git diff --name-only origin/main...HEAD` lists none of them.
* Not re-run by me: pf31, ir12, adopt03, adopt13, basics_nav ×3, qa1078, qa860, x1, pf6a and signin_landing. A builder `run-suites.sh` was running on other ports during this review. The SIGNIN-LANDING shots it rewrote are left uncommitted in the clone; they are not mine. The numbers for those suites come from the PR body.
* `graph.mjs` was not run, because it always rewrites the tracked `qa/graph.json`, and my brief is to write only this file and the journey report.

## Round 3 findings, checked in the code and by running them
* **r3 I1, the Undo message outlived a sign-out.** Fixed at the root cause, in two layers:
  * The notice is cleared wherever the tabs are reset: in `startAlone` (`workspace.tsx:396`), in the in-place join branch (`:414`), and in the change-of-person branch (`:422`). Sign out on purpose reaches `startAlone` both through `onForget` (`:433`) and through the NOBODY→local change (`:405`).
  * Undo is live only while its new tab is open, both when the message is drawn (`:637`) and in `undo()` (`:284`). This also covers `leave()`'s `other` branch (`:313-324`), which removes a tab without going through `closeMany`.
  * Hidden stale notices cannot come back. A notice that is hidden but still held in state shows again only if a tab with the same id comes back. `pop()` (`:342`) and `add()` (`:222`) always make a new id (`newId()`), so it never does.
  * A session that ends by itself (`:416`) keeps the notice, but only until the next sign-in. If the same person signs in, `owner === was` and the screen is theirs. If anyone else signs in, the notice is cleared at `:422`.
* **The test proves it.** The R6b line (`check_tab_row.ts:283-304`) signs out through the user menu, signs in as `user-T` through the stand-in form, and asserts that there is no Undo, no earlier title in the body and one tab in the row.
  * Either layer alone makes the line pass. Removing both brings back the round 3 failure (W2 in review r3), so the line still fails if the rule is removed.
  * I did not re-run the PR body's "62/63 on e14184d" myself, because I may not edit app files.
* **r3 N1, focus after dismiss.** Fixed (`:639`): focus goes to the shown tab, or else to the row's first tab, and the name is now "Dismiss message". W3 confirms it.

## New bugs from the fix
None found.
* `undo()` keeps a now-redundant `opened &&` (`:285`). It is harmless.
* The test's `ui10-own-sign-in` sessionStorage flag (`check_tab_row.ts:113`) only stops the test's own token from being seeded again; it is not an app hook.
* `TOKEN = await ownerToken()` (`:304`) renews the Owner's token for the later checks, and every one of them passed.

## Findings
**N1 (Nit; bug class: stale label captured; reachable only at machine speed).**
* Where: `workspace.tsx:226` and `:342`. The Undo message copies `out.title` at the moment the tab closes.
* What goes wrong: a lead tab that is closed to make room before its page has named it keeps the frame's place line with the new "Lead · " prefix (`recordTitle`, `workspace-tabs.ts:105`).
* Walked: 13 leads opened back to back from Home with no pause, under 1 s each. The message read `At most 12 tabs: “Lead · Work” was closed.` This happened 3 times out of 3. With a page shown for 150 ms or more, the labels were right (3 runs).
* Failure: the message names "Work" (the menu group) and not the record. A person at human speed is unlikely to reach this.
* Fix (optional): leave out the title in the message when the tab's page never named it (for example "A lead tab was closed"), or keep the record's own name once it is known.

**N2 (Nit; bug class: stale record text).**
* Where: the PR body (`qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md`), the Hand-over section.
* What goes wrong:
  * "The fresh round-3 reviewer's verdict on the final head is posted as a PR comment" and "Fresh `Reviewer: Approve <head>`: round 3": round 3 was Changes on e14184d, and this is round 4 on 11c2dbca.
  * The round 3 section's claim "62/63 on e14184d" is stated, but no run is named for it.
* Fix: name this round, its verdict and head, and the run that gave 62/63.

## PR body against the code
* The rules, the files and the round tables match the code and what I ran (63/63).
* The new line 12 text matches the fix: the message is "cleared on a sign-out and on every change of person", and Undo is "live only while the tab that made room is still open".
* The Hand-over is stale (N2).

## Concept fit (§11.4) and scores
* Every rule of §11.4 is **met**, as rounds 2 and 3 found. The Undo message's life is now **met** too: it ends when it is dismissed, replaced, when its new tab closes, or when the person changes.
* D-scores:
  * Concept fit: Met.
  * Words: Met. "Dismiss message" names the button's object.
  * Look: Met against `tabs-1440` (1024 and 1440 walked).
  * Accessibility: Met. Focus is kept on dismiss; the 24 px ×. A real screen reader was not tried.
  * Code correctness: Met.
  * Tests: Met.
  * D17 and D20: simulated only.
* BIC checks: there are no case-side screens in scope beyond the row; unchanged from round 3.

## Questions for the tech lead (left out, P-582)
These are unchanged from rounds 2 and 3:
* breaker S4 / round 1 P1: a Ctrl-click on a case from a staff page;
* m1, m2 and m4 for a later row.

Could not check: a real screen reader, 200 % zoom by hand, and an intended user's unaided walk.

Fresh reviewer: Approve 11c2dbca9890068987cb405e9768ec58f9e26361

Reviewer: Approve 11c2dbca9890068987cb405e9768ec58f9e26361
