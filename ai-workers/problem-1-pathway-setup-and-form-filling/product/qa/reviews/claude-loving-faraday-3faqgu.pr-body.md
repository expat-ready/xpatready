Title: deploy: PF-4bs-noiam — DeleteWebAuthnCredential, ListWebAuthnCredentials and SetUserMFAPreference join NO_IAM (token-authorized, no IAM grant)

## Explainer
What changed: one test list. `deploy/cdk/test/sign-in-task.test.ts` ties the task role's Cognito grant to the commands the app imports; three commands #5842 brought in (passkey list and delete, the person's own two-step preference) are authorized by the signed-in person's access token, so they join `NO_IAM` beside AssociateSoftwareToken and the two WebAuthn registration commands (as a616bec183 did). No IAM action is granted; the grant stays as it is.
Why: main's `deploy-synth` has been red since https://github.com/expat-ready/xpatready/pull/5842 (run 47999338289, `sign-in-task.test.ts:230`, "imported or pending, but not granted"). Lead 65's answer: https://github.com/expat-ready/xpatready/pull/5948#issuecomment-7508127548.
What could break: nothing at deploy; the role's policy is unchanged. If any of the three were IAM-authorized the deployed call would be refused; AWS's model text says otherwise (below).

## Source (AWS's API model text in the SDK, `@aws-sdk/client-cognito-identity-provider@3.1161.0`, `dist-types/commands/`, read 8 Dec 2026)
* `DeleteWebAuthnCredentialCommand.d.ts:29`: "Authorize this action with a signed-in user's access token. It must include the scope `aws.cognito.signin.user.admin`."
* `ListWebAuthnCredentialsCommand.d.ts:29`: "Authorize this action with a signed-in user's access token. It must include the scope `aws.cognito.signin.user.admin`."
* `SetUserMFAPreferenceCommand.d.ts:36`: "Authorize this action with a signed-in user's access token. It must include the scope `aws.cognito.signin.user.admin`."

## Done when
`deploy-synth`'s PF-4bs test passes on this PR (locally: `sign-in-task.test.ts` 16/16, the CDK suite 254/254); a fresh reviewer's `Reviewer: Approve <head>` names the current head; the diff touches only that test file and this body. Live AI off, US$0.
