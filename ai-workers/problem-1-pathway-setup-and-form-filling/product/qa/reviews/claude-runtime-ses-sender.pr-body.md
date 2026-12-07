Title: runtime: SES-SENDER (R1.1) — the SES-verified sender wired (PLATFORM_SES_SENDER, xr:sesSender); changes the shared contract config/settings.ts (a new required setting in test and production) and pipeline files under deploy/cdk (founder merges)

**What and why.** Lead 46's row: staging sends no email, so the sign-up verify mail never leaves. `channels.ts` built the SES adapter with no sender, and `ses.ts` refuses every send without one ("no verified sender is set"), so each email failed quietly in the outbox. This PR wires the sender end to end and makes a missing one stop the start-up.

**As built:**
- **Loader** (`api/src/platform/config/settings.ts`): new setting `PLATFORM_SES_SENDER`, required in test and production (a missing or blank one stops the start-up, naming it), optional on a local server. It must be one bare address (no display name, no spaces). It is not a secret, and a refusal never repeats the value. It is held as `config.ses.sender`.
- **Wiring** (`messages/send/channels.ts`): `emailAdapter` passes `config.ses.sender` to `sesEmail` as its verified sender. `features/platform-integrations.ts`: the email "not ready" reason now applies only when no sender is set (a guard for a config built without the loader).
- **CDK** (`deploy/cdk/lib/service.ts`, `estate.ts`): the service task sets `PLATFORM_SES_SENDER`. A domain stack sends as `no-reply@<domain>` (the app's platform From already, PF-19p) on the domain identity it verifies. With no domain (F3 and edge; staging today) the stack verifies nothing, so the deploy names the address as `-c xr:sesSender=<address>`, and the task role may call only `ses:SendEmail` and `ses:SendRawEmail` on that one identity in ca-central-1. Without it, synth stops in words. Production on its domain never takes the context.
- **Guards** (`lib/service-checks.ts` `senderFindings`, `lib/checks.ts`): the service's task sets the sender exactly once, as one bare address (an address of the stack's domain in domain mode). With no domain: exactly one SES statement, the two send actions only, on the sender's own identity only, on the service's task role only. The estate's bypass guard accepts exactly that one identity ARN and nothing wider. The existing `taskSettingFindings` already refuses a task missing a required setting.
- **Docs:** `deploy/RUNBOOK-secrets.md` (a new row, with the deploy order), `deploy/cdk/README.md` (the F3 and edge deploy lines now carry `-c xr:sesSender=…`), `platform/MODULE.rows/SES-SENDER.md`.

**Builder's decision (never silently):** the brief says to set the address PF-4bv verified "in deploy/cdk/lib/service.ts … read it from the records (Lead 35, 6 Dec)". The records do not hold it. `product/ENVIRONMENT.md` says on purpose: "the founder's own address on the expatready.com domain (named by role only; the address itself is not written here)". Writing it into a public file would also break AGENTS rule 5 (no personal names). So the address is **deploy-time context**, `-c xr:sesSender=<address>`, the same way `xr:certArn` is given. Synth refuses a no-domain stack without it, so it can never be forgotten. Synth names the sender (checked below with a Sample address).

