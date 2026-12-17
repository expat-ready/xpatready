# Break report: PF-5cog (R1.1, staff self-serve sign-up on Cognito), branch claude/loving-planck-rfjk00 @ c6996686f9

Breaker pass on the identity path (P-823). Scope: the PF-5cog row only, which covers `cognito-signup.ts`, the `signup.ts` door changes, `runtime-ports.ts` and the verify page's "Choose your password" link.
Method: the real `CognitoIdentityAdmin` over the recorded fake pool (`tests/fixtures/pf4bc-cognito/fake-cognito.ts`), one scratch Postgres DB per run (127.0.0.1:54329, every migration) and `FirmSignUp` driven directly. "Copy A / copy B" are two `CognitoSignUp` + `FirmSignUp` objects on one DB, standing in for two app tasks. The script is a throwaway (`/tmp/claude-0/s/778864129934/scratchpad/brk.mts`). It ran against a detached worktree at c6996686f9, so later edits in the working tree did not affect it. The row's own check `tests/check_pf5cog_signup.ts` gives 19 passed, 0 failed. No live AWS, no model, US$0. File:line references are at c6996686f9 (`studio/` = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`).

Note: during this pass, another session edited this same checkout without committing: `cognito-signup.ts` (passwordPending, a re-check in the catch), `signup.ts` (the set-password link is now also emailed, `SIGN_UP_AGAIN`), `signup-identity.ts` and 2 more files. These are review round-1 fixes. I re-ran B2, B3, B5 and B7 against that tree; results are given under each item.

## Findings

**B1 — Major. When the app restarts or a second copy answers, the Owner gets the only way to set a password once, on one screen, for 60 minutes.**
Did: sign-up on copy A, verify on copy B, and separately verify after a restart (new `CognitoSignUp`). Expected: the Owner can still reach a password if the tab closes. Actual: the pool user is made in FORCE_CHANGE_PASSWORD, which Cognito sets for a user with no password of their own yet, and the firm is made. The set-password link appears only in the verify answer (`signup.ts:382`, `verify-page.tsx:46-49`).
- A reload loses it (`held = null`), and opening the email link again gives "expired or already used".
- The firm-staff sign-in has no forgot-password. `first-owner.ts:36` refuses its `--resend` in production. After 60 minutes in production, the firm's only Owner is locked out.
- This path is common, not an edge case: production runs 2 tasks with no stickiness (`deploy/cdk/lib/service.ts:16,418`), so about half of verifies land on the copy that does not hold the password. Staging redeploys on every merge, which clears the held passwords.
- Re-checked on the uncommitted tree: the link is also emailed, and signing up again emails a new one. That looks like it addresses this. Not part of c6996686.

**B2 — Major. A chosen password is ignored without a word when the pool already has a CONFIRMED user for the email and no staff row.**
CONFIRMED means the pool user already has a password set.
Did, three routes to that state:
- (a) An invited sign-up (R1.90, a sign-up from our private link). The link expired between sign-up and verify. Verify answered 404, but `provision` had already made the pool user and set password 1: it runs at `signup.ts:353`, before the link check at `:361`. Then a self-serve sign-up with password 2.
- (b) Two tabs. The older tab's verify provisioned before the newer sign-up replaced its pending row (the race simulated by calling `provision` the way `signup.ts:353` does). Then verify of the newer tab.
- (c) A pool user already set up with a password.

Expected: the new password is set, or the person is told which password to use. Actual, in all three: the firm is made, the answer says "Sign in", and no AdminSetUserPassword call was made for the new password (`cognito-signup.ts:65` takes "not pending" as "already set, done"). The person's newest password fails at sign-in, and there is no forgot-password.
- Route (a) also contradicts the claim at `signup.ts:350-352` that "the provider's user only now (… all passed)": the link is not checked before the user is made.
- Re-checked on the uncommitted tree: unchanged (T4b, T5b, T9).

**B3 — Minor. With two copies, a double submit can show "Choose your password" even though the password is already set.**
Did: `Promise.all(copyA.verify, copyB.verify)` on the same link, 8 emails per run. Expected: one firm, and the winner's page matches the account. Actual: always one pool user and one firm. But in 1 of 8 runs at c6996686 (and 2 of 8 on the uncommitted tree), the winning answer carried a `setPasswordUrl` while copy A had already set the chosen password. Redeeming that link gave `401 SIGN_IN_CODE_REFUSED`.
- Cause: copy B reads "still waiting for a password" before copy A sets it, and takes the `!held` path at `cognito-signup.ts:66`. The new re-check in the catch does not cover that path.

