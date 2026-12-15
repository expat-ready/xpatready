Title: runtime: FILM-GOLDEN-CLIENTS — the golden copy lists each person once on Clients (QA-1307)

No migration, no shared contract changed (NewCase.clientId already exists, CS-K1). Seed, demo-golden and its check only.

## What and why
QA-1307 (qa explore, film path, 15 Dec): on the golden copy the Clients page lists Tomas Novak twice: CL-00001 (None yet) and CL-00003 (1 case). `demo-golden.sh`'s check passed.

**Which seed step makes the second record:** two seed steps name the same person.
1. The reset's demo front office (`samples/demo-front-office.json`, QA1082 step 2) signs Tomas Novak's retainer, which wins his prospect. The won-prospect poll (`case-clients/live.ts`, about every 10 s) then makes his client, **CL-00001**, with no case: the "Open a case?" offer (FO-8, `prospect-won.ts`).
2. The finished story's thin case (`features/checkpoint/125-thin-case.ts` → `finished-story.ts` `openThinCase`) opens `SAMPLE-VV-THIN-1` with principal "Tomas Novak" (`samples/finished-story.json` `thin_case`) and **no `clientId`**, so `createCase` makes a new client named after the principal (`runtime.ts:412`, `newClient`): **CL-00003**. (CL-00002 is the family case's client.)

The second record comes from step 2: the thin case's opening.

## Plan
1. The check (`api/src/demo-golden-check.ts`): `twiceAsClient` names every person with two or more client records in each Sample firm, as the Clients page lists them (`clients.ts` list: the workspace's clients of the firm's key). The same person means the same kind and name (spaces and letter case aside), or the same front-office person. `checkGolden`'s `ok` requires none; `tools/demo-golden.sh` prints a `clients:` line ("each person once" or "listed twice: …").
2. Shown failing on main's seed (below), then the seed fixed: `openThinCase` first looks for the person's client on the Clients list's own route (`GET /runtime/clients?query=`, as the case officer `user-O`). When the demo front office signs that person's retainer (`wonInFrontOffice`), it waits up to 60 s for the poll to make the client. It then opens the thin case for that client (`clientId`, the contract's CS-K1 reuse). With no such client it opens as before (a new client), and the check then fails, so a missed wait does not pass quietly.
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
* Pass-side: (running)

Mutation: openThinCase without `clientId` (main's seed) -> demo-golden.sh "clients: listed twice: Tomas Novak (CL-00001, CL-00003)", exit 1 (fail-side above); twiceAsClient always [] -> U1-U3 fail.
Explainer: the demo's sample person Tomas Novak was made a client twice, once when his retainer was signed and again when the story opened his case. The story now opens his case on the client he already has, and the golden copy's own check fails if any person is listed twice.
Duplicate check: searched open PRs for QA-1307, FILM-GOLDEN-CLIENTS, demo-golden and "Tomas Novak" (#7267 and #7272 only mention the words; neither changes the seed's clients; #7229 touches `check_pl2_golden.ts` and `live.ts`, which this PR leaves alone), BACKLOG.md and history/BACKLOG-done-*.md (none), qa/BUGS.md (QA-1307 itself), main's code; none.
Docs read: none (no new library API).
Card unchanged: MODULE.demo.md's frozen lines; this row's test is in `MODULE.demo.rows/FILM-GOLDEN-CLIENTS.md`.
On the demo: after the next golden reset, Clients (:4400/clients, as the Owner) lists Tomas Novak once, CL-00001, with 1 case (the thin case SAMPLE-VV-THIN-1).
Cost: US$0 (no model call).

## Questions
* None yet.
