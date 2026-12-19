Title: runtime: R1.72 SELF-SERVE-CASE-DOOR — a firm's own staff can open a case (QA-1547, QA-1548)

**Plan first (Lead 21's brief `night/briefs/2026-12-19-19.md` on `lead/2026-12-18-l21b`); results are added below as each step lands.** No migration; no backfill of `platform_staff.actor_id`; Live AI off, US$0; nothing on staging.

Duplicate check (10:15 IST 19 Dec, origin/main 05a31314a0): no open PR mentions `NO_CASE_USER`; no branch for this row; #7865 (SE-5b) touches other files.

Branch note: the lane's brief named two branches (UI-2, UI-3b), both merged. The plan alone went first on `claude/affectionate-goodall-62husl`; the opener opened it as https://github.com/expat-ready/xpatready/pull/7884, which merged at 10:21 IST with only this file (no app code). The push guard then refused that branch (P-611), and force-push is not allowed, so the work is on this new branch from origin/main 59e64d1878; this file moved with it.

## The faults (Lead 21, proven on 05a31314a0)
* **QA-1547 (Blocker).** Four staff doors find the case person by `platform_staff.actor_id`, which only Sample people have (`firms/signup.ts` and an accepted invitation never set it): `openCaseFromOffer` (`case-clients/prospect-won.ts`), `openCaseForClient` (`open-for-client.ts`) answer 409 NO_CASE_USER; a staff upload (`documents/staff-door.ts`) and an LMIA file (`case-delivery/corporate/setup.ts`) are refused the same way.
* **QA-1548 (Major).** A person client whose prospect named no program: the offer card says it cannot open; New case answers OFFER_OPEN while the offer stands. A lead added by hand never names a program.
* The Cases page's **Open a case** stays offered off a local copy, though its door (createCase, SIMULATED_PERSON_REFUSED) always refuses there.

## The plan
1. **One shared helper** `staffCaseUser(db, firmId, staffId)` in `platform/identity/session/case-person.ts`: reads the signed-in staff member in the session's own firm (active, roles from live grants, keys from those roles, as PF-4's `authenticate` reads them) and returns `staffActorOf(...)` (IJ-1's case person). A Sample person keeps the simulated id (`actor_id`), an invited or signed-up person gets their staff id (IJ-2's `caseIdOfStaff`). The four doors use it instead of `actorOf(actor_id)`; none present → the same NO_CASE_USER refusal.
2. **Every check stays:** the routes' permission keys (`agent/case:create`, `agent/document:create`, …), the firm's walls and firm scope, the conflict check and the offer's own checks, the licence record, the plan limit, the staff door's "runtime area + case duty" rule. createCase's SIMULATED_PERSON_REFUSED is not touched.
3. **Offer card, person client:** when the offer names no program, the offer read (`GET clients/:id/offer`) also gives `programs` (the same startable list the company card and New case use, `programsForCompany`), and the card shows the Program choice; the server refuses a person's opening with no program as PROGRAM_REQUIRED (422) before anything is written, as it does a company's. Contract: `ClientOfferView.offer.programs` (optional, additive).
4. **Cases page off a local copy** (`useLocalCopy()` false): the button goes to Clients with the line "Open a case from the client's page."; the local copy keeps its panel (and `?open=` only opens it there). A pure function decides it, tested both ways.
5. **Follow the opened case:** case page, adding a family member, a staff upload, the questionnaire send. Fix only what this lookup breaks; anything else is listed here.

## Checks planned
* New browser check `tests/check_r172_self_serve_case_door_browser.ts` (isolated copy): a firm signs up, invites a Case Manager (accepts), adds a lead **by hand**, wins it; the Case Manager opens a case choosing the program and uploads a document. Must fail on origin/main.
* Refusals at each door: a Read only person and another firm's staff (API).
* `check_ij2_firm_from_platform`, `check_case_rq03_second_case`, `check_csd1u_staff_door`, `check_fo98c_company_case_browser`, plus the suites `run-suites.sh --changed` picks.
* Fresh reviewer and a breaker on permissions; their lines staged as P-911 says.

## Results
(to come)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
