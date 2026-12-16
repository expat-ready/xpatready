# Fresh reviewer: PF-4bp-lim (a Cognito sign-in made around our sign-in page), branch claude/gallant-albattani-byr5zs

Head reviewed: a7a41d36528330e3c840f0ff543827e3677bcc69. Base: origin/main 2e3f756857 (`git diff 2e3f756857 a7a41d3652`, the whole head).
Reviewer: Claude (Opus). This is a fresh context with no earlier round on this PR (REVIEW.md §6, after the two-round limit). I formed my view
from the diff and the code first. Only after that did I read the round-1 and round-2 reviews, the break report and the PR body.
This is a risky PR because it changes the sign-in path (REVIEW.md §5, LR-133 "risky PRs").

**0 Important, 2 Nit, 0 Pre-existing**

## What was checked (commands run here, on scratch databases only; :4400 was not touched and nothing was committed)
* `tests/check_pf4bs_sign_in.ts`: **104 passed, 0 failed**. All four `R1.5 PF-4bp-lim` lines pass.
* Mutation 1: I turned off `if (!atDoor) return this.doorlessRefused(...)` (`service.ts:183`). Result: **100 passed, 4 failed**. The 4 failures
  are exactly the four PF-4bp-lim lines: the direct token got 200, and the parallel calls got 200 ×30.
