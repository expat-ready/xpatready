# Review: PR #6221, PF-8pu (R1.1 hosting in Canada on staging, R1.5 staff sign-in), round 1

Head reviewed: 9d5901f95dae6104abd05095804e0a84f330bef6 (branch claude/wizardly-curie-j5c7j5), against origin/main eaa126517.
Kind: CDK stack change, not a screen, so the review covers the code and the cdk tests. There is no browser walk and no journey score.

**0 Important, 2 Nit, 1 Pre-existing**

## What I checked
* `npm test` in `deploy/cdk`: 273 tests, 273 pass, 0 fail.
* **Domain mode is served at app.<domain>.** I ran a separate synth of xr-staging with `xr:domain=lab.expatready.com` in a throwaway test file, which I then removed.
  * The task gets `STUDIO_PUBLIC_URL=https://app.staging.lab.expatready.com`.
  * `AppFirms` is an A alias record for `*.staging.lab.expatready.com.` pointing at the load balancer. `AppWildcard` is a certificate for `*.staging.lab.expatready.com`. Both cover `app.staging.lab.expatready.com`.
  * The load balancer has no host-based listener rules.
  * In the app, `app` is in `RESERVED_ADDRESSES` (`api/src/platform/web-address/rules.ts:16`), so `readHost` treats the host as `main` (`rules.ts:123`). The app serves it as ExpatReady's own site, not as a firm and not as a 404.
* **Edge and no-domain values are correct CloudFormation.** Edge mode gives `{"Fn::Join":["",["https://",{"Fn::GetAtt":["EdgeDistribution","DomainName"]}]]}`. `DISTRIBUTION_ID` is the overridden logical ID (`lib/edge.ts:18,119`). No-domain mode gives the same form with `GetAtt <LoadBalancer> DNSName`. Both modes skip the base environment entry (`noDomain ? {}`, `service.ts:299`), so each container gets the setting once; the "twice" fail case shows this. In each mode the value is the same host that is already set as `PLATFORM_ADDRESS_SUFFIX`, so `readHost` sees the bare suffix and treats it as `main`.
* **The fail cases are not blind for http, missing or doubled values.**
  * Changing `https://` to `http://` breaks the prefix check, both for a plain string and inside an `Fn::Join`.
  * A missing value gives exactly the "0 times" line.
  * A second value gives "2 times".
  * The PR's mutation note also stands: removing the setting fails the pass test. Nit 1 covers the one gap (a wrong host).
* **The edge.test.ts hash normalizer** (`test/edge.test.ts:223`) removes only an environment entry named exactly `STUDIO_PUBLIC_URL`, in the same way as the existing `PLATFORM_SES_SENDER` filter. Everything else in the task definitions, including every other variable, still feeds the hash.
  * The filter works on every task definition, not only the service one as the comment says. The gap is closed because `public-url.test.ts:54-57` asserts that no other task definition carries the setting. Nothing else is hidden.
* **tools/first-owner.ts gets the value.** The tool runs as `aws ecs run-task` on the service task definition with only the command overridden (`tools/first-owner.ts:1-4`), so it inherits the container environment. `addEnvironment` writes to `this.task.defaultContainer`, which is the service task definition. The migration task stays without the setting, and a test checks that.
* RUNBOOK-deploy.md:87: the new line is accurate. The setting is not one the app needs to start (`links.ts` refuses only the links), so the "stack first, image second" warning does not apply.
* Rule 4 (official sources for immigration values) and rule 5 (no personal names): nothing in the diff touches them. The §9 judgement rules: none breached.

## Findings

1. **Nit: a test fails to catch a wrong host** (bug class: half-blind fail case). `deploy/cdk/test/public-url.test.ts:44-51`.
   * The fail cases plant an http value, a missing value and a doubled value. None plants a wrong https host, such as `https://staging.lab.expatready.com` without `app.`, or the load balancer's name in edge mode.
   * The host itself is pinned only by the equality branch at `:29`, and no test shows that branch firing. If it were weakened, the pass tests would still pass with a wrong address.
   * Fix: add a plant that sets the single value to `"https://elsewhere.example"`, then assert that a finding starts with `STUDIO_PUBLIC_URL is "https://elsewhere.example", not`.

2. **Nit: a test does not tie the address to the record that serves it** (bug class: claim held only by reading). `deploy/cdk/test/public-url.test.ts:35-37`, and the comment at `lib/service.ts:297`.
   * "app.<domain> answers through the wildcard record" is true; I checked it in the synth above. But no test ties the host to the `*.<domain>` A record and the `*.<domain>` certificate.
   * Fix: in the domain cases, assert that the template has a `Route53::RecordSet` of type A named `*.${domain}.` and a certificate named `*.${domain}`. Then a later change to the record or certificate cannot quietly leave the link host without DNS or TLS.

3. **Pre-existing: other readers of the setting fall back to localhost outside a local copy** (bug class: silent localhost fallback). Examples: `api/src/platform/system-identity/invites.ts:52`, `api/src/platform/firms/runtime-ports.ts:32,46`, `api/src/features/platform-messages.ts:45`, `front-office-calendar.ts:26`, `client-money-card.ts:82`, `platform-mailbox.ts:37`, `branding/image-setting.ts:39`.
   * Each reads `STUDIO_PUBLIC_URL ?? http://localhost:<port>` and has no https check or refusal, unlike `links.ts`.
   * This PR fixes their deployed values as a side effect, but a deployed environment without the setting would still send localhost links silently.
   * For a later row: route them all through `publicOrigin()` from `links.ts`.

## Questions (left-out work, P-582)
* The PR's Risk and Explainer sections describe "one plain setting". In practice, the same `cdk deploy` also switches every other reader in finding 3 from `localhost` to the real host:
  * client, calendar and money-card links
  * unsubscribe and message links
  * the Google mailbox OAuth redirect, which must be registered at Google for `https://app.staging.lab.expatready.com`
  * the branding image URL
  * the web-form `frame-ancestors` origin (`front-office-sales.ts:28`)
  * Cognito ContextData `ServerName` (`platform-staff-read.ts:31`)

  All of these are corrections (they pointed at localhost on staging before). The Lead may want the founder's post-merge check to cover more than `first-owner.ts --resend`.
* The second half of Done when (after merge and deploy, `tools/first-owner.ts --resend` with no override exits 0) can only be shown after the founder's `cdk deploy`. It is still open, and OPS-OUTBOX may be needed to explain the email if it does not arrive.

Reviewer: Approve 9d5901f95dae6104abd05095804e0a84f330bef6
