# SES-SENDER (R1.1): review, round 1

Head reviewed: `85e0629760cc3500694028fecd9cb366a4c6a80f` (branch `claude/runtime-ses-sender`, diff `git diff origin/main...85e0629760`).
Rules: root `REVIEW.md`. This is a **risky PR** (§5): it changes deploy/cdk pipeline files and the shared settings contract (`api/src/platform/config/settings.ts`).
Not a screen, so the screen-review and journey-test skills do not apply. **Journey score: not applicable** (no UI path changes; the caller asked for a REVIEW.md review).

**1 Important, 3 Nit, 0 Pre-existing**

## What I ran (no AWS, no network, no model calls, no server on :4400)
* `tsx … tests/check_pf5v_signup_mail.ts`: **27 passed, 0 failed** (SES-SENDER S1–S3 included).
* `deploy/cdk` `npm test`: **255 pass, 0 fail**.
* The other loader-based checks whose fixtures build a test or production config, plus their neighbours: check_pf24_secrets 84/0, check_pf24w_environment 28/0, check_pf19b2_ses 46/0, check_qa621_persona_door_production 20/0, check_demo_off 12/12, check_pf4s_system_signin 104/104, check_pf8b_host_suffix 17/17, check_pf8cf_edge_address 15/0, check_pff1b_bind 33/0, check_fo6v_bind 30/0, check_fo3s2_google_adapter 83/0, check_pf4bp_passkey_port 39/0, check_pf17_demo_signin 16/0, check_r143p0_google_client 14/0. check_pf4_identity (part B) and check_pf19r_case_links need an isolated server or database that this sandbox does not have. They stopped on that before they reached the config change. Their fixture edit is the same one-key addition as in the others.
* A search for other launchers that set `PLATFORM_ENVIRONMENT=test|production` (workflows, shell, compose, Dockerfiles, json) found only `deploy.yml`'s smoke-step label. No other fixture or launcher is left without the sender.

## "Done when", checked
| Claim | Proved by | Holds? |
|---|---|---|
| `PLATFORM_SES_SENDER` required in test and production; the start-up stops without it | check_pf5v S1. It fails without the `s(...)` row in `settings.ts:65` | Yes |
| emailAdapter passes the sender to sesEmail | check_pf5v S3 builds the adapter from `loadPlatformConfig` output, using recorded SES answers. Without `channels.ts:21` the From header would be missing and ses.ts would refuse | Yes |
| CDK sets it; synth names the sender | `test/ses-sender.test.ts` (F3, edge, domain) | Yes |
| service-checks catch a missing, doubled, off-domain or widened sender or grant | ses-sender.test "fail" cases. Each one fails a broken copy, so the check is not blind | Yes |
| IAM: only the send actions, on the one identity, on the task role | `service.ts:336` gives `arn:${Partition}:ses:ca-central-1:${AccountId}:identity/<sender>` with `ses:SendEmail` and `ses:SendRawEmail`. senderFindings pins one plain Allow statement (no Condition, NotAction or NotResource) on the task role. bypassFindings accepts an identity ARN only for an address the stack's own task sets, without wildcards (`checks.ts:107-113`) | Yes |

The SESv2 ARN and actions look right. SESv2 `SendEmail` with `Content.Raw` is authorised on the From identity, `identity/<email>`. Granting both `ses:SendEmail` and `ses:SendRawEmail` matches what CDK's `grantSendEmail` gives a domain identity, so either action name the service checks is covered. No configuration set is passed (`channels.ts` sets none), so no `configuration-set` resource is needed.

**`-c xr:sesSender` (context) is the right call.** CLI context is not written to `cdk.context.json`; that file holds only lookup results. `cdk.out/` is gitignored and covered by the push guard. So the founder's address lives only in the deployed template and the task definition in the founder's account, where it also appears in every email's From line. Two alternatives are worse. A Secrets Manager secret would wrongly mark a non-secret as secret and add a deploy-order step. An SSM `valueFromLookup` would cache the value into `cdk.context.json`, which is the file most likely to get committed. If the founder forgets the value, synth stops with a clear message (`service.ts` sesSenderOf), not a half-built stack. The repository holds only sample addresses (`verified@sample.example`, `no-reply@sample.example`), so AGENTS.md rule 5 (no personal names) is kept.

## Findings

### 1. Important: the deploy order is not in the runbook the deploys follow
Bug class: **stale deploy instruction / unguarded deploy order**. `deploy/RUNBOOK-deploy.md:80` and `:43` are not in the diff.

