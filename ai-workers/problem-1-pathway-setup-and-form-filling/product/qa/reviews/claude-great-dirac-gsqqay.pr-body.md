Title: records: RQ-01 shape — several applications in one case, split into seven parts with tests and batons (P-956, P-952)

**Records only, no code, no BACKLOG edit** (the Lead copies the rows). Live AI off, US$0. Adds `product/design/rq01-shape-2026-12-09.md`.

## What and why
RQ-01 (BACKLOG, Before launch since P-956) is L (45-60 h) and could not be given to a lane as one row. This note shapes it for the Lead:
* **Duplicate check** (BACKLOG, 45 open PRs incl. #5895 RQ-02 and #5893 PL-1, main's code @ 98f0da2a, qa/BUGS.md): none. #5895 is read by part F; #5893 holds `case-prepare.ts` and `cases.tsx`, so parts C and G wait on it.
* **Facts on main:** what blocks a second application (one-CURRENT index, the deferred stage trigger, the case+combination unique index, `stage-scope.ts`, 21 `case.combinationId` readers, 15 `state: "CURRENT"` readers, no cross-release questionnaire).
* **Seven parts, each ≤ 1.5 lane-days**, each with What, Touch, Done-when test file, Waits on, its one builder lane and the baton it holds: A schema (runtime, schema baton, 7 h) → B stage seam (runtime, 10 h) → C prepare per application (runtime, prepare baton, 12 h) → D shared facts once (forms, 10 h) ‖ E fee and decision per application (runtime, 8 h) → F Add an application API via RQ-02's rule (runtime, 6 h) → G screens (screens, 10 h). Total 63 h; critical path 55 h. `check_case_rq01_single_unchanged.ts` guards every part; G's `check_case_rq01_two_applications.ts` is the row's own Done when.
* **Founder conflicts 1-5 status:** 1 (basket meaning) closed by P-952; 2 (before launch) closed by P-956; 3 (refuse vs warn: the row says refused, P-952 says advisory, never a refusal) open **for the founder**, part F built advisory meanwhile; 4 (two applications on one combination) and 5 (shared-fact wording) open for the tech lead, each with a recommendation. The numbering is reconstructed: no public file lists the five.

## Plan
1. Duplicate check. 2. Read main's code for the blockers. 3. Split, map to M4-A1..A6. 4. Conflicts status. 5. Fresh Opus reviewer on the exact head (round 1 Changes on 54d1b18: conflict 3 misread P-952; fixed: part F advisory, conflict 3 to the founder; nits fixed).

## Done when; stop after 3 tries on any step
The design file is merged, and every part names its proving test and its one-builder baton.

## Checks and results
Records only: no suite selected. Counts in §2 by grep on 98f0da2a (commands in the note).

Duplicate check: searched BACKLOG, 45 open PRs (incl. #5895, #5893), main's code @ 98f0da2a, qa/BUGS.md; none.
Docs read: none.
On the demo: nothing changes.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. Conflicts 1-5 numbering: adopt the note's §4 list? (Recommended: yes.)
2. Conflict 3 (for the founder): keep part F advisory per P-952 and correct the row's "refused" to "added only when confirmed"? (Recommended: yes.)
3. Conflict 4: widen the case+combination unique index to case+application+combination in part A? (Recommended: yes.)
4. Conflict 5: a shared fact asked once, first application's wording, never re-asked? (Recommended: yes; Unconfirmed: no immigration expert.)
5. Hours 63 h, row stays L? (Recommended: yes.)
