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

## What was built (head 4b6b3e780b)
* `platform/identity/session/case-person.ts` **`staffCaseUser(db, firmId, staffId)`**: the one helper. Active staff of the session's firm, roles from live grants, keys from those roles (as `authenticate` reads them, so a role ended since sign-in counts at once), in `staffActorOf`'s shape. An `actor_id` that names no firm's Sample staff person (a client login) is refused, as CS-D1u B6 asks.
* The four doors use it: `prospect-won.ts` and `open-for-client.ts` (`OpenDoor`/`ClientDoor` take `caseUser()` instead of `actorOf(actorId)`), `documents/staff-door.ts` (and it now asks the upload right first, so a Read only person hears about their role), `case-delivery/corporate/setup.ts`. Same NO_CASE_USER refusal when there is no such person.
* **The same lookup, after opening:** the representative a signed retainer names was looked up by `actor_id`, so an invited representative was dropped and the firm's default used. Now their case-side id (IJ-2 `caseIdOfStaff`); the offer read finds them by either id (`clients.ts`).
* **Offer card, person:** `GET clients/:id/offer` gives `programs` when the offer names none (the list `programsForCompany` gives the company card and New case); the card shows "Program" with "Choose a program" and checks it first. The server answers a person's opening with no program PROGRAM_REQUIRED (422) and an employer's program CLIENT_KIND_MISMATCH (409), as New case does; nothing is written.
* **Cases page:** `web/src/runtime/open-case-door.ts` `openCaseDoorOf(useLocalCopy())`: local → the panel (and `?open=` opens it only there); not local → a link to Clients with "Open a case from the client's page."; unknown yet → nothing.
* Not changed: createCase and its SIMULATED_PERSON_REFUSED rule, the permission keys of every route, the walls, the conflict check, licence and plan checks. No migration.
* **Changed for Sample people:** their case person at these four doors is now a staff person with the same id (`user-R`…), duties from their keys and their staff name, as IJ-1 already makes them on every case page. So an audit line written by these doors names the staff member (e.g. "Jordan Reyes uploaded …" instead of "Case officer uploaded …").

## Results
* New `tests/check_r172_self_serve_case_door_browser.ts`:
  * **26/26 on a fresh copy** (`run-suites.sh --only`). The firm signs up, the Owner saves a licence and invites a Case Manager. The Case Manager adds a lead on Leads (Add a lead); it is engaged, conflict-checked and converted through the API. On the client's page the Case Manager chooses the program, opens the case and uploads a PDF on a checklist line (Received, stored as their staff id). They then add a family member and send the portal invitation.
  * Read only and another firm's staff are refused at the offer door, New case, the upload door and the LMIA door (403/404). PROGRAM_REQUIRED is refused too.
  * **On origin/main 59e64d1878: 13 passed, 5 failed, exit 1.** The card says it cannot open, the offer door answers 409 NO_CASE_USER and New case answers OFFER_OPEN.