The `deploy` workflow changes only the image. `tools/rollback.sh` runs `update-stack --use-previous-template`, and RUNBOOK-deploy.md:80 says the same. After this merges, the next image built from main expects `PLATFORM_SES_SENDER`. The live staging template does not set it until someone runs `cdk deploy … -c xr:sesSender=<address>` by hand. So the first deploy workflow run after the merge goes like this:
* the migration runs;
* the new tasks refuse to start ("Missing required setting: PLATFORM_SES_SENDER");
* the ECS circuit breaker rolls back.

That is not an outage, but every run fails until the hand deploy is done. The same applies to production once its role variable is set. The only place this order is written down is one cell of the RUNBOOK-secrets.md:21 table ("**Order:** deploy the stack with it first"). RUNBOOK-deploy.md, the page the founder follows to deploy, still says two things that are now wrong:
* `:80` says an estate change "is deployed by hand" but gives no order, and does not say the image deploy will fail until that is done.
* `:43` says every edge-mode production deploy carries "the same three values" (`xr:domain=none xr:edge=cloudfront xr:cfPrefixList`). Edge mode now needs `xr:sesSender` as a fourth value; without it synth stops (`estate.ts:151`, `service.ts:163`).

**Fix:**
* Under RUNBOOK-deploy.md §"image only" (`:80`), add one step: after SES-SENDER merges, run `cdk deploy xr-staging` with its current context plus `-c xr:sesSender=<the SES-verified address>` **before** the next deploy workflow run. Do the same for xr-production when it is switched on.
* At `:43`, make the edge list four values, including `-c xr:sesSender=<…>`.
* Repeat the post-merge step in the PR body, so the founder, who merges pipeline-file PRs, sees it at merge time.

Docs only; no code change. A pre-flight guard in `deploy.yml` would be stronger, but it is a pipeline file and new scope (see Questions).

### 2. Nit: regionFindings' doc comment now sits above sesSenders
Bug class: **misplaced doc comment**. `deploy/cdk/lib/checks.ts:105-107`. The new `sesSenders` was inserted between `regionFindings`' JSDoc (ending line 105) and `regionFindings` (line 115). Editors now show the region-guard text on `sesSenders`, and `regionFindings` has no doc comment. Fix: move `sesSenders` and its comment above line 101, or below `regionFindings`.

### 3. Nit: the sender pattern is copied, with only a comment to keep it in step
Bug class: **duplicated regex can drift**. `deploy/cdk/lib/service.ts:34` and `api/src/platform/config/settings.ts:33` hold the same `SES_SENDER_PATTERN`. If one changes, CDK could accept a sender the loader refuses, which is the start-up failure this row prevents. Fix: in ses-sender.test.ts, read `settings.ts` (as `loaderSettings` already does) and assert the two patterns' sources are equal.

### 4. Nit: the noDomainFindings doc comment still says "no SES grant"
Bug class: **stale comment**. `deploy/cdk/lib/service-checks.ts:396` still reads "… SES identity, and no SES grant". The no-domain stack now carries the sender's one send grant (`domainlessFindings`' own comment at line 399-400 was updated). Fix: say "no SES grant but the sender's own (senderFindings)".

## Questions (left-out or unconfirmed work, for the Lead to row or answer; not findings)
* **SES sandbox and the IAM recipient check (Unconfirmed: AWS pages not read from this lane).** I recall reports, not checked, that in the SES sandbox the IAM check also covers the *recipient's* identity ARN. If so, the task role, which may send only as `identity/<sender>`, gets AccessDenied for any verified recipient other than the sender itself. The staging sign-up verify email would then still not arrive unless the walk signs up with the sender address. Suggest: the A5 walk first sends to the sender's own address, then to a second verified address. If the second fails on the recipient identity, a follow-up row adds the verified recipient identities' ARNs or asks for production access. README already marks sandbox recipients as Unconfirmed.
* **Edge mode sends production mail from the founder's own address.** `estate.ts:151` gives `xr:sesSender` to production whenever production has no domain (edge mode). Production is not on edge yet (it waits on A556), but when it is, client email would go out From the founder's personal mailbox. Is that a product decision the founder wants, or should production on edge refuse until a role address (such as `no-reply@expatready.com`, once the domain identity exists) is verified?
* **Deliverability (Unconfirmed).** The address sits on expatready.com, which has no SES domain identity in no-domain mode, so DKIM signs as amazonses.com. If expatready.com publishes a strict DMARC policy, receivers may quarantine the verify email. Worth one look at the domain's DMARC record before the walk.
* **A deploy-time guard** in `deploy.yml` that refuses an image-only deploy when the live task definition lacks a setting the new image requires would make finding 1 impossible to hit. It is a pipeline file and a later row.

Reviewer: Changes 85e0629760cc3500694028fecd9cb366a4c6a80f

