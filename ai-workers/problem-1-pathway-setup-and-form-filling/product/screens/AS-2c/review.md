# AS-2c review, round 1: "Share with client", the client copy of one assessment (PR #5102)

Reviewed: head `169ec64e8d482000c6087a8395d65742c694268d`. Only this row's diff is in scope: `git show 36ea0ddcbd` and `git show 169ec64e8d`. FO-15b (#4932, `3298bd3a22`) is out of scope.
This is a **risky PR** (a schema change and a migration, REVIEW.md §5), so each Important finding must be fixed, or resolved with a one-line reason, before Approve.
Verdict in the screen skill's words: **Ship after fixes**. Journey score from the reviewer: **8/10**, a pass (`journey-test-reviewer-2026-12-05.md`).

**2 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `check_as2c_client_copy.ts`: **25 passed, 0 failed**, exit 0 (local Postgres :54329).
* j_107 on my own isolated copy (`as2crev`, port :4436, never :4400), built from this head: **23/23**, W5 PASS, in 33 s.
* PDF structure: I parsed all 10 W5 copies with a script. Every xref offset lands on its `N 0 obj`, every `/Length` lands on `endstream`, and `startxref` points at `xref`. The converter's offsets and escaping are correct: it escapes after replacing non-ASCII, so the output is ASCII, string length equals byte length, and `\ ( )` are escaped.
* Break-it pass on :4436. Two shares at once both returned 201 and made two copies, each with its own audit line. `{"note":"x"}` got 422. An empty body got 201. `graph.mjs --check` passed (G1, G2, G4 and G5 are 0).

## What held
* **Firm and person scope.** `Assessments.person` gives a 404 for another firm, another person, or a lead the staff member cannot see. The run is read with `firmScope` and `personId in chain` (share.ts:69-71). DW8 covers firm B, another person's run, and a malformed id.
* **Engage first, then review first, then render.** The order is right, nothing is stored on a refusal, and both rules have a pass and a fail. The builder's mutation of the review rule turns DW2 and DW3 red.
* **Nothing reaches the PDF that should not.** The copy is built only from `result` and the release's words: rule labels, question meanings, the disclaimer and the release name. The override's reason is never read into it (DW4, DW7). The audit line holds ids, the sha256, the program name and the outcome label, with no note, no reason and no fact.
* **Nothing is sent.** There is no message port in the service. W5 checks that the outbox did not change, and DW6 checks that there are no message rows.
* **The migration** matches FO-15a's `20261204060000`: the same wall statements, insert-only through `fo_assessment_kept()` (FO-15b's version falls through to RAISE for this table), the stamp is owned by `xr_wall_reader` with `search_path` pinned, and a firm-first foreign key. It is additive. The rollback order is correct.
* **File first, then row** (share.ts:121-134), as FO-13i does. A failed insert leaves an orphan file that no record names; this is stated in the code.

## Findings

**1. Important: a client with no prospect is refused, and told to "Engage the lead first".** Bug class: requirement branch missing.
* Where: `api/src/front-office/assessment/share.ts:76-80`.
* The problem: the row says "Allowed only on a prospect (after Engage) or a client". The code checks only for a prospect that is not lost.
* Who it hits: a client created on the case side has an `fo_person` and no prospect (`api/src/clients.ts:49-54`, `newClient` → `partyFor` → `ensureForClient`). That client gets 409 ENGAGE_FIRST, with words that call them a lead. The PR body itself claims "only on a prospect or a client".
* Fix:
  * Also allow the share when a `case_client` of the firm has `fo_person_id in chain`.
  * Add a DW1 pass case in the check: a case-side client with no prospect gets 201.

