Title: runtime: QA-1078 (R1.5) — a passkey session survives a page load on staging: the refresh's cause from Cognito's own answer, the walk's reload step, and a stop in the passkey session fails the walk

No migration; no shared contract changed. Identity path: the Lead reads the diff first (P-823).

## Explainer
What changed: (draft, evidence first) nothing in the app yet. This PR first establishes, from Cognito's own answer on staging, why the session a passkey sign-in gives is lost after a full page load (staging-walk runs 48864694868 and 48855456941: step 6 stops on a 30 s wait at /account), then fixes it.
Why: R1.5 ("a passkey signs in on the real pool"): the session it gives must last like a password session does (concept PF-4bp M2).
What could break: the staff refresh door (POST /api/platform/session/refresh) for passkey sessions; password sessions keep their own path.

## What and why
Row QA-1078 (qa/BUGS.md, Major, from qa capability R1.5 on #6509), item R1.5. Lead 4 on #6509: one runtime lane takes the fix, a walk step "reloaded: still signed in" right after the passkey sign-in, and a run that fails when the passkey session stops.

## Cause (evidence before code; founder 12 Dec via Founder desk 24)
**Cognito's own answer (CloudTrail, read by the Founder desk in CloudShell, 12 Dec ~09:45 IST, window 2026-12-11T19:05Z–20:25Z, 184 cognito-idp events; https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644006439): every `AdminInitiateAuth REFRESH_TOKEN_AUTH` answered ok (8 of 8), no error code on any refresh.** So Cognito did not refuse a refresh: the secret-hash, revoked-token and flow-not-allowed causes are ruled out by Cognito's answer. Still to read (asked: https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7644030589): which client made each refresh. If the Passkey client did, our own check refused the token Cognito gave; if not, our server never asked Cognito. The only Cognito errors in the window: 36 × `SetUserMFAPreference` → InvalidParameterException "WebAuthn MFA requires enabling an additional MFA setting." (passkey-door.ts settle; logged and swallowed, the list still shows: a separate finding).
Known before that read, each from its source:
* The walk's log (job 150264742207): steps 1-4 PASS (passkey sign-in PASS); `goto /cases` shows no case; step 6 `goto /account` waits 30 s for the passkey list and stops; the clean-up's password session (also a full load of /account) works. So the refresh cookie path works for the App client and not for the passkey session.
* A full load keeps no token in the page (AG1-D20 (6)): the page asks POST /api/platform/session/refresh with the HttpOnly cookie; for a passkey session the server refreshes through the Passkey client (`cognito-passkey.ts` refresh: AdminInitiateAuth REFRESH_TOKEN_AUTH {REFRESH_TOKEN, SECRET_HASH(username claim)}). Every refusal there answers 401 SIGN_IN_AGAIN with no log line, so staging's API log cannot name the cause today.
* AWS, "Computing secret hash values" (https://docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html, read 12 Dec 2026): "When your app requests new tokens in an authentication operation with REFRESH_TOKEN_AUTH, the value of the username element depends on your sign-in attributes. When your user pool doesn't have username as a sign-in attribute, set the secret hash username value from the user's sub claim from their access or ID token. When username is a sign-in attribute, set the secret hash username value from the username claim." The staff pool signs in by email only (`deploy/cdk/lib/service.ts` `signInAliases: { email: true }`), so AWS asks for the `sub`; the code sends the `username` claim. Whether those differ on the staging pool is what CloudTrail's errorMessage settles.
* AWS, "Logging Amazon Cognito API calls with AWS CloudTrail" (https://docs.aws.amazon.com/cognito/latest/developerguide/logging-using-cloudtrail.html, read 12 Dec 2026): "Amazon Cognito logs user pool events to CloudTrail as management events" and "CloudTrail logs management event API operations by default": the walk's refresh call and its errorCode/errorMessage are in staging's event history.

## Plan
1. Ask for the one CloudShell read (Questions) that prints Cognito's answer to each AdminInitiateAuth during the two walks.
2. Walk (`tests/check_r15_staging_walk.ts`): a step "reloaded: still signed in" right after the passkey sign-in, printing the refresh answer's status and problem code (never a token); a stop in the passkey session (steps 4, the reload, 5's loads, 6) fails the run whatever WALK_GATE says (Lead 4 on #6509).
3. API: every "sign in again" in the refresh door names its reason in one log line (a fixed word, never a value), and the Passkey client's refused refresh logs Cognito's error name.
4. The fix, from the answer CloudTrail gives, with a local fail→pass check (the fake made to answer as Cognito did).

## Done when; stop after 3 tries on any one failing check
Done when: `tests/qa/check_qa1078_staging_passkey_session.sh` passes on the newest staging-walk run on main after the merge and a staging deploy (run link here), the walk's new reload step prints PASS, and a local check of the refresh path (a passkey session refreshed, then a page load stays signed in) fails on today's main and passes after on a fresh isolated copy.

Mutation: (to come with the fix)

## Checks so far (steps 2-3; the fix waits for Cognito's answer)
* `tsx --tsconfig api/tsconfig.json tests/check_pf4bp_passkey_manage.ts`: 42 passed, 0 failed (exit 0); its refusals now log e.g. "passkeys: Cognito refused a refresh (NotAuthorizedException)" and "staff refresh: sign in again (the provider refused the refresh token; a passkey session)".
* `tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts`: 76 passed, 0 failed (exit 0); every refusal reason logged by a fixed phrase, no value.
* `npx eslint` on the 3 touched code files: exit 0. `run-suites.sh --changed` selects ALL (shared files); per `/next` §4 only the touched files' suites ran here.
* Prepared (Lead 4: ready for each answer): `tsx --tsconfig api/tsconfig.json tests/check_qa1078_passkey_refresh.ts --cognito fake`: 2 passed (exit 0); `--cognito username` (the fake gives a pool username other than the sub and takes the sub in a refresh's SECRET_HASH, AWS's rule): 1 passed, 1 failed (exit 1) on this head; the matching fix waits, uncommitted, for CloudTrail's errorCode (https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7643486884).
* The walk (`tests/check_r15_staging_walk.ts`) needs staging's secret: it runs after the merge and deploy (staging-walk.yml, unchanged).

## Questions
* Question for the tech lead (one read in the founder's AWS CloudShell, read only, settles the cause): https://github.com/expat-ready/xpatready/pull/6520#issuecomment-7642845927

Duplicate check: searched open PRs (26 at 12 Dec 08:2x IST: only #6509, qa's report that raised QA-1078), git log origin/main for "QA-1078", "cognito-passkey", "REFRESH_TOKEN_AUTH" (last change PF-4bp-stg2 #6393), qa/BUGS.md (QA-1078 itself); none.
Docs read: none yet (no new library API).
Cost: US$0 (no model call; live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTbD9YCUqggStLznJ4