## Round 2 (diff only: `git diff 85e0629760 8c4b54fa65282e35add2877ec38ceb5bed17139a`, review.md excluded)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff; round 1's four findings are closed below)

What I ran:
* CDK `npm test` at 8c4b54fa65 (detached worktree, removed afterwards): **256 pass, 0 fail**.
* Mutation check on the new drift test: I changed `settings.ts`'s `SES_SENDER_PATTERN` local-part limit from `{1,64}` to `{1,63}`. `ses-sender.test.ts` then failed exactly that test (`not ok 6`), so the test is not blind. I reverted the change.

Round 1 findings:
* **1 (Important, stale deploy instruction): fixed. This fixes the root cause** (the order was missing where deploys are run).
  * `RUNBOOK-deploy.md:81` adds "stack first, image second" right after the "changes the image only" line. It names the failure (the missing-setting refusal, then the circuit-breaker rollback), gives the hand `cdk deploy xr-staging … -c xr:sesSender=<…>` step to run before the next image deploy, and says a domain stack still needs that hand deploy.
  * `:43` now says production edge deploys carry four values, `xr:sesSender` included.
* **2 (Nit): fixed.** `checks.ts:111-114`: regionFindings' doc comment is back above regionFindings.
* **3 (Nit): fixed.** `ses-sender.test.ts:99-104` compares the source of `settings.ts`'s pattern with synth's `SES_SENDER_PATTERN` (proved by the mutation above).
* **4 (Nit): fixed.** `service-checks.ts:396` now reads "no SES grant but the sender's (SES-SENDER)".

New in this diff:
* **R2-1 (Nit, stale command in the changed line):** `RUNBOOK-deploy.md:43`, in the same edited paragraph, still tells the founder to "deploy staging with `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id>`" (three values). A staging edge deploy also needs `xr:sesSender`. Following the line as written stops synth with a message that names the missing flag, so nothing breaks. Fix: add `-c xr:sesSender=<the SES-verified address>` to that command.