**Founder steps after merge (in this order):**
1. `cdk deploy xr-staging -c xr:domain=none -c xr:certArn=<arn> -c xr:sesSender=<the SES-verified address> -c xr:serviceTasks=1` (plus the edge flags if staging runs in edge mode). The image running now ignores the new setting, so this step is safe on its own.
2. Then the normal image deploy (`deploy.yml`). **If step 2 runs before step 1,** the new image refuses to start ("Missing required setting: PLATFORM_SES_SENDER."). The circuit breaker then rolls back to the running digest: nothing breaks, but nothing changes either.
3. While the SES account is in the sandbox, SES also takes only verified recipients (Unconfirmed: read SES's sandbox page before the A5 walk).

**Checks and results** (code head 8c4b54fa65; run 7 Dec in this cloud copy):
- `tsx studio/tests/check_pf5v_signup_mail.ts`: exit 0, 27 passed, 0 failed. New SES-SENDER S1 to S3: test and production without a sender, or with a blank one, refuse to start, naming it; five malformed senders are refused by name without echoing the value; local starts without one; in test, the verify email reaches SES ca-central-1 (recorded answer) From `Expat Ready <no-reply@sample.example>`; an adapter with no sender sends nothing and says why.
- `cd studio/deploy/cdk && npm test`: exit 0, 256 pass, 0 fail (new `test/ses-sender.test.ts`, 6 tests: F3, edge and domain passes; synth refusals in words; planted fails for a missing, doubled, off-domain or named sender and for a widened, extra-action, mismatched, doubled or moved grant; and synth's sender pattern equals the loader's).
- Synth names the sender: `CDK_CONTEXT_JSON='{"xr:domain":"none","xr:certArn":"<arn>","xr:sesSender":"verified@sample.example","xr:serviceTasks":"1"}' node bin/app.ts` exits 0, and xr-staging's `AppTask` environment holds `PLATFORM_SES_SENDER = verified@sample.example`. The same synth without `xr:sesSender` exits 1 with "xr:domain=none needs -c xr:sesSender=<the email address verified in Amazon SES in ca-central-1> …".
- `check_pf24_secrets.ts` 84/0, `check_pf24w_environment.ts` 28/0 (each exit 0). Their full test and production fixtures, and those of `check_demo_off`, `check_pf19r_case_links`, `check_pf4_identity` and `check_qa621_persona_door_production`, gain the Sample sender. `check_pf19b2_ses` and `j_48` follow the type change.
- `run-suites.sh --only` on the touched suites: `check_demo_off` 12/12, `check_pf119_integrations` 35/0, `check_pf19b2_ses` 46/0, `check_pf19r_case_links` 21/0, `check_pf24_secrets` 84/0, `check_pf24w_environment` 28/0, `check_pf5v_signup_mail` 27/0, `check_qa621_persona_door_production` 20/0, all PASS. `check_pf4_identity` FAILED under the runner on its copy's database name (`database "xr_studio_pf4" does not exist`: the runner's copy is named otherwise, and this test reads `xr_studio_pf4`). It reaches that line before any config code runs. Run by its own usage line (`isolated.sh pf4 4541 start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx studio/tests/check_pf4_identity.ts 4541`): exit 0, 120/120. `j_48` is not run here: it needs a walk copy, and its change is one type field (`sender: null`). The PR's checks run it.
- Type check (`NODE_OPTIONS=--max-old-space-size=12288 node product/tools/typecheck.mjs`, as CI): exit 0, "no new type errors (15 known, 0 fixed)"; web 0 errors.
- `graph.mjs --check`: exit 0. `count-any --against origin/main`: 413 → 413.
- `run-suites --changed` selects every suite (`settings.ts` is shared), so I ran only the touched files' suites, as the skill says. The PR's own check runs the rest.

