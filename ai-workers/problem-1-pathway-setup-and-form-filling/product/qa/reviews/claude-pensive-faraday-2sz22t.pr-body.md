Title: runtime: R1.15 — PF-8s part 1: sealed-store registry, report, secret sources and environ tripwire

**What and why.** R1.15 (running it: secrets in the managed store) is proven by checking what main already does, not by rebuilding it (BACKLOG PF-8s). This is **part 1, the app side**: the list of where sealed values live, a guard that keeps that list true, a read-only count of sealed values by format, the list of every secret setting the code reads with its cloud source, and the tripwire for the runbook's open "Known limit". No live AWS call; part 2 (the judge and the live check, about 550 lines) and part 3 (the founder's run on the Mac) come after.

First line: no migration, no shared contract changed. New files only, plus two paragraphs of `deploy/RUNBOOK-secrets.md`.

**Plan (as built).**
* `api/src/platform/secret-box/stores.ts` (new):
  * `STORES`: every (table, column) holding a SecretBoxPort sealed value; today `msg_mailbox.credential` (PF-19m). FO-3s1, PF-19mc and FO-3v each add one line.
  * `registryFindings`: reads `prisma/schema/*.prisma`. A `String` column whose name says credential, secret, password, api key, access token or refresh token must be in `STORES`. Names ending `Hash` or `Sha256`, and `publicToken`, are left out. Every registered store must be a `String` column.
  * `sealedCheckFindings(db)`: proves each store's CHECK on a migrated database, not by reading SQL text (review round 1, I1). Each CHECK on the column alone is copied onto a one-column temporary table. The store passes when one CHECK refuses every unsealed probe value with 23514 and admits a `sb1.v<n>` and a `fake1.v<n>` value of the real box's shape. It runs in a transaction that is rolled back.
  * `sealedStoreReport(db)`: one read-only transaction, rolled back. It counts per store by format only: `sb1` by key version, `fake1`, `other` and `empty`. An "other" row gives its id only, never a value. It reads every firm's rows as a superuser or BYPASSRLS role, or as xr_app through `SET LOCAL ROLE xr_staff_bypass`. A reader that forced row-level security would show no rows to is reported `blind`, never a silent 0.
  * `sealedStoreVerdict`: the PASS/FAIL lines part 2's S7 will use. A `fake1` value fails in production, and so does a key version not in the ring, an `other` value or a blind store. No rows at all gives "PASS: no sealed value stored yet (0 rows in N stores)".
  * `secretSources`: every secret setting the loader reads, plus every secret-shaped `process.env.NAME` / `env.NAME` read in `api/src` and `deploy/container-entry.mjs`, each with its source. For a setting injected from Secrets Manager, the source is the `xr/<stage>/<secret>` name read from `deploy/cdk/lib/service.ts`. Otherwise it comes from `DIRECT_READS`, or "optional, the app starts without it". A name with no source is a finding.
  * `environTripwire`: fails while the Dockerfile installs python3, poppler-utils, qpdf, ghostscript or libreoffice (or uses a python base image) and `service.ts` still injects secrets by `ecs.Secret.fromSecretsManager`. The failure names RUNBOOK §1's known limit and its two ways out.
* `tools/sealed-store-report.ts` (new, in the image as `tools/` is): prints one JSON line of counts (`DATABASE_URL`, read once and removed from the environment). `--sources` prints the secret-source list with no database. Exit 0 when read, 1 when `--sources` has a finding, 2 when the read failed (only the error code is printed).
* `deploy/RUNBOOK-secrets.md`: §1's known limit points to the tripwire. §4 step 3 names the report command, and step 4 can check with it.
* `api/src/platform/MODULE.rows/PF-8s.md`: the entry points and the test (card unchanged otherwise).

**The secret settings the code reads, with their source** (from `tsx tools/sealed-store-report.ts --sources` on this branch):
* AWS Secrets Manager, injected into the service task (`deploy/cdk/lib/service.ts`):
  * APP_DATABASE_URL: `xr/<stage>/APP_DATABASE_URL`
  * DATABASE_URL: `xr/<stage>/DATABASE_OWNER_URL`
  * PLATFORM_BOLDSIGN_API_KEY, PLATFORM_FILES_LINK_KEY, PLATFORM_SECRET_BOX_KEYS, PLATFORM_STRIPE_SECRET_KEY, PLATFORM_STRIPE_WEBHOOK_SECRET, PLATFORM_ZOOM_CLIENT_SECRET, PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: each from `xr/<stage>/<the same name>`
* Not set in the cloud task (optional; the app starts without them): PLATFORM_LOCAL_SECRET, PLATFORM_SYSTEM_LOCAL_SECRET, PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET
* Not set in the cloud task; a random key is made for each process at start: CASE_PREVIEW_LINK_KEY, FO_FILES_LINK_KEY, FO_FORM_STAMP_KEY
* STRIPE_TEST_SECRET_KEY: the engineer's own shell, for the Stripe test-account setup command only; never in the cloud task
* STUDIO_WORKSPACE_KEY: not a secret, the demo workspace's name

