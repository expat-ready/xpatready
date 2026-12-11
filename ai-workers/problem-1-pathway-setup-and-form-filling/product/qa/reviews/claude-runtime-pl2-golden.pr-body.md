## Explainer
What changed: one command, `bash studio/tools/demo-golden.sh [port]`, puts a local demo copy back to the finished story and takes walk leftovers off the Sample firm's board, then checks the result and stamps it. The Demo menu gains a "Last reset" line (when the demo was last reset, and whether the golden check passed after it).
Why: PL-2 (G3 in `design/production-look-research-2026-12-08.md` §3): the 8 Dec walk found the finished story not loaded on the copy an investor would see, and a walk's "(Sample)" prospect left on the pipeline.
What could break: nothing that runs today. The command refuses (403) unless the copy runs with `PLATFORM_ENVIRONMENT=local` in the demo workspace; the existing Reset, Reset to the six and Load the finished story are unchanged. The Demo menu reads one more small route when it opens.

## What and why
Backlog "Third track" PL-2 (G3, runtime + tooling), brief from Lead 56 (L-PL2).
1. `tools/demo-golden.sh [port]` (default 4400): asks the copy whether it may run (`GET /api/demo/golden` → `allowed`), runs Demo › Load the finished story with RESET (it empties the demo first: the reset, IR-2c's front office, IR-2d's documents and fee receipts), waits for it, then calls `POST /api/demo/golden/finish`. Exit 0 only when the check passes; exit 3 when no local demo copy answers (nothing changed).
2. `POST /api/demo/golden/finish` (`api/src/demo-golden.ts`, logic in `demo-golden-check.ts`):
   * **Walk residue:** every open lead and open prospect of the Sample firm that the IR-2c seed did not write (its fixed `requestId`s) is closed (lead) or marked lost (prospect) through the front office's own services as the firm's Owner, with the firm's first reason and a "Demo golden reset" note, so each writes its audit line and event. **Nothing is deleted:** a reset never deletes front-office rows (IR-2c, Lead 44), their links are Restrict and audit lines are insert-only.
   * **The check:** values in ≥ 4 working pipeline stages; the family case has ≥ 3 of its filings submitted (a recorded submission); no open lead or prospect name matches `samples/demo-residue-names.json` (data, test words only).
   * **The stamp:** one line in `var/golden-log.jsonl` (git-ignored, as `reset-log.jsonl`).
3. `GET /api/demo/golden`: the last reset's time (from the existing `reset-log.jsonl`), the last golden finish and its check, and `allowed`. The Demo menu shows "Last reset: 8 Dec, 04:05 · golden story checked".
4. **Never a non-demo database:** `goldenRefusal()` reads `PLATFORM_ENVIRONMENT` at each call: anything but `local` (test, production, unset) → 403; a non-demo workspace → 403. The tool only calls `http://localhost`.
5. **Nightly proof:** `tests/check_pl2_golden.ts` is a regression suite with a usage line, so `nightly.yml` runs it every night on main with every suite (no workflow file changed).

## Plan
As built above; no migration, no new library, no shared contract changed. `demo-front-office.ts` only exports `ownerContext` (was private) so the sweep acts as the same Owner the seed does.

## Done when; stop after 3 tries on any one failing check
Done when (each line names its test, `tests/check_pl2_golden.ts`):
* after a reset the pipeline shows 4 stages with values → "PL-2 pass: the pipeline has values in >= 4 stages";
* the case shows ≥ 3 of 4 submitted → "PL-2 pass: the family case has >= 3 of its filings submitted";
* no name matches the test-residue list → "PL-2 pass: no open lead or prospect name matches the residue list" and "the Owner's board (the screen's read) shows no residue name"; fail side: "before the sweep the check finds the residue names and is not ok";
* a nightly job proves it → the suite is in the nightly full set (every suite with a usage line);
* never against a non-demo database → "PL-2 fail: PLATFORM_ENVIRONMENT=test / production / unset refuses", "local but not the demo workspace refuses", "the command against a port where no copy answers exits 3";
* the "Last reset" line → "PL-2 pass: GET /api/demo/golden gives the Last reset time and the golden check" and the walk at 1440 px below.

Mutation: demo-golden-check.ts sweepResidue skipped (return early) -> "PL-2 pass: no open lead or prospect name matches the residue list" fails (exit 1)
Mutation: demo-golden-check.ts goldenRefusal returns null always -> "PL-2 fail: PLATFORM_ENVIRONMENT=test refuses" fails (exit 1)

