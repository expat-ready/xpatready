Title: runtime: R1.80 CORP-GOLDEN — the golden story's Sample employer: one LMIA file, two positions linked to two worker permit cases (P-1040)

## What and why
P-1040 (corporate slice in Release 1) and Film 2 (P-1108: Film 2 keeps the LMIA steps, GJ7). The finished story (Demo › Load the finished story, `tools/demo-golden.sh`) gains one Sample employer: a Company client with one LMIA file whose two positions are CASE_LINKED to two worker permit cases (case link WORKER_PERMIT). Names fictional (P-1019); Sample in the data. Film 1's story is unchanged (its cases, filings, residue and readiness lines read the same). FILM-2-FIRM (next PR) moves this employer to a second Sample firm on a corporate plan.

## Plan
1. `samples/employer-cases.json` gains a `golden` block: the company, its work location, the job, the two workers (each a Sample reference `SAMPLE-WP-…`), all Sample.
2. A new checkpoint step after SE-3 (`features/checkpoint/220-employer-story.ts`, the golden loader's employer part, `api/src/demo-employer-story.ts`), finished story only:
   * `lm.high_wage` released through the configurator's own path (the committed LMIA rule tables imported by one person, approved by a second; the LMIA Online filing line, its Sample document line and section; Sample sources as 110 seeds them; submit, the expert's sign-off, a different person's approval), as CS-98r-2's check and #7659's `lmia-release.ts` do it;
   * the company engaged as a CORPORATE prospect and converted (FO-2b, FO-8: the won prospect makes the COMPANY client with its "Open a case?" offer), as the firm's Owner in the firm's own scope;
   * its location and the LMIA file opened through CS-98b's own service (2 positions);
   * two worker permit cases opened on `wp.lmia_inside` as the case officer (the app's own route);
   * **data hook:** no route links a position to a worker's case yet (CORP-NAV's check seeds it in SQL), so the step writes each position CASE_LINKED with its case and one WORKER_PERMIT `corp_case_link` per worker, in the firm's own scope, with one audit line per link. Said here as the brief asks.
3. The golden check (`POST /api/demo/golden/finish`) gains one line, printed by `demo-golden.sh`: `employer: <name>: <n> linked worker cases` — PASS needs exactly 2.
4. A check `tests/check_corp_golden.ts`: the employer with exactly two linked worker cases (pass), each by a CASE_LINKED position and a WORKER_PERMIT link; Film 1's family, thin, docs and ready cases unchanged; a mutation (one link removed) FAILS.

## Done when, with evidence
* `bash studio/tools/demo-golden.sh <port>` exits 0 on a fresh isolated copy, with and without the validated Paper copy (both validated-folder states): (to fill)
* `tests/check_corp_golden.ts` passes: the employer with exactly two linked worker cases: (to fill)
* CI green; a fresh reviewer's Approve on the head.
Stop after 3 tries on any step, then report to the Lead.

Mutation: (to fill)
Duplicate check: searched BACKLOG.md (CORP-GOLDEN :2271, FILM-2-FIRM :2324, IR-2e :2164 — IR-2e renames the existing "(Sample)" employers after this row, not done here), open PRs (46, file lists and bodies for finished-story.json, employer-cases.json, demo-golden.sh, CORP-GOLDEN, FILM-2-FIRM, IR-2e), remote branches, qa/BUGS.md; found https://github.com/expat-ready/xpatready/pull/7371 (GOLDEN-BOTH-STATES, draft since 16 Dec) also touching `samples/finished-story.json` — see Questions; this PR does not edit finished-story.json.
Docs read: none (no new library API)
Explainer: after Load the finished story, the demo firm has one employer whose LMIA file has two positions, each tied to a worker's own work-permit case.

On the demo: after Demo › Load the finished story, Corporate › Employers lists the Sample employer with 2 workers' cases; its page lists the LMIA file and both worker cases.
Cost: US$0 (no model call; live AI off).

## Questions
* Question for the tech lead: https://github.com/expat-ready/xpatready/pull/7371 (draft) touches `samples/finished-story.json`; this PR keeps the employer data in `samples/employer-cases.json` and does not edit finished-story.json, so there is no file overlap. Recommendation: no baton needed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs1BAZDeqQN4v5g53T
