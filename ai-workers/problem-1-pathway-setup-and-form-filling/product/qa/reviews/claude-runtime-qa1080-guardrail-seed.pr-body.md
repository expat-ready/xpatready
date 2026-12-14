Title: runtime: QA1080-GUARDRAIL-SEED — after the golden reset one document value waits for Confirm & use (R1.99, C6.5)

**What and why.** QA-1080 (Gap · Major, demo rehearsal of 12 Dec, scene 9): on the golden copy the guardrail scene had nothing to show: no value read from a document waited for "Confirm & use", and no saved AI review existed for the family case's forms. This PR seeds part (a) through the product's own routes and asks the tech lead about part (b), which cannot be seeded without a model call.

(a) In the finished story's "documents" stage the principal's proof of financial support is uploaded as the synthetic statement whose saved AI read is already committed (`prototype/p2/runs/studio-document-read-fca97932….json`, recorded 9 Nov; `acceptance/lib/fixtures.ts` `fundsPdf()` makes its exact bytes, so one maker of them). A new last stage, "guardrail", runs "Fill this from documents" on the section that asks `case.funds_available_cad` in replay mode: the saved read is replayed at US$0 and proposes CAD 14,200 (the Sample family answered 5,000, so the drawer also shows "Differs from the current answer"). Nobody presses Confirm & use, so the value waits for a person. It runs after the record, so the filings, reviews and readiness are unchanged (QA-1081's reads still pass).

(b) **Not built: blocked.** On a fresh isolated copy after `demo-golden.sh`, `POST /runtime/cases/<family>/review-runs/plan` for each family member's IMM 5257 answers `replay_available: false`, "IMM 5257: No saved review of this form edition with these values yet." The only saved reviews (`p2/runs/studio-form-review-imm-5257-09-2023-{0b775139,d5c57403,e88a4b5b}-…`) are of other sheets (the pack's fixture and the configured checkpoint before the move to release 2). A saved review of the story's final values needs one live review recorded (cost first, the founder's go-ahead, P-110, P-227, P-295); this lane's brief forbids a model call. The story's guardrail stage says so in its own words (`HELD.review`), never faked. See Question 1.

**Plan.** (1) `samples/finished-story.json` gains `saved_read` (document type, fact, file name; Sample, with its basis). (2) `api/src/finished-story.ts`: the documents stage uploads `fundsPdf()` for the first proof-of-funds line; the new "guardrail" stage replays its saved read and leaves it proposed; a refusal is said, never thrown. (3) `tests/check_pl2_golden.ts` gains QA-1080's steps with fail twins. (4) Module row page `api/src/MODULE.demo.rows/QA1080-GUARDRAIL-SEED.md`.

