# QA-1059 review, round 1 (evidence lane; R1.5 staff sign-in with passkeys, BR-5 "the same answer for every email"; PF-4bp part 4's staging proof)

Branch `claude/funny-volta-akm08l`, head `6081b24f4f7a450a7d349a68309577a3a09a288e`, diff against origin/main `e57e8e959`.
Reviewer: a fresh context that did not write the change. Rules: root `REVIEW.md` (wins on severity, rounds, stopping).

**3 Important, 1 Nit, 0 Pre-existing**

## What was checked
* `studio/tests/lib/passkey-decoy-probe.ts`, `studio/tests/check_qa1059_decoy_probe.ts`, step 2b of `studio/tests/check_r15_staging_walk.ts`,
  against `api/src/platform/identity/session/passkey-door.ts` (`start`, `decoy`) and `cognito-passkey.ts` (`start`, `decoyOptions`),
  and `.github/workflows/staging-walk.yml`.
* Ran `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1059_decoy_probe.ts`: **14 passed, 0 failed, exit 0**, as claimed.
* What the probe compares is right for BR-5: keys and order, rpId, timeout, userVerification (by value for every other key),
  challenge length and base64url, allowCredentials item keys and type, fresh challenges, answer status, median times.
  A Cognito item carrying `transports` that the decoy lacks is a true WARN, not a false one (the decoy builds `{type, id}` only,
  `passkey-door.ts:140`); the per-email 1 to 3 decoy ids are by design and rightly not compared.
* Leaks: none found. Printed lines hold key names, rpId (the site's domain), timeout, userVerification, lengths, counts and
  times; never a challenge, credential id or email. The catch prints only the error's first line (fetch errors hold no body).
* Rate: 6 starts per walk on top of the walk's own 1 start in step 4, against 25 per address per 15 minutes per server task
  (`passkey-door.ts:110`, in memory); one walk at a time (`staging-walk.yml:105`). Not a risk. Cognito: 6 more
  AdminInitiateAuth calls (the unknown-email path asks Cognito too, `cognito-passkey.ts:183`): negligible.

## Findings
1. **Important: false PASS on the very case the probe exists for** (bug class: test order masks the bug).
   `check_r15_staging_walk.ts:177` asks the real start first. `PasskeyDoor.start` then stores Cognito's options in
   `this.shape` (`passkey-door.ts:156`), and every later decoy on that task copies them (`passkey-door.ts:139`). So the
   decoys match by construction, and the cold decoy (before any real start on a task, `port.decoyOptions()`, whose timeout
   180000 is "NOT verified against the live pool", `cognito-passkey.ts:58-59`) is never compared on staging. That cold
   decoy is exactly QA-1060's bug and the mutation "a decoy without rpId (QA-1060 before #6213)" this PR names; on the real
   pool, with this order, the pre-#6213 door would also pass. Evidence: a scratch copy of `check_qa1059_decoy_probe.ts` with
   `cognito.decoyOptions` returning `timeout: 300000` still printed PASS on every line (temp file removed).
   `check_qa1059_decoy_probe.ts:46` has the same order, so the in-process check does not cover the cold path either.
   Fix: in the walk, ask 2 decoys **before** the first real start (the walk runs right after a deploy, and step 2 only
   registers, so tasks are cold), then the real start, the other decoys, the real again; report the cold decoys on their
   own line. In the check, add a mutation with a `decoyOptions` that differs from the real start and assert the walk's order
   fails a line.
2. **Important: an unbounded network wait can leave the walk's passkey on the smoke user** (bug class: missing timeout).
   `check_r15_staging_walk.ts:172` calls `fetch` with no `signal`. A slow or hung staging answer (Node's default header
   wait is 300 s; an ALB idle cut about 60 s) times 6 calls can pass `BUDGET_MS` (240 s). Then step 3 stops, and the
   finally's clean-up needs a new password sign-in, which `passwordSignIn` refuses past the budget, so the passkey this walk
   added stays on the smoke staff user, and the already-recorded passkey sign-in proof (step 4) is lost that run. Before
   this PR nothing between Add and Sign out waited on the network without a bound.
   Fix: `signal: AbortSignal.timeout(10_000)` on each fetch, and skip the rest of the probe (one WARN line) once it has run
   past about 30 s or `!inBudget()`.
3. **Important: the timing line is biased toward a false WARN** (bug class: measurement bias).
   The first request (`ask(EMAIL)`, `check_r15_staging_walk.ts:177`) opens Node's own connection to staging (DNS, TCP, TLS:
   the browser's connection is not shared), and only it pays that cost. With 2 real samples, the "median" is their mean
   (`passkey-decoy-probe.ts:62`), so half that handshake (tens to over 100 ms from a runner) lands on the real side against
   a 150 ms tolerance (`passkey-decoy-probe.ts:12`). The PR says a warning line sends a runtime row to fix the decoy, so a
   false WARN has a cost. Fix: one warm-up request before timing (a GET of the health route, or an extra uncounted decoy),
   and ask the real start 3 times so its median is a median. (Fix 1's new order alone would move the bias onto a decoy,
   where a 4-sample median absorbs it; the warm-up is still the clean fix.)
4. **Nit: words** (bug class: stale count). The check's header (`check_qa1059_decoy_probe.ts:4-6`) lists 8 mutations,
   the run has 11 and the PR body says 11; list them all or say "for example".

## Journey test (`.claude/skills/journey-test/SKILL.md`, reviewer role)
Not scored: this PR changes no screen and no user journey (tests only); there is nothing for a person to walk, so a
score out of 10 would be invented. The scripted check was run (14/0). The staging walk could not be run (staging is not
reachable from this container), so the probe's lines on the real pool are unchecked here.

## Screen-review items
Concept fit, BIC scorecard (EXPERIENCE.md §6), D1 to D20, keyboard, 1024 px and 200 % zoom, words per PRODUCT.md §3 to §4:
N/A, no UI change. Judgement rules (`rules/review-judgement-rules.md`): no breach found in the diff. Graph (P-86): not run,
no page or route changed.

## Could not check
* The staging run itself (Cognito's live options, timeout, item keys, real timings); the proof is the first walk on main after merge.
* Whether staging runs 1 or 2 tasks (`deploy/cdk/lib/service.ts:390` "staging may run 1"); with 2, decoys may reach a cold task by
  chance, which makes finding 1 flaky rather than always hidden.

## Questions for the tech lead (left-out work, P-582)
* The proof line ("the probe runs on the real pool and its run id is recorded") is outside this PR by design; it needs a row or a
  records line so it is not forgotten.

Reviewer: Changes 6081b24f4f7a450a7d349a68309577a3a09a288e
