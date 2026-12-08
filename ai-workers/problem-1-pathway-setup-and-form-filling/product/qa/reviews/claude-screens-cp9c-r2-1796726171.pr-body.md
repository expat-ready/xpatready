Title: screens: CP9-C — fresh challenge and concept r2 for the employer's read-only portal (records only)

Records only: no app code, no migration, no shared contract changed. Follows #5996 (concept r1 and boards, merged as a records PR before its challenge).

## Explainer
What changed: the independent challenge of the CP-9 concept (`screens/CP-9-employer-portal/challenge.md`: Build after these changes, 0 Blockers, 4 Majors, 9 Minors) and concept r2, which answers every finding in place.
Why: row CP9-C's Done when needs an approved concept with a challenge file; P-223 (4): the tech lead approves after an independent challenger.
What could break: nothing runs. r2 tightens what the employer may see: only the employer's own items, never anything tied to a position, worker, candidate or change request, no staff reasons; position counts frozen as the decision recorded them; and a canary test that seeds worker, candidate and staff strings and finds none on any employer answer or page.

## What and why
Row CP9-C. Requirements: AG-15-10@e2145b22, AG-15-11@30592258, AG-15-12@e41c4a89, AG-15-13@b019123f, AG-15-51@86062bcd, AG-17-21@f3e96745, AG-17-90@378c3e73, charter CP-9. Decisions: P-954, founder question 1 (read-only), P-223 (4), CP1-D10, CP1-D7, AG17-D49.
Challenge → r2: M1 (the staff routes belong to no runtime row) → Question 4, a row CP9-2b; M2 (values could leak) → BR-3 canary, BR-5 item rule; M3 (counts' source) → BR-6 from the decision record, test that a worker's assignment never moves them; M4 (revoked seat undefined) → BR-7 (seat-only: signed out, "Your access has ended"; also an individual client: keeps own cases), Question 5; minors m1-m9 each placed (concept "Challenge outcome").
Journeys for the build rows, each with a pass and a fail: E1 roster and counts, E2 what is still needed, E3 access ends (CP9-4); S1 seats, S2 roster and the file switch (CP9-5).

## Plan
1. Fresh challenge in a new context (done). 2. Concept r2 answering it (done). 3. Fresh Opus reviewer on the exact commit before the push. 4. The tech lead's approval line in the concept (Lead response in `challenge.md`) and the rows Question 4 and 5 name.

## Done when; stop after 3 tries on any failing step
Done when: concept approved with a challenge file, naming the journeys CP9-4 and CP9-5 walk (each with a pass and a fail). Test: `challenge.md` has a verdict and every Major answered in r2; the concept names E1-E3 and S1-S2 each with a pass and a fail; its Approval section carries the tech lead's line (to come). Plus: nothing shown to the employer names a worker, candidate or change request (CP1-D10, CP1-D7); a fresh Opus reviewer's `Reviewer: Approve <full head sha>`.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (CP9-, "employer portal", "seat"), the open PRs (only #5845 CS-98a, LMIA schema, no overlap), main's code (`web/src/modules/portal/` is the individual client's; no employer page, no seat), qa/BUGS.md; none.

## Checks
Records only: no suite selected. `pr-body-check.py` exit 0. Cost: US$0; live AI off; no priced button pressed.
Docs read: none (no new library API).

## Questions for the tech lead
Concept §7, recommendation first: (1) switch wording "Show the employer's items in the portal"; (2) a seat who is also an individual client keeps their own cases on revoke; (3) the file switch needs `agent/portal:manage`; (4) add row CP9-2b (runtime, 0.5 lane-day: roster toggle, file switch, staff panel read, audit) before CP9-5; (5) align CP9-2, -3, -4's Done when and touch lists with BR-6 and BR-7. Also: #5996 merged r1 from the ready queue before its challenge existed; a records-only concept PR opens ready and merges on Claude Approvals alone, so this lane ran the reviewer before pushing.