**Done when** (the row's own column): `tests/check_pl2_golden.ts` gains, each with a fail twin: after `demo-golden.sh`, (1) one Documents line of the family case holds a proposed value awaiting Confirm & use; (2) Review on one family form shows findings marked Rules or AI and the words "Replayed" and "replayed: US$0"; (3) the ledger's total is unchanged by the reset. (1) and (2) FAIL on main 96c929c9b. `check_demo_rehearsal_20261212.ts` scene 9's note reads "the replayed AI words show".

Stop after 3 tries on the same failure, then a question for the tech lead on this PR.

**Checks and results** (live AI off, no model call, US$0), each on a fresh isolated copy built from this branch:
- `tests/check_pl2_golden.ts 4691`: **37 passed, 0 failed**, exit 0 at the round-1 fix (36/0 at c0eaea2f; 5 new QA-1080 steps: 3 pass, 2 fail twins; `demo-golden.sh` ran twice in it, PASS both times). Tries on this step: 1 harness error (tsx without `--tsconfig api/tsconfig.json`), 1 fail (the read walked each person's sections and a route refused: answered `null`; fixed by one `GET /proposals` as the case's officer, QA-1081's reader), then pass.
- The story's own result on that copy: stage "guardrail" `partial`, "One value from a saved AI read (replayed, US$0) waits for Confirm & use; it differs from the current answer, so Confirm & use would open a check", with (b) said in its why.
- Mutation run (the guardrail stage's replay replaced by a refusal, server restarted, `demo-golden.sh`): `demo-golden.sh` PASS (exit 0) but `GET /runtime/cases/<family>/proposals` gives **0** waiting replayed values, so step (1) fails, as on main (on main f1ef4a0286 the same read gave 0 before this change).
- Spend ledger: `spend.jsonl` checksum identical before the first story load, after the first reset and (since review Nit 1) after the second (step (3)). The check reads the ledger through `P2_LEDGER_DIR`, as the server does when both share it (run-suites and isolated.sh); on the Mac's shared ledger another lane's approved paid run during the check would fail it.
- Part (b) probe on main's story (fresh copy, `demo-golden.sh` exit 0): `review-runs/plan` for each of the 4 family members' IMM 5257: `replay_available: false`, "No saved review of this form edition with these values yet."
- `tests/check_c102_finished_story_refusals.ts`: 20 passed, 0 failed, exit 0; `tests/check_ir2d_finished_documents.ts`: 10 passed, 0 failed, exit 0; `tests/check_m4_demo_smoke.ts`: 13/13, exit 0; `tests/check_c102_copy_values.ts`: 19 passed, 0 failed, exit 0 (each on its own fresh copy, at c0eaea2f).
- `bash product/tools/run-suites.sh --changed` would select ALL (`finished-story.ts` is shared), so per `/next` §4 only the suites of the touched files ran, above; the PR's GitHub check runs the rest.
- `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0). `count-any.mjs --against origin/main`: 413, the same as the base.

Done when, line by line: (1) PASS (and it fails on main, the mutation run); (2) **not built: blocked** (no saved review of these values; a live run is outside this brief; Question 1); (3) PASS; rehearsal scene 9's note: not met (it waits on (2); Question 2). **PASS 2 / blocked 2.**

Mutation: the guardrail stage's replay removed -> tests/check_pl2_golden.ts "QA-1080 pass: one Documents value ... waits for Confirm & use" fails (0 values waiting).

**On the demo:** after `bash studio/tools/demo-golden.sh` on :4400, as the Case officer open the family case › Documents › "Fill this from documents" on the visit details (or the Documents drawer): the proof of funds block shows CAD 14,200 "Replayed", "Differs from the current answer", and the Confirm & use button.

**Cost:** US$0 (a replay; the spend ledger file is byte-identical before and after the reset). **Context share:** about 35% of this session.

**Risk:** low. Demo story only; one more stage at the end, after the record; the golden check is stricter.

**How to revert:** revert this PR.

**Explainer**
What changed: the demo's finished story now leaves one value, read from a Sample proof of funds by a saved AI read (replayed at no cost), waiting for a person's Confirm & use.
Why: the demo's guardrail scene had nothing to show.
What could break: nothing outside the demo story; the golden check now also fails if that value is missing or the spend ledger moves.

Docs read: none (no new library API)

Card unchanged: no entry point, table or invariant of `MODULE.demo.md` changes (no AI is called: the replay reads a committed saved read); the row's test is listed in `MODULE.demo.rows/QA1080-GUARDRAIL-SEED.md`.

Duplicate check: searched BACKLOG*.md (only this row; IR-2d and SE-1 named by the row, neither proposes a value), open PRs (none names QA1080, QA-1080, guardrail, golden or finished story; #7051 and #6912 are qa golden-journey walks), remote branches (none for this row), `qa/BUGS.md` (QA-1080 itself); none.

**Questions for the tech lead** (each with a recommendation):
1. Part (b), a saved AI review that replays on Review, needs one live form review of the story's final IMM 5257 values recorded on the Mac (about US$1.06 usual, US$4.80 worst, per the plan card; the founder's go-ahead per paid run, P-295). Recommendation: split (b) into its own row (record one live review of one family member's IMM 5257 after `demo-golden.sh`, then add the story's replay and the check's step (2)); merge this PR as part (a). Until then scene 9 keeps its re-worded "Prepared by · Reviewed by" words (QA-1080's re-walk of 12 Dec).
2. `check_demo_rehearsal_20261212.ts` scene 9's note looks for "Replayed" on the case page's Review section; with (a) the "Replayed" pill shows in the Documents drawer, not Review. Recommendation: leave the qa check as it is until (b) lands; it is qa's file and outside this row's Touch list.

**Review round 1** (`qa/reviews/claude-runtime-qa1080-guardrail-seed.review.md`, on c0eaea2f): Approve, 0 Important, 2 Nits.
- Nit 1 (the ledger was compared only after the first reset; the body said "after the second"): fixed; a second comparison after the second run, with a comment on the shared `P2_LEDGER_DIR`.
- Nit 2 (a comment at `fundsPdf()` naming the saved read and the story as its users): not done: `acceptance/lib/fixtures.ts` is outside this row's Touch list; a changed `fundsPdf()` already fails this PR's golden step (1) and C6.5-21b, and `finished-story.ts:14` names the coupling.
