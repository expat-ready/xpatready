**screens: R1.66 QA-893 (virus scan; nothing served while scanning).** The document preview now recognises the virus-scan gate's "still being checked" answer, so a file being checked no longer shows as damaged. Brief from Lead 43, typed in by Founder desk 2, 7 Dec; Opus 5.5 medium (P-930).

## Explainer
What changed: while a just-uploaded file is still being virus-checked, opening its preview now says "Checking for viruses…": "This file is still being checked. Try again in a minute.", with Try again. Before, it said "The file could not be opened. It may be damaged… Ask for it again", which sent staff to ask the client again for a good file.
Why: QA-893 (Bug · Major, qa, found by j_66 W1; qa's re-walk report on #5515). The scan gate answers 409 with problem type `…/problems/file-still-checking` and title "Still being checked" (`api/src/platform/files/scan/gate.ts:38`, `words.ts:3`). `document-preview.tsx:44` showed the checking words only when the error message was exactly "Checking for viruses…", which the gate never sends. So every other 409 fell through to "could not open".
What could break: nothing else reads this. Any other 409 still says "could not open" (a file changed on disk, review M1 of CS-D5; that check still passes). The 410 branch is unchanged.

## What and why
Only the row's files: `web/src/runtime/document-preview.tsx` (the match) and `tests/check_csd5_preview_browser.ts` (it injected a made-up 409 body, `{message: "Checking for viruses…"}`, which is why the bug passed there; it now injects the gate's own Problem Details for 409 and 410). `web/src/lib/api.ts` is left alone, because open #5518 changes it.

## Plan
1. Match the gate's 409 by its problem type, with its title as a fallback, never by the detail's words. Keep the type URI in one named constant that points to `gate.ts`.
2. Make the CS-D5 browser check inject the real gate bodies.
3. Show j_66 failing without the fix, then passing twice with it, each run on a fresh isolated copy.

## Done when; stop after 3 tries on any failing step
Done when: j_66 16/16 twice on a fresh isolated copy, plus a fail test; the reviewer's Approve line is on the head; the hand-over comment is posted.
* **Fail test:** j_66 W1, "while it is being checked (SCANNING) the line reads "Checking for viruses…" and the preview says so, with Try again". With main's `document-preview.tsx` and everything else the same, it gives 15/16 (exit 1): W1 FAIL `pv1.said = "The file could not be opened…"`.
* **Pass:** j_66 16/16, exit 0, on two fresh isolated copies (j66main :4436 and j66b :4438).

Mutation: document-preview.tsx stillChecking() back to `message === "Checking for viruses…"` -> j_66 W1 fails (15/16, exit 1)

## Checks
* j_66 (`studio/tests/journeys/j_66.ts`), on fresh isolated copies with live AI off: 16/16 (exit 0) twice with the fix; 15/16 (exit 1) without it (the fail test above).
* `check_csd5_preview_browser.ts` on a fresh isolated copy (csd5_browser :4493): 54/54 (exit 0), including BR-1 fail 409 → "Checking for viruses…" from the gate's real body, and "a file changed on disk shows could not be opened, not Checking".
* `web` `tsc --noEmit`: exit 0 at b54911671.
* `run-suites.sh --changed origin/main..HEAD`: running at b54911671 (result to follow here).
* Walk by screens like a person: j_66 W1-W6 is that walk (the case officer, by screens, at 1440 px, plus 400 and 1024 px), above.

## Review findings, each answered once
* Round 1 (screen-reviewer, Opus) on d25795711: running.

## Questions
None. No completes line: this is not R1.66's last PR, because the live GuardDuty half waits on the staging deploy (qa/CAPABILITIES.md R1.66). Scope note: `api/src/case-documents-preview.ts:7-8` and its `SCAN_STATE = "NOT_SCANNED"` still say that case files have no scan state. The gate now runs on that route (j_66 W1 underneath: 409 "Still being checked"). I left it alone because the row does not name it. Recommendation: a small follow-up row for the runtime lane, so that the link answer carries the real scan state.

Duplicate check: searched BACKLOG*.md (QA-893 only in qa/BUGS.md), open PRs (search "QA-893": #5515 and #5479, both qa records; "document-preview": #5517 and #5518, neither touches document-preview.tsx or check_csd5_preview_browser.ts; #5518 touches lib/api.ts, so this PR avoids it), main's code at 38e696f27 (the one word match, document-preview.tsx:44), and qa/BUGS.md (QA-893 Open, screens); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
On the demo: at :4400, as the case officer, upload a PDF on a checklist line and click its name within the minute: the preview says "Checking for viruses…" with Try again. After the scan runs, Try again draws the PDF.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowqqvq7BdvhDmFGUnm
