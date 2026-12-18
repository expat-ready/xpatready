Title: screens: CL-S bug cluster S (Add-person limits and filing rows) — QA-248: Add person says "Biometrics waits for the date of birth"

## What this PR is
Brief CL-S (Lead 19, 18 Dec), `/next screens CL-S`, the cluster's one PR (P-1114).
The branch is `claude/bug-cluster-s-add-person-limits-2`: the push guard (P-611, G-4 (1)) refuses the brief's branch because its PR #7745 is closed. It follows Lead 19's answer on closed draft #7745 (16:1x IST):
1. QA-248 shows the words "Biometrics waits for the date of birth" where the step is blocked. No date-of-birth field is added; that is a follow-up row (below).
2. QA-433, QA-284 and QA-313 were already fixed on main and went to the qa retest lane on #7745.

Fixes QA-248

Already fixed on main, for the qa retest lane (no code here):
* Fixes QA-433: main e75520fc6b (MINOR-BATCH-B QA-433), `addRoleOffer` in `web/src/runtime/minor-batch-b.ts` used at `filing-changes.tsx:74`.
* Fixes QA-284: main e75520fc6b (the same `addRoleOffer`, on the sponsor role too).
* Fixes QA-313: main 8b64e5245d (MINOR-BATCH-B QA-313), `rowChange` and `rowChangeWords`.

Duplicate check: searched `qa/BUGS.md`, the 46 open PRs (titles, bodies, changed files), origin branches and main's code for QA-433, QA-284, QA-313, QA-248, `filing-changes.tsx` and `runtime/cases.tsx`. Found: MINOR-BATCH-B on main fixes QA-433, QA-284 and QA-313 (asked on #7745, answered by Lead 19). #7484 names QA-248 only as "needs a founder decision"; the Lead has now decided it. UI-9 (#7732) does not touch `runtime/cases.tsx`.

## Plan (QA-248)
* `web/src/runtime/cluster-s.ts` (new): `addPersonBiometricsLine(role, items)` gives "Biometrics waits for the date of birth. Only the name is asked here: their biometrics step cannot start until their date of birth is answered in their questions."
  * It gives null for a sponsor, because a co-filing sponsor gets no biometrics step (case-prepare's break M2).
  * It gives null on a case whose release gives no biometrics step. In GET …/prepare, the biometrics step is the only item of kind "step".
* `web/src/runtime/cases.tsx` `AddPersonDialog`: shows that line under Name. It reads the page's own prepare read, under the same cache key, so no new request is made.
* `tests/check_cluster_s_add_person_limits.ts` (new, browser, 1440 and 390 px, axe): one line per row.

## Follow-up row (for the tech lead to write)
* **Add person: biometrics line keyed on the release's age-limited rule** (review Nit 1 on 84ab1752f4). Today the line shows when the case's prepare read lists a biometrics step. It would be exact if GET …/prepare said whether the release's biometrics rule has age limits. It is true on today's data: the one biometrics fee line has an `exempt` block.
* **Add person: date of birth.** The Add spouse and Add child dialogs ask for a date of birth, so the biometrics step can be decided at once (QA-248's first expected option). This is a data change: the people route and its contract take a date of birth. It is outside this cluster under P-1114.

## Done when; stop after 3 tries
* `tests/check_cluster_s_add_person_limits.ts` passes twice on a fresh isolated copy at 1440 and 390 px with axe 0, and its QA-248 lines fail on main.
* CI is green on the head, and "Reviewer: Approve <full head sha>" is on the head.

Mutation: the QA-248 FIX line fails when the line is removed from the dialog (the check's main run).
Explainer: none (one line of words in an existing dialog).
Docs read: none (no new library API).
