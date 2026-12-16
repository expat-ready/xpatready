# Review: BULK-MINOR-E (bulk Minor lane E, screen wording), PR #7457, round 1

Reviewed head: `0166aaa4d77e44aef982c5b2fa64a7deed23a9af` (branch `claude/nifty-mccarthy-hfx2j8`), diff `origin/main...0166aaa4d7`.
Reviewer did not build it. Root `REVIEW.md` applied (it wins on severity, rounds and stopping); screen-review skill as it fits a
bulk wording PR (no single concept: each `qa/BUGS.md` row is the "concept"). Not a risky PR (no money, permissions, schema, CI).

**2 Important, 3 Nit, 1 Pre-existing**

## Verdict
Ship after fixes (REVIEW.md: **Changes**). Seven of the nine rows are true and actionable; QA-436's new "Review done" notice
says a thing that is not true in two reachable states, and QA-1130's new link has a wrong accessible name.

## Rows checked (BUGS.md line → fix → test would fail on main?)
| Row | Fix makes the screen true and actionable? | Test fails on main? |
|---|---|---|
| QA-800 Timeline "Other change" | Yes: `timeline.ts:37` `lineType` sends `<entity>:<action>`; "Case opened", "Client record made", "Case officer assigned" | Yes (WIRED, FIX lines) |
| QA-847 "Uploaded ✓" twice | Yes: status line empty once the file line (polite live region) says it; cp1 suite updated (`state: "attached"`) | Yes (cp1 U1/U2/U3 asserted the old words) |
| QA-353 "upload it" for an uploaded file | Yes: names the documents on file, "Type the answers." | Yes |
| QA-436 no next step; order | Order: yes. Next step: **only partly** (Important 1) | Yes, but no case for withdrawn or older rounds |
| QA-378 file withdrawal worded as a fact change | Yes: stamp line, tooltip by `why`, button "Re-approve 1 form with the file now filed"; online aside only on Online | Yes (also qa's `check_qa378…` 2/2 per PR) |
| QA-435 "(M3)", "(CIC on the form)" | Yes; official question text kept | Yes |
| QA-1212 principal of unknown age named | Yes: Lead's words (#7119) on the line, rule line and `providers_words`; dialog keeps its rule | Yes (engine + words); c614 updated to the new words |
| QA-1130 /trust logo not a link | Link added; **accessible name wrong** (Important 2) | Yes |
| QA-368 Resend ends the adult's link silently | Yes: words before the press, confirm "Send Sample Partner a new link?", Keep the link sends nothing; `Dialog` returns focus itself (`controls.tsx` useOpener) | Yes (c616 new step) |

## Findings
1. **Important** · `web/src/runtime/minor-batch-e.ts:39-40` (used at `representative-review.tsx:141`) · bug class: **wrong
   condition / stale state shown as done** · fix PR: fixes the symptom on the latest clean round only.
   `roundDoneWords` reads only the stored row `status`. The API keeps `status: "approved"` after an approval is withdrawn
   (`api/src/review-rounds.ts` compose: `reapprovable: row.status === "approved" && latest && withdrawn.length > 0`) and on an
   older round (`latest: false`, superseded by a newer round). So the page says "Review done · The filing is approved. Next:
   Ready to file" with "Open Ready to file" next to "Approval withdrawn …" and the "Re-approve 1 changed form" button, and on any
   older round picked in the Round select. Probe at this head:
   `roundDoneWords([{status:"approved", withdrawn:["IMM 5257"], reapprovable:true, latest:true}])` and `…latest:false…` both
   return "The filing is approved. Next: Ready to file…". This is the kind of misleading words the PR exists to remove (EXPERIENCE
   plain, true words; §2.5 next step).
   **Fix:** done only when every filing is `status === "approved" && latest && !withdrawn.length` (type the parameter as
   `ReviewRoundFiling`), and add FIX/fail-side lines in `check_bulk_minor_e.ts` for a withdrawn row and a non-latest row
   (both null). Optional: a c83 step on round 2 before the re-approve asserting no `[data-round-done]`.
2. **Important** · `web/src/modules/platform/trust/public-trust-page.tsx:18` with `web/src/components/frame.tsx:138` · bug class:
   **accessible name mismatch (WCAG 2.5.3 Label in Name, A; 2.4.4 link purpose)**. The new logo link's name is
   `${title} home` = "Trust home", while its visible label is the "ExpatReady" wordmark (img alt) and it goes to the front door
   `/`. A screen-reader or voice user hears a link to "Trust home" (this page) and cannot say "ExpatReady" to follow it. The
   PR body names it under Questions and defers to #7355, but #7355's diff does not change this label.
   **Fix (either):** a one-line change in `frame.tsx:138` so an outside frame whose home is `/` is named "ExpatReady home"
   (as `not-found-page.tsx:36` already reads), coordinated with #7355 by touch-overlap; or take QA-1130 out of this PR until
   that frame line can change. A check line: the link's name contains "ExpatReady".
3. **Nit** · `web/src/runtime/representative-review.tsx:141` · "target mismatch": "Open Ready to file" goes to `#forms` (top
   of the forms list); the case's own Ready to file links use `#readiness-h` (`case-overview-rules.ts:83`,
   `sign-steps.tsx:190`). Any hash opens the lazy sections (`case-lazy.tsx` `useOpenSections`), so `#readiness-h` should land on
   the heading the button names. Fix: target `#readiness-h` and the c83 `waitForURL` hash.
