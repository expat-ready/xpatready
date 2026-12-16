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

---

# Round 2 (diff only, REVIEW.md §6, P-277): head `897f5afaa6eaad5fb2925bce016d35fafcbb123a`

Read only `git diff 0166aaa4d7 897f5afaa6` (13 files; code: `minor-batch-e.ts`, `representative-review.tsx`, `privacy.tsx`,
`link-page.tsx`, `case-documents.ts`, `public-trust-page.tsx`, two tests, the MODULE row). Answers read in the PR body,
"Review round 1". Nothing outside the diff is raised.

**0 Important, 1 Nit, 0 Pre-existing**

## Round-1 findings, each checked
| # | Round 1 | Answer | Checked at 897f5afaa6 |
|---|---|---|---|
| 1 | Important: "Review done" on a withdrawn or older round | Fixed (1deac8a5af) | **Fixed, root cause.** `minor-batch-e.ts:41-44` now needs `status === "approved"`, `latest !== false` and no `withdrawn`; the API sends both on every `ReviewRoundFiling` (`contracts/runtime.ts:600`, `review-rounds.ts:293,300`). New fail-side line `check_bulk_minor_e.ts:68-70` is a behaviour test (withdrawn → null, older round → null, clean latest → words) and would fail on round-1 code. |
| 2 | Important: /trust logo link named "Trust home" | QA-1130 taken out (5cdaf31463) | **Resolved.** `public-trust-page.tsx:17` is main's line again (no `home`, so no link and no wrong name); QA-1130's two test lines and its MODULE-row mention removed. The row stays open for whoever holds `frame.tsx` after #7355 (PR body question to the tech lead). Accepted. |
| 3 | Nit: Open Ready to file → `#forms` | Fixed | Fixed: `representative-review.tsx:141` → `#readiness-h` (`readiness.tsx:94` heading); c83 walk 11r follows the new hash. |
| 4 | Nit: "Case: added" fallback | Fixed | Fixed: `minor-batch-e.ts:15-16` two `ENTITY_LINES` words, a FIX line in the check. |
| 5 | Nit: stale link-page comment | Fixed | Fixed: `link-page.tsx:231`. |
| 6 | Pre-existing: frame logo names | Logged as a question | Stays pre-existing; not this PR. |
| Break F2 | double click sends two links | Ref guard (a5c41d02e4) | Fixed for the confirm button: `privacy.tsx:118,164` holds the press in a ref until `onSettled`, which also clears it. The one-press Resend (no confirm) keeps main's race, as the PR says (pre-existing, break report). The check line is a source regex only (acceptable for a ref guard; no live double-click re-run by me). |
| Break F3 | "on file" names another person's document | Filtered on `about` (a5c41d02e4) | **Half fixed**, see Nit R2-1. |

## Findings (round 2)
R2-1. **Nit** · `api/src/case-documents.ts:356` with `tests/check_bulk_minor_e.ts:58-59` · bug class: **test claims more than the code
   does** · fix PR: fixes the second case of break F3 (a document read for another subject), not its first. The new filter
   `x.about === who.subjectId` drops documents whose reader reads them for the case's subject, but the example the comment
   and the test title name, an absent parent's passport copy on a child's line, has no reader (`readerOf`, line 98: `ABOUT_ANOTHER`
   gives no `mrz` reader, then `isIdentityName` → null), so `aboutOf` → `readFor(…, [], child, principal)` returns the holder
   (`case-documents.ts:112-114`: no facts asked → holder) and `about === child`: it is still named "on file" for the child.
   Graded Nit, not Important: the on-screen effect is wording (the copy *is* on the child's line, so "on file" is not false;
   rule 9 wording → Nit) and break F3 was Minor; but the comment and test title should not say it. **Fix (either):** reuse
   `byPerson`'s guard in the filter (`&& !ABOUT_ANOTHER.test(identityWords(`${name} ${x.d.documentType}`))`) with a behaviour
   line in the check, or reword the comment (line 354-355) and the test title to "a document read for another person".
   The tech lead may upgrade it under §3 ("a claim the tests do not prove"); I judged the user impact too small to block.

## Checks I ran (round 2)
* `npx tsx --tsconfig api/tsconfig.json tests/check_bulk_minor_e.ts` at 897f5afaa6: **39/39 passed**, exit 0.
* `tsc --noEmit` for web and api: no error in the touched files (`minor-batch-e.ts`, `privacy.tsx`, `representative-review.tsx`, `link-page.tsx`, `case-documents.ts`).
* Read `ReviewRoundFiling` (contracts), `review-rounds.ts` compose (`latest`, `withdrawn`), `readerOf`/`readFor`/`aboutOf`,
  `readiness.tsx` heading.
* Not run: an isolated live copy (4440-4449); the builder's c65 74/74, c616 48/48 + 52/52, c83 26/26 stand in. US$0.

## Journey score (reviewer role), round 2
Re-scored from the round-1 report on the diff: next step obvious ½ → 1 (I-1, `#readiness-h`), feedback and state ½ → 1
(I-1), accessibility and screen sizes ½ → 1 (journey 7 out of this PR with QA-1130), speed stays ½ (not measured).
**9.5 / 10, no 0: pass.** Details appended to `journey-test-reviewer-2026-12-16.md`.

**Verdict: Approve** (no open Important; Nit R2-1 is the builder's choice).

Reviewer: Approve 897f5afaa6eaad5fb2925bce016d35fafcbb123a
