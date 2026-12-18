# Staging stack deploy for #7667 (SIGNUP-NO-EMAIL) — read first, deploy only on a clean diff (Lead 17, 18 Dec 12:0x IST)

Why by hand: the `deploy` workflow on main rolls out the new image only. The SES grant and `PLATFORM_SES_SENDER` live in the CDK stack `xr-staging`, which is deployed from AWS CloudShell (RUNBOOK-deploy.md line 11). This Mac has no AWS CLI or credentials (checked 12:0x IST), so the desk drives CloudShell in the browser with the founder's AWS console session (ca-central-1). The founder's sign-in stays his; no keys are made.

Memory rule (10 Dec incident: a missing `-c` deleted GitHub's OIDC provider): read code and live state, `cdk diff` first, and never deploy a diff with changes you did not expect.

## Steps (CloudShell, ca-central-1)
1. `git clone --depth 1 https://github.com/expat-ready/xpatready.git && cd xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk && npm ci`
2. Read the live values the last deploy used (do not guess):
   - `aws cloudformation describe-stacks --stack-name xr-staging --query 'Stacks[0].Outputs' --output table`
   - `aws cloudformation describe-stacks --stack-name xr-staging-waf --region us-east-1 --query 'Stacks[0].Outputs' --output table` (the WebAclArn)
   - CloudFront's origin-facing prefix list id: `aws ec2 describe-managed-prefix-lists --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing --query 'PrefixLists[0].PrefixListId' --output text`
3. Diff only:
   ```
   EDGE=(-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id from 2> -c xr:sesSender=no-reply@staging.lab.expatready.com -c xr:sesIdentity=staging.lab.expatready.com)
   npx cdk diff xr-staging "${EDGE[@]}" -c xr:wafMode:staging=block -c xr:webAclArn:staging=<WebAclArn from 2> 2>&1 | tee diff.txt
   ```
   (If staging's WAF still runs in count mode, the diff shows a WAF rule change: then re-run with `xr:wafMode:staging=count`.)
4. **Send the whole `diff.txt` to the Lead** (paste it into a notes file or the desk message). **Do not deploy yet.**

## What the Lead accepts (only this)
- IAM: the service task role's SES statement gains `identity/staging.lab.expatready.com` beside the sender address (`ses:SendEmail`, `ses:SendRawEmail` only).
- ECS task definition: `PLATFORM_SES_SENDER` becomes `no-reply@staging.lab.expatready.com` (and the task definition revision that follows from it).
Anything else (WAF, CloudFront, OIDC/IAM providers, security groups, database, buckets, a resource replaced or deleted) = a context value is missing or wrong: stop and send the diff; nothing is deployed.

## After the Lead says "deploy"
5. The same line with `deploy` instead of `diff`, plus `--require-approval never` only after the Lead's word.
6. Wait for the service to be steady (ECS console: running count = desired), then the founder's one step from #7667's last lane comment: sign up again at https://app.staging.lab.expatready.com/sign-up; the email "Your ExpatReady verification code" should come from no-reply@staging.lab.expatready.com within 5 minutes. Tell the TEAM-INVITE-MAIL-PROOF lane (Part 2 can start).