* `check_ij2_firm_from_platform` 17/17, `check_case_rq03_second_case` 38/38, `check_fo98c_company_case_browser` 38/38, `check_ij1_session_actor` 45/45.
* `check_csd1u_staff_door`: two expectations change on purpose. DW3: a sign-in with the upload right and no actor id is now let in (the fix). DW1: the audit line names the staff member. Re-run below.
* `npm run typecheck`: no new type errors.
* Not covered by the browser check: an LMIA file opened by an invited person (needs a company with a work location; the door's change is the same helper call). Another firm at the LMIA door is refused by its body check first, so that wall is left to CS-98's suites.
* Rule 4 is proved by the pure function: no isolated copy runs with a configuration that is not local.

* **Another Sample person can now act:** the Sample Admin (user-F) can now open cases and upload. On main they could not, because their simulated persona had no case duty. Duties now come from live grants, and Admin holds `agent/case:create`, `agent/case:edit` and `agent/document:create` (PF-3's catalogue), as on every other case page (breaker F1, accepted by round 2).
* **Breaker, permissions** (`screens/SELF-SERVE-CASE-DOOR/break-report.md`, on 4b6b3e780b): **Pass**, no Blocker or Major.
  * These are refused at all four doors: Read only, Sales / Intake and Billing; a role ended after sign-in; deactivated people; locked firms; another firm's staff (404); a client-login link.
  * Bad program choices are refused.
  * Sample user-O and user-R work as before.
  * **F2 fixed in 3414888521:** a staff row's actor id counts only when it names a Sample person of the same firm. csd1u's cross-firm bridge step now expects 403 in words.
* **Fresh reviewer:**
  * **Round 1** (`review.md`, on 4b6b3e780b): Changes requested. **I1:** the CLIENT_KIND_MISMATCH line skipped itself (it looked for a key that does not exist). Fixed in 73e117e6d2: it finds "High-wage position" by label and fails if missing. P1 is the same as F2.
  * **Round 2** (`review-2.md`): **Approve 30617e41e5**, with 2 Nits:
    * the shot `upload-received@1440.png` shows the top of the case page (the assertion proves the upload);
    * this line on user-F, now added.
  * Their runs on fresh copies: r172 27/27, csd1u 30/30, ij2 32/32, fo98c 38/38, cs98b 49/49, rq03 38/38, ij1 45/45.
* **Push slip:** 30617e41e5 and its parent were made on a detached HEAD (the shared copy was left at 4b6b3e780b) and never reached GitHub. They are now on the branch as 73e117e6d2 and 3414888521, after the PR-body commit 75f1bd08f5. The app tree at 3414888521 is byte for byte 30617e41e5's (`git diff --stat 30617e41e5 3414888521`: this file only).
* **`run-suites.sh --changed`** picked 1028 suites (runtime.ts and contracts/runtime.ts are imported widely). 22 ran here with no FAIL before I stopped it; CI's `pr-suites` runs the PR's own selection.
* **Left for later rows:**
  * the representative named on a retainer has no check (the code is in `prospect-won.ts` offerOf and `clients.ts`);
  * an LMIA file opened by an invited person;
  * no browser walk of the Cases page off a local copy.

## Questions for the tech lead
1. A person's prospect that names an employer's (Corporate) program: the card shows it fixed and the server now refuses it (CLIENT_KIND_MISMATCH), so the offer is a dead end until it is withdrawn. Rare; a row of its own? My recommendation: let the card offer the person's programs when the offer's program is the wrong kind.

## After ready: pr-suites parts 8, 15 and 17 (19 Dec, on main 16eca0d64b)
* **Part 17, `check_fo8_prospect_won` DW3:** a person client whose prospect named no program now gets **422 PROGRAM_REQUIRED** ("Choose a program", on `combinationId`), not 400. 422 is the right answer:
  * The body is well formed. `combinationId` is optional, because the offer may supply it; what is missing is the offer's state, not the body's shape.
  * This door already answered a company with no program this way on main.
  * A malformed body stays 400: CS-V1's line, with a client id, an unknown field or a wrong type, is unchanged.

  "Nothing opened" is now proved three ways: no case, the client row unchanged, and the offer still OPEN with no program.
* **Part 15, `check_stray_signin_gate_browser` G8:** off a local copy, the Cases page's "Open a case" is a link to Clients with "Open a case from the client's page.", as the brief says. There is no panel, and never the refusal, the picker or "Acting as".
* **Part 8, `check_csd1_doors` SL3:** a session bridged to another firm's case user is refused 403 "not linked to a case user" (staffCaseUser's same-firm rule, as in check_csd1u's bridge). Nothing is staged: no id, and the file count is unchanged.
* **The filmed click path, with the browser answered as staging answers** (the server is still a local copy) by `check_r172_self_serve_case_door_browser` S1:
  * The browser runs as staging: `/api/demo/status` answers 404, and every call carrying only `x-actor` is refused and counted; the count must stay at none.
  * By clicks: Cases › "Open a case" (the link and its line, no panel) → Clients › the won client → the client's page → its offer card › choose a program › "Open the case" → the case opens (URL `/cases/<id>`, written as the Case Manager) → a PDF is uploaded on a checklist line.
  * The lines are "R1.72 S1 pass (staging): on Cases…", "…Clients › the won client opens the client's page by a click", "R1.72 S1 pass (QA-1547): the Case Manager (no actor id) opens the case…" and "R1.72 S1 (staging): no call … refused".
  * The stray check's copy holds no client or released program, so the case opening is proved here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
