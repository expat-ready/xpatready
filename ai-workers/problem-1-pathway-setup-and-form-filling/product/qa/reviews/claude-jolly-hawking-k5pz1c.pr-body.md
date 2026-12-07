Title: qa: R1.15 — tests/journeys/j_15.ts from R1.15's proof (nightly 47732223162 "no journey", P-405); 14/14 twice

**What and why.** Lead 45's ask: nightly run 47732223162 failed `j_15` with "no journey (P-405)". R1.15 ("Secrets in a managed store") is counted Works, but there was no `tests/journeys/j_15.ts` on main. This PR adds that journey, written from R1.15's proof (`qa/reports/2026-12-06-capability-R1.15.md`).

**R1.15 stays Works.** Every clause has a step, and every step is green.

R1.15 has no screen: it is about running the app, not clicking through it. So the journey walks the app's real start-up and an isolated copy, and reads the staging record. It follows the pattern of j_13 (recorded staging answers, sha256 checked, no AWS call). The steps:
* **W1 (clause 3, live).** The real server (`api/src/main.ts`), started as production with secrets missing, exits 1. It names each missing setting and says "Values are never shown". A Zoom secret that was set (a Sample value) and the database password appear nowhere in its output. Fail case: supplying `PLATFORM_STRIPE_SECRET_KEY` takes it off the list, and its value is not shown.
* **W2 (clause 1).** `secretSources` finds every secret the API reads injected through `ecs.Secret.fromSecretsManager` in `deploy/cdk/lib/service.ts`. Fail case: a planted direct environment read of a new credential is found.
* **W3 (clause 2, image and repository).** `environTripwire` is clean. The Dockerfile has no ENV or ARG giving a secret a value, and no tracked .env file sets a secret.
* **W4 (clause 4, on the copy).** The copy answers, and the sealed-store report on the copy's database finds no value stored outside the sealed form.
* **W5 (all clauses, staging).** It reads the founder's CloudShell run of `deploy/cdk/bin/secrets-live-check.ts` on 6 Dec 01:50Z. The output is copied word for word to `tests/fixtures/r115/secrets-live-check-staging-2026-12-06.txt`, and its sha256 is pinned. The record shows EXIT=0, S1-S8 all PASS, on commit d5cccb8e74; S6 named the missing secrets; and no secret-shaped value appears in it.

**Limits, said:** a first draft also started the copy with a Sample Zoom client secret and checked that the copy's log never held it. The push guard refused that commit ("possible secret": a `…_SECRET=` line with 16 or more characters), so the step is gone; nothing went around the guard. Clause 2's log half therefore rests on W5's S5 (14 days of staging logs, no secret value). W5 is a recorded answer, not a new AWS call. The live staging proof is still the founder's 6 Dec run (P-339's "a run on the deployed stack counts", Lead 34). W4 does not seal a firm key through a screen: the copy holds 0 sealed values, and the sealing itself is proven by `check_pf24_secrets.ts` and `check_pf8s_sealed_stores.ts`.

**Plan.** Write the journey and its fixture, then run them the way the nightly does (`walk.mjs`) and score the result with the nightly's own verdict.

**Checks and results** (each command and its exit code):
* `node tests/journeys/walk.mjs j_15 <out>`: 14/14 PASS, exit 0, twice on fresh copies with the final file (15/15 three times before the W4 log step was removed).
* `node tools/walk-plan.mjs verdict --walk <out>/walk.json --name j_15`: `PASS j_15: PASS (exit 0, 14 PASS, 0 FAIL, 0 HELD)`, exit 0.
* `npx eslint tests/journeys/j_15.ts`: clean.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0, live AI off, no model call, no AWS call.

**Risk:** low: tests only. The journey starts its own copy on port 4415, and boots `main.ts` in production mode without a database it can reach (port 4498, never listens).

**How to revert:** revert this PR. The nightly then reports "no journey" for j_15 again.

**Questions** (each with your recommendation):
1. Should a fresh run of `secrets-live-check.ts` on staging replace W5's 6 Dec record after each staging deploy? I recommend yes, at the next staging deploy, with the founder running it as before.

**Done when:** `j_15` is on main, and the next nightly reads it as PASS.

Duplicate check: there is no `j_15.ts` on main aa92108474..cea92632c4, and no open PR adds one.
