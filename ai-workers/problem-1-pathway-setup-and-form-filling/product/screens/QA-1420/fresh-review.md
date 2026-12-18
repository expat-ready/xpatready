# QA-1420 fresh review: staff change their own password (PR #7741)

The fresh reviewer under REVIEW.md §6, with no earlier round on this PR. I reviewed the **whole head** `3c58b1b0dc68d194d0c907142466b574243fd6d6` against origin/main (`git diff origin/main...HEAD`, 16 files). Branch `claude/runtime-qa1420-change-password`. Risky class: permissions and sign-in (REVIEW.md §5). AG1-RECOVER's files (`sign-in.ts` and the rest) are out of scope and were not judged.

**0 Important, 2 Nit, 0 Pre-existing**

Verdict: **Approve** (Ship). No Important is open. The round-2 Important 5 (the page looked signed in after "Not confirmed") is fixed, and a browser check proves it.

## What I ran (my own copy, never :4400)
- `tsx studio/tests/check_qa1420_change_password.ts`: exit 0, **38 passed, 0 failed**.
- An isolated copy `fresh_qa1420` on **:4435** (PLATFORM_IDENTITY=local), then `check_qa1420_change_password_browser.ts 4435 xr_studio_fresh_qa1420` **twice**: 22/22 both times, exit 0. The copy is stopped and its database removed.
- My own walk at 1440 px as the Sample owner (scratch Playwright, not committed): password and code, then My account › Profile › Change password, by keyboard. Details are in `journey-test-reviewer-2026-12-18.md`.
- `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. G3 and G6 are the counts on main.
- I read the head's CI check runs (`gh api …/check-runs`): `ci`, `gates` and `pr-suites` are skipped (they wait for the label), and `reviewer-gate` fails until a verdict is posted.

## What I checked in the code, and what holds
- **Authorisation.** `@AnyStaff` on `POST /api/platform/me/password` (`change-password.ts:216`). The staff member comes only from the guard's bearer check (`guard.ts:107-120`), so a person can change only their own row. There is no target id in the body, and `strict` refuses unknown fields.
- **Cognito.** `ChangePasswordCommand {PreviousPassword, ProposedPassword, AccessToken}` with the request's own bearer (`:126`). That bearer is the Cognito access token, which the passkey routes already pass the same way (`routes.ts:100`). There is no Admin call and no AWS key (`:120`). Cognito's message is never passed on.
- **Order and atomicity** (`:161-181`):
  - The rule, "same as current" and "not the email" refusals come before anything is written.
  - The try is taken synchronously (`Tries.take`), so 6 parallel wrong tries cannot get past 5.
  - The firm lock, the person's row lock and the revocation read again under it come next. Then the revocation and the trail line. The provider call is last, so a refusal rolls both back.
  - The lock order matches `endSessions`, so there is no deadlock with `recordSignIn` (the round-2 analysis holds; I re-read `service.ts:58-82`).
- **Fail-safe** (`:134`, `:188-200`). An unknown outcome (timeout, abort, 5xx, an unreadable 2xx) ends every session, this one too, and writes one line. The screen closes the form and offers Sign in again (`change-password.tsx:62-74`).
- **Trail.** In my walk: exactly one `password_change_refused` line and one `password_changed` line (`via: local`). Neither holds a password, email or token. A double-click on Save gave one change and one line.
- **Rule parity.** The page's `PASSWORD_RULE_WORDS` must equal the server's: the browser check compares them. The server-side rule is proved by the API check, since the local port would otherwise accept a weak password.
- **House rules (REVIEW.md §9, judgement rules).**
  - 12 (staged paths): every file belongs to the row. `password-input.tsx` is the deliberate copy in the builder's Question 1.
  - 80 (no new account, key or purchase): none.
  - 99 (business language): the words are plain.
  - Cost: US$0.

## Findings
1. **Nit** · `api/src/platform/identity/session/change-password.ts:131` · Bug class: "over-broad error mapping".
   - `InvalidParameterException` is mapped to the password rule. Our server has already checked the rule (`:165`), so if Cognito sends this error, the cause is something else, such as a malformed parameter.
   - The person would then be told "Use 12 to 256 characters…" for a password that meets the rule.
   - Fix: map only `InvalidPasswordException` to the rule, and let `InvalidParameterException` fall to `mapProviderError` (it is a 4xx, so nothing changed).
2. **Nit** · `change-password.ts:184-187` · Bug class: "secondary write masks the answer".
   - The refused line is written inside the `catch`. If that write fails (the database is busy), its error replaces the 422, so the person sees a generic failure instead of "That isn't your current password."
   - Fix: wrap the write in `try {…} catch { console.warn("password-change: refused line not written") }` and rethrow the 422.
   - The fail-safe double fault is the round-2 reviewer's Question, not repeated here.

## Questions (left-out work, P-582)
I accept the builder's Questions 1–5 as written, with their recommendations; none is a wrong answer. Question 2 (the stand-in's Sample password still signs in after a change) affects the local stand-in only. Question 5 (a sign-in begun before the change) belongs to AG1-RECOVER's file.

## D1–D20 (D17 and D20 simulated only)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 9 | Every point of the brief is met: current password, sign-up rule, both modes, others ended, one line, plain refusals |
| D2 Data integrity | 9 | One revocation and one line per outcome; rollback on refusal (API check) |
| D5 Stability and recovery | 9 | Double-click gives one change; reload keeps this session; fail-safe state (browser check) |
| D9 Flow | 9 | Rule, fields, Save; focus returns to Change password |
| D10 Language | 9 | Plain refusals; the rule is shown twice on screen (B5, kept with a reason) |
| D11 Feedback | 9 | Live region on success; the error is on its field |
| D12 Visual | 9 | Team look; screenshots `change-password-error-1440.png`, `change-password-done-1440.png` |
| D13 Accessibility | 9 | axe 0 at 1440 and 390; the keyboard path works; Show is 36 px |
| D15 Speed | 10 | 110 ms wrong-current answer, 120 ms change (local) |
| D16 Testability | 9 | Tests fail on main; the mutation is stated, and round 2 repeated it |
| D3, D4, D6, D7, D18 | N/A | No content, rules, AI or sources on this row |
| D8, D14, D19 | 9 | Breadcrumb My account › Profile; the account page's pattern; the task is closed end to end |
| D17, D20 | sim. | No intended user walked it |

BIC-01 to BIC-20: N/A, because My account is not case-side (EXPERIENCE.md §6 scope).

## Journey score: 9.5 / 10 (pass)
See `journey-test-reviewer-2026-12-18.md`.

## Could not check
- A live Cognito pool: the recorded fake only.
- CI's `gates` and `pr-suites` on this head (skipped until the label).
- A real screen reader.
- 1024 px at 200 % zoom by hand (the checks cover 1440 and 390).

Fresh reviewer: Approve 3c58b1b0dc68d194d0c907142466b574243fd6d6
