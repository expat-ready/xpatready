# PF-4bs part 2a: fresh review, round 4 (PR #3815, whole head 5d46e92ae66f9d48eadfb061bef3f6f1600d4ac5)

Reviewer: a fresh Opus session with no earlier round on this PR (REVIEW.md §6, fresh reviewer). It reviewed the whole head, not a diff.
Approved design: concept r3 §2 and §6 (`c3214`, PR #3214). Lead 5's rulings (comment 7274860206) are taken as settled: the definer lookup is accepted, migrations go by area slots, and CodeQL is fixed in code.
This row is API only, so the browser, width, zoom, axe and BIC checks do not apply. While I worked, the branch moved to `748af8c35`. That commit adds only `break-report-r4.md` (a record) and no code, so everything below holds for both SHAs.

**Summary: 1 Important, 3 Nit, 1 Pre-existing.** The doors, the sealed attempt, the definer lookup and its grants are correct. On my live copy, refusal timing was equal (252.6 ms median for a known email, 252.2 ms for an unknown one).
The one Important is test strength. Four limiter rules that the header and the PR body claim can each be removed with all 42 checks still green.

## What I ran
* `check_pf4bs_sign_in`: **42/0**, run twice (in the worktree, and in a byte-identical scratch copy). `check_pf4b_session_reads` (part A): 55/0.
* `check_forms_qa53`: **49/0** on an isolated copy on :4612 with no `PLATFORM_IDENTITY`. Both new doors are in DOORS and answer 503, and the mark count matches.
* `tsc --noEmit -p api/tsconfig.json`: no errors in the PR's files. `graph.mjs --check` (on a scratch copy, so `qa/graph.json` was not touched): exit 0, G1/G2/G4/G5 0.
* **Live HTTP journeys** on an isolated copy on :4611 (`PLATFORM_IDENTITY=local`, Sample seed, fixed `PLATFORM_LOCAL_SECRET`). The codes came from my own RFC 6238 script. The copy is stopped and dropped.
* **33 mutations**, each in its own scratch copy (the worktree was never edited): 23 caught, 9 survived, and 1 was a duplicate (table below).
* `git status` is clean. One `xr_studio_pf4bs_scratch_507` database, created at 10:47 UTC, before my first run, is not mine; I left it alone.

## Concept fit (§2 doors 1-5, §6 item 2a)
* **Door 1 holds.** Live, a first sign-in gave 200 `set-up` in 75 ms, with a 32-character base32 key, the `otpauth://` link (no QR), the set-up words and `Cache-Control: no-store`.
  * A wrong password and an unknown email give the same 401 body.
  * An upper-case email signs in (it is lower-cased by `emailOf`, and the `platform_staff_email_lower` constraint keeps stored emails lower case).
  * Limits differ from the concept's "per email 10". The PR uses 10 per email-and-address plus 50 per email (each task at half). This is a recorded deviation (break M4): see Questions.
* **Door 2 holds.** A code gives `{token, tokenType, expiresIn}` and `/me` answers 200 as `sample-firm`. The older token then gets 401 (AG-1-55).
  * A 5-digit code gives `CODE_REFUSED` with the right words. A double submit gives one 200 and one `ATTEMPT_EXPIRED`.
  * Eleven made-up or malformed attempts (empty, wrong version, bad base64, non-ASCII, 2000 characters) all give 401 `SIGN_IN_REFUSED`, never a 500.
* **Door 3 holds.** The attempt is AES-GCM with owner `{nil uuid, "sign-in-attempt"}`. A value sealed for another purpose is refused (mutation Z is red). The attempt is under 2000 characters.
* **Doors 4-5 hold** as far as 2a goes: the attempt lasts 15 minutes, the key is text plus a link, and there is no QR. The set-up card's words are PR 3's job.
* **§6 2a** (SignInPort, the doors, sealed attempt, limits, audit, Sample password, RFC 6238 over `node:crypto`) is all present. The suite exits 0 twice.

## Permissions and the public doors
* `platform_staff_of_email` follows PF-12b2 exactly:
  * owned by `xr_wall_reader` (NOLOGIN BYPASSRLS), SECURITY DEFINER, `search_path = pg_catalog, public, pg_temp`;
  * PUBLIC revoked, EXECUTE for `xr_app` and `xr_staff_bypass` only;
  * an exact `=` match on the email (no LIKE), returning a uuid only, and null when two rows share the email.
  * DW5 pins the owner, the definer setting, the path, the result, PUBLIC and the exact grantees. Mutations M, N, O and P are each red.
  * The suite's database client runs as `xr_app` under RLS, so the grant is exercised (mutation P breaks the door).
* **Attack surface checked live and in code:**
  * Bodies: non-JSON gives 400. Arrays, `__proto__`, a numeric email, a 1001-character password, a numeric or 21-character code, and an object as the attempt all give 422.
  * A 5000-character X-Forwarded-For is cut to 64 characters.
  * The password appears nowhere in the live server's `api.log` (0 hits, wrong and long passwords included) or in any audit line.
  * The stand-in runs only where `PLATFORM_ENVIRONMENT=local` (`settings.ts:155`). Everywhere else the doors answer 503 before reading the body.
  * The `usedNonces` and `wrongCodes` maps grow only behind a correct password plus the per-person count, so they are bounded.

## Mutations (each in its own scratch copy; red = a check failed)
* **Red (23):**
  * `sameText` length check; refusal floor; inactive check; ±2-step window; per-email backstop;
  * pair keyed by email alone; first X-Forwarded-For hop; REVOKE PUBLIC; `xr_staff_bypass` grant; `count(*) = 1`; SECURITY DEFINER;
  * attempt expiry; `secondStep: false`; refusal line over the limit; gate after the body; email limits never counted; code replay; attempt purpose;
  * per-person take; per-attempt count after the await; refusing at the cap; blocked key not moved to the back; no sweep.
* **Survived (9):**
  * **B5** (email checks split around the await), **C** (code door's per-address count removed), **D** (password door's give-back on success removed), **E** (the person's code give-back removed): see Important 1.
  * The other five are harmless:
    * **F** (the parallel-success guard at `:223`): the stand-in's `used` map and Cognito's one-use session cover it.
    * **H** (the 6-digit pre-check): the provider refuses anyway.
    * **R** (the closed-firm check at door 1): the code door answers `FIRM_CLOSED`, so no token is issued.
    * **T** (the floor on the 429): the 429 depends only on the address.
    * **Y** (enrolment on any step): it only changes how faithfully the stand-in behaves.

## Findings

**Important 1 (test proves nothing; STANDARDS §7 [M] "A rule's test fails when the rule is removed"; REVIEW §3 "a claim the tests do not prove"; risky PR, §5).**
Four limiter rules that `sign-in.ts:11-18` and the PR body claim have no test that fails when they are removed or weakened:
* **(a) No await between the check and the count, for the email limits** (`sign-in.ts:12-13`, `:187`).
  * B5 moves the pair and email checks to `over()` before the provider call and counts only after a wrong password. The suite stays 42/0.
  * My probe on that mutation: 20 parallel wrong passwords for one email from one address reached the provider **20 times**, against 5 at HEAD.
  * DW3's burst test (`tests/check_pf4bs_sign_in.ts:180-181`) uses 60 different emails, so it pins only the address limit.
  * Failure scenario: part 2b puts awaits around the Cognito call in exactly these lines. A regression of this kind lets a botnet put every address's 25 tries in one burst on one staff email, past both the per-pair limit of 5 and the backstop of 25. The brute-force defence the concept says is ours (§2: "Essentials has no threat protection") is then gone, and nothing goes red.
* **(b) The per-address count on the code door** (`:17` "25 refused tries of either door", `:213`).
  * Mutation C deletes it and the suite stays green. The only code-door limits that are tested are per person and per attempt.
  * Failure scenario: someone holding many staff passwords (on the stand-in, everyone; in 2b, a stuffed credential list) guesses 10 codes for each person from one address, instead of 25 in total.
* **(c, d) A success gives its tries back** (`:13`, `:194`, `:224`).
  * Mutations D and E delete the give-backs and the suite stays green.
  * Failure scenario for D: a person who signs in 5 times in 15 minutes from the office address (AG-1-55 moving between laptop and phone) gets "That email and password don't match." with the right password. A firm behind one NAT address gets 429 after 25 sign-ins.
  * Failure scenario for E: a 10th successful sign-in within 15 minutes gets 429 on the right code.
* **Fix:** four checks, each red today under its mutation:
  1. 20 parallel wrong passwords on one email from one address reach the provider at most 5 times;
  2. wrong codes from one address across 3 or more people give 429 at the 26th;
  3. 6 successful sign-ins in a row from one address all give 200;
  4. 11 successful code steps for one person within the window all give 200.
* This also provides the four `Mutation:` lines that Lead 16 (comment 7249063921) requires before the PR can queue. Today they cannot be written truthfully for these rules.

**Nits**
* N1 `sign-in.ts:17` against `:206-212`: the header says the per-address count covers "refused tries of either door", but made-up, tampered, used and expired attempts are refused before the count. Either reword it or count them.
* N2 `identity/service.ts:216-219`: the words "That email and password don't match." and the not-active sentence are copied as literals instead of using `SIGN_IN_WORDS` (defined once, STANDARDS §3.3).
* N3 The PR body is out of date: it names the migration `20261126100000_…` (the real one is `20261130104900_…`) and reports "39 passed" (it is 42 now).

**Pre-existing**
* P1 `product/tools/graph.mjs:73-80` does not match the routes of controllers mounted at `api/platform` to the checks' `call("POST", "/api/platform/…")` calls. Every `/platform/*` route, `session/local` and `/me` included, shows `testedBy: []`, so G3 lists both new doors as untested when they are tested. Bug class: tool blind spot (round 1 m6, not caused by this PR).

## D1-D20 (1-5)
D1 4: the doors match the concept, with the limits deviation recorded · D2 5: one session, no count races at HEAD · D3 N/A · D4 N/A · D5 4: a double submit gives one token, and the right code works after a wrong one ·
D6 4: sign-in and refusal lines on the right firm, none for an unknown email or over a limit · D7 N/A · D8 N/A · D9 4: `step` says what comes next · D10 4: a double submit says "That took too long" (Questions) ·
D11 5: a distinct code for each outcome · D12-D14 N/A (no page) · D15 5: 75 ms password, 34 ms code, refusals 252 ms by design · D16 3: 23 of 32 mutations caught, but four claimed limiter rules are unpinned (Important 1) ·
D17 simulated only · D18 4: Sample and Unconfirmed are labelled · D19 N/A (PRs 3-4) · D20 simulated only. **BIC-01-20:** all N/A (platform sign-in API, no page).

## Journey test (reviewer role; API only, walked over HTTP on :4611)
Recorded here, not in a separate file, as the caller directed. These journeys are compared with the 26 Nov report (`journey-test-reviewer-2026-11-26.md`):
1. First sign-in, then set-up: held.
2. Returning sign-in, code only: held.
3. The older session ends: held.
4. Wrong code, then the right one: held.
5. Double submit: one token, held. The losing request reads "That took too long. Start again.".
6. Wrong password and unknown email: same body and same time (252 ms): held.
7. Bad input: 400 or 422 with words: held.
8. Upper-case email: held.

The data underneath comes from DW2 and DW4 and from the live request log. I did not query the live copy's audit rows before stopping it.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-3 |
| Next step obvious | 1 | `step`, `words` |
| Plain words | ½ | journey 5's words blame time |
| Feedback and state | 1 | distinct codes |
| Correct data | 1 | one sign-in line, old token 401 |
| Error recovery | 1 | journey 4; recovery after 15 minutes (suite) |
| Speed | 1 | 34-75 ms, floor by design |
| Trust | ½ | the claims hold in code but four are unpinned (Important 1) |
| Accessibility, visual | N/A | no page |

**7 of 8 applicable criteria, 8.75 scaled: 8.5/10.** That passes (8 or more, no 0), but the verdict below is Changes because of Important 1.

## Questions (left-out work, for the Lead's X-rows)
* The limits deviate from concept §2: "per email 10" became 10 per email-and-address plus a backstop of 50 per email. This is the residual lockout in round 2 m-a, and the PR body's question 3 asks for its ruling. Comment 7274860206 does not settle it.
* For 2b:
  * whether the backstop's provider calls can trip Cognito's own per-user lockout (Unconfirmed);
  * a CDK pin on the load balancer's X-Forwarded-For append mode (round 2 m-c);
  * the Nest logger scan, as §6 2b says;
  * `codesPerAttempt` is not halved per task.
* For PR 3: words for a double-submitted code step. Also, the stand-in's `enrolled` set is not cleared by the Owner's reset two-step (round 2 m-d).
* CI `pr-rules` is red at this head: the Explainer is missing (LR-141), and so are the `Mutation:` lines (LR-138).

## Could not check
Cognito (2b), two real tasks, the page (PR 3), `check_pf28_inputs` (b) and `check_pf4b_session_reads` part B (their ports are in use by another process). D17 and D20 stay with the founder.

The line to post on the PR is `Fresh reviewer: Changes 5d46e92ae66f9d48eadfb061bef3f6f1600d4ac5` (no code change at 748af8c35). To fix before Approve: Important 1, the four tests.

Verdict: Changes

---

# Round 5 (diff-only): `git diff 5d46e92ae..f83a2cf45bc2844efa92f93aca6833063db42f0b`

Scope: only this diff (REVIEW.md §6 round 2 of the fresh count). 748af8c35 is the breaker's record only. The code changes are in `session/sign-in.ts` (+3/-2) and `tests/check_pf4bs_sign_in.ts` (+34/-2); the rest is records.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Important 1 (a-d) is fixed, and each part is pinned by a check that fails under its mutation.

## What I ran (at f83a2cf45)
* `check_pf4bs_sign_in`: **47/0** in the worktree, and 47/0 again in a fresh scratch copy (the run that made the base for the mutations).
* **8 mutations of my own**, each in its own scratch copy (the worktree was not edited). All 8 were red:

| Mutation | Fails |
|---|---|
| B5: the pair and email checks moved to `over()` before the provider; counted only after a wrong password | I1a, and the new DW4 m1 check |
| C: the code door's `byAddress.take` removed | I1b |
| D-address: only the password door's address give-back removed | I1c |
| D-pair: only the pair give-back removed | I1c |
| D-email: only the email give-back removed | I1c, I1d |
| E-address: only the code door's address give-back removed | I1d |
| E-person: only the person give-back removed | I1d |
| The not-active check moved back after the give-back (the old order) | the new DW4 m1 check |

## Important 1, part by part
* **(a) Fixed.** The provider takes 50 ms (`pwDelay`), so the race window is real. The check is `asked <= 5` with all twenty answers the same 401 (`check_pf4bs_sign_in.ts:200-206`).
* **(b) Fixed.** 26 wrong codes go from one address, rotating across R, O and T, so each person stays at 9 or fewer, under their own 10. The 26th gets 429 `TOO_MANY_TRIES` with the address's own words, so a person-limit 429 cannot pass the check by mistake.
* **(c) Fixed.** 26 right-password sign-ins from one address are more than the pair limit (5), the backstop (25) and the address limit (25). Each of the three give-backs, removed on its own, is caught.
* **(d) Fixed.** 26 code steps go from one address, one 30-second step apart. That totals 13 minutes, inside the 15-minute window, so the count is not reset. Both the address and the person give-back, removed on their own, are caught.

## The rest of the diff
* **Break r4 m1** (`sign-in.ts:195-197`): a not-active person's tries now stay counted. Over the pair limit, the 6th right-password try gets the same floored 401 `SIGN_IN_REFUSED` and writes no line. The new DW4 check pins it.
  * Nothing else moves: the active path's give-back is unchanged, and the inactive answer gave away nothing new (it already came only after a right password).
  * The test sets T back to ACTIVE before DW5.
* **N1:** the header's words now match the code (an attempt that is made up, used or expired is refused before any count).
* **N2 is not changed, and that is accepted:** `sign-in.ts` imports `service.ts`, so importing `SIGN_IN_WORDS` back would make an import cycle. **N3** (the PR body) is handled outside the code.

`git status`: only this record file is changed by me. `break-report-r4.md` also shows as modified in the worktree; I did not touch it.

Verdict: Approve

---

# Round after CI (diff-only, bd5d9f13..e447c84d)

Scope: only `git diff bd5d9f132 e447c84d2b7f793827581b631acf1c55f2c52723`. bd5d9f132 is a clean merge of main and was not re-read. 6bdb4032e, which came after, adds only `break-report-r4.md` lines (a record) and no code.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What I ran (at e447c84d2)
* `check_pf4bs_sign_in`: **49/0**. Both new DW4 PF-27 checks pass.
* With `PGBIN` unset: `check_pf8b_f4_migrations` 9/9, `f5_pg18_grants` 14/14, `f6_pg18_nobypass` 26/26, `f7_data_walls` 17/17, `f8_seeds_nobypass` 15/15.
* Mutations, each in a scratch copy:

| Mutation | Result |
|---|---|
| The password door's `p?.locked` line removed | red: DW4 PF-27 (a) |
| Both `localSessionAfterCode` lock lines removed | red: DW4 PF-27 (b) |
| Only the SECURITY_LOCK pre-check removed | green, and correct: `recordSignIn` re-reads the firm under the person's row lock and answers `"locked"` (defence in depth, as in main's `localSignIn`) |
| Only the `"locked"` answer line removed | `authMs` stays `number \| "locked"` and is passed to `issue({ authTimeMs })`. That is the TS2322 the `types` job failed on at 07512605, so the type check pins it. A local `tsc` ran out of memory in this sandbox, so I did not re-run it. |
| The `"firm locked"` refusal line removed | green: N-a below |

## Checks asked for
* **It matches main's other doors.** It uses the same `FIRM_LOCKED` words, the 401 "Account locked" and the code, as `localSignIn` (`service.ts:207`, `:217`) and `authenticateIn` (`:144`, `:151`).
  * `Person.locked` is read from the same firm row that the door already reads as that firm.
  * `localSessionAfterCode` now has the same two layers as `localSignIn`: a pre-check, and the answer under the row lock.
* **No enumeration.** "Locked" is said only after `port.password` accepts the password (`sign-in.ts:196-198`).
  * A wrong password while the firm is locked gets the usual floored `SIGN_IN_REFUSED`; DW4 (a) asserts it.
  * An unknown email cannot reach the branch. The locked answer is not floored, which is fine: the password is already proven.
* **Counted like a refusal.** It returns before the give-back, like not-active (break r4 m1). After 5 tries, a person at a locked firm gets the same floored `SIGN_IN_REFUSED` with no line.
* **The PF-27 race is covered:**
  * A lock committing after door 1 reads the person: the attempt is issued, but the code door refuses at the pre-check (`service.ts:230`). DW4 (b) proves this case.
  * A lock committing during `recordSignIn`: main's re-read under the row lock answers `"locked"`, which maps to 401 `FIRM_LOCKED` with no token (`:233`).
  * In both cases the attempt's nonce is already marked used, so a retry gets `ATTEMPT_EXPIRED`.
* **The migration pair is right.** `GRANT CREATE ON SCHEMA public TO xr_wall_reader` comes before the `OWNER TO`, and the REVOKE comes straight after. This is the same order as main's `20261122060000_fo7c1_account_firm_lookup` (lines 12/16/19).
  * The function's grants are unchanged (DW5 still pins them), and f4 to f8 pass.
  * This migration was never on main, so changing it changes no applied checksum outside the builder's own databases.

## Nits
* N-a `sign-in.ts:198`: the `"firm locked"` refusal line is written, but no check asserts it. Mutation L4 survives. One audit count in DW4 (a) would pin it.
* N-b `sign-in.ts:196-198`: the order differs from main's doors. A deactivated person at a locked firm gets `STAFF_NOT_ACTIVE` here, but `FIRM_LOCKED` at `localSignIn` and `authenticateIn`, which check the firm first. Both answers refuse, so this is wording only.

`git status`: only this record is changed by me.

Verdict: Approve

---

# Round after re-stamp (diff-only, 19a4979c..8d01bf21)

Scope: only `git diff -M 19a4979c62af5c1e379a9aa0843efac9a0334921 8d01bf21f46656e95693068e33710dec56c590e1` (4 files, 3 lines changed). The new stamp, 20261130215300, also sorts after #4421's 20261130211100.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

* **A pure rename.** `git diff -M --summary` shows the folder `20261130104900_platform__pf4bs_sign_in_lookup` renamed to `20261130215300_platform__pf4bs_sign_in_lookup`.
  * `migration.sql` is 100% renamed, and `cmp` of the old blob against the new one reports no difference.
  * `rollback.sql` changes only the stamp in its comment; its `DROP FUNCTION` is unchanged.
* **No stale stamp.** `git grep 20261130104900 8d01bf21 -- ':!*/screens/*'` finds nothing (exit 1). The two other changed lines are the stamp in the module row file and the DW5 test comment.
* **Slot check.** `migration-slots.py check origin/main..HEAD` gives PASS: 1 new migration against main's newest, 20261130142900.

The SQL is byte-identical to e447c84d2, which I approved last round, so the earlier results stand: `check_pf4bs_sign_in` 49/0 and the pf8b suites. I did not re-run them for a rename.

Verdict: Approve
