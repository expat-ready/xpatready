Title: screens: CP9-C — concept for the employer's read-only portal and the staff's Portal access for a company (records only)

Records only: no app code, no migration, no shared contract changed.

## Explainer
What changed: a concept (with eight drawn boards) for two things not on main yet. In the client portal, a company's contact can open "<Company>: LMIA files": each file the firm shares, its step, what the firm still needs from the company, and after ESDC decides, how many positions were requested, approved and not approved. It is for reading only. On the staff side, a company client's page gets a "Portal access" section: who at the company has access, which LMIA files they see, and one act to take all access away; and the LMIA file's header gets one switch, "Show the employer's items in the portal".
Why: charter CP-9 "Employer view (read-only)" is in Release 1 (P-954); the founder took question 1's recommendation, read-only (8 Dec). Rows CP9-4 and CP9-5 cannot be built without an approved concept.
What could break: nothing runs; the risk is a later build showing the employer something it must never see (workers, candidates, change requests). The concept turns that into a test: every employer answer is parsed by a strict schema that refuses any extra field.

## What and why
Row CP9-C (BACKLOG, "AG-17 and CP-9 in Release 1 (P-954)"). Skill `screen-concept`: concept (`screens/CP-9-employer-portal/concept.md`, 74 lines), boards (`design/layout.html`, 8 boards), then a fresh challenge in a new context (`challenge.md`), then the tech lead's approval (P-223 (4): no board).
Requirements: AG-15-10@e2145b22, AG-15-11@30592258, AG-15-12@e41c4a89, AG-15-13@b019123f, AG-15-51@86062bcd, AG-17-21@f3e96745, AG-17-90@378c3e73, charter CP-9. Decisions: P-954, founder question 1 (read-only, the Lead records the row), P-223 (4), CP1-D10, CP1-D7, AG17-D49, AG17-D40/D66, SA3-D20.
Journeys named for the build rows, each with a pass and a fail: **E1** roster and counts, **E2** what is still needed, **E3** access ends (CP9-4); **S1** seats, **S2** roster and the file switch (CP9-5).

## Plan
1. Read the row, requirements, sibling concepts (R1.62 portal, CS-98 LMIA) and main's portal and client pages (done).
2. Boards and concept (done).
3. Fresh challenge in a new context; answer every Blocker and Major in the concept (r2) and the Lead response.
4. Fresh Opus reviewer on the exact head; `Reviewer: Approve <full sha>`.
5. The tech lead's approval line in the concept.

## Done when; stop after 3 tries on any failing step
Done when: concept approved with a challenge file, naming the journeys CP9-4 and CP9-5 walk (each with a pass and a fail). Test: `screens/CP-9-employer-portal/challenge.md` exists with a verdict, the concept names E1-E3 and S1-S2 each with a pass and a fail, and the concept's Approval section carries the tech lead's line. Plus: no board or copy shows the employer worker names, candidates or change requests (CP1-D10, CP1-D7); a fresh Opus reviewer's `Reviewer: Approve <full head sha>` on the PR.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (CP9-, "employer portal", "seat"), the 38 open PRs (titles and branches: only #5845 CS-98a, LMIA schema, no overlap), main's code (`web/src/modules/portal/` holds the individual client's Home and Case pages only; `client-access/panel.tsx` is the individual's panel; no employer page, no seat), qa/BUGS.md; none.

## Checks
Records only: no suite selected. `pr-body-check.py` exit 0.
Cost: US$0. Live AI off; no priced button pressed.
Docs read: none (no new library API).

## Questions for the tech lead
Concept §7 (recommendation first): (1) the switch's words under read-only, "Show the employer's items in the portal"; (2) a person who is both a seat and an individual client keeps their own cases when the company is revoked; (3) the file switch needs `agent/portal:manage`.