* Mutation 2: I moved the de-dup claim back after the write (the round-2 Important's shape). Result: **103 passed, 1 failed**. The failure is
  the `review r2 I1` line (30 parallel calls). So the round-2 Important is fixed at its root cause (the claim is made before any await, at
  `service.ts:157`), and a test that fails without the fix proves it.
* Mutation 3: I removed the give-back (`catch (e) { this.doorlessLines.delete(k); ... }`, `service.ts:160`). Result: **104 passed, 0 failed**.
  No test covers it; see Nit 1.
* The other suites that present Cognito tokens, unchanged by this diff: `check_pf4bp_passkey_manage.ts` 42/0, `check_pf4b_session_reads.ts` 55/0,
  `check_pf4br_refresh.ts` 76/0, `check_pf4bp_passkey_port.ts` 71/0 and `check_pf4s_system_signin.ts` 104/104.
* `check_pf4_identity.ts`: **112/113**. The one failure is "part B: the isolated copy on :4541 answers", because I started no server copy. Part B
  runs on the local stand-in, which this diff does not touch. Every Cognito-path line, the new PF-4bp-lim line included, runs in-process and passes.
* The breaker's script (`brk.mts`) at this head: **92 passed, 0 failed** (B1 to B11).
* The service file was restored after each mutation. `git status` is clean.

## Correctness (my own reading)
* **Legitimate paths refused: none found.** Every `PlatformIdentity.authenticate` caller is listed by `grep -rn "\.authenticate(\|signedInAtDoor" api/src`:
  * Only two places in the API ever hold a *new* Cognito token. The first is `cognito-sign-in.ts` `code`, reached only from `sign-in.ts:297`.
    The second is `cognito-passkey.ts` `finish`, reached only from `passkey-door.ts:195`. Both now call `signedInAtDoor`.
  * `refresh.ts:182` refuses a refreshed token unless its `auth_time` equals the cookie's. Refreshed tokens therefore never reach the new branch.
  * `case-person.ts:41` and `case-firm-door.ts:192` treat a 401 as "no person".
  * The set-password callback on Cognito only redeems the code (`session/service.ts:199`).
  * The web app makes no Cognito call of its own. No tool or script in the repository calls `InitiateAuth` on the App client.
  * The CDK grants are Admin* calls only (`deploy/cdk/lib/service.ts:102`).
* **Concurrency at the door.** A door commits `recordSignIn` (row lock `FOR UPDATE`) before its token leaves it (`sign-in.ts:297`,
  `passkey-door.ts:195-198`). So no request can carry a door token before its sign-in is recorded. The check reads the database, so it holds
  across tasks. Two door sign-ins racing each other behave as they did on main.
* **The de-dup.** The key is claimed synchronously before the first await, and the eviction loop is synchronous too. Calls that arrive while the
  write is in flight answer 401 with no second line. A failed write gives the key back and rethrows: that call answers 5xx (fail closed) and the
  next call writes the line. The bound is 10,000 keys, oldest evicted first, and each key costs a real Cognito sign-in (password and app code).
  The limits are stated: one line per sign-in *per task* (B6: two tasks give 2 lines), and one line per direct sign-in (B5).
* **Order of checks.** Firm closed or locked and staff not active still answer first, as at the door. Round 1's Nit 2 left the missing line there
  with a reason, which I accept. The door-less refusal comes before the revocation check, and both refuse.
* **Body truthfulness.** I checked the claims about behaviour and they are true at this head. This covers the paths, refresh keeping the sign-in
  time, the Hosted UI callback, the same-second gap, Cognito-side guesses and the self-service scope. Some of the numbers are stale (Nit 2).
* **Rules read (REVIEW.md §9, `rules/review-judgement-rules.md`).** No breach found. 12 (every file belongs to the row): the code files are this
  row's, and the review and break records sit in `qa/reviews/`. 80: nothing is signed up for or bought. 92: the fix names its root cause.
  99 (business language): the body explains its terms.

## Findings

1. **Nit (bug class: untested error path).** The give-back on a failed audit write has no suite line. `api/src/platform/identity/service.ts:160`.
   Mutation 3 above passes 104/0 with the give-back removed. The body (`pr-body.md:39`) says "the harness cannot make one audit write fail on its
   own". In fact it can. The in-process app exposes the service, so a test can make the next `$transaction` reject once, for example
   `const svc = app.get(PlatformIdentity) as any; const real = svc.db.$transaction.bind(svc.db); svc.db.$transaction = (...a) => { svc.db.$transaction = real; return Promise.reject(new Error("x")); }`.
   Then it can assert that the first call answers 5xx and that the next call writes the one line. Round 2 asked for this line. The code is one
   `catch` and I read it as correct, so this is not blocking.
2. **Nit (bug class: stale evidence in the body).** Some of the PR body's numbers predate the round-2 fix commit:
   * `pr-body.md:26`: the mutation result reads "100 passed, 3 failed ... restored: 103/0". At this head it is 100/4, and 104/0 restored.
   * `pr-body.md:31`: "`check_pf4bs_sign_in.ts` 103/103". At this head it is 104/104.
   * `pr-body.md:16`: "three `R1.5 PF-4bp-lim` lines". There are now four.
   The "Done when" line (104/104) is right. Fix: update those three lines.

The earlier rounds' findings are not repeated here. Round 1 Nit 2 (no line for a locked or closed firm) was left with a reason. Round 1
Pre-existing 3 / breaker m2 (the token's Cognito self-service scope) and breaker m1 (the same-second window) are stated in the body's "what it
does not do". The round-2 Important (parallel calls write several lines) is fixed at its root cause and proved by mutation 2.

## Questions (left-out work, P-582)
* The body's Question for the tech lead already names what is left out: option (b), or stripping the `aws.cognito.signin.user.admin` scope, and
  `origin_jti` to close the same-second gap. It keeps the production hold for #6349 until then. I have nothing to add. The Lead decides whether
  this becomes an X-row.

## Journey test (journey-test skill, reviewer role)
**Not scored: no score out of 10.** This diff changes no screen and no words a person sees on our pages. The only change a person could meet is
the Cognito-only branch (`id.via === "cognito"`). An isolated copy runs the local stand-in (`PLATFORM_IDENTITY=local`), and that never reaches the
branch. So a browser walk there would score the unchanged sign-in and prove nothing about this PR.

The person's journey on Cognito (password, then code, then signed in, then `/me` as that person) is covered by the sign-in suite's DW8 lines on
the recorded fake Cognito. That includes the line "a sign-in through our door afterwards is recorded as before". The suite passed 104/104 here.

Fresh reviewer: Approve a7a41d36528330e3c840f0ff543827e3677bcc69

Verdict: Approve a7a41d36528330e3c840f0ff543827e3677bcc69 (no open Important; Nits 1 and 2 are optional).