## Checks
* `tsx studio/tests/check_pl2_golden.ts 4691 xr_studio_pl2_golden` on a fresh isolated copy (`PLATFORM_IDENTITY=local`): **21 passed, 0 failed (exit 0)**. The command's own output there: "residue: 1 leads closed, 1 prospects marked lost · pipeline: values in 4 stages (CONSULT, ENGAGED, PROPOSAL, QUALIFIED) · case: 3 of 4 filings submitted · residue names left: none · PASS".
* Earlier tries, said: try 1 failed on "an ENGAGED lead counted as on the board" (the check now reads OPEN leads, as the Leads list does) and on the suite's own client not seeing walled filings (it now reads the server's check); try 2 hit EPIPE on an idle keep-alive socket after the minutes-long command (one retry on a connection error only). One run lost its database to a session restart (no code cause).
* Mutations, each run and caught, then reverted: `goldenRefusal` returns null → the 4 refusal checks FAIL (exit 1); `sweepResidue` returns before any change → "the one command exits 0", "no open lead or prospect name matches", "the Owner's board shows no residue name", "closed or lost", "audit line" and "GET /api/demo/golden … golden check" FAIL (exit 1).
* Suites my files touch (`run-suites.sh --changed` selects ALL because `web/src/App.tsx` is shared, so by their usage lines): `check_ir2c_demo_front_office.ts` PASS 16/16, `check_c102_finished_story_refusals.ts` PASS 20/20, `check_demo_menu_browser.ts` PASS 9/9, `check_d1_reset_to_six_browser.cjs` PASS 25/25 (exit 0 each run). Tonight's failed batches: not read from this lane (no run list access here); none of these suites was named in the brief.
* Walk at 1440 px (configuration author, isolated copy after the golden run): Demo menu opened, last line "Last reset: Dec 7, 11:28 PM · golden story checked", no page error (exit 0); screenshot `studio/var/pl2/pl2-demo-menu-1440.png` (git-ignored, on this copy).
* `typecheck.mjs` (CI's step, 12 GB heap): PASS, no new type errors (api 15 known, web 0), exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base (exit 0).
* No migration (none needed; no stamp taken).

Flaky-reason: tests/check_pl2_golden.ts polls the finished-story job every 3 s until GET /api/demo/status leaves "running" (a 202 job, as check_ir2d_finished_documents.ts polls it), bounded at 15 minutes with a FAIL; the one retry in its fetch helper is on a connection error only (an idle keep-alive socket after the minutes-long command), never on an HTTP answer.

## CS-W3 census (round 2, Lead 72's ruling on #5873)
`api/src/demo-golden-check.ts` reads `filing` (a walled case table), so `tests/check_csw3_firm_scope.ts`'s census failed on the old head (pr-suites part 5: "extra": demo-golden-check.ts). It is now on SETS_FIRM (it reads only inside `withFirm`, the firm named in the filter, no start-up or timer entry), and the census counts move 67 → 68 files and 11 → 12 SETS_FIRM. One shared suite touched for this, its own lines only.

## Coordination
IR-2b (realistic names, lane session_0193mKoxKaYEvM1EJbFmm19Q): this PR reuses the IR-2c seed file (`samples/demo-front-office.json`) and the finished story as they are; it forks no seed and writes no name. Whichever lands second merges main.

## Questions
None. One choice said, not silent: "removes walk residue" is done by closing or marking lost (off the board and the Leads list, kept in Closed and Lost with an audit line), not by deleting rows, because front-office rows are never deleted by a reset (IR-2c) and are Restrict-linked. If the Lead wants hard deletes, that is a new row with a database path for the audit trail.

Duplicate check: searched BACKLOG.md (PL-2, G3; IR-2b/2c/2d are the seeds this reuses), history/BACKLOG-done-*.md ("golden", "Last reset": none), open PRs (search "golden", "PL-2", "Last reset", "residue": none), main's code at 0fed41941 (`golden-log`, `demo-golden`, "Last reset": none; `reset-log.jsonl` exists and is reused); none.
Docs read: none (no new library API: NestJS controllers and ModuleRef as `demo.ts`; Prisma reads as `demo-front-office.ts`).
Cost: US$0 (no model call; live AI off). Context share: about 45% of this session.
On the demo: open Demo (top right): the last line reads "Last reset: …". Run `bash studio/tools/demo-golden.sh` on the Mac's demo copy to put it to the finished story; the line then adds "golden story checked".
Card unchanged: the row's items are in `api/src/MODULE.demo.rows/PL-2.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow9ghEkqDinnEzZuAd
