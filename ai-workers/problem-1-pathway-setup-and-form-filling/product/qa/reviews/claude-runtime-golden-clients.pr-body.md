Title: runtime: FILM-GOLDEN-CLIENTS — the golden copy lists each person once on Clients (QA-1307)

**Round 4 (Lead 4 allowed it, 15 Dec 22:4x IST):** the round-3 review's I1, I2, N1 and N2 are fixed; the fresh-copy suite and the browser check pass (below). Draft until the touched suites and a fresh exact-head review are in.

No migration, no shared contract changed (NewCase.clientId already exists, CS-K1). Seed, demo-golden and its check only.

## What and why
QA-1307 (qa explore, film path, 15 Dec): on the golden copy the Clients page lists Tomas Novak twice: CL-00001 (None yet) and CL-00003 (1 case). `demo-golden.sh`'s check passed.

**Which seed step makes the second record:** two seed steps name the same person.
1. The reset's demo front office (`samples/demo-front-office.json`, QA1082 step 2) signs Tomas Novak's retainer, which wins his prospect. The won-prospect poll (`case-clients/live.ts`, about every 10 s) then makes his client, **CL-00001**, with no case: the "Open a case?" offer (FO-8, `prospect-won.ts`).
2. The finished story's thin case (`features/checkpoint/125-thin-case.ts` → `finished-story.ts` `openThinCase`) opens `SAMPLE-VV-THIN-1` with principal "Tomas Novak" (`samples/finished-story.json` `thin_case`) and **no `clientId`**, so `createCase` makes a new client named after the principal (`runtime.ts:412`, `newClient`): **CL-00003**. (CL-00002 is the family case's client.)

The second record comes from step 2: the thin case's opening.