**B4 — Minor. The 5-wrong-codes limit is per app copy.**
Did: 5 wrong codes on copy A (the 6th, the right code, gives 404 there). Then 4 wrong codes on copy B, then the right code on copy B: the firm was made. The counter is an in-process Map (`signup.ts:123,338`), and a restart resets it. Now that any copy can confirm the code (the hash is on the row), the limit is 5 × copies × restarts.
- Low impact: the 256-bit token comes in the same email as the code, so the code is not a separate secret.

**B5 — Minor. If AdminSetUserPassword is throttled or fails with a 5xx, the person is sent to the set-password link instead of a retry, and the password stays in memory.**
Did: the wrapper admin threw 503 once at setFirstPassword. Actual: the firm is made and `setPasswordUrl` is answered (`cognito-signup.ts:67` catches everything). The held password is kept for 24 h (`holds()` is true). The header says it is "dropped once set or after 24 hours".
- Related: a sign-up that was REPLACED keeps its password in memory for 24 h too (`cognito-signup.ts:42-44` only evicts expired entries).
- Re-checked on the uncommitted tree: the catch re-reads the state, but the held entry is still kept while the account waits for a password.

**B6 — Minor. A disabled pool user gets words meant for invited staff.**
Did: the pool user exists and is disabled, with no staff row; sign-up, then the right code. Actual: `409 SIGN_IN_ACCOUNT_DISABLED`, "Ask the firm to contact support", shown inline on the verify page (`verify-page.tsx:56`, the generic else). A person signing up their own firm has no firm to ask. The pending row stays open and every retry gives the same 409.

**B7 — Minor. If the set-password link cannot be made, the answer says "Sign in" to an Owner who has no password.**
Did: copy B, with `handOff` throwing. Actual: the answer has no link and says "Sign in to finish starting your free trial". The pool user stays in FORCE_CHANGE_PASSWORD, a dead end. `signup.ts:382` uses `.catch(() => null)`.
- Hard to reach on staging: `PLATFORM_SECRET_BOX_KEYS` is required, and `handOff` makes no network call.
- `runtime-ports.ts:108-110` does not keep the door shut when a cognito server has no `secretBox`.
- Re-checked on the uncommitted tree: it now answers `passwordNeeded` with `SIGN_UP_AGAIN` words.

**B8 — Minor. A malformed identity_subject is reported as a wrong code.**
Did: the pending row's subject set to `local-signup:0123` (the DB trigger bypassed in the scratch DB). Then the right code. Actual: `422 CODE_WRONG`, "That code is not the one we sent", and it counts toward the 5. In `cognito-signup.ts:53-54`, `confirm` returns false for any shape. Only reachable through a tampered row or rows left from a server that used the local stand-in, so this is cosmetic.

## Held
- **Wrong code:** 422 CODE_WRONG; no pool user and no firm. After 5 wrong codes, the 6th try on that copy is 404 even with the right code.
- **Expired code:** past 24 h on the subject's own end, the code is refused; no pool user and no firm (row check (3), re-run).
- **Double submit on one copy:** one pool user, one firm; the loser gets 404 (row check (4)). Across copies, still one user and one firm (see B3 for the wording).
- **Existing email:**
  - A staff row exists: "You already have an ExpatReady account", with no code and no Cognito call.
  - A pool user in FORCE_CHANGE_PASSWORD with no staff row: a public sign-up sets the chosen password and makes the firm. This needs the emailed code, so only the address's owner can do it; I saw no takeover.
  - A sub already bound to another staff row cannot be bound twice: `platform_staff.identity_subject` is `@unique`.
- **Two tabs, in order:** the older link gives 404 (REPLACED); the newer link sets the newer password, the only AdminSetUserPassword call.
- **Password the pool refuses:** a weak password is a 422 on both doors, with the rule's words, before any email. The rule matches the pool policy (`service.ts:259`). If Cognito refuses at provision, the person gets the set-password link, not an error.
- **Cognito errors mid-provision:** TooManyRequests ×2 on AdminCreateUser gives 503 SIGN_IN_PROVIDER_BUSY; 500 ×2 gives 502. A retry of the same link finishes with exactly one pool user and one firm, and the code stays usable.
- **Firm transaction fails after the pool user is made** (a trigger raised on the platform_firm insert): an error answer, the pending row is not used, and the pool user is left CONFIRMED. A retry of the same link makes one firm, sends no second AdminSetUserPassword and answers "Sign in" with the password the person chose.
- **Invited sign-up (R1.90) through the Cognito adapter:** the firm is made, the link is marked used and the chosen password is set. A weak password is 422 on the invited door.
- **The password** reaches no email, row, answer or log line (row check (5)). AdminCreateUser always uses SUPPRESS, so Cognito sends no email of its own.

Not run: a browser pass on the verify page's new link (keyboard, 1024 px, 200 % zoom). By reading the code, it is a plain `<a href>` in the existing card, and only our own `/sign-in/callback#code=` path is followed (`verify-page.tsx:49`).
