Title: runtime: R1.54 — FO-6v part 2: BoldSign bound through the e-signature chooser, the webhook secret setting, the raw webhook body (QA-851)

**What and why.** R1.54 (e-signature with evidence) is Partial. Its narrowed Done when (P-916) needs a BoldSign sandbox signing that returns the signed file and its evidence into the person's documents. The BoldSign adapter has been on main since #4584 (FO-6v part 1), but nothing bound it. Only the fake was ever bound, so no sandbox signing could run, even with the key (QA-851, Gap, Major). This PR builds **FO-6v part 2**: BoldSign is chosen through the e-signature chooser, the webhook secret has a setting, and the webhook door reads the raw body, so BoldSign's signature is checked on the bytes it sent.

First line: no migration and no screen. One new optional secret setting (`PLATFORM_BOLDSIGN_WEBHOOK_SECRET`). One raw-body mount in `main.ts` (`/api/hooks/signing`, as Stripe's). One fix in the part 1 adapter, found by the new end-to-end test (below).

**What it does.**
* **Chooser** (`api/src/front-office/signing/choose.ts`, new). When `PLATFORM_BOLDSIGN_API_KEY` and `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` are both set, the server binds BoldSign in any environment (the founder's Mac runs the sandbox with `PLATFORM_ENVIRONMENT=local`), and the stand-in signing page is then not registered. Otherwise the fake stays, as before: on a lane copy with its stand-in page, elsewhere the process's default. When the key is set without the webhook secret, one start-up line names the missing setting (never a value).
* **Setting** (`config/settings.ts`). `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`: a secret, **optional**. The start-up refuses it without the API key, or when it equals the API key. Its shape (16 to 512 printable characters, no spaces) is a Sample rule, because the vendor's docs are not reachable from a cloud lane. It is optional because the deploy does not supply it yet. `deploy/cdk/lib/service.ts` is a pipeline file, so this PR leaves it alone (question 1), and staging keeps starting on the stand-in.
* **Raw body** (`signing/hooks.ts` `signingRawBody`, mounted in `main.ts` before the JSON parser, 1 MB). The door gets the provider's bytes as a Buffer. JSON.stringify of the parsed object would not keep BoldSign's spacing, so a vendor call through the old JSON path fails its signature (400).
* **Adapter fix** (`adapters/boldsign.ts`; found by E3, red first). The receipts table (`fo_signing_hook_receipt`, FO-6's migration) keeps event names in lower case (`^[a-z][a-z_.]{0,59}$`). Part 1 passed BoldSign's `Signed` through as it is, so every verified BoldSign event hit the database check, and the answer was a 409 that the vendor would retry for ever. Now `Signed` is stored as `signed`. An event id the table cannot hold is refused as not the vendor's (400), never a 409.
* `tests/lib/boldsign-stand-in.ts`: the stand-in vendor, moved unchanged out of `check_fo6v_adapter.ts` so both suites answer with the same SDK-shaped replies.

**Plan (as built).** Files: `choose.ts` (new), `features/front-office-signing.ts` (uses the chooser), `hooks.ts` (+ `signingRawBody`), `main.ts` (1 line), `config/settings.ts` (setting, field, two cross rules), `adapters/boldsign.ts` (event name lower case, event id pattern), `deploy/RUNBOOK-secrets.md` (the setting's row), `tests/check_fo6v_bind.ts` (new), `tests/lib/boldsign-stand-in.ts` (moved), `tests/check_fo6v_adapter.ts` (imports it), row files `front-office/MODULE.rows/FO-6v-2.md` and `platform/MODULE.rows/FO-6v-2.md`.

**Done when** (each line names its test, `tests/check_fo6v_bind.ts`; each rule has a pass and a fail):
* A valid signed BoldSign webhook stores the signed file and the evidence on the person: E3. The client's and the firm's Signed events, then Completed, each sent over HTTP with BoldSign's own spacing, give SIGNED; the sealed file and the audit trail are stored, each sha256 matching; the evidence is on the retainer's person.
* A bad signature is refused and stores nothing: E2. A wrong secret, an altered body or no signature → 400, no receipt, the signer unsigned. The same call re-serialised by a JSON parser → 400 (why the raw body matters). A correct signature 10 minutes old → 400.
* A replayed event is ignored: E4. Completed replayed → 200 duplicate, one evidence row, no second download, no new receipt; the client's Signed replayed → duplicate, still two signature audit lines.
* No key or token in any log: E5. Console, the PF-23 logger's sink, stdout and stderr hold no API key, webhook secret, signature or X-API-KEY header (with a pass line proving the capture works).
* The chooser binds BoldSign only with both secrets: C1, C2. Settings: S1, S2.
* Green `ci`, `pr-rules` and Claude Approvals; Claude Code Review passing (outside service, secrets).
* Then (not this PR): the Mac sandbox run, j_54 W1 on BOLDSIGN with the founder's sandbox key from Secrets Manager.
* Stop after 3 tries on any step.

Mutation: `signingRawBody` mounts nothing (the JSON parser's object reaches the door) -> tests/check_fo6v_bind.ts fails (exit 1; 18 passed, 7 failed: E3's signed events refused 400)
Mutation: the adapter keeps BoldSign's event name as sent (`providerType: j.event.eventType`) -> tests/check_fo6v_bind.ts fails (exit 1; 18 passed, 7 failed: E3 409 CHANGED, the receipt's database check)

**Checks and results** (own scratch databases, live AI off, US$0, never :4400):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo6v_bind.ts`: first full run 18/23 (E3 red: the receipts' event name check, the finding above), then 25/25, exit 0.
* `check_fo6v_adapter.ts` after moving the stand-in: 54/54, exit 0 (as on main).
* `run-suites.sh --changed origin/main..HEAD` selected every suite (`main.ts` is shared), so it was stopped. The touched files' 15 suites run with `--only` (signing, the config loader, the secrets checks): results posted as a PR comment when they finish.
* `graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 413 = 413, exit 0.

**Questions for the tech lead.**
1. **The deploy's secret.** `deploy/cdk/lib/service.ts` does not inject `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`. Until it does, staging and production stay on the stand-in, and that start says so by name. Recommendation: a founder-merged pipeline PR that adds `xr/staging/PLATFORM_BOLDSIGN_WEBHOOK_SECRET` (made at BoldSign's webhook settings, encrypted with the stack's key) to `STAGE_SECRETS`. Then a one-line change makes the setting required in test and production (`opt` → `s`).
2. **The Mac sandbox run (j_54 W1).** On the Mac: export the sandbox key and a webhook secret, start a copy, point a BoldSign sandbox webhook at `/api/hooks/signing/boldsign` (it needs a public address: a tunnel, or staging after question 1), then sign. Still owed to that run, as in part 1: which signer an event names, whether a placed signature field is needed, the label filter's form, the event id's form (now refused unless it fits the receipts' pattern), and how the public signing page frames BoldSign's link (frame policy).

**Not done here:** `qa/built/R1.54.md`. R1.54 still needs the Mac sandbox run, so no `Completes:` line.

Explainer
* What changed: when the server has both BoldSign secrets, a retainer sent for signature now goes to BoldSign, and BoldSign's "signed" and "completed" calls bring the signed file and its evidence back onto the person.
* Why: the BoldSign connection was built but never switched on, so R1.54's sandbox signing could not run (QA-851).
* What could break: without both secrets nothing changes (the stand-in as before). The signing webhook now reads raw bytes. The fake's own calls are the same bytes as before, so its suites are unchanged. A BoldSign event name is stored in lower case.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-6v, "part 2", BoldSign, chooser), open PRs (none for FO-6v part 2; #5038 is qa's record naming the gap, QA-851), `main`'s code (`boldSignSigning` called only by its test; `features/front-office-signing.ts` binds only the fake) and `qa/BUGS.md` (QA-851 on #5038's branch: this part); none

Docs read: express@5.2.1 (through @nestjs/platform-express@11.2.12) `express.raw` — none new: the same call and options as `stripeRawBody` and `connectRawBody` on main (no new library API)

Cards: row files `api/src/front-office/MODULE.rows/FO-6v-2.md` and `api/src/platform/MODULE.rows/FO-6v-2.md` (entry points, test).

Cost: US$0, live AI off. The sandbox key stays in Secrets Manager and on the founder's Mac; the tests use made-up keys only.