**Done when** (part 1; each line has a passing and a failing case in `tests/check_pf8s_sealed_stores.ts`, 31 checks):
* **Registry:** main's schema passes with `msg_mailbox.credential` registered. Each of these fails, naming the table and column:
  * a planted `accessToken String` column;
  * a planted `apiKey String?` column;
  * the store taken out of the registry;
  * a registered column that is not in the schema.
* **The CHECK, on the migrated scratch database:** after every migration on main it passes. Each of these planted migrations fails, naming `msg_mailbox.credential`. Each runs in a transaction that is rolled back:
  * the CHECK dropped;
  * the CHECK dropped by `ALTER TABLE IF EXISTS "public"."msg_mailbox"`;
  * the column dropped and re-added as plain `TEXT`;
  * a pattern ending `|.*`;
  * `OR true`;
  * `OR LIKE '%'`;
  * a CHECK that refuses the real box's values too.

  `tokenHash`, `linkTokenSha256`, `publicToken` and `secretHash` do not trip it.
* **Report:** on a scratch database with every migration, the Sample firms and one `sb1.v2.` and one `fake1.v1.` value (both made by the run), the report prints `"sb1":{"2":1},"fake1":1,"other":0,"empty":0` and no part of either value. The verdict:
  * fails `fake1` 1 in production and passes `fake1` 0;
  * fails a version not in the ring, naming it;
  * gives zero rows the "no sealed value stored yet" line, never a bare PASS;
  * counts an unsealed value (planted past the dropped CHECK) as `other`, with its row id only, and fails it.

  Read as xr_app (through the bypass role) the report counts every firm's rows. A reader without it is `blind` and fails. Nothing is written.
* **Tripwire:** main's Dockerfile passes. Each of these fails, naming the runbook's known limit and its two ways out:
  * a planted `apt-get install -y poppler-utils`;
  * a planted `python3` with `qpdf`, over continued lines;
  * `python3.11`;
  * a python base image, also named in full as `docker.io/library/python:…`.

  A comment does not trip it. With no `fromSecretsManager` left in `service.ts`, poppler-utils is allowed. The runbook points to the tripwire.
* **Sources:** every one of the loader's 11 secret settings and APP_DATABASE_URL is listed with a source, and there are no findings. Each of these fails, naming the setting:
  * a planted `process.env.PLATFORM_NEW_PARTNER_API_KEY` read;
  * a planted `const { PARTNER_DB_PASS } = process.env`;
  * a required secret taken out of `service.ts`'s list.
* Green `ci`, `pr-suites`, `pr-rules` and Claude Approvals.
* Stop after 3 tries on any one failing check, then ask the tech lead.

Mutation: credentialShaped without "accesstoken" -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the planted accessToken line and the credentialShaped line red)
Mutation: sealedCheckFindings never tries the unsealed values (the PLAIN loop removed) -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the `|.*`, OR true and LIKE '%' lines red)
Mutation: sealedCheckFindings never tries the sealed values (the SEALED loop removed) -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the "refuses the real box's values too" line red)
Mutation: no SET LOCAL ROLE xr_staff_bypass -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the xr_app line red: blind instead of 2 rows)
Mutation: the blind check removed (`if (false)`) -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the blind line red: a silent 0)
Mutation: continued Dockerfile lines not joined -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the python3/qpdf line red)
Mutation: fake1 allowed in production -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the production fake1 line red)
Mutation: the tripwire ignores how secrets arrive (the fromSecretsManager test removed) -> tests/check_pf8s_sealed_stores.ts fails (exit 1; the "once secrets no longer arrive" line red)