4. **Nit** · `web/src/runtime/minor-batch-e.ts:23` · "generic fallback words": the fallback words other bare-verb lines by
   entity, e.g. a finding added by hand (`api/src/findings.ts:172`, `added`/`case`) reads "Case: added", and a stage's key
   details (`case-stages.ts:352`) "Case: changed". Better than "Other change", but "Case: added" reads as a new case. Fix: add
   these two to `ENTITY_LINES` ("Finding added", "Stage details changed") or keep the kind word for `case:added`.
5. **Nit** · `web/src/runtime/link-page.tsx:230-232` · "stale comment": the CP1-UPLOAD-STATE comment still says the status line
   then says "Upload complete" ("Not kept" once removed); since QA-847 it is empty. Fix: reword the comment.
6. **Pre-existing** · `web/src/components/frame.tsx:138` · same class as 2 on main: the logo link's name is `${title} home`
   whatever the visible wordmark ("Sales home" on `sales-frame.tsx:81`, "<firm> home" on `platform/frame.tsx:198`). Log a row;
   not for this PR.

## Questions (left-out work, for the Lead)
* `LINK_FILE_WORDS.uploaded` and `.notKept` in `contracts/person-link.ts` are now unused (PR names it for the contract owner);
  CP1-UPLOAD-STATE's own records still describe "Upload complete" on the status line. Agree with the PR's recommendation.
* The "main" lines in `check_bulk_minor_e.ts` for QA-353, QA-1212 and QA-368 test literals, not main's code; the real
  fail-on-main proof is the PR's mutation run (26/37 with main's files), which I accept but did not re-run.

## Checks I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_bulk_minor_e.ts` at this head: 37/37, exit 0.
* Probe of `roundDoneWords` with a withdrawn row and a non-latest row (above): both wrongly non-null.
* Read every touched file in the diff; c83 and c616 screenshots from the builder's walk (11-reapproved: notice right on the
  re-approved round 3; 10b: Resend question at 390 px).

## Scorecard (BIC, EXPERIENCE §6) and D1–D20
Not scored per check: a bulk wording PR has no single case-side screen or concept; the journey score (reviewer role) is in
`journey-test-reviewer-2026-12-16.md` here: **7.5 / 10, not a pass** (next step obvious ½, correct state ½, accessibility ½).
D17 and D20 simulated only. Graph (P-86): no new page or route; not re-run.

## Could not check
No live walk of my own on an isolated copy (ports 4440-4449): findings 1 and 2 are from code and a pure probe, not a screen;
the builder's suites and screenshots stand in. No real screen reader. Mutation run not repeated.

**Verdict: Block** (REVIEW.md §4: Changes, open Important 1 and 2 with clear fixes; not Approve).

Reviewer: Changes 0166aaa4d77e44aef982c5b2fa64a7deed23a9af
