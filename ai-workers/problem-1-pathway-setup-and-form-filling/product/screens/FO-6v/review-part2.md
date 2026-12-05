# FO-6v part 2: review, round 1 (R1.54, QA-851)

Reviewed: branch `claude/nice-franklin-4tx5b0`, head `a76f916bbbbf9c17e8fdf02d0deb3f4a2052f2ac`, diff `git diff origin/main...a76f916bbb` (12 files). An API-only PR: no screen, so there is no screen walk and no journey score. It is a risky PR under REVIEW.md §5 (it adds a secret, touches the configuration loader and `main.ts`, and connects an outside service), so every Important must be fixed or resolved with a one-line reason before Approve.

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran (Postgres 127.0.0.1:54329, live AI off, US$0, never :4400)
| Command | Result |
|---|---|
| `tests/check_fo6v_bind.ts` | 25 passed, 0 failed |
| `tests/check_fo6v_adapter.ts` | 54 passed, 0 failed |
| `tests/check_pf24_secrets.ts` on `a76f916` | **crashes** after 24 PASS lines: `ConfigRefused … PLATFORM_BOLDSIGN_WEBHOOK_SECRET is set but not valid` (finding 1) |
| `tests/check_pf24_secrets.ts` on `origin/main` | 84 passed, 0 failed |
| `tests/check_pf24_secrets.ts` on `a76f916` plus the one-line fix in finding 1 | 84 passed, 0 failed |
| `check_pf24w_environment`, `check_pf8s_sealed_stores`, `check_r143p0_google_client`, `check_qa621_persona_door_production`, `check_fo6_signing_port`, `check_fo6_door_code`, `check_fo6d_any_document`, `check_fo3c_consultation_agreement` | 28/28, 39/39, 14/14, 16/16, 17/17, 24/24, 42/42, 50/50 |
| `check_pf19r_case_links`, `check_pf4_identity` | each needs a separately started copy on its own port (`fetch failed`, `part B: the isolated copy on :4541 answers`); environment only, not caused by this diff |

Mutation runs, in a separate worktree (`check_fo6v_bind.ts`; every mutation was reverted):
* `signingRawBody` mounts nothing: 18/25, E3 and E4 go red (400). Proves the raw body is needed.
* `providerType` keeps BoldSign's case: 18/25, E3 gets 409 from the receipts' database check. Proves the lower-casing.
* Event id back to `min(1).max(200)`: 24/25, the E3 "odd id" line goes red. Proves the id pattern.
* The chooser binds on the API key alone: 23/25, C1 fail and C2 go red. Proves "only with both secrets".

So all five Done when lines are proved by a test that fails without the change. The one exception is the `main.ts` wiring (Nit 2).

## Findings

### 1. Important: a sibling suite crashes: `check_pf24_secrets.ts` (bug class: test fixture not updated for a new setting)
* `studio/tests/check_pf24_secrets.ts:38` (`generated()`, beside `PLATFORM_BOLDSIGN_API_KEY`) has no value for the new secret. At `:130`, `for (const n of SCRUBBED_FROM_ENV) process.env[n] = mine[n]` now sets `process.env.PLATFORM_BOLDSIGN_WEBHOOK_SECRET = undefined`, which Node stores as the string `"undefined"` (9 characters). Then `platformConfig()` at `:134` throws `ConfigRefused`, and the suite dies before parts 2 (rest), 3 and 4. `SCRUBBED_FROM_ENV` comes from `SECRET_SETTING_NAMES` (`api/src/platform/config/settings.ts:245`), so the new `opt(..., true, ...)` row at `settings.ts:58` adds itself there automatically.
* The PR body's Checks list says the 15 touched suites are "results posted as a PR comment when they finish". This one is red, so that line cannot be true as written.
* Fix: one line in `generated()`: `PLATFORM_BOLDSIGN_WEBHOOK_SECRET: rand(40),   // FO-6v part 2: optional, a secret setting`. This is the same pattern as `PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET` at `:35`. I checked it: 84/84. It also puts the new secret under the suite's leak and scrub checks (`secretValues`, break M1), which is a check we want. After that, post the full `--only` results of the touched suites.
* Root cause, not a symptom: the fixture is the one place that lists every secret setting by hand.

### 2. Nit: the chooser's two inputs can disagree (`api/src/front-office/signing/choose.ts:30`)
`chooseSigning(choice, boldsign, …)` uses `boldsign!.apiKey!` and `boldsign!.webhookSecret!`. A caller that passes a `"boldsign"` choice with other or null settings gets a TypeError instead of a refusal. The one caller (`features/front-office-signing.ts:43`) passes matching values, so nothing breaks today. A cleaner form: check `boldsign?.apiKey && boldsign.webhookSecret` again inside the `"boldsign"` branch, or have `chooseSigning` call `signingChoiceOf` itself.

