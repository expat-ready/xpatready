Lane BASICS-AUDIT (qa audit, cloud; Lead 13's brief for the founder's A639: "check what other standards like show password, reset password … basic stuff … then merge and batch everything and fix it up"). Records only: no app code.

**Report:** `product/qa/audits/basics-2026-12-18.md` (checklist with the standard behind each basic, one screen × basic table, gaps ranked Must / Should / Could, fix batches by shared component with touch lists and Done-when). **Rows:** `product/qa/BUGS.md` QA-1420 to QA-1430, tag "basics". **Walkers:** `prototype/studio/tests/qa/basics_audit_1218/` (re-run to see any cited shot; screenshots are git-ignored).

**Run:** origin/main 5aea3d876a; isolated golden copy qa_basics :4471 (`isolated.sh` + `demo-golden.sh`, PASS), never :4400; 107 addresses at 1440 and 390 px (staff as the Sample Owner, console as ops.sample, public signed out) plus the client portal as Priya Raman (invited from her client page, activated from the demo inbox). US$0, live AI off, no DB edit.

**Verdict:** the client portal has every password basic (Show, forgot, reset, change, sign out of all devices); staff and console have none of forgot or change password; no list sorts; no skip link anywhere; 404/500, notifications, confirms and 390 px reflow hold everywhere.

**Gaps:** 13 (2 Must new, 1 Must matched, 1 Must running). Must: G1 show password (SHOW-PASSWORD lane, running), G2 staff forgot password (BACKLOG AG1-RECOVER, matched), G3 staff change password (QA-1420, Major), G4 portal signs out at 60 min with no warning, WCAG 2.2.1 (QA-1421, Major). Should/Could: QA-1422 unsaved changes lost on an in-app click, QA-1423 Cases/Team load errors without Try again, QA-1424 no column sort, QA-1425 no list CSV, QA-1426 Leads silently capped at 500, QA-1427 no skip link, QA-1428 no "Send a new code", QA-1429 no Copy on codes, QA-1430 no Undo after deleting a booking type.

**Duplicate check:** every gap was matched first against the 220 open BUGS rows, `qa/basics-sweep/` (NAV, ROLES, forms, signin-landing), UX-IA-PER-SCREEN #7546, the ui-proven reports and the running lanes (SHOW-PASSWORD, SIGNUP-NO-EMAIL #7667, UI-SHELL-POLISH, SOCIAL-SIGN-IN #7591, SETTINGS-NO-TAB #7572); matched ones are K cells with their row, not re-logged.

**Questions for the tech lead:** in the report §5 (BACKLOG row as a match for G2; G4 warn-and-extend or a >20 h portal session by decision; G11 Should or Must).
