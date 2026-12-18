# Break report: AG1-RECOVER (staff "Forgot your password?")

Branch `claude/ag1-recover`, head ef3324acf1bdaa4d758538a6b1883777ee0e6ea7. Screen-breaker, fresh context, fixed nothing.
I ran the row's own checks first: `check_ag1_recover.ts` gave 38 passed, 0 failed, and `check_ag1_recover_browser.ts` gave 26 passed, 0 failed.
Then I attacked with throwaway probes in the scratchpad. They use the same Nest harness, the recorded fake Cognito, the local stand-in, and Playwright on web/dist at :4437.

## Attempts

**B1. Major. The reset door tells an active staff email from any other email (no-enumeration rule, R1.5 BR-5).**
recover.ts:116-122 refuses an unknown, malformed, deactivated or firm-locked email straight away, with no provider call, and answers at the 250 ms floor.
An active staff email goes on to Cognito's ConfirmForgotPassword (recover.ts:124), so its answer is shaped by the provider. Any 6-digit code works for the probe, and no code needs to have been sent.
- Timing. I slowed the fake's ConfirmForgotPassword to 700 ms and sent code 123456. Active staff answered in 713/712/712/713 ms. Unknown emails answered in 253/252/253/253 ms, and a deactivated one in 251/252/251/253 ms. Status and body were the same 401 RESET_CODE_REFUSED. Expected: one timing class, as the forgot door has. Real Cognito latency plus the refusal-line write adds to the floor in the same way.
- Status, 429 path. I made Cognito answer LimitExceededException ("Attempt limit exceeded"), as a pool does after repeated wrong codes. The active email got 429 TOO_MANY_TRIES. The unknown email got 401 RESET_CODE_REFUSED. The cause is recover.ts:127, and that 429 also skips the floor.
- Status, busy path. I made Cognito answer TooManyRequestsException. The active email got 503 SIGN_IN_PROVIDER_BUSY. The unknown email got 401. The cause is recover.ts:125.
- Expected: unknown, deactivated and locked emails take the same path as active ones. That means asking the provider anyway, with the provider's no-user-existence-errors behaviour (as the sign-in door does with `person` null), or answering every refusal at a floor that covers the provider's deadline. 429 and 503 must not be reachable only for real staff.

**B2. Minor. Anyone can lock a person out of resetting for 15 minutes, and the person is told "That code didn't work".**
From 5 different addresses I sent 5 wrong codes for P's email. P then entered the right code from the newest email and got 401 RESET_CODE_REFUSED. The code was still valid at the provider, because it was never checked (recover.ts:119).
Asking for a new code does not help. Meanwhile 3 forgot requests per email per 15 minutes, made by anyone, silently stop P's mail (recover.ts:90: the answer still says "sent").
Expected: a limit is needed against code guessing. But the victim is misled that their code is wrong. Words that say "too many tries for this email, wait 15 minutes" would be the same for every email and would not enumerate.

**B3. Minor. A sign-in started with the old password before the reset becomes a live session after it (claim 3: "every session ends").**
On the fake I ran the steps in this order:
1. Sign-in step 1 with the old password, which returned step "code".
2. Forgot and reset, which returned 200.
3. 31 s later, the old attempt finished with the authenticator code: 200, a token, and /api/platform/me returned 200.

endSessions (recover.ts:138-143) writes a revocation row "at or before now", so a sign-in that finishes afterwards is not covered. Nothing ends the open sealed attempts. The second factor is still needed, which is why this is Minor. Real Cognito may refuse the old Session after a password change; that is not verified.
Expected: an attempt opened before the reset is refused at the code step.

**B4. Minor (cosmetic). At 200% zoom (640 CSS px) the frame title reads "Reset your pa…".**
The title is cut off. The page body has no horizontal scroll and axe is clean.

## What held
- The forgot door. Staff, unknown, deactivated, "not an email" and over-per-email-limit requests all gave the same 200 body. Timing held with ForgotPassword 700 ms slow: medians within the row's check, every answer at least 400 ms.
- The 429 on the forgot door is per address only and is the same for every email.
- Body-shape 422s (`{email:5}`, more than 320 characters, an extra key, `{}`) do not depend on who the email is.
- 10 parallel forgots for one email from 10 addresses sent exactly 3 codes. 20 parallel resets for one email all got 401; `Tries.take` counts with no await in between, so the counter cannot be raced.
- The code checks work: a wrong code, a used code (second use refused) and an expired code are refused. A weak password gets 422 with the policy words and the code stays usable. The pool policy (deploy/cdk/lib/service.ts:259) equals `passwordBreaksRule`, so the policy check does not split known emails from unknown ones.
- After a reset, the person's other sessions get 401: our revocation row, plus the provider's refresh tokens gone. The next sign-in asks for the password and then the code, not set-up.
- After an Owner's `reset-two-step`, the next sign-in asks to set up two-step. Someone who is neither Owner nor Admin gets 403.
- AG-1-11: the route scan finds no handler that sets or returns another person's password. I read recover.ts, and it only sets the password of the person whose emailed code is given.
- No code or password appears in logs: the recover logs print error names only, and the check's printed-output scan passed.
- The pages:
  - Keyboard-only flow works. Focus goes to the email field, then to the code field when the email is known. A wrong code is said beside the code field, `aria-invalid`, focused, with the fields emptied.
  - axe is clean at 1024 px and at 200% zoom on both pages.
  - Reload on /sign-in/reset keeps the email and the words, and the email lives in history.state, never in the address.
  - After a refusal, the code and password are not in history.state, sessionStorage or localStorage. Back works, and there are no page errors.
  - The "Forgot your password?" link appears only on the firm's own card.

Breaker: Changes ef3324acf1bdaa4d758538a6b1883777ee0e6ea7
