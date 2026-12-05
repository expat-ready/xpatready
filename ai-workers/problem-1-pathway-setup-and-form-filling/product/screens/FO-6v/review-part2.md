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

# Round 2 (diff only, REVIEW.md §6; the last allowed round, P-916)

Reviewed: head `c605732e9b9fff1ed064ed3df08d7bdd453078e0`. I read only the commits since round 1 (`a76f916bbb`): `git diff a76f916bbb fbf41300ed` (the pf24 fixture line and the PR body) and `git show 5b34d5f4ab` (round 1's fixes in `choose.ts`, `hooks.ts` and `check_fo6v_bind.ts`). The merge `c605732e9b` brings in origin/main. It does not touch any file this PR changes: `git diff 5b34d5f4ab c605732e9b -- <the PR's files>` is empty. So the merge is not reviewed.

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran (Postgres 127.0.0.1:54329, live AI off, US$0, never :4400)
| Command (from `prototype/`) | Result |
|---|---|
| `tests/check_fo6v_bind.ts` | 30 passed, 0 failed, exit 0 |
| `tests/check_fo6_signing_api.ts` | 71 passed, 0 failed, exit 0 |
| `tests/check_fo6_fake_page.ts` | 18/18 passed, exit 0 |
| `tests/check_pf24_secrets.ts` | 84 passed, 0 failed, exit 0 (it crashed on `a76f916`) |
| Mutation, in a scratch worktree, since removed: signed calls lose their exemption from the limit (`if (limited(...))` alone) | 29/30: E7's pass line fails (a genuine call gets 429) |
| Mutation: no rate limit at all (`false && limited(...)`) | 29/30: E7's fail line fails (`first429: -1`) |

Both directions of the M1 fix are proved: a signed call gets through over the limit, and unsigned calls still get 429.

## Round 1 findings and how each was answered
* **I1 (pf24 fixture had no value for the generated secret): fixed, root cause.** `check_pf24_secrets.ts:39` now generates `PLATFORM_BOLDSIGN_WEBHOOK_SECRET: rand(40)`, which is the line I proposed. The suite passes 84/84. The new secret is now inside the suite's scrub and leak checks.
* **Nit 2 (the chooser's `!` assertions): fixed.** `choose.ts:32-36`: a BoldSign choice without both secrets throws an error that names the settings and holds no value. C1's new fail line proves it, and also checks the key is not in the message. The chooser's Secret reference at `choose.ts:36` is allowed by P-918 (the push guard allows the BoldSign chooser's Secret reference in `choose.ts` only). No finding.
* **Nit 3 (the `main.ts` mount was untested): fixed.** C3 reads `main.ts` and checks that `.signingRawBody(app)` appears exactly once, before `app.useBodyParser("json"` (`main.ts:250-251`). It is a text check, not a runtime one. That is enough for a Nit, and it matches how the Stripe mounts are left today.
* **Breaker M1 (junk flood locks BoldSign out): fixed.** `hooks.ts:65-66`: over the limit, a call is checked with `verifyWebhook` and taken only if it verifies. Otherwise it gets 429. Possible abuse, checked:
  * *Extra HMAC cost.* An unsigned call over the limit costs at most one HMAC-SHA256 over at most 1 MB. A call with no BoldSign header, or a malformed one, returns before any HMAC (`boldsign.ts:189-198`). Under the limit, every call already pays that same HMAC in `Signing.receive` (`service.ts:208`), and `express.raw` has already read the 1 MB before the controller runs. So the change adds no amplification: the server's work per call is never more than the sender's upload, and it is the same work as under the limit. The only loss is that the per-address limit no longer caps HMAC CPU. Behind the load balancer that limit was one shared bucket anyway (M1's own cause). This is not a finding.
  * *A signed call over the limit is verified twice* (here and in `service.ts:208`). That is one extra HMAC, and only for genuine calls. Negligible.
  * *Replaying a captured signed call to get past the limit.* It is still bound by the 5-minute timestamp window (`boldsign.ts:202`, E2's 10-minute line). Within the window, the receipts' event id dedupes it (E4). That is the same as under the limit.
  * *Nothing is stored before verification.* `verifyWebhook` is pure: it does an HMAC, then parses. It touches no database.
  * *Unsigned calls still get 429:* E7's fail line covers it, and the second mutation above proves it. One change in order: the 404 for an unknown provider and the 400 for an empty or non-object body now come before the limit. Both are cheap refusals that store nothing.
* **Breaker m1 (no Content-Type gave 400): fixed.** `hooks.ts:31` now uses `express.raw({ type: () => true, limit: "1mb" })`. This is scoped to `/api/hooks/signing` only. E6 proves a signed call with no Content-Type gets 200 and is stored once.
* **Breaker m4 (the chooser's comment overstated its scope): fixed in words.** `choose.ts:1-4` now says it binds the process's port for the retainer and any document. It also says FO-3c's consultation agreement keeps its own fake until its own row. That matches `booking/consultation-agreement/controller.ts:29`.
* **Breaker m2 (BoldSign switched off quietly; its BOLDSIGN requests' webhooks then get 404): the reason is accepted.** A start-up line names the missing setting. Making the setting required in test and production waits on the deploy supplying it (question 1), and that closes the gap. Nobody can remove a secret from a deployed server today, because the deploy does not supply it yet.
* **Breaker m3 (a FAKE request opened while BoldSign is bound calls the vendor with a fake id): the reason is accepted.** The result is graceful (LINK_LOST, 409, nothing stored). The fake's envelopes live in memory and are already lost on every restart, so a FAKE row could not outlive the switch in a useful state anyway. The provider check stays a follow-up the Lead may add (question 4 below).

## Questions (left-out work, REVIEW.md §1)
Round 1's questions 1 to 3 still stand (the deploy secret, the Mac sandbox run j_54 W1, FO-3c and FO-6d on BoldSign). New:
4. Breaker m3's provider check in the door (`door.ts:155`, `:280`): compare the request's provider with the bound adapter, and answer without calling the vendor. If the Lead wants it, it needs an X-row.

## Journey test
Not applicable, as in round 1: an API-only PR with no screen or route a person walks. No journey score is given.

Reviewer: Approve c605732e9b9fff1ed064ed3df08d7bdd453078e0
