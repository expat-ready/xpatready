# PR comments for branch claude/zealous-hamilton-dbttzq (IR-12 build, screens lane L-IR12) — the Lead posts these

Question for the tech lead (IR-12 build, 7 Dec): the concept's Definition of ready is not met on main b996ab69, so the build stops at new files until you answer.
* Not merged yet: IR-3 #5593 (`frame.tsx`), IR-2a #5613, IR-13 #5628 (`PublicFooter`, which the landing imports), IR-8 #5631 (`workspace.tsx`'s `PUBLIC` line). IR-1 (`App.tsx` pill, footer and the local switch BR-8 reads) has no PR I could find. Merged: #5530, #5572, #5590.
* Concept §7 questions 1-3 have no recorded answer (none on #5636).
* Recommendation: answer Q1-Q3 as the concept recommends (Content's home only moves to `/content`; a Local-only `/_throw`; a fresh browser at `/` sees the landing). Keep IR-12's wiring (`App.tsx`, `workspace.tsx`, `frame.tsx`, `where.ts`, `modules.tsx`) waiting until IR-3, IR-13 and IR-8 merge. IR-1 has no PR: either name it to go first, or let IR-12 ship without BR-8's demo link and add the link when IR-1 lands (my pick: ship without it, one constant to add later).
* Done on the branch meanwhile (new files only, no baton): `front-door/claims.ts` with `tests/check_ir12_claims.ts` (9/9, exit 0). Next: the not-found and error page components and the landing page, also new files only.
