deploy: deploy-synth red since 18 Dec — ChangePassword (QA-1420) belongs in the test's NO_IAM list

**What and why.** For Lead 21. `deploy-synth` has been red on main since the evening of 18 Dec (latest main run 50447743706 at bdaccca5e3: only the step "assertion tests" fails, on test 284, "imported or pending, but not granted"). QA-1420 added `ChangePasswordCommand` to the app (`api/src/platform/identity/session/change-password.ts`), and the test in `deploy/cdk/test/sign-in-task.test.ts` therefore asks for `cognito-idp:ChangePassword` in the task role's grant. AWS does not authorise that call with IAM. The SDK's own text, `@aws-sdk/client-cognito-identity-provider` 3.1161.0, `dist-types/commands/ChangePasswordCommand.d.ts`, read 19 Dec, line 28: "Authorize this action with a signed-in user's access token. It must include the scope aws.cognito.signin.user.admin", and lines 30-32: "Amazon Cognito doesn't evaluate Identity and Access Management (IAM) policies in requests for this API operation. For this operation, you can't use IAM credentials to authorize requests, and you can't grant IAM permissions in policies."

**Plan.** Add "ChangePassword" to `NO_IAM`, with that quote in the same style as the entries above it. I did not add a grant to the role and made no app code change.

**Checks and results** (in `prototype/studio/deploy/cdk`, after `npm ci`):
* `npm test` before the change: exit 1 (302 pass, 1 fail: test 284).
* `npm test` with the entry, twice: exit 0 both times (303 pass, 0 fail).
* `npm test` with only the "ChangePassword" entry removed again: exit 1 (test 284 fails); restored: 303 pass.
* `npm audit --omit=dev --audit-level=high`: exit 0. `npm run synth`: exit 0.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. The change is to a test list only; the role's grant is unchanged. If the quote were wrong, the deploy would refuse ChangePassword at run time. The SDK says it is never IAM-authorised.

**How to revert:** revert this PR.

**Explainer**
What changed: one entry and its source quote in a test's list of Cognito calls AWS authorises with the person's own token.
Why: the password change added by QA-1420 is one of those calls, so the deploy test wrongly asked for an IAM grant for it.
What could break: nothing in the app; the deploy test goes green again.

**Also in this PR (Lead 21's second ask):** the qa report `product/qa/reports/after-merge-2026-12-19-1107.md`. Nightly walk j_19 (run 50412764114: 23 PASS, 1 FAIL) was fixed by #7848; re-run twice on today's main bdaccca5e3 with `tests/journeys/walk.mjs j_19`: 24 PASS, 0 FAIL, exit 0, both times.

**Questions** (each with your recommendation): none.

**Done when:** `deploy-synth` is green on this PR; per Lead 21, not to merge before Monday's film take unless the tech lead says so.

Mutation: "ChangePassword" removed from NO_IAM -> test/sign-in-task.test.ts test 284 fails (exit 1)

Duplicate check: no open PR touches `deploy/cdk/test/sign-in-task.test.ts` NO_IAM (searched 19 Dec).