Moving the round-1 questions (sandbox recipient check, edge production sending from the founder's address, DMARC, a deploy-time required-settings guard) to the PR body for the tech lead is accepted (REVIEW.md §1, left-out work is named). On this risky PR (§5) the one Important is fixed, so nothing blocks.

Reviewer: Approve 8c4b54fa65282e35add2877ec38ceb5bed17139a

## Fresh reviewer, whole head e942e15c5a

Head reviewed: `e942e15c5a11ed2e1b64b69fa6b032eb131302e9` (verified with `git rev-parse HEAD`). Whole change against main: `git diff origin/main...e942e15c5a`, main merged in at 72d19bf6d1. I formed my view before reading the rounds above. Rules: root `REVIEW.md`, §6 "Fresh reviewer". This is a **risky PR** (§5): it changes deploy/cdk pipeline files, an IAM grant and the shared settings contract. It is not a screen, so **Journey score: not applicable** (no UI path changes).

**0 Important, 1 Nit, 0 Pre-existing**

### What I ran (no AWS, no network, no model calls, no server on :4400)
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf5v_signup_mail.ts`: **27 passed, 0 failed** (SES-SENDER S1-S3).
* `deploy/cdk` `npm test`: **260 pass, 0 fail** (main's merged tests included, plus the 6 tests in `ses-sender.test.ts`).
* `grep` over `studio/` for every fixture or launcher that sets `PLATFORM_ENVIRONMENT=test|production` without `PLATFORM_SES_SENDER`. Each hit is safe:
  * Most never call the loader with a full config (`chooseFiles`, `auditArchiveOf`, the stripe-setup script, `process.env` toggles on a local copy).
  * Some expect a refusal: `j_15`, `check_r143p0_google_client:32`.
  * `check_pf4s_system_signin` uses `local`.
  * `tools/first-owner.ts` runs as the service's own task definition, which now carries the sender.
  * The migration task runs `prisma migrate deploy` only, so it never loads the config.
  * `secrets-proof` checks only secret settings, and the sender is not one.
* `.github/workflows`: `deploy.yml` changes the image only (the previous template). `deploy-synth.yml` runs `npm run synth` without context (domain mode), where the sender defaults to `no-reply@<domain>`. **No CI synth or deploy breaks.**
* Every email address the diff adds is a Sample or role address. No personal address is in the change (AGENTS.md rule 5).

### "Done when", checked
| Claim | Proved by | Holds? |
|---|---|---|
| Test or production without a sender (or a blank one) stops the start-up | check_pf5v S1, against `settings.ts:65` (`s(…)`, required outside local) | Yes |
| `emailAdapter` passes the sender to `sesEmail` | S3 builds the adapter from `loadPlatformConfig` output, with recorded SES answers, and checks the From header. The PR's mutation note says S3 turns red without `channels.ts:21` | Yes |
| CDK sets it; synth names the sender | `ses-sender.test.ts` F3, edge and domain passes (`service.ts:174`, `:291`) | Yes |
| The service checks are not blind | each rule fails a planted broken copy: missing, doubled, off-domain or named sender; widened, extra-action, moved, second or other-role grant | Yes |

### My own checks
* **IAM:** `service.ts:349` grants `ses:SendEmail` and `ses:SendRawEmail` on `arn:${Partition}:ses:ca-central-1:${AccountId}:identity/<sender>` only, and only on the service's task role. The grant exists only with no domain. A domain stack keeps `identity.grantSendEmail` on its own domain identity.
* **Guards:** in no-domain mode, `senderFindings` pins exactly one plain-Allow SES statement and refuses an SES grant inline on a role. The bypass guard's extra allowance (`checks.ts:547`) admits only that exact ARN, for an address the stack's own task sets, and only with both send actions. Its looser address regex is backed by `senderFindings`' anchored pattern.
* **I found no bypass.** A ManagedPolicy holding SES would not be seen by `senderFindings`, but main's no-domain check had the same scope, so the diff adds no gap.
* **`xr:sesSender` as CDK context:** I agree with it. Synth stops in words without it (`sesSenderOf`), CLI context is not written to `cdk.context.json`, and the address stays out of the repository. `estate.ts:151` never gives the context to production in domain mode. In edge mode production takes it too (see Questions).
* **Conflict resolution in the merge (72d19bf6d1):** all three files are correct, with both sides kept.
  * `service-checks.ts`: the import line holds main's `STAFF_REFRESH_MINUTES` and this PR's `SES_SENDER_PATTERN` and `SES_SEND_ACTIONS`.
  * `edge.test.ts`: main's PF-4br refresh-token exclusion and this PR's sender exclusion run one after the other. No hash was re-stamped, and the "nothing else moves" test still passes on both domain and F3 stacks. The sender exclusion removes only the exact two-action statement on an address identity in ca-central-1. A domain identity has no `@`, so it is untouched.
  * `RUNBOOK-deploy.md`: main's smoke staff user section is kept. The edge line carries `xr:sesSender` in both the staging command and the four production values. The "stack first, image second" bullet (`:87`) names the failure and the order.
  * The merge also gives main's new production fixture (`check_demo_menu_browser.ts`) the Sample sender.
* **Start-up and deploy:** the first image deploy after merge fails safely (the circuit breaker rolls it back) until the hand `cdk deploy` runs. That order is written where deploys are run (`RUNBOOK-deploy.md:87`), in the RUNBOOK-secrets row and in the PR's founder steps.

### Findings
**1. Nit: stale "same three context values" in the CDK README.** Bug class: **stale deploy instruction**. `deploy/cdk/README.md:110` still says a production deploy on edge carries "the same three context values". RUNBOOK-deploy.md:49 was updated to four, with `xr:sesSender`. Synth stops with a message that names the missing flag, so nothing breaks. Fix: say "the same four context values (with `-c xr:sesSender=<…>`)".

### Questions (left-out work; already in the PR body, so not repeated as findings)
* SES sandbox: IAM may also check the recipient's identity, so the grant would cover only mail to the sender's own address. The A5 walk should test this first.
* Production on edge would send client email from the founder's own address.
* DMARC alignment of the founder's address when DKIM signs as amazonses.com.
* A deploy-time required-settings guard in `deploy.yml`.

I agree that each needs a Lead row or answer, not a change to this PR.

Fresh reviewer: Approve e942e15c5a11ed2e1b64b69fa6b032eb131302e9

## Round 4: diff only, 1748c1497f71520a62176a0bd0cbd6d2e139e265 (8 Dec, Lead 70's go)

The cause was batch #6027, which left the queue on `gates`: #5865's eslint gate found 2 `@typescript-eslint/no-explicit-any` in `deploy/cdk/test/ses-sender.test.ts` (lines 26 and 30). The change is in the test file only. R's `Properties` is typed `{ PolicyDocument: { Statement: Record<string, unknown>[] }; [k: string]: unknown }`, so line 30 drops its `any` cast.

The reviewer (Opus, fresh, diff only) checked the scope (one file, two lines, no assertion weakened) and the type against every use in the file (lines 30, 92, 94 and 95). The reviewer's own runs: `npm test` 260 pass and 0 fail; strict tsc on the file clean; eslint with main's baseline clean (the file before the fix: 2 findings). Important: none. Nit: none.

Verdict: Approve 1748c1497f71520a62176a0bd0cbd6d2e139e265