**2. Important: a "Not eligible" copy can hide the rule it failed.** Bug class: truncation hides the cause.
* Where: `share.ts:94` keeps the first 10 rule lines in release order (`s.rules.slice(0, KEY_FACTORS_MAX)`).
* When it happens: a run whose failed or unanswered rule comes after the 10th line prints "Outcome: Not eligible" and "And N more rules, listed in your file at the firm", but never names the reason. The row asks for "the breakdown's top lines" and AG-3-38 asks for a plain-language result.
* Today: no stream reaches this (BC reads 9 rules and fails on the 9th). It becomes reachable with any release, or principal-plus-spouse run, that reads more than 10 rules.
* Fix:
  * Sort `not_met`, then `not_answered`, then `met`, keeping release order within each group, before the slice.
  * Add a check case: a run with 11 or more rules whose failed rule is last still prints it.

**3. Nit: the text PDF prints "?" for every non-ASCII character.** Bug class: lossy encoding.
* Where: `client-copy-template.ts:79` (`esc`) and the font object at line 82, which has no `/Encoding`.
* What it does: names and words with accents or dashes are printed wrongly.
* Seen on the demo copies today: "Eligibility and requirements ? Job offer" and "Language requirements ? Table", where the source has "·" or "–". A client named "José" would be printed "Jos?".
* Also: URLs are cut across lines mid-word.
* Fix:
  * Add `/Encoding /WinAnsiEncoding` to the font.
  * Write Latin-1 and the WinAnsi characters (– — · ' ' " " …) as octal escapes.
* This ties to Question 2 in the PR body.

**4. Nit: a "still needed" line can print an engine key.** Bug class: internal identifier leak.
* Where: `share.ts:109` prints the FACT_MISSING `words` as they are.
* Why: the door falls back to the fact key when a field has no meaning (`configurator/eligibility.door.ts:89`, `fieldOf(s, m.key)?.meaning || m.key`). That breaks "never an engine key".
* Fix: when `words === ref`, print "An answer the firm still needs".

**5. Pre-existing: `module-cards.py pr` fails on `api/src/MODULE.cases.md` (41 lines).** The file is on main and untouched here (the PR body says so).

## Questions (P-582: work left out, or a gap to settle)
* **Override after review.** An override made after the last review is shared as "your consultant's assessment, Reviewed by X on <the earlier date>". AG-3-38 says "post-override/post-review". Should review-first require a review newer than the newest override? This is the tech lead's call. I am not raising it as a finding.
* **Two clicks make two copies.** Each copy is separately audited, and nothing is sent. Should AS-2cs, the Share dialog, block a second click, or should the route take a request id?
* **Erasure.** A copy made while the person's erasure is running is left out of the eraser's "kept" count, because the share reads the run and then writes later. This is a narrow window, and it belongs with Question 1 (the follow-up row for clearing copies).
* The PR body's Questions 1-3 (erasing copies, the text PDF, the breaker) stand. My recommendation on Question 3: run the breaker on AS-2cs.

## Quality dimensions (no screen in this row: AS-2cs is the screen)
* D1 requirement fit: Partly (finding 1).
* D2 data integrity: Met. The table is insert-only, has a shape check and a firm-first key.
* D3 reuse: Met. It uses DocxRender, withPdf, LocalFiles and registerSetting.
* D4 rule integrity: Partly (finding 2).
* D5 stability: Met. A PDF failure falls back to the Word file. A double click makes two copies (Questions).
* D6 governance: Met. The audit line and the footer carry the release and fingerprint.
* D7 AI trust: N/A. There is no AI.
* D8-D14: N/A. There is no screen.
* D15 speed: Met. The 10 shares inside j_107 took well under 1 s each.
* D16 testability: Met. Each Done-when line has a pass and a fail, and the mutation goes red.
* D17 and D20: simulated only.
* D18 provenance: Met, except for the "?" (finding 3).
* D19 closure: Partly. The capability is reachable only by API until AS-2cs.

BIC-01 to BIC-20 (the experience checks in `EXPERIENCE.md` §6): all N/A. This row has no case-side screen, so no screenshot applies.

## What I could not check
* The Gotenberg path: `DOCUMENT_PDF=gotenberg`, which is not available here.
* A real person or a screen reader on the copy.
* The founder's walk of the copy (D17, D20).
* A case-side client end to end. Finding 1 rests on reading the code path, not on a run.

Reviewer: Changes 169ec64e8d482000c6087a8395d65742c694268d
