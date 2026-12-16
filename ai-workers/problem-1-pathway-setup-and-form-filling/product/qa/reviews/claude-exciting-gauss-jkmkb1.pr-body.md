**What and why.** GJW-2 (BACKLOG row GJW-2; P-1001 (1): GJ10–15 in Release 1 scope 1; after GJW-1 #6412). This adds golden-journey packs for GJ15 and GJ11, and GJ10–GJ15 rows in the scorecard:
* **GJ15, firm data export on exit:** j_22 then j_97, with the downloaded zip opened and read.
* **GJ11, a form to an IRCC-ready PDF:** on one isolated copy, live AI off. The Adobe Validate step is a Mac step the desk walks with the founder.

qa lane: no app code changes. The one real bug is logged in qa/BUGS.md.

**Plan.**
* Kit: a `pack` step kind. An acceptance pack, `studio/acceptance/<id>.test.ts`, runs on the shared copy with the copy's port and database, through `pack-run.ts`.
* The runner stops its current step on a signal.
* The GJ15 and GJ11 packs, the scorecard rows, and the report `product/qa/reports/2026-12-11-capability-GJW-2.md`.

**Checks and results** (each command and its exit code):
* `tsx studio/tests/check_gj_packs.ts`: **exit 0, 35 PASS 0 FAIL**.
  * A mutation naming a missing walk fails (G5), and so does one naming a missing acceptance pack (G22).
  * Giving a pack the walk's arguments, or the base environment, makes G23 fail.
  * Deleting `pack-run.ts`'s exit line makes G23d fail.
* `node studio/tests/journeys/golden/run-gj.mjs GJ15` (cf7bbb3e6): **exit 0, 2/2 steps, 24 PASS 0 FAIL, 365 s**.
  * Reset PASS.
  * j_22: 12 PASS 0 FAIL, including the zip opened and read.
  * j_97: 12 PASS 0 FAIL.
  * GJ15 is now `passing: true`, and the nightly list is 15 walks.
* `node studio/tests/journeys/golden/run-gj.mjs GJ11`: **exit 1 after 3 tries, so I stopped, as the row says.**
  * Try 1: C7.1 12 PASS 0 FAIL, then a hang (a kit fault, fixed by `pack-run.ts`).
  * Try 2 (43df43f05): 4/5 steps, 81 PASS 2 FAIL.
  * Try 3 (a04916065): 4/5 steps, 82 PASS 1 FAIL: C7.1 12/0 · C7.2 11/0 · C7.6 27/0 · **C8.3 24 PASS 1 FAIL (C8.3-14)** · C7.10-screen 8/0.
  * C7.6 alone passes 27/27, both on a fresh checkpoint copy and on the golden reset.
* **Every GJ11 failure is QA-1076** (Bug · Minor, the local `x-actor` path).
  * C7.6 and C8.3 each give the simulated client a case in a different firm.
  * After the first of them, the other's "a client is refused (403)" step gets 409 "More than one firm".
  * The tech lead keeps it Minor and adds the runtime row that turns GJ11 green. GJ11 stays `passing: false`.
* Fresh Opus reviewer (P-303), four rounds: round 1 Request changes (7 findings, all fixed), then Approve in rounds 2, 3 and 4. Round 4 approved head 8692d75f9b with no findings.

**Before and after:** nothing visible

**On the demo:** nothing (no run on :4400)

**Cost:** US$0 (live AI off, no keys)

**Risk:** low. Only test tooling and records change. GJ15's two walks join the nightly walks.yml dispatch (15 walks, of at most 20).

**How to revert:** revert this PR.

**Questions** (each with your recommendation): answered by the tech lead on the PR (QA-1076 stays Minor; GJ11 waits for a green run on one copy).

**Done when:** `check_gj_packs.ts` exits 0 ✔ · `run-gj.mjs GJ15` exits 0, with step counts ✔ · GJ11 has step counts and each failure is a logged bug (QA-1076) ✔ · the scorecard lists GJ10–15 ✔.

Duplicate check: GJW-1 (#6412) built the kit and the GJ4 and GJ6 packs. No other open PR adds GJ15 or GJ11 packs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTCo2DY1utFxBeq8RA
