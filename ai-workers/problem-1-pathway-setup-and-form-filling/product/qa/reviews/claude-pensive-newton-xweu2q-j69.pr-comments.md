# claude/pensive-newton-xweu2q-j69 — PR comments (NIGHTLY-RED-1211, j_69)

## Cause (P-502, evidence)
- Nightly 49088756853 (schedule, 13 Dec, main 1624c66b80): every suites job green; walks batch 3 red on j_69 W7, a timeout waiting for `[data-documents-panel]` at 400 px.
- The browser trace showed every case-page API call returning 401, and the page said "This case could not be opened. Your sign-in is no longer valid".
- How it happens: W2 signs in through the dialog, then W4's `repTok2 = await tokenOf(REP)` signs the same person in again. One session per person (PF-4) ends the browser's session. Since IJ-3 (#6564, merged 13 Dec 07:57 UTC), an ended session is refused with 401 SESSION_ENDED and no longer falls back to the simulated person. The walk is out of date; this is not an app bug.
- Reproduced on main 1968c10c1b: 16 PASS, then the W7 crash.

## Fix
- Before W7's size loop, the walk lets go of the ended session the same way signing out does (cookies cleared, `xr-staff-session` and `xr-staff-signed-in` removed). The page then opens as the simulated representative, as W1 did on this local copy.

## Evidence
- Walk j_69 on the fix: 21/21 PASS. W7 passes at 400, 1024 and 1440 px with no page errors.
- run-suites --changed origin/main..HEAD --modules on 1673297abe: every chosen suite PASS (check_screen01_api.ts is quarantined, P-205); retries 0.

## Review (P-303)
- Fresh reviewer: Reviewer: Approve 18e2ae45bdb13741624d8b0caf8a97d265de3cf8 (Nit: the comment should name W4/W5. Taken in 1673297a).
- Diff-only re-review: Reviewer: Approve 1673297abe7eaeb873c5d063049ba741d5f85f4e.

## For the Lead / qa (not blocking)
- Product question: after SESSION_ENDED, the case page offers no way to sign in again. It only says the sign-in is no longer valid. Is a sign-in link wanted there?
