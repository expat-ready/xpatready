# Review round 1: STAGING-STAND-IN-SIGNING (#7703), staging (test) binds the stand-in signing page

0 Important, 2 Nit, 1 Pre-existing

Reviewer: a fresh reviewer that did not build this PR. Round 1, the full review of head 837fdda8f6db37b6af05ab4eb06f166347734ac2 (`git diff origin/main...HEAD`, 9 files). I read root `REVIEW.md`, the rules list it points to (`product/rules/review-judgement-rules.md`), the diff, the PR body and the breaker's report (`claude-staging-stand-in-signing.break.md`, run on 00f04337).
Risky path (REVIEW.md §5): yes. The change opens an existing public route, `/api/public/sign-fake/:doc/:signer/:nonce`, on staging. With no Important finding, nothing has to be resolved before Approve.

## What I checked, against the brief
1. **The chooser binds the stand-in page on test and local; BoldSign still wins; production never gets the stand-in page.** `choose.ts:22,30`: the list `STAND_IN_ENVIRONMENTS = ["local","test"]` is frozen, and BoldSign is checked first (`:28`). Production and an unset environment still get `"fake"`. Proved by `check_fo6v_bind.ts` ST1-ST4 and C1, and by `check_fo6_fake_page.ts` ("no stand-in page in production"; the start guard refuses production, unset, `""`, `staging` and `Local`).
2. **frame-src.** `signingFrameOrigin` (`choose.ts:35-37`) and `security-headers.ts` are unchanged. ST5 proves that test adds no frame origin and that BoldSign's page is still the only other origin. The page keeps its own CSP (`frame-ancestors 'self'`, `form-action 'self'`; `fake-page.ts:71`).
3. **On-screen words.** `fake-page.ts:77` shows "This is a stand-in signing page for a test copy or staging. It is not a real signature service." It names no vendor and makes no legal claim. A test asserts this, and it also checks that no vendor name appears.
4. **Mutation (Done when).** I replayed it myself: `signingChoiceOf` with only `local` bound to fake-page (so test gives "fake"). Result: `check_fo6v_bind.ts` FAIL (C1 line first) and `check_fo6_fake_page.ts` FAIL ("registers the stand-in page on staging (test)"). The file was restored afterwards and `git diff` is clean.
5. **No CDK change, no new secret, no account** (rule 80: no new account, key or purchase except by the founder). The diff touches no file under `deploy/` and adds no setting.
* **Second read of PLATFORM_ENVIRONMENT.** On test the page's controller is now created at start, so the page must not read the environment a second time. It now reads it through PF-24's loader (`fake-page.ts:38-41`). PF-24w (the platform settings loader) passes, 28/28.
* **Request-time 404 and start guard.** Both still fail closed. The breaker's 9 planted mutations were caught except m1, which is now fixed by the "page's environment is the loader's" line.
* **No weakened test.** Every production assertion is kept. `test` moves from refused to allowed, which is what this row is for. The refused list grew.
* **Rule 12 (every file in the diff belongs to the row).** All 9 files do.

Suites I ran on the head (`run-suites.sh --only`): check_fo6_fake_page 23/23, check_fo6v_bind 36/36, check_pf24w_environment 28/28, check_forms_qa53 53/53, check_dd1a_security_headers 45/45, check_fo6v_adapter 54/54. All PASS.

## Findings

**N1 (Nit, stale description)**: `prototype/studio/tools/safety/route-sweep.ts:61` still describes the POST route as "(local copies only)". The `@OpenRead` text (`fake-page.ts:118`) and QA-53 (the open-route register in `check_forms_qa53.ts`) now say local and staging. The builder left this on purpose because route-sweep.ts is a guard file (commit 00f04337). Fix: a one-word change in a founder-merged guard PR ("local copies and staging only"). Wording only; nothing breaks.

**N2 (Nit, duplicated loader read)**: `fake-page.ts:38-41` (`environmentNow`) copies the try/catch from `features/front-office-signing.ts:58-61` (`loadedEnvironment`) word for word. Fix: export one helper (for example from `platform/config/settings.ts`) and use it in both places, so the "unset → undefined" rule lives in one spot.

**P1 (Pre-existing, raw environment read)**: `front-office/signing/link-mail.ts:19` (`signingPublicBase`) still reads `process.env.PLATFORM_ENVIRONMENT` directly, not through PF-24's loader. On staging it is not reached, because `STUDIO_PUBLIC_URL` is set (`service.ts:334`). Fix (a later row): read it through the loader, as fake-page.ts now does.

## Questions (left-out work, REVIEW.md §1, for the Lead)
* **Breaker m2, one task only.** The fake's envelopes and nonces live in one process's memory, so signing works on staging only while it runs 1 task (`-c xr:serviceTasks=1`). The CDK default is 2, and a rolling deploy briefly runs two tasks. With two tasks a link can reach the other task and answer a 404 that names nothing. The PR body says this, but nothing at start-up does. The Lead decides whether this needs an X-row: a start-up line on `test` when the stand-in is bound, or task-count stickiness. No CDK change belongs in this row (P-1006, no BoldSign account and no CDK change for now).
* **CI.** At review time the head's check runs on GitHub showed `ci`, `pr-suites` and `gates` as skipped (the PR is still a draft) and `reviewer-gate` as failure (it waits for this review). The brief's "CI green on the head" must still be met before merge.
* **The desk's staging walk.** Signing one Maple retainer on staging, with a screenshot, stays open after the deploy, as the PR body says.

## Journey score
Not applicable. This is a runtime row with no screen concept, and the end-to-end staging walk is the desk's job after the deploy. The page's words and links were checked in code and suites only (no copy started; :4400 not used; no vendor or model called).

**Verdict: Approve**

Reviewer: Approve 837fdda8f6db37b6af05ab4eb06f166347734ac2