**Checks and results** (cloud lane, own scratch databases, never :4400):
* `tsx studio/tests/check_pf8s_sealed_stores.ts` on 3455685cd: 39 passed, 0 failed, exit 0. Each of the eight mutations above, applied alone and then put back: exit 1. The text-parse mutation of round 0 ("a later DROP CONSTRAINT ignored") no longer applies, because that code is gone. Removing the `%` probe value survives, as expected: `LIKE '%'` lets in every probe value, so `%` adds nothing.
* `DATABASE_URL='postgres://x:y@[bad' tsx tools/sealed-store-report.ts` prints `{"report":"sealed-store","error":"the read failed (ERR_INVALID_URL)"}` and exits 2.
* `npx eslint` on the three new .ts files: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415 at base, 415 now.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD` selected 79 suites, because a new file in `api/src` touches every suite that reads all of `api/src`. That run reached the lane's 30-minute background limit and was stopped with no result, so it is **not** claimed here; the PR's own `pr-suites` check runs that set. Instead I ran `run-suites.sh --only` on the guards a new API file can trip, plus the secrets suites:
  * On the first pass, `check_qa182_no_box_words.ts` **failed**: two of my messages named the secret box ("the test box's", the `secret-box/` path). Both are reworded in 7d6c92750, which changes only those two strings.
  * On the final head, exit 0: check_pf8s_sealed_stores 39/39, check_pf24_secrets 84/84, check_qa182_no_box_words 8/8, check_b164_no_engine_keys 67/67, check_irm_editions 13/13, check_pfle_libraries 21/21.

**On the demo:** nothing visible (no screen). Run `tsx --tsconfig api/tsconfig.json tools/sealed-store-report.ts --sources` in `prototype/studio` for the list above. With `DATABASE_URL` set to the demo database, the same command without `--sources` prints the counts (0 rows today).

**Cost:** US$0 (no model call, no AWS call). Context: about 35%.

**Duplicate check:** searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-8s, R1.15, sealed, Secrets Manager, environ, `fake1`), open PRs (none on PF-8s; read by the Lead at c2ed00c1e, 3 Dec 12:23 IST), main's code (`versionCounts` in `secret-box/reencrypt.ts` counts by version for the re-encrypt job through SealedValueStore adapters, none of which exist on main; this report reads the database directly, per registered store, and adds formats and blindness) and qa/BUGS.md (R1.15 gaps (a)-(c), 30 Nov); none.

Docs read: none (no new library API: `pg.Client` with `connectionString` and `options`, and Prisma's PrismaPg, are already used in this repository's tests).

**Review round 1** (Opus reviewer on a989af75b: Changes, 2 Important, 3 Nit), all answered in 3455685cd:
* I1: the CHECK guard was a text parse. A column dropped and re-added, a schema-qualified or `IF EXISTS` ALTER, a trailing comment, or a pattern loosened with `|.*`, `OR true` or `LIKE '%'` all passed it. Fixed: the text parse is gone, and the CHECK is proven on the migrated database (`sealedCheckFindings`), with seven planted migrations as failing tests.
* I2: the runbook told the engineer to run the report as the owner. On RDS that reader can only answer `blind`. Fixed: §4 step 3 names xr_app's address and says what the owner gets.
* N3: a malformed URL gave a stack trace and exit 1. Fixed: the client is made inside the `try`, which gives exit 2 and the error code only.
* N4: a name ending `_PASS`, or a destructured `process.env`, was not scanned. Fixed, with a test.
* N5: the tripwire missed `python3.11` and `docker.io/library/python`. Fixed, with a test.

**Review round 2** (Opus reviewer on 3455685cd, the diff since a989af75b): **Approve**, 0 Important, 2 Nit. `Reviewer: Approve 3455685cddc80a4bc0d2f289fc3f332ac5d27844`. Both Nits are left for a follow-up: a fix would move the head and need a third review round, which only the Lead can allow. 

**Review round 3** (Opus, diff only, 3455685cd..780717456; Lead 12, 4 Dec): **Approve**, 0 Important, 1 Nit. `Reviewer: Approve 780717456f30397d4d0a7b3b550fee795b25452a`. Two commits came after round 2:
* 7d6c92750 rewords two messages for the QA-182 guard and adds this PR body. It also committed a stray, `evidence/forms-channels/check_forms_channels.json` from a local suite run.
* 780717456 restores that file to main's version.

The branch's diff against main holds no evidence file. The Nit was this paragraph, which named only one commit; it is fixed here.
* Nit 1: the longest unsealed probe value is 32 characters. A CHECK that also lets in `length(credential) > 40` would pass the guard. Fix: add a 64-character and a 200-character plain value to `PLAIN`.
* Nit 2: a `NOT VALID` CHECK counts as proven. New writes are still refused, and an old row shows in the report as `other`. Fix: add `and k.convalidated` to the query.

**Questions for the tech lead.**
1. The live report runs as the migration task's `DATABASE_URL` (the owner, on RDS neither superuser nor BYPASSRLS). `msg_mailbox` forces row-level security, so unless that role may `SET ROLE xr_staff_bypass` the report says `blind` and S7 fails. This is honest, but it will fail on staging. My recommendation: part 2 runs the S7 task with `APP_DATABASE_URL` (xr_app may become xr_staff_bypass, SET only). That needs the migration task definition to carry that secret too, or a third one-off definition. Your call in part 2's brief.
2. PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET is a loader secret that is not injected in the cloud task (optional, FO-7c). The list says so; I did not add it to `service.ts` (not this row). Is a row needed before Stripe Connect runs on staging?

3. (From the reviewer) The column words are the row's six: credential, secret, password, api key, access token and refresh token. `token`, `oauthToken`, `authToken`, `privateKey` and `signingKey`, and `Json` or `Bytes` columns, do not trip the guard. My recommendation: widen the words when FO-3s1, PF-19mc or FO-3v adds its store, in that row (they are the first to need it).
4. (From the reviewer) `select-suites --direct` does not pick `check_pf8s_sealed_stores.ts` for a `.prisma` or `api/src` change, so a PR that adds an unregistered credential column fails only in the merge queue's full run. My recommendation: add the suite to `GUARDS` for `prisma/schema/**`, `prisma/migrations/**` and `api/src/**`. That is a pipeline file, so it is not in this PR.
5. (From the reviewer) `tools/` is in the image, but its reads such as `GITHUB_TOKEN` in `gate-b.mjs` are not scanned. I scanned only the code the service runs (`api/src`, `deploy/container-entry.mjs`). My recommendation: keep it that way.

Not a Completes line: R1.15 still needs part 2 and part 3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqeJnMn3D3bNUTTuxP
