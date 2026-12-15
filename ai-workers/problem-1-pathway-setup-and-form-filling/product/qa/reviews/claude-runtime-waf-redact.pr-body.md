Title: runtime: WAF-REDACT-SYSTEM-SESSION — redact x-system-session from the WAF log

No migration; no shared contract changed (deploy/cdk only). deploy/cdk = founder merge.

## Explainer
What changed: the firewall in front of the app (AWS WAF) keeps a log of every request, with the headers that carry a login taken out. Our staff's Studio login header, `x-system-session`, was missing from that list, so it is now added.
Why: main is red. `deploy/cdk/test/waf.test.ts` fails with "x-system-session is not redacted from the WAF log". IJ-4 (#6888) added the header after AWS-WAF (#7026) listed the redacted ones. A staging deploy as main stands would write our staff's session tokens into the WAF log. The tech lead (Lead 3) put this ahead of the queue (P-214).
What could break: nothing in the app. The WAF stack's logging configuration gains one more redacted header; no other resource moves.

## What and why
* `deploy/cdk/lib/waf.ts` `REDACTED_HEADERS` gains `x-system-session` (the header name is `SYSTEM_SESSION` in `api/src/core.ts`).
* `deploy/cdk/lib/checks.ts` `WAF_BAR.redactedHeaders` gains it too (the check holds its own copy of the bar, and the test pins the two as equal).
Nothing else.

## Plan
1. Add the header to both lists (done). 2. `node --test test/waf.test.ts` and the whole cdk suite (done). 3. `cdk synth` of `xr-staging-waf` shows the header in `RedactedFields` (done). 4. Tech lead reads it; the founder merges (deploy/cdk).

## Done when; stop after 3 tries
* `deploy/cdk/test/waf.test.ts` "AWS-WAF: every credential header the web app or the API reads is redacted from the WAF log" passes: before (origin/main 714c202e) `not ok 13 … 'x-system-session is not redacted from the WAF log'`, pass 17 fail 1; after, the whole cdk suite `node --test test/*.test.ts`: pass 294, fail 0.
* `cdk synth` shows the header in the WAF logging redaction:
```
npx cdk synth --no-notices -o <scratch> -c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=pl-38a64351 -c xr:sesSender=verified@sample.example -c xr:wafMode:staging=count xr-staging-waf   # exit 0
WebAclLogging RedactedFields: [{"SingleHeader": {"Name": "authorization"}}, {"SingleHeader": {"Name": "cookie"}}, {"SingleHeader": {"Name": "x-staff-session"}}, {"SingleHeader": {"Name": "x-support-session"}}, {"SingleHeader": {"Name": "x-system-session"}}, {"SingleHeader": {"Name": "x-api-key"}}]
```
Stop after 3 tries on any one step: 1 try each, none failed.

## Mutation
Mutation: remove `x-system-session` from `REDACTED_HEADERS` (origin/main's list) → the test above fails with "x-system-session is not redacted from the WAF log" (seen on main before the fix); remove it from `WAF_BAR.redactedHeaders` only → the test pinning waf.ts's constants to the bar fails.

## Checks
Duplicate check: searched BACKLOG*.md, qa/BUGS.md, open PRs (waf, redact, system-session) and main's code; none.
Docs read: none (no new library API).
On the demo: nothing visible (the WAF is not on the demo; staging only, not yet deployed).
Cost: US$0. AI_LIVE=off; no AWS session used (synth only).

## Review
Reviewer (fresh screen-reviewer agent, round 1, on a179fae282d795be4ce9ba03623affa9e28399a7): Approve, 0 Important, 0 Nit, 0 Pre-existing (qa/reviews/claude-runtime-waf-redact.review.md). It listed every header the API reads and the web app sends: every credential header (authorization, cookie, x-staff-session, x-support-session, x-system-session, x-api-key) is redacted now. It reproduced the before (fail 1) and the after (pass 18; whole cdk suite pass 294), and the synth. Commits after it add only that review file and this body. Per the tech lead (P-911), the lane posts no Approve line and adds no label; deploy/cdk is the founder's merge.
`graph.mjs --check` exit 0; `count-any.mjs` 413 (unchanged). `run-suites --changed` picked 159 suites only because many of them import these files indirectly, so the PR's GitHub check runs them.

## Questions
None. For the tech lead to read; deploy/cdk is a founder merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGRzBk9y3AK2pPaaRG
