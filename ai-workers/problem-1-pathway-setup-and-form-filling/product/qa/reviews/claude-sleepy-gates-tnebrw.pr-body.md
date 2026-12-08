Title: runtime: STAGING-DOMAIN (P-977) — runbook §6, how staging gets staging.expatready.com (R1.5 c3 passkeys); step 1 blocked: this lane has no AWS

No migration. No shared contract changed. Docs only: `prototype/studio/deploy/RUNBOOK-deploy.md` §6.

## Explainer
What changed: the deploy runbook now has §6, the exact CloudShell steps that give staging its domain `staging.expatready.com`, so passkeys turn on (R1.5 c3, QA-1059).

Why the lane stopped at step 1 (the brief: "create ONLY the Route 53 public hosted zone ... through the existing staging deploy path"):
* **The existing deploy path cannot make a zone.** `deploy.yml` changes the image digest only (`tools/rollback.sh`, the stack's previous template). The staging role (`deploy-access.ts:67-68`) has CloudFormation read and `UpdateStack` and no Route 53 grant. RUNBOOK §5: "A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy`", in the founder's account (CloudShell).
* **This lane has no AWS.** P-821 (RUNBOOK header: "no AWS account in the build lane"). This session's network allows no AWS API host. Starting `deploy.yml` from here would not help either: it never runs `cdk deploy`.
* **The zone cannot come alone without a code change.** With no `xr:domain` context, staging builds `staging.expatready.com` (`service.ts:151-152`). One `cdk deploy` then makes the zone **and** the DNS-validated wildcard certificate in it (`service.ts:314`, `:356`). CloudFormation waits on the certificate until the zone is delegated. So the name servers can be read while that deploy waits (§6 step 2), or a code change adds a "zone only" mode (Question 1).

Found while reading (each in §6):
* **No apex host.** Only `*.staging.expatready.com` has a record and a certificate (`service.ts:397`). `https://staging.expatready.com` itself will serve nothing. The app answers at `https://<firm>.staging.expatready.com`. The brief's "confirm https://staging.expatready.com serves the app" needs a firm host instead, or a code change (Question 2).
* **The load balancer is replaced.** No-domain mode names it `xr-staging-app` (`service.ts:361`); domain mode lets CDK name it, so the old `LoadBalancerHost` and `STAGING_URL` stop answering.
* **The passkey client secret** starts as a placeholder: the app runs and only the passkey door answers 503 until it is filled (`RUNBOOK-secrets.md`).
* **Every later hand deploy** of staging must leave out `xr:domain=none` and `xr:certArn`: either one rebuilds no-domain staging and deletes the zone.

What could break: nothing runs differently; one runbook section is added.

## Plan
1. Read the deploy path (workflow, roles, CDK). 2. Synth staging in domain mode to prove what one deploy makes. 3. Write §6. 4. Stop and ask (step 1 needs AWS).

Steps 1-4 are done. Steps 2 and later of the brief wait on the founder's AWS session.

## Done when; stop after 3 tries on any failing test
* **§6 matches the code (test):** `npx cdk synth xr-staging` with no context lists `AWS::Route53::HostedZone` `staging.expatready.com.`, `AWS::CertificateManager::Certificate` `*.staging.expatready.com`, record `*.staging.expatready.com.`, and both staff pools with `WebAuthnRelyingPartyID` `staging.expatready.com`. Run here on 9 Dec: exit 0, all four present.
* **The row's own Done when (after the AWS session, not this PR):** `dig +short NS staging.expatready.com @1.1.1.1` lists the zone's four name servers; the §2 deploy's smoke test passes at `https://<firm>.staging.expatready.com`; qa's R1.5 c3 recorded run shows a passkey sign-in there.

Mutation: none (docs only; no test can fail on a runbook line).

## Checks and results
* `npx cdk synth xr-staging -q` (no context): exit 0; the resources above.
* `run-suites.sh`, `graph.mjs`, `count-any.mjs`: not run, no code changed.

On the demo: nothing changes at :4400.

Cost: US$0 here. The AWS session costs the hosted zone (US$0.50 a month) plus the queries.

Context share: about 20% of this session.

Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md and RUNBOOK-deploy.md for "STAGING-DOMAIN", "P-977", "staging.expatready.com" and "hosted zone"; none (the row is not on BACKLOG.md on main yet: started by Founder desk 17).

## Questions
* **Question for the tech lead 1 (step 1):** who runs §6 steps 1-3 in CloudShell, the founder or the desk on the founder's screen? Recommendation: the desk, in one sitting. It runs step 1 with `--no-rollback`, reads the four name servers (step 2) while CloudFormation waits, and adds them in Cloudflare (step 3). No code change. The alternative is a "zone only" context mode in `service.ts`. That changes a deploy path (Lead read, synth hash tests) only to split one sitting into two.
* **Question for the tech lead 2 (apex):** qa's R1.5 c3 run would sign in at `https://<firm>.staging.expatready.com` (a Sample staging firm). Is that enough, or does `https://staging.expatready.com` itself have to serve the app? Recommendation: a firm host. An apex record and certificate name is a new row on a deploy path.
* **Note:** the runtime lane's own PR #5864 (IR-2b) is still open. This row came from the founder's desk, and it is docs only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpBau6bHrCdeuYEDzw
