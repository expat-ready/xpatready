Title: screens: R1.66 QA-893 — a file still being checked previews as "Checking for viruses…", not as damaged

**screens: R1.66 QA-893 (virus scan; nothing served while scanning).** The document preview now recognises the virus-scan gate's "still being checked" answer, so a file being checked no longer shows as damaged. Brief from Lead 43, typed in by Founder desk 2, 7 Dec; Opus 5.5 medium (P-930).

## Explainer
What changed: while a just-uploaded file is still being virus-checked, opening its preview now says "Checking for viruses…": "This file is still being checked. Try again in a minute.", with Try again. Before, it said "The file could not be opened. It may be damaged… Ask for it again", which sent staff to ask the client again for a good file.
Why: QA-893 (Bug · Major, qa, found by j_66 W1; qa's re-walk report on #5515). The scan gate answers 409 with problem type `…/problems/file-still-checking` and title "Still being checked" (`api/src/platform/files/scan/gate.ts:38`, `words.ts:3`). `document-preview.tsx:44` showed the checking words only when the error message was exactly "Checking for viruses…", which the gate never sends. So every other 409 fell through to "could not open".
What could break: nothing else reads this. Any other 409 still says "could not open" (a file changed on disk, review M1 of CS-D5; that check still passes). The 410 branch is unchanged.

## What and why
Only the row's files: `web/src/runtime/document-preview.tsx` (the match) and `tests/check_csd5_preview_browser.ts` (it injected a made-up 409 body, `{message: "Checking for viruses…"}`, which is why the bug passed there; it now injects the gate's own Problem Details for 409 and 410). `web/src/lib/api.ts` is left alone, because open #5518 changes it.

## Plan
1. Match the gate's 409 by its problem type only, never by display words (review round 1, Nit 1: the title fallback was dropped). Keep the type URI in one named constant that points to `gate.ts`.
2. Make the CS-D5 browser check inject the real gate bodies.
3. Show j_66 failing without the fix, then passing twice with it, each run on a fresh isolated copy.

## Done when; stop after 3 tries on any failing step
Done when: j_66 16/16 twice on a fresh isolated copy, plus a fail test; the reviewer's Approve line is on the head; the hand-over comment is posted.
* **Fail test:** j_66 W1, "while it is being checked (SCANNING) the line reads "Checking for viruses…" and the preview says so, with Try again". With main's `document-preview.tsx` and everything else the same, it gives 15/16 (exit 1): W1 FAIL `pv1.said = "The file could not be opened…"`.
* **Pass:** j_66 16/16, exit 0, twice on the final code head 34c38351e, each on a fresh isolated copy (j66fa and j66fb on :4436). Also 16/16 twice at d25795711 and 16/16 on the reviewer's own copy.

Mutation: document-preview.tsx stillChecking() back to `message === "Checking for viruses…"` -> j_66 W1 fails (15/16, exit 1)

## Checks
* j_66 (`studio/tests/journeys/j_66.ts`), on fresh isolated copies with live AI off: 16/16 (exit 0) twice at 34c38351e; 15/16 (exit 1) with main's `document-preview.tsx` (the fail test above).
* `check_csd5_preview_browser.ts` on a fresh isolated copy (csd5_browser :4493): 54/54 (exit 0) at d25795711 and at 34c38351e. One run at 34c38351e gave 53/54: its one FAIL was the setup step "the uploaded file passes the virus check (CLEAN) before it is opened" (`untilClean`, which waits on the scan job's sweep), a step this change does not touch; the re-run gave 54/54. Possibly flaky; noted for qa. The 54/54 runs include BR-1 fail 409 → "Checking for viruses…" from the gate's real body, and "a file changed on disk shows could not be opened, not Checking".
* `web` `tsc --noEmit`: exit 0 at b54911671 (the reviewer ran it again on a clean checkout of 34c38351e: pass). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed origin/main..HEAD`: it selects ALL (`document-preview.tsx` is loaded by the shell around every page, so every browser suite names it). Per /next §4, only this file's own suites were run here (j_66 and check_csd5_preview_browser, above); the PR's GitHub check runs the rest.
* Walk by screens like a person: j_66 W1-W6 is that walk (the case officer, by screens, at 1440 px, plus 400 and 1024 px), above.

## Review findings, each answered once
* Round 1 (screen-reviewer, Opus, fresh context) on d25795711: **Approve**, 0 Important, 2 Nit, 2 Pre-existing; journey score 9/10, pass. `product/screens/R1.66/review-QA-893.md`.
  * Nit 1 (the title fallback ties the check to display words): fixed in 34c38351e (type only).
  * Nit 2 (the CS-D5 check's header said the API never answers 409/410 here): fixed in 34c38351e.
  * Pre-existing 3 (`case-documents-preview.ts` still answers `scan: "NOT_SCANNED"`) and Pre-existing 4 (`s3-files.ts:262-263` sends the gate's 409/410 without `type`): outside this row; see Questions.
* Round 2 (the same reviewer, diff since d25795711) on 34c38351e: **Approve**, nothing new.
* Commits after 34c38351e change only records (the review file and this body), no code.

## Questions
Follow-up (accepted by Lead 43, 7 Dec): a runtime row so `api/src/platform/files/s3-files.ts:262-263` answers the scan gate's 409/410 with the gate's problem `type` (`…/problems/file-still-checking`, `…/problems/file-removed-unsafe`), as `gate.ts` does; this preview then knows the S3 path's answers too. Not in this PR.
Still open for the tech lead: review Pre-existing 3 (`case-documents-preview.ts` answers `scan: "NOT_SCANNED"` though the gate now runs on that route). Recommendation: the same runtime row.
No completes line: this is not R1.66's last PR, because the live GuardDuty half waits on the staging deploy (qa/CAPABILITIES.md R1.66). Scope note: `api/src/case-documents-preview.ts:7-8` and its `SCAN_STATE = "NOT_SCANNED"` still say that case files have no scan state. The gate now runs on that route (j_66 W1 underneath: 409 "Still being checked"). I left it alone because the row does not name it. Recommendation: a small follow-up row for the runtime lane, so that the link answer carries the real scan state.

Duplicate check: searched BACKLOG*.md (QA-893 only in qa/BUGS.md), open PRs (search "QA-893": #5515 and #5479, both qa records; "document-preview": #5517 and #5518, neither touches document-preview.tsx or check_csd5_preview_browser.ts; #5518 touches lib/api.ts, so this PR avoids it), main's code at 38e696f27 (the one word match, document-preview.tsx:44), and qa/BUGS.md (QA-893 Open, screens); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
On the demo: at :4400, as the case officer, upload a PDF on a checklist line and click its name within the minute: the preview says "Checking for viruses…" with Try again. After the scan runs, Try again draws the PDF.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowqqvq7BdvhDmFGUnm