Done when: `tests/check_pf5v_signup_mail.ts` (SES-SENDER S1-S3) and `deploy/cdk` `npm test` (`test/ses-sender.test.ts`) pass on GitHub, and synth names the sender (`PLATFORM_SES_SENDER` on xr-staging's task, from `-c xr:sesSender`).

Mutation: in `messages/send/channels.ts`, dropping `...(config.ses.sender ? { sender: config.ses.sender } : {})` turns `check_pf5v_signup_mail.ts` red ("SES-SENDER S3 pass" FAIL: "no verified sender is set"; 25 passed, 2 failed); in `deploy/cdk/lib/service.ts`, dropping the `PLATFORM_SES_SENDER: sender` line turns `npm test` red (18 fail, including `ses-sender.test.ts` and `taskSettingFindings`' "PLATFORM_SES_SENDER: required by PF-24's loader, not supplied").

Explainer: staging sent no email because the mail code had no "from" address. The app now refuses to start without one, and the AWS setup gives it the address the founder verified in SES.

**Before and after:** nothing visible.

**On the demo:** nothing changes at :4400 (local mail stays local; the setting is optional on a local server).

**Cost:** US$0. No AWS call (synth only, recorded SES answers), no model call.

**Questions** (each with my recommendation):
1. **Question for the tech lead: the address as deploy-time context, not written in `service.ts`?** Recommendation: yes. The records hold it by role only, on purpose, and a public file must name no person. The other way: the founder adds it to `product/ENVIRONMENT.md` first, and a follow-up hard-codes it.
2. **Question for the tech lead: staging's SES sandbox.** The verify mail reaches only verified recipients until SES production access is granted (Unconfirmed). The reviewer also recalls that in the sandbox the IAM check covers the recipient's identity too, so another recipient could get AccessDenied (Unconfirmed, AWS pages not read from this lane). Recommendation: in the A5 walk, sign up with the verified address itself first, then a second verified address. If that one is refused, the follow-up row widens the grant to the recipient identities. Production access is a separate founder step.
3. **Question for the tech lead: edge-mode production.** In edge mode, production has no domain either, so it would send client email from the same hand-verified address (`estate.ts`). Recommendation: decide before production moves to edge. A follow-up row can have production on edge refuse synth until a role address (for example on the expatready.com domain identity) is verified.
4. **Question for the tech lead: deliverability.** With no SES domain identity, DKIM signs as amazonses.com. expatready.com's DMARC policy decides whether mail from the founder's address on that domain lands (Unconfirmed). Recommendation: read the domain's DMARC record before the A5 walk.
5. **Later row (recommended):** a deploy-time guard in `deploy.yml` that refuses an image whose loader requires a setting the live task definition does not set, so "stack first, image second" is checked, not only written.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (PF-4bv done, the outside step; PF-19b part 2 left the sender to "a later PF-24 setting"; no row wires it), open PRs (none names PLATFORM_SES_SENDER, xr:sesSender or SES sender), `main`'s code (`ses.ts` takes `sender`, nothing passes it) and `qa/BUGS.md` (no hit); none.

Docs read: none (no new library API: `iam.PolicyStatement`, `Stack.formatArn` and `SESv2Client`'s `requestHandler` are already used in this code at the pinned versions; the two send actions match what `EmailIdentity.grantSendEmail` grants on the domain stack).

Card changed: `api/src/platform/MODULE.rows/SES-SENDER.md` (api-platform).

Card unchanged: api-features (`platform-integrations.ts` changes only one not-ready condition; no entry point, invariant, table or test moves). Pre-existing on main, not this PR: `api/src/MODULE.cases.md` is 41 lines, over module-cards' 40 (`module-cards.py pr` names it on every PR).

Size: about 300 changed lines across 26 files. Most are test fixtures (one Sample setting each) and the new CDK test.

Stop rule: stop after 3 tries on any one failing check, and report the exact error on this PR.

**Review** (Opus reviewer, `product/screens/SES-SENDER/review.md`). Round 1 on 85e0629760: Changes, with 1 Important and 3 Nits. Important 1 (the deploy order was not in `RUNBOOK-deploy.md`) and all 3 Nits were fixed in 8c4b54fa65 (the drift test fails when the pattern is mutated). Round 2, diff only (85e0629760..8c4b54fa65): Approve, 0 Important. One new Nit, R2-1, is left open on purpose: `RUNBOOK-deploy.md:43`'s staging edge command still shows three values. Synth refuses it in words, naming `xr:sesSender`, so nothing breaks. Fixing it would void the approval for one doc line, so it goes in the next PR that touches the runbook. Breaker: not run. The change touches no screen, money, app permission or schema; the IAM grant's planted fails are in `ses-sender.test.ts`. Every commit after 8c4b54fa65 is records only (`product/qa/reviews/claude-runtime-ses-sender.*`, `product/screens/SES-SENDER/`). Staged lines to post: `product/qa/reviews/claude-runtime-ses-sender.pr-comments.md`.

Reviewer: Approve 8c4b54fa65282e35add2877ec38ceb5bed17139a

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouUcRmduYMjAw5Xk5m