### 3. Nit: the `main.ts` mount is not proved by a test (`api/src/main.ts:250`; bug class: wiring untested)
`check_fo6v_bind.ts:142` calls `signingRawBody(app)` itself, in the order `main.ts` uses. If someone deletes the `main.ts` line, every suite stays green, and BoldSign calls start failing with 400 in the real app. `stripeRawBody` and `connectRawBody` follow the same precedent, so this is a Nit, not an Important. If wanted: one assertion in the bind suite that reads `main.ts` and checks that `signingRawBody(app)` comes before `useBodyParser("json"`.

## Points checked, no finding
* **Keeping the webhook secret optional and falling back to the fake.** I accept this. `deploy/cdk/lib/service.ts` `SERVICE_SECRETS` has `PLATFORM_BOLDSIGN_API_KEY` but not the webhook secret, and that file is the founder's to merge. If the setting were required (`s`), staging would fail to start. With `opt`, CDK's `taskSettingFindings` (`deploy/cdk/lib/service-checks.ts:56`, `required: m[1] === "s"`) does not require it. Staging, which has the API key, prints one start-up line that names the missing setting and holds no value, then stays on the in-memory fake, which is how it behaved before this PR. The fake's HMAC key is a fresh `randomUUID()` for each process (`port.ts`), so leaving the fake bound outside local does not open a forgeable door. The loader refuses a webhook secret set without the API key, or one equal to the API key (S2).
* **The raw mount and the other `/api/hooks` routes.** `app.use("/api/hooks/signing", …)` matches only that path and the paths under it. Stripe (`/api/hooks/stripe`) and connect keep their own mounts. `inputBodyLimit`'s `INPUT_PATHS` (`platform/http/input.ts:20`) and FO-2's `/api/public/forms` do not cover `/api/hooks`. The fake's door (`/api/hooks/signing/fake`) now gets the exact bytes the stand-in page posts (`fake-page.ts:72`, `body: Buffer.from(call.body)`, with `content-type: application/json` from `port.ts:133`). Those are the same bytes as the old `JSON.stringify` round trip, and the controller's Buffer path was already there (`HookBody` union; an empty Buffer still gets 400). One small change in behaviour: the size limit on this door goes from the app-wide 5 MB to 1 MB (Sample), the same as Stripe's.
* **Secrets and logs.** Both keys reach the adapter only as PF-24 `Secret` values (S1: printed as `[secret NAME]`, absent from `JSON.stringify(config)`). The chooser's note holds names only. E5 captures console, stdout, stderr and the PF-23 sink, and proves the capture works with a line that must pass. No API key, webhook secret, `s0=` signature or X-API-KEY header appears in any of them.
* **The lower-cased event name.** The only readers of `providerType`/`event_type` are where the receipt rows are written (`signing/service.ts:231`, `any-document/completion.ts:54`, `consultation-agreement/service.ts:568`) and one audit text line (`consultation-agreement/service.ts:574`, which now shows `"signed"`). No code compares the name to a value in BoldSign's case. The table check (`^[a-z][a-z_.]{0,59}$`) shows that no BoldSign receipt could ever have been stored before this fix, so there is no old data to migrate. The fake already sends lower-case names.
* **The event id pattern.** `DOC_ID` (`adapters/boldsign.ts:32`) matches `fo_signing_ref_ok` (migration `20261122020000`, line 144) exactly: 1 to 200 characters, starting with a letter or digit, then `[A-Za-z0-9._:-]`.
* **The stand-in vendor move.** It is pure code motion, and `check_fo6v_adapter.ts` is unchanged at 54/54.
* **Judgement rules (REVIEW.md §9).** Rule 80 (no new account, key or purchase): none; the tests use made-up keys. Rule 12 (staged by name): every file in `--stat` belongs to the row.

## Questions (left-out work, REVIEW.md §1)
1. CDK does not supply `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` (`deploy/cdk/lib/service.ts:39`). This needs a founder-merged pipeline row (PR body question 1). Once it lands, the setting should become `s` in test and production.
2. The Mac sandbox run (j_54 W1, R1.54's Done when) is still owed. So are the open points about the vendor's shape: the webhook secret's real format (the `[\x21-\x7e]{16,512}` rule is Sample), the event id form, and signer naming.
3. The chooser binds the port for the whole process. With BoldSign bound, the consultation-agreement (FO-3c) and any-document (FO-6d) flows go to BoldSign too. Neither is tested on BoldSign in this PR. The lower-case fix helps them, but a row should say whether they are in R1.54's scope for the sandbox run.

## Journey test
Not applicable: an API-only PR with no screen or route a person walks. No journey score is given.

Reviewer: Changes a76f916bbbbf9c17e8fdf02d0deb3f4a2052f2ac
