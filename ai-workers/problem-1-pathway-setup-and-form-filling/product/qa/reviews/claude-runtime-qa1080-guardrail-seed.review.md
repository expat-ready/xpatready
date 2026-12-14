# Review round 1: claude/runtime-qa1080-guardrail-seed at c0eaea2fc25fc96de680a96acc9fb01f37fbb75a

Row QA1080-GUARDRAIL-SEED (fixes QA-1080, the demo's guardrail scene) · base origin/main f1ef4a0286 · diff `git diff origin/main...c0eaea2f` (5 files) · reviewer: Claude, round 1, full review per root `REVIEW.md`.

**0 Important, 2 Nit, 0 Pre-existing**

A fix PR. For part (a) it fixes the root cause: the story now uploads the exact bytes that have a committed saved read and replays that read. Part (b) is not built, and the PR says so plainly.

## What I checked, from the code and one live run

* **Only the product's own routes.** The story calls the checklist-line upload door, `GET …/questionnaire?mode=agent` and `POST …/sections/:s/fill-from-documents` through `routesAt()` (`api/src/finished-story.ts:76-93`, `:376-385`). It writes nothing to the database directly.
* **No model call is possible on this path.** `readOnce` (`api/src/case-documents.ts:378-389`) refuses `live` before anything is read. The story sends `mode: "replay"`, which only calls `savedRead(sha256)`, a file lookup in `p2/runs` (`:121-126`). That function has no network code path. Nothing on this path writes to the spend ledger.
* **The uploaded bytes match the committed read.** I ran sha256 of `fundsPdf()` (`acceptance/lib/fixtures.ts:49`) under `tsx`. It gives `fca979324936220bc72b80415e2cf6a5f333b477851a476643d15176e07ad8c4`, which is the `document_sha256` in `prototype/p2/runs/studio-document-read-fca97932….json`. That file proposes `case.funds_available_cad` = 14200.00. The upload door hashes the bytes exactly as received (`case-documents.ts:312`), and `routesAt().upload` sends the Buffer unchanged (`finished-story.ts:88`).
* **Importing a test fixture from `api/src` is acceptable.** No lint, graph or standards rule forbids it. `acceptance/` ships in the image (`Dockerfile.dockerignore` leaves out only `studio/tests`, not `acceptance`). `fixtures.ts` has no side effects when it loads, and its only import (`p5/reader/mrz.ts`) is already in the image. It is the first `api/src` → `acceptance/` import, so see Nit 2 on the hidden coupling.
* **The stage after "record" cannot change filings, readiness or QA-1081's reads (the family case's readiness check).** It runs last (`finished-story.ts:375`). `fill-from-documents` creates only a `documentReview` with `readValue` rows in state `proposed`, plus an audit line. Readiness reads only `answerCheck` rows in state `open` (`readiness-inputs.ts:140`, `runtime.ts:755`). Those rows open only on Confirm & use, and nobody presses it. The documents stage still uploads one file per line, so the received counts are unchanged. Live run: the QA-1081 steps pass with the new stage in place.
* **The fail twins are honest.** The pass step needs exactly one waiting value, `fact === case.funds_available_cad`, `replayed`, `reader === "ai_vision"`, read through the drawer's own route (`GET …/proposals`, `case-documents.ts:557-563`). If the value is missing, the step fails. The body's mutation run shows this (0 values), and on main the family case has no read at all. The thin-case step is a negative control on another case: it shows the reader answers `[]` rather than `null`, so the pass step is not vacuous. The ledger unit twin (`check_pl2_golden.ts:56-61`) shows that one appended line changes the checksum.
* **The ledger check is sound but narrow** (`check_pl2_golden.ts:46,89,166`). The test and the server resolve `LEDGER_DIR` through the same `ledgerDirFrom(P2_LEDGER_DIR)` (`p2/policy.ts:36-46`), so when they share the environment they read the same file. See Nit 1 for its limits.
* **Part (b) is stated honestly.** The body's "Done when, line by line" says "(2) not built: blocked" and "PASS 2 / blocked 2". The stage's own `why` text says the same (`HELD.review`, `finished-story.ts:117-118`), and the stage reports `partial` even when the value is found. No file claims (b) is done. The PR changes no BACKLOG or BUGS line that would close the row.
* **Live run (mine).** I ran `zsh studio/tools/isolated.sh rv1080 4697 start PLATFORM_IDENTITY=local`, then `tsx --tsconfig api/tsconfig.json tests/check_pl2_golden.ts 4697 xr_studio_rv1080`. Result: **36 passed, 0 failed**, including the 3 QA-1080 steps, and `demo-golden.sh` PASS both times. I stopped the copy afterwards; :4697 is free. Live AI was off throughout, with no model call and US$0. I never used :4400.
* **House rules.** Sample labels and their basis are in `samples/finished-story.json` (AGENTS rule 4). No person's name is added. No new package. No schema change. Every file belongs to the row (judgement rule 12, every file in the diff belongs to the row). The REVIEW.md §9 judgement rules turned up nothing else.

## Findings

