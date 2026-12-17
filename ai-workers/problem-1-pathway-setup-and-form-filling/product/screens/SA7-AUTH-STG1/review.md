# SA7-AUTH-STG1 review: our own staff's Cognito sign-in door and the console sign-in card (round 1)

Reviewer: fresh context, did not build it. PR expat-ready/xpatready#7282, branch `claude/runtime-staffdoor`, reviewed exactly
`07b8637487e528e167a760abe139a9e91bf0cb22` (`git diff a52601eb..07b86374`). R1.93 (our team's console); a slice of SA7-AUTH.
Risky PR (permissions: our own staff's sign-in), so REVIEW.md §5 and LR-133 (each Important fixed or resolved first) apply.
No concept.md for this row: judged against the tech lead's brief, the approved PF-4bs password-then-code form (concept
PF-4bs r3), STANDARDS.md, EXPERIENCE.md and the existing card.

**Summary: 2 Important, 2 Nit, 0 Pre-existing.**
## What I ran (at this head, ports chosen by the OS on 127.0.0.1, never :4400)
* `tests/check_sa7_auth_stg1_cognito.ts`: 40/40, exit 0. `tests/check_sa7_auth_stg1_browser.ts`: 11/11, exit 0.
* `tests/check_pf4bs_sign_in.ts` (the firm side, as a regression check): 104/104, exit 0. `graph.mjs --check`: exit 0.
* My own journey walk (scratch Playwright script using the same harness, axe WCAG 2.2 A/AA, widths 400/1024/1440,
  keyboard only): report `journey-test-reviewer-2026-12-15.md` beside this file. Score **8.5/10**.

## Findings
**I1 Important: staging's task role cannot call Cognito on the own-staff pool, so the door answers 503 there. The PR
claims otherwise and does not name the gap.** Bug class: claim not proved / left-out work not named (REVIEW.md §1, P-582).
`deploy/cdk/lib/service.ts:345-346` grants `SIGN_IN_ACTIONS` (AdminInitiateAuth, AdminRespondToAuthChallenge, …) on
`pools.staff.userPoolArn` only ("the staff pool only (never own-staff or clients)"). The new door calls AdminInitiateAuth on
`PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` (`cognito-door.ts:59`, `cognito-sign-in.ts:115`). On staging this gets
AccessDeniedException, which `cognito-sign-in.ts:105` maps to 503 SIGN_IN_NOT_SET_UP. The PR body's Explainer says
servers "such as staging now have a real sign-in door", and gives the film on staging as the reason. Every test uses a
fake request handler, so none can catch this. Fix (no new scope): correct the Explainer, and name it under "Questions for
the tech lead" as left-out work. The follow-up is a deploy and IAM change: grant AdminInitiateAuth and
AdminRespondToAuthChallenge on the own-staff pool ARN, and update `service-checks.ts`/`checks.ts` ECS_TASK_ACTIONS and
`deploy/cdk/test/sign-in-task.test.ts`. It needs a ruling because the comment at :345 says "never own-staff" on purpose. Do
that alongside Question 1 (linking `identity_subject`), since both block a staging sign-in.

**I2 Important: the guard's checks run before the person-named check, so a token for a different staff row is refused
in that row's words and logged against them.** Bug class: check order (audit on the wrong person).
`cognito-door.ts:143-145` calls `this.id.authenticate(r.token, …REFUSED line…)` before `if (!a.p || ctx.staffId !== a.p)`.
The firm door does the opposite on purpose (`identity/session/sign-in.ts:294-295`: "the token's person must be the one
the email named …, checked before authenticate records anything", break m2). Say the Cognito user behind email X carries
staff row B's subject (a mis-link; Question 1 leaves the linking undefined), and B is deactivated, off the domain list, or
has ended sessions. Then the answer is B's reason (`STAFF_NOT_ACTIVE`, `EMAIL_DOMAIN_NOT_APPROVED`, `SESSION_REVOKED`), not
the one `SIGN_IN_REFUSED`. The REFUSED line goes on B, who never tried to sign in. X's own row gets no
`NOT_THE_PERSON_NAMED` line. The same gap appears when the subject is unlinked: authenticate answers 401 UNKNOWN_STAFF and
writes no line for the named person (`service.ts:105`). The test's mismatch case cannot show this: the token's person
there (the owner, whose subject the twin's Cognito user carries) is active and on the list
(`check_sa7_auth_stg1_cognito.ts:194-204`). Fix: before authenticate, verify the token (`this.id.port.verify`)
and compare its lookup (subject or staffId) with the named row (`a.p`, and its `identitySubject`). On a mismatch or no
row, write the `NOT_THE_PERSON_NAMED` line on `a.p` and answer `refused()`. Only then run authenticate. Add a failing test:
the owner deactivated in that case, so the answer must be SIGN_IN_REFUSED, with the NOT_THE_PERSON_NAMED line on
the twin and no line on the owner.

**N1 Nit: after a guard refusal on the code step, the card stays on that step.** Bug class: dead-end state.
`password-sign-in.tsx:111` restarts only on ATTEMPT_EXPIRED, SIGN_IN_REFUSED or 429. A guard refusal
(EMAIL_DOMAIN_NOT_APPROVED, UNKNOWN_STAFF, …) has already spent the attempt (`cognito-door.ts:140`), but the card stays on
the code step. The next code then answers "That took too long. Start again." (seen in my walk J3), which is wrong
wording. Fix: on `plane === "system"`, restart on any 401 except CODE_REFUSED.

**N2 Nit: the password step on the console still says "you'll add ExpatReady to it"**, while set-up and the code step say
"ExpatReady Console" (`password-sign-in.tsx`, the password-step hint; screenshot J2 at 400 px). Bug class: word drift.
Fix: name "ExpatReady Console" on `plane="system"`.

## The focus points, checked
* **Refusals never say why (password step).** Wrong password, unknown email, deactivated, empty password and over a limit
  all give the same 401 SIGN_IN_REFUSED, in the same words, no sooner than MIN_REFUSAL_MS. Verified by the test and by my
  walk (342 ms in both cases). An unknown or deactivated email still asks Cognito (`cognito-sign-in.ts:122`). A known
  person's REFUSED line is written before `settle`, the same pattern as the firm door. The only distinct answers are
  P-567's 503, which needs a correct password on a pool without two-step (as briefed), and 429 per address, which does not
  depend on the email. Met.
* **No token the guard would refuse leaves the door.** Authenticate runs before the answer (`cognito-door.ts:143`). Met,
  apart from the order problem in I2.
* **No firm crossing.** The attempt box's AAD binds the purpose (`aes-gcm.ts:15`, "system-sign-in-attempt" against
  "sign-in-attempt"). Tested (`:132-134`). The token comes from our pool, and the guard refuses a firm token with 403
  (`service.ts:99`). Met.
* **Approved domains.** The guard's own check, with its line and no ALLOWED line. Tested both ways. Met.
* **The 503 two-step rule (P-567)** for a pool without two-step: tested pass and fail. Met.
* **Audit.** One ALLOWED line for each sign-in, and a REFUSED line for a known person with its reason. The password and the
  code are never printed. Met, except I2.
* **Stand-in.** It shows only on `door === "stand-in"`. Its words moved to `COPY.standInLead`. Cognito and "none" show no
  stand-in words (browser C1, N, and my walk). The test and staging configs refuse `PLATFORM_SYSTEM_IDENTITY=local`.
  Met.
* **Firm side unchanged.** `serverPath` defaults to the old literal. The `person` change only widens a type. `plane`
  defaults to "firm" with the same relative paths, and the firm passkey button stays. PF-4bs passes 104/104. Met.

## D1–D20 (one line each; D17/D20 simulated only)
D1 met, except I1 on staging · D2 one-use attempt nonce, race guarded (`:139`) · D3 reuses the firm adapter and component ·
D4 N/A · D5 reload returns to an empty password step; N1 · D6 audit lines (I2) · D7 N/A (no AI) · D8 card under
"Console › Firms" · D9 email → password → code, one action each · D10 plain words; N2 · D11 busy, errors in an alert, focus
returned · D12 team card and tokens · D13 axe 0 at 400, 1024 and 1440; keyboard-only path passed · D14 same PF-4bs form ·
D15 password step about 0.3 s, near MIN_REFUSAL_MS · D16 pass and fail tests for each Done-when line; I2 has none
· D17 simulated only · D18 N/A · D19 sign-in reaches /system (on fakes; I1) · D20 simulated only.
BIC table (EXPERIENCE.md §6): N/A, since this is a console screen, not a case-side screen.

## Could not check
Real Cognito and staging (no AWS in this lane). A real screen reader. A strict console-error run: my walk logged two 404s
(console routes not mounted in the cut-down harness) and the expected 401s from refusals. An unaided walk by an intended
user (D17/D20 stay with the founder).
## To fix before Approve (risky PR: each fixed, or resolved with a one-line reason)
1. I1: correct the Explainer and add the IAM gap to Questions (or grant it, with the tech lead's ruling).
2. I2: check the person before authenticate, with a failing test first.

2 Important, 2 Nit, 0 Pre-existing
**Verdict: Block** (open Important findings with clear fixes; REVIEW.md §4 calls this "Changes")
Reviewer: Changes 07b8637487e528e167a760abe139a9e91bf0cb22
