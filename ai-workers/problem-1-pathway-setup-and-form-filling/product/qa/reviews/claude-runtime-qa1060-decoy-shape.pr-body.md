Title: runtime: QA-1060 — passkey decoy has the real shape (rpId, timeout) from the first call on a server task (R1.5 BR-5)

**QA-1060 (runtime; R1.5 passkey sign-in, BR-5 "same answer for every email"; P-968, an R1.5 Partial fix).** Live AI is off. Cost: US$0. Permissions path (`platform/identity/`): needs the Lead's "Lead read the diff: <head>" line before the ready opener.

## Explainer
What changed: when someone asks to sign in with a passkey for an email we do not know, the server answers with made-up ("decoy") options, so nobody can learn which emails are staff. Until now the decoy copied its shape from the last real passkey start on that server task. Right after a deploy, before any real start, the decoy had no `rpId` and a 5-minute timeout, while Cognito's real answer has `rpId` and 3 minutes. So, after each deploy, an unknown email looked different from a staff email. Now the passkey service gives its own answer's shape (Cognito's: the stack's domain as `rpId`, timeout 180000), so the decoy matches from the very first call.
Why: qa's staging walk (9 Dec) saw the mismatch live on staging; it is the leak the decoy exists to stop.
What could break: nothing after a real start (the shape learned from it is still used first). If the live Cognito pool's timeout is not 180000, the decoy differs until the first real start, as today; the value is on the staging proof list.

## What and why
* `api/src/platform/identity/session/passkey.ts`: `PasskeyPort.decoyOptions()` (new, asks no one): the provider's request options with an empty challenge and no credentials, in its field order. `LocalPasskeys` gives its own start's shape (rpId the page's host, CEREMONY_MS).
* `api/src/platform/identity/session/cognito-passkey.ts`: config `relyingPartyId` (optional); `COGNITO_REQUEST_TIMEOUT_MS = 180_000`, from the recorded fake (`tests/fixtures/pf4bp-passkey/fake-cognito-passkey.ts:112`), marked NOT verified live; `decoyOptions()` = `{challenge, rpId, timeout, userVerification: "required", allowCredentials}`. No relying party configured → no `rpId` (never a guessed one).
* `api/src/platform/identity/session/passkey-door.ts`: the decoy's base is `this.shape ?? this.port.decoyOptions()` (was a hand-made shape with no `rpId` on Cognito and CEREMONY_MS).
* `api/src/features/platform-staff-read.ts`: Cognito's `relyingPartyId` is the loaded `PLATFORM_ADDRESS_SUFFIX` when it is set, else none (never the firm-address default `expatready.com`, review r1 N1); `passkeysFrom` exported for its test (review r1 I1). The stack sets the pool's passkey relying party to its domain (`deploy/cdk/lib/service.ts` `passkeyRelyingPartyId: domain`) and gives the service the same value as `PLATFORM_ADDRESS_SUFFIX` (only in domain mode, the only mode with passkeys).
* `tests/check_qa1060_passkey_decoy_shape.ts` (new, no database, no network): the door alone on both adapters.
* `api/src/platform/config/settings.ts`: `addressSuffixGiven` (optional), set by the loader, so the wiring never reads `PLATFORM_ADDRESS_SUFFIX` itself (every setting is read once, in the loader: `check_pf24w_environment.ts`, which caught it in CI on e3fed3dc97).
* `tests/check_pf4bp_passkey_page_browser.ts`: its stand-in passkey port gets `decoyOptions` (its own start's shape); CI on e3fed3dc97 failed with `this.port.decoyOptions is not a function`.

## Done when; stop after 3 tries on any step
* "on a fresh server with no real start, an unknown email's options have the same keys and the same `rpId` and `timeout` as a known staff member's against the Cognito fake (test fails on today's main, passes after)": `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1060_passkey_decoy_shape.ts` gives **11 passed, 0 failed, exit 0**. On main's code (source change stashed, test kept) it fails: decoy keys `challenge,timeout,userVerification,allowCredentials`, timeout 300000, against real `challenge,rpId,timeout,userVerification,allowCredentials`, rpId `staging.lab.expatready.com`, 180000; then `decoyOptions is not a function`, exit 1.
* "the shape after a real start is unchanged": the same file's "after a real start on the same task" cases (Cognito and LocalPasskeys) pass; the decoy's credential ids per email are unchanged too.
* Also run: `check_pf4bp_passkey_port.ts` 51/0. `run-suites.sh --changed` and `tsc`: results below.

Mutation: the door's `this.port.decoyOptions()` put back to main's hand-made shape: the two Cognito BR-5 cases fail (shown above). `relyingPartyId` dropped from the server's own wiring (`platform-staff-read.ts`): the "server wiring" case fails, 10 passed, 1 failed.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs, main's code (`passkey-door.ts`, `decoyOptions`, `rpId`) and qa/BUGS.md for QA-1060 and "decoy"; none (only qa's 7be1e2f5e9 logging it; Leads 90-92 the same).
Docs read: none (no new library API).

## Questions for the tech lead
1. The live Cognito timeout (180000) and key order are the recorded fake's, not read from the live pool. Recommendation: the founder's QA-1059 device step records one real start's option keys and timeout (no values), as qa's c3 report asks; if they differ, change `COGNITO_REQUEST_TIMEOUT_MS` (one line) and the fake together.

## Review
Round 1 (screen-reviewer, 28224283a1): **Changes**, 1 Important, 1 Nit; journey score 8.5/10 (no UI: journeys at the door in process). I1: the wiring line that fixes staging (`relyingPartyId` in `platform-staff-read.ts`) had no test; fixed in the round 2 commit (`passkeysFrom` exported, a server-wiring case that fails when the field is removed). N1: the suffix's `expatready.com` default made "no relying party" unreachable; fixed (only a set `PLATFORM_ADDRESS_SUFFIX` names the rpId). Files: `product/screens/QA-1060/review.md`, `journey-test-reviewer-2026-12-09.md`.
Round 2 (diff only, 28224283a1..a208de5d56, then the records-only e3fed3dc97): **Approve e3fed3dc97**, 0 findings. Lead read the diff: e3fed3dc97.
CI on e3fed3dc97 (ready): 2 parts red, both this PR's: `check_pf4bp_passkey_page_browser.ts` (stub port lacked `decoyOptions`) and `check_pf24w_environment.ts` (the wiring read PLATFORM_ADDRESS_SUFFIX outside the loader). Fixed in the round 3 commit; locally pf24w 28/0, page browser 42/42 (twice alone; one run with 5 suites side by side failed only its "focus is back on Add a passkey" check, a timing read on a page this PR does not touch), qa1060 11/0, port 51/0, manage 42/0. This push needs a new Approve and Lead read line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnuUWKBEiKV5HuZ8LA
