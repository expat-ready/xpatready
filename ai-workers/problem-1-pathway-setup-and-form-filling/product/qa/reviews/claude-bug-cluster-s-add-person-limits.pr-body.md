Title: screens: CL-S bug cluster S (Add-person limits and filing rows) — duplicate check: 3 of 4 rows already fixed on main; question for the tech lead

## What this PR is
Brief CL-S (Lead 19, 18 Dec), `/next screens CL-S`. No app code: the duplicate check (P-526) found the cluster's root cause already fixed on main, so this PR carries only the finding and a "Question for the tech lead", and stops (the `/next` rule: found → ask and stop).

Duplicate check: searched `qa/BUGS.md`, the 46 open PRs (titles, bodies, changed files), origin branches, and main's code for QA-433, QA-284, QA-313, QA-248, `filing-changes.tsx`, `runtime/cases.tsx`; found MINOR-BATCH-B (on main) and #7484 / #7732 (open).

* **QA-433** and **QA-284** (Add spouse / Add sponsor offered when full): fixed on main by MINOR-BATCH-B, commit e75520fc6b (16 Dec 12:22 UTC): `web/src/runtime/minor-batch-b.ts` `addRoleOffer` reads `can_add[].max` and `.has`; `filing-changes.tsx` line 74 disables a full role's Add with "The release allows at most 1 … on a case; this case has 1." beside it. One function covers spouse and sponsor alike.
* **QA-313** (add-back reason not on the person's row): fixed on main by MINOR-BATCH-B, commit 8b64e5245d: `rowChange` / `rowChangeWords` show "Added back <day> by <who>: “<reason>”" on the row.
* qa's close sweep of 16 Dec read main 4cb1d34531, which is before those commits: the rows are still marked Open in `qa/BUGS.md`. #7484 also lists QA-284 and QA-433 as "already fixed on main (qa can close them on retest)".
* **QA-248** (Add spouse / Add child ask only a name): `runtime/cases.tsx`; the brief holds it until UI-9 (#7732, open) merges; #7484 also notes it needs a founder decision (ask a date of birth, or say "biometrics waits for the date of birth").

Evidence on main 7a08605caa: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_b.ts` → 42/42 passed, exit 0 (QA-433 FIX, fail side and WIRED lines; QA-313 FIX, fail sides, main and WIRED lines).

## Question for the tech lead
Recommendation: close this PR unmerged (or keep it only as the record); send QA-433, QA-284 and QA-313 to the qa retest lane as "fixed on main by MINOR-BATCH-B" (no new check: one that "fails on main" cannot exist for them); hold QA-248 as its own row once #7732 merges and the founder picks DOB field or the biometrics line.

## Done when; stop after 3 tries
* The tech lead answers the question on this PR. No code change is made before that.

Mutation: none (no code).
Explainer: none (no screen change).
Docs read: none (no new library API).