1. **Nit: the ledger check reads the test's ledger at one moment, not the server's at the end** (`tests/check_pl2_golden.ts:166`). Bug class: check reads the wrong state.
   * The comparison runs after the first reset only. The body says "identical before the first story load and after the second", but the second `golden()` run (`:170`) is never compared.
   * The test reads its own process's `LEDGER_DIR`. If the server copy was started with a different `P2_LEDGER_DIR`, the check passes without proving anything.
   * On the Mac, that directory is the shared `.tools/p2-ledger`, so another lane's approved paid run during this roughly 10-minute check would fail it falsely.
   * Fix: compare again after `again`, and say in the comment that the server must share `P2_LEDGER_DIR`. If the server's ledger is readable through the demo fingerprint (`api/src/demo.ts:553`), read it there instead.
2. **Nit: the demo now depends on a test-pack fixture's exact bytes, and nothing says so where those bytes are made** (`api/src/finished-story.ts:14`; `acceptance/lib/fixtures.ts:49`). Bug class: hidden coupling.
   * If someone changes a word in `fundsPdf()` for an acceptance pack, the sha256 changes. The guardrail value then silently disappears from the demo (the stage turns to "The document was not read"). Only `check_pl2_golden.ts` would catch it.
   * Fix: add one comment line at `fundsPdf` naming the committed read `fca97932…` and the finished story as consumers. A later row could move `textPdf` and `fundsPdf` into a shared samples module.

## Questions (left-out work, P-582: anything the PR leaves out is named for the Lead)

* Part (b), a saved AI review that replays on Review, plus Done-when line (2) and the rehearsal scene 9 note, is **not in this PR**. The row stays open for it, or the tech lead splits (b) into its own row as the body's Question 1 recommends. It needs one live review recorded with the founder's go-ahead and its cost shown first (P-110, P-295). Until then QA-1080 is only partly fixed and should not be marked closed.
* I agree with the body's Question 2: `check_demo_rehearsal_20261212.ts` scene 9 belongs to qa and waits on (b).

## Journey test (reviewer role)

Not walked, so no score. This diff changes no screen, only the demo seed and a check. The person-visible result (the Documents drawer showing CAD 14,200, "Replayed", "Differs from the current answer" and Confirm & use) comes from the existing drawer, which this PR does not touch. I checked it at the data level only, through the drawer's own route in the live run above. A browser walk of scene 9 belongs to qa's rehearsal re-walk once (b) lands.

Reviewer: Approve c0eaea2fc25fc96de680a96acc9fb01f37fbb75a

# Review round 2: claude/runtime-qa1080-guardrail-seed at 55509a70e72610b047192b16e21b65b55ec24c47

Diff only, per root `REVIEW.md` (P-277, P-293: round 2 looks only at the diff since round 1): `git diff c0eaea2f..55509a70` (3 files: `tests/check_pl2_golden.ts` +3, the PR body, and the round-1 review file). Reviewer: Claude, round 2.

**0 Important, 0 Nit, 0 Pre-existing**

## Round-1 findings

* **Nit 1 (the ledger was compared only after the first reset): fixed.** `tests/check_pl2_golden.ts:174` compares `ledgerSum()` with `ledger0` (taken at `:89`, before the first story load) again after the second `golden()` run (`:170`), inside the same `try`. The comment at `:172-173` gives the shared-`P2_LEDGER_DIR` condition and the Mac's shared-ledger caveat. I checked the comment's claim. `run-suites.sh:160` exports a scratch `P2_LEDGER_DIR`. `tools/isolated.sh:90` starts the server with `env … "$@"` and does not clear the environment, so a set `P2_LEDGER_DIR` reaches the server by inheritance. When the variable is unset, the test and the server resolve the same default through `ledgerDirFrom` (`p2/policy.ts`). The claim holds. The body now says "after the first reset and (since review Nit 1) after the second", which matches the code.
* **Nit 2 (a comment at `fundsPdf()`): declined, and the reason is accepted.** `acceptance/lib/fixtures.ts` is outside the row's Touch list. A changed `fundsPdf()` fails golden step (1) at once, and `finished-story.ts:14` names the coupling. A Nit does not block, and the declined reason is written in the PR body.

## Rest of the diff

* PR body: the count is now 37/0 (5 QA-1080 steps: 3 pass, 2 fail twins; I counted 5 `ok(` calls tagged QA-1080 in the file). The `SUITES_PENDING` placeholder is replaced by the four touched-file suites' results, each run at c0eaea2f. That is enough, because this push changes only one assertion in a test file and no app code. The answers to round 1 are recorded.
* The review file shows up in the diff because the builder committed round 1's review. Nothing in it changed.
* Not re-run by me. The change adds one assertion that uses helpers already exercised in round 1's live run (36/0 on :4697). The builder's evidence is 37/0 on a fresh isolated copy at this head. Live AI stayed off, with no model call, and I did not start anything on :4400.

## Journey test (reviewer role)

Not walked, so no score, as in round 1: this diff touches no screen.

Reviewer: Approve 55509a70e72610b047192b16e21b65b55ec24c47