## Plan
1. The check (`api/src/demo-golden-check.ts`): `twiceAsClient` names every person with two or more client records in each Sample firm, as the Clients page lists them (`clients.ts` list: the workspace's clients of the firm's key). The same person means the same kind and name (spaces and letter case aside), or the same front-office person. `checkGolden`'s `ok` requires none; `tools/demo-golden.sh` prints a `clients:` line ("each person once" or "listed twice: …").
2. Shown failing on main's seed (below), then the seed fixed in the step that makes the second record (`features/checkpoint/125-thin-case.ts`, the thin case's own step): it reads the person's client from the firm's table (in the firm, `withFirm`, as the golden check reads it), waiting up to 60 s for the won-prospect poll when the demo front office signs that person's retainer (`wonInFrontOffice`, `waitForClient` in `finished-story.ts`). It then opens the thin case **from that client's "Open a case?" offer** as the case officer's staff context (`Runtime.openCaseFromOffer`, the click's own path), because FO-8-f2 refuses any other opening for a client whose offer is open (409 OFFER_OPEN). With no such client it opens as before (`openThinCase`, unchanged from main but its comment).
3. `tests/check_qa1307_golden_clients.ts`: unit (11 lines: the check's pass and fail sides; the seed's lookup, wait and give-up) and on a fresh isolated copy (the one command exits 0, its `clients:` line, the database's own count).
4. A browser check of the Clients page at 1440 and 390 px on the golden copy.

## Done when; stop after 3 tries
* `tools/demo-golden.sh` on a fresh isolated copy with main's seed and this check: exits 1 with `clients: listed twice: Tomas Novak (CL-00001, CL-00003)` (fail-side).
* `tests/check_qa1307_golden_clients.ts` on a fresh isolated copy built from this branch: all pass (`demo-golden.sh` exit 0, `clients: each person once`, one Tomas Novak client holding the thin case, no person twice in any firm).
* The Clients page at 1440 and 390 px lists each person once; Tomas Novak once, with 1 case.
* Stop after 3 tries on the same test.

## Checks and results
* **Fail-side (try 1), main's seed + this check**, fresh isolated copy `rt_gc_fail` :4431 (`PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`), started and stopped in the same command: `demo-golden.sh` printed `clients: listed twice: Tomas Novak (CL-00001, CL-00003)`, `FAIL  golden demo copy`, **exit 1**. Every other line passed (pipeline 5 stages, 3 of 4 filings, no copy out of date, residue none), so this line alone fails it.
* Unit part: `tsx --tsconfig api/tsconfig.json tests/check_qa1307_golden_clients.ts`: 11 passed, 0 failed (exit 0).
* **Pass-side try 1** (`9fce4b276f`: lookup on `GET /runtime/clients` as x-actor), fresh copy `rt_gc` :4432: suite 11/16, exit 1; browser 2/6, exit 1. Still two records: the Clients route answered **401** to every x-actor call (it needs a staff session, PF-4 keys), so the lookup found nothing and the case made CL-00003 as before. My unit line U9 had faked a 200 and hid it (replaced).
* **Pass-side try 2** (lookup in the firm's table; `clientId` passed to `POST /runtime/cases`), fresh copy: `demo-golden.sh` **exit 0**, `clients: each person once`; but suite 15/16 (C4 FAIL: Tomas Novak's one client has 0 cases), browser 4/6 (@1440 and @390: "Tomas Novak once, with his case" FAIL, CL-00001 "None yet"). The opening was refused **409 OFFER_OPEN** (FO-8-f2, `runtime.ts:421`): a won client with an open offer opens from the offer only. The thin case was not opened.
* **Pass-side try 3** (this head: open from the offer via `Runtime.openCaseFromOffer`, staff context from `ownerContext(db, firmId, "user-O")`), fresh copy: same as try 2: `demo-golden.sh` exit 0, `clients: each person once`, suite 15/16 (C4 FAIL), browser 4/6 (the case line FAIL at both widths; each person once PASS; no sideways scroll PASS at both). Step log: `thin case not opened: user-O is not an active staff member of the Sample firm with a current role`. A probe copy (same settings) shows `user-O|sample-firm|ACTIVE|CASE_OFFICER|agent/case:create`. **Likely cause, not tried (would be try 4):** `ownerContext` reads the walled `platform_staff` and is called here **outside** `withFirm(firmId)`; the front office seed calls it inside (`demo-front-office.ts:71-73`).
* Browser check (scratch script, not committed: QA-1307's scope is seed, demo-golden and its check), Clients as the Owner `user-R` at 1440 and 390 px: before (try 1, main's seed): Tomas Novak twice (CL-00001 None yet, CL-00003 1 case); at this head: 4 clients, each once, Tomas Novak CL-00001 **None yet** (the missing thin case). No sideways scroll at either width.
* Type check `tsc -p api/tsconfig.json`: 0 errors. `node P/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413, unchanged.
* Not run (stopped first): `run-suites.sh --changed`, the reviewer and breaker, the walk.

* **Round 4** (`8f96054b31`: I1 `ownerContext` read inside `withFirm`; I2 the golden check requires the thin case opened for its principal's client (`thin case:` line, `ok` needs it); N1 the suite's inner timeout 1,080 s, under the runner's 1,200 s; N2 one name helper, `finished-story.ts` `personKey`), fresh copy `rt_gc` :4432 (`PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`), started and stopped in the same command:
  * `tests/check_qa1307_golden_clients.ts`: **17 passed, 0 failed, exit 0**. `demo-golden.sh` exit 0: `thin case: SAMPLE-VV-THIN-1 opened for Tomas Novak (CL-00001)`, `clients: each person once`, `PASS  golden demo copy`; C3 one Tomas Novak record; C4 it holds the thin case; C5 no person twice in any firm.
  * Browser, Clients as the Owner: **6 passed, 0 failed, exit 0**. At 1440 and 390 px: 4 of 4 clients (CL-00004 Sofia Lindqvist, CL-00003 Rafael Ferreira, CL-00002 Priya Raman, CL-00001 Tomas Novak), each once, each with 1 case; no sideways scroll.
  * Step log: `thin case opened on release 1, from Tomas Novak's "Open a case?" offer`; still on release 1 after release 2 (`thin case opened on release 1 and left there`).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (1134: shared files), so per `/next` §4 the 30 suites that use the touched files run by their usage lines (`run-suites.sh --only`; GitHub's check runs the rest). Batch 1 (head 8f96054b31 to caaa7bea56, 21 suites; the run then hit the session's 2-hour background limit inside qa1077, which is re-run in batch 2):
  * Passed (passed/failed): b164_no_engine_keys 68/0, bk4a 22/22, c102_copy_values 19/0, c102_finished_story_refusals 20/0, c102_paper_readback 8/0, demo_off 12/12, ij2_firm_from_platform 32/0, ir1_recording_browser 24/24, ir2a_sample_ribbon_browser 39/39, ir2b_realistic_names_browser 34/34, ir2d_finished_documents 10/0, ir2d_finished_story_browser 11/0, ir2d_receipt_refusal 3/0, m4_demo_smoke 13/13, pl17_grouping_browser 22/0, pl18_home_today_browser 19/19, **pl2_golden 41/0**.
  * **Found by this run and fixed in `caaa7bea56`:** `check_csw3_firm_scope` (164/166) and `check_csw4_walls` (64/65) failed their census lines, because step 125 queried `case_client` and is on no CS-W3 list. The read (`personClientOf`, in the firm) moved into `demo-golden-check.ts`, which is already on SETS_FIRM; no behaviour change and no census list edited. Re-run alone at `caaa7bea56`: **csw3 166/166 exit 0, csw4 65/65 exit 0**.
  * `check_pl1_case_page_speed_browser`: 11/13. PL1-S1: Overview median 1,302 ms against its 1.0 s budget. PL1-S2: all calls 2,643 ms against 2.0 s. The suite's own line says "load 1.7 on 4 cores" (this shared cloud container). This PR changes only the seed's thin-case opening, not the case page, so the failure is likely the container's speed rather than this change, but that is not proven; re-run in batch 2.
  * Batch 2 (running, head caaa7bea56): qa1307_golden_clients, qa1077_demo_reset_signup, se3_four_cases, se1_specimens, wording_screens, bk4c_browser, bk5_start_browser, qa391_kept_forms_browser, qa427_client_card_browser, qa441_next_not_done_browser, and the pl1 re-run.

## Status
Round 4 passes its Done-when tests. Waiting on the touched suites, then a fresh exact-head review (no commit after it).

## On I2 (why the check now names the thin case)
Before round 4, `demo-golden.sh` passed at round 3's head with the thin case missing (one Tomas Novak record because no case was opened). The check now fails unless the case with the story's thin reference is opened in the Sample firm for a client named as its principal, so a missing case cannot pass as "each person once".

Mutation: the thin case not opened (step 125's staff read back outside withFirm, as round 3) -> demo-golden.sh expected "thin case: SAMPLE-VV-THIN-1 MISSING", exit 1 (to be run after the suites; round 3's run passed without this line); step 125 as on main (no lookup) -> demo-golden.sh "clients: listed twice: Tomas Novak (CL-00001, CL-00003)", exit 1 (fail-side above); twiceAsClient always [] -> U1-U3 fail; the thin case not opened -> C4 and the browser's case line fail (tries 2 and 3).
Explainer: the demo's sample person Tomas Novak was made a client twice, once when his retainer was signed and again when the story opened his case. The story now opens his case on the client he already has, and the golden copy's own check fails if any person is listed twice.
Duplicate check: searched open PRs for QA-1307, FILM-GOLDEN-CLIENTS, demo-golden and "Tomas Novak" (#7267 and #7272 only mention the words; neither changes the seed's clients; #7229 touches `check_pl2_golden.ts` and `live.ts`, which this PR leaves alone), BACKLOG.md and history/BACKLOG-done-*.md (none), qa/BUGS.md (QA-1307 itself), main's code; none.
Docs read: none (no new library API).
Card unchanged: MODULE.demo.md and features/MODULE.md frozen lines; this row's test is in `MODULE.demo.rows/FILM-GOLDEN-CLIENTS.md` and `features/MODULE.rows/FILM-GOLDEN-CLIENTS.md`. Step 125 is the thin case's own step (the one that made the second record), not another feature's step.
On the demo: after the next golden reset, Clients (:4400/clients, as the Owner) lists Tomas Novak once, CL-00001, with 1 case (the thin case SAMPLE-VV-THIN-1).
Cost: US$0 (no model call).

## Questions
* Answered by Lead 4 (15 Dec 22:4x IST): round 4 allowed; the thin case opens from the offer, as the case officer's click does, with the offer's representative, its audit line and its `case.opened` event (the product's own path). `samples/finished-story.json` untouched (#7267's file).
