# Review: R1.72 SELF-SERVE-CASE-DOOR (PR #7889), round 1

Fresh reviewer (did not build it). Head 4b6b3e780bfc1c3e7a03b219d3992c6cb5ef1d42, diff `origin/main...4b6b3e780b`. Brief: `night/briefs/2026-12-19-19.md` on `lead/2026-12-18-l21b`. Risky PR (permissions: who counts as the case person at four staff doors, REVIEW.md §5).

**1 Important, 2 Nit, 1 Pre-existing**

Ranked in the words the caller asked for: Blocker none · Major 1 (I1) · Minor none · Nit 2 (N1, N2).

## Checks run (isolated copy rv_r172 on :4631, PLATFORM_IDENTITY=local, AI off; never :4400)
* `check_r172_self_serve_case_door_browser` 26/26, twice (a fresh copy, then a copy with the configured Sample loaded). The CLIENT_KIND_MISMATCH line printed neither time (I1).
* `check_csd1u_staff_door` 30/30 · `check_ij2_firm_from_platform` 32/32 · `check_case_rq03_second_case` 38/38 · `check_fo98c_company_case_browser` 38/38 (on a fresh copy with PROSPECT_WON_POLL_MS=500: on a copy that other checks had already used, its setup could not find the released worker program, a test-setup problem and not this diff) · `check_cs98b_lmia_setup` 49/49 (the LMIA door with Sample people, as a regression check).
* A request I made myself: an invited Case Manager's `POST /runtime/clients/<person client>/open-case` with the Corporate "High-wage position" program got 409 CLIENT_KIND_MISMATCH and 0 cases were written.

## Security: who can do what now
* **Newly allowed:** an ACTIVE staff member of the session's own firm who has no `actor_id` (signed up or invited) and whose keys pass each door's existing checks. The routes keep their keys (`agent/case:create` at `runtime.ts:1308-1309`; `agent/document:create` first, then the case duty from `agent/case:edit`, at `staff-door.ts:47-53`). createCase still applies `need(actor,"case")`, firm scope, the replay, the plan limit and `staffWouldNotSee`. In the default grants that is exactly Owner, Admin, Case manager and Case officer (`pf3_platform_tables` migration lines 577-580 and 698-701). Read only and Sales / Intake are still refused. That is the intended set.
* **Not loosened:** SIMULATED_PERSON_REFUSED is untouched (`runtime.ts:343`). The LMIA door still passes `staff:<id>` (`setup.ts:239`). B6 still holds: an `actor_id` that names a client login gives null (`case-person.ts:61`; csd1u DW3 passes). Another firm's staff get 404 at the offer door, New case and the upload door (new check S2).
* **Sample people (regression):** their case person is now a StaffActor with the same id, duties taken from their keys and their staff display name. One side effect: `staffWouldNotSee` now applies to them when they open a case. Default Case officers hold `agent/case:view.all`, so nothing changes with the default grants. fo98c, csd1u, rq03 and cs98b all pass with Sample people. Audit summaries now name the person ("<name> uploaded …"), and the csd1u change covers that.

## Findings

**I1 (Important, Major): a refusal check that never runs** · `tests/check_r172_self_serve_case_door_browser.ts:182-186`, proving the new rule at `api/src/case-clients/prospect-won.ts:271-272`.
The diff adds a new refusal on the offer door: a person client with a Corporate program gets 409 CLIENT_KIND_MISMATCH. It applies to a program the offer itself names as well as to a chosen one, so it changes an existing path. The check's header (line 11) says S2 proves it. But the query looks for a *released* combination whose key matches `'lmia%'`. The Corporate program's key is `lm.high_wage`, and the configured Sample does not release it (fo98c line 56 says so). So `lmiaCombo` is always `''`, the `if` skips, and no PASS or FAIL is printed. Deleting lines 271-272 would leave the suite green.
Scenario: someone removes or breaks the person-side RQ-04 guard. A person client's offer then opens an employer's LMIA case, and no test notices.
Fix: use fo98c's lookup (`label = 'High-wage position' and retired_at is null`, no release needed, because `groupOfCombination` reads the pathway), and make the line fail when that program is missing instead of skipping it.

**N1 (Nit): a behaviour change with no test** · `prospect-won.ts:204-206`, `clients.ts:160`.
A retainer that names an invited or signed-up representative now passes their staff id as the representative. Before, it gave null, and the case quietly took the firm's default representative while the card said otherwise. This is the right change, but no check names it. Fix: in S1/S2, add a retainer that names the invited Case Manager (or a licensed invitee) and assert the case's lead representative.

**N2 (Nit): one refusal the brief asks for is not in the new check** · `tests/check_r172_self_serve_case_door_browser.ts:192-195`.
The brief's Done-when asks that another firm's staff be refused "at each door". At the LMIA door only Read only is checked here. The cross-firm 404 is proved only with Sample people (`check_cs98b_lmia_setup` §8, which passed). That is acceptable, but say so on the PR, or send a valid body as a self-serve firm's staff member to a Sample firm's company client.

**P1 (Pre-existing): an inconsistent staff record is accepted** · `case-person.ts:61` (the same rule as IJ-1's `casePersonOf`).
`simulatedFirmKey` accepts an `actor_id` belonging to *any* firm's Sample person. If a sample-solo staff row is linked to a sample-firm actor, it now opens in its session firm under a foreign id. Before, createCase refused it with "not staff of your firm". Only seed data or labelled test data can do this, and no UI sets `actor_id`. This is a later row: compare `simulatedFirmKey` with `s.firm.key`.

## Journey test (reviewer, one score for this check)
Report: `journey-test-reviewer-2026-12-19.md` is not written, because the caller allowed only this file; the summary is here. Persona: an invited Case Manager in a self-serve firm. Path: the client's page, then the offer card with no program, then the program choice, then the case opens, then a document upload (the new check's S1, which passed). I also walked it with my own Playwright script:
* Widths 1440, 1024 and 400: no sideways scroll; axe WCAG 2.2 A/AA on the card found 0 violations; the card was ready in 1.0-1.6 s; no console or page errors.
* Keyboard: Enter on "Open the case" with no program shows "Choose a program." and puts focus back on the select; arrow keys choose a program.
* The local copy's Cases page keeps its panel.
* Off a local copy, the Cases page could not be walked (no isolated copy loads a non-local configuration); only the pure function proves it.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | S1: case opened and upload Received |
| Next step obvious | ½ | Card is clear; the Clients door off a local copy is not walkable |
| Plain words | 1 | "The application this case is for. The prospect named none." |
| Feedback and state | 1 | Inline error, toast, then the case page |
| Correct data | 1 | Case in the new firm, `staff:<id>` audit line, `uploaded_by` = staff id |
| Error recovery | 1 | Field error with focus; 422/409 write nothing |
| Accessibility and sizes | 1 | axe clean at 3 widths, keyboard path works |
| Speed | 1 | Under 2 s on the isolated copy |
| Visual quality | 1 | Same layout as the company card at 1440 and 400 |
| Trust and sources | 1 | Sample banner, "Simulated" client login label |

**Journey score: 9.5/10** (pass: 8 or more, no criterion at 0).

## Questions (work this PR leaves out, P-582)
* The offer path when a person's prospect names a Corporate program: the card shows that program fixed and the server now refuses it with 409. Is this a dead end until the offer is withdrawn? It is rare, but it may need an X-row.
* No browser proof off a local copy for the Cases page door (rule 4 is proved by the pure function only, as the brief allows).

Reviewer: Changes 4b6b3e780bfc1c3e7a03b219d3992c6cb5ef1d42

Verdict: Changes requested
