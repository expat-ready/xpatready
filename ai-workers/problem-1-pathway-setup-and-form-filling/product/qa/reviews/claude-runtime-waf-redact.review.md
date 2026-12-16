# Review: claude/runtime-waf-redact (WAF-REDACT-SYSTEM-SESSION)

Head reviewed: a179fae282d795be4ce9ba03623affa9e28399a7 (round 1, full review; diff against origin/main 714c202e).
Not a screen: deploy/cdk config fix. No journey test applies (no screen, no user journey changed).

**0 Important, 0 Nit, 0 Pre-existing**

## What the diff does
* `prototype/studio/deploy/cdk/lib/waf.ts:65` `REDACTED_HEADERS` gains `"x-system-session"`; the doc comment (`:62-64`) names it.
* `prototype/studio/deploy/cdk/lib/checks.ts:645` `WAF_BAR.redactedHeaders` gains the same entry.
* Fix PR: it fixes the root cause (the list lacked a credential header the API reads, `api/src/core.ts:200`
  `SYSTEM_SESSION = "x-system-session"`, read by `api/src/features/studio-staff-door.ts:50`), not a symptom.

## Correct and complete?
Correct. Complete for credential-bearing request headers: I listed every header name the API reads and the web app
sends (`api/src`, `web/src`):
* Credentials, all now redacted: `authorization` (system console bearer, `web/src/modules/system/session.ts:77`; link
  bearer), `cookie`, `x-staff-session` (`web/src/lib/api.ts:25,52`; `api/src/features/case-firm-door.ts:152`),
  `x-support-session` (`api/src/platform/support-session/service.ts:39`), `x-system-session`, `x-api-key`.
* Not credentials (left in the log, rightly): `x-actor` (a simulated person's name, local-only scaffolding, IJ-3),
  `x-xr-background`, `x-request-id`, `x-requested-with`, `if-match`, `tus-resumable`, `idempotency-key`, `origin`,
  `content-*`, `user-agent`. The webhook signature headers (`x-hub-signature-256`, `x-boldsign-signature`,
  `x-fake-signing-signature`) are per-body HMACs; the WAF log holds no body, so a logged signature cannot be replayed.
No other credential header is missing.

## Body claims checked
* Before, on origin/main 714c202e (temp worktree): `node --test test/waf.test.ts` gives `not ok 13 - AWS-WAF: every
  credential header ...`, `'x-system-session is not redacted from the WAF log'`, pass 17 fail 1. True.
* After, at a179fae: `node --test test/waf.test.ts` pass 18 fail 0; `node --test test/*.test.ts` pass 294 fail 0. True.
* The synth command in the body, output to the scratchpad: exit 0; `xr-staging-waf.template.json` `WebAclLogging`
  `RedactedFields` lists authorization, cookie, x-staff-session, x-support-session, x-system-session, x-api-key. True.
* Mutation claim: `deploy/cdk/test/waf.test.ts:134` pins `REDACTED_HEADERS` to `WAF_BAR.redactedHeaders` (sorted
  deepEqual), so dropping it from the bar alone fails; dropping it from waf.ts fails test 13 (seen on main). True.
* Order: AWS-WAF #7026 merged 14 Dec 12:59 UTC, IJ-4 #6888 merged 14 Dec 21:14 UTC; IJ-4 added the header after the list
  was written. True.
* "Nothing else" / "no other resource moves": the diff touches only the two constants and the PR-body record. True.
* Cost US$0, no AWS: synth only. Confirmed for this review too.

## Questions
None. deploy/cdk is a founder merge per the body.

Reviewer: Approve a179fae282d795be4ce9ba03623affa9e28399a7
