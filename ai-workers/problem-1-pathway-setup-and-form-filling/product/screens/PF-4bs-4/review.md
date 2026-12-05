# Review, round 1: PF-4bs part 4 (R1.5, staff sign-in with two-step on Cognito: the set-password callback, a new set-password link, staging's first Owner)

Head `0e293dc9a3f2b635aded69a214dd8839c83f1d3b` on `claude/laughing-newton-e7iho8`, base `44ad507fb`. Root `REVIEW.md` applies. This is a **risky PR** (§5: sign-in, a public door).
Judged against: the BACKLOG row PF-4bs (part 4 sentences and Done-when, via `task-spec.py PF-4bs`), concept r3 §3 and §5 (`origin/claude/laughing-mccarthy-xlmzht`), and the PR body draft.

**2 Important, 3 Nit, 0 Pre-existing.**

## What I ran
* `tests/check_pf4bs_callback.ts`: 26 passed, 0 failed. `tests/check_pf4bc_cognito_admin.ts`: 58/58. `tests/check_pf4bs_sign_in.ts`: 96/96. No network, no AWS, no model call, US$0.
* `PLATFORM_ENVIRONMENT=local tsx tools/first-owner.ts --firm no-such-firm-review --email a@b.example`: the one-off task's wiring (Db, MessagesMail over Messages with no job worker, the admin port) builds and refuses with exit 2 ("no firm has that key"). Nothing was written.
* Read: the whole diff, `deploy/cdk/lib/service.ts` (the stack's settings), `Dockerfile` and `Dockerfile.dockerignore`, `messages/send/mail.ts` and `messages.ts` (dispatch and the sweep), `firm-lock.ts`.
* Not done: `graph.mjs` (it writes `qa/GRAPH.md`, and this review may change only this file); a full `tsc` (it ran out of memory here; CI's type check covers it).

## Questions from the hard-look list, answered
* **Can `{code}` alone sign anyone in on Cognito?** No. `service.ts:199` answers `{step: "set-password", email}` on `via === "cognito"` before `localSignIn` is reached. The check "the code alone after the password is set still signs nobody in" passes.
* **Can one code set a password twice?** Not through our code. `setPassword` holds `pg_advisory_xact_lock(hashtext(sub))`, a lock in the database, so it holds across both service tasks. Under that lock AdminGetUser must say FORCE_CHANGE_PASSWORD before AdminSetUserPassword `Permanent` runs. A replay, two posts of one code, and two codes for one person each set the password once (the repository check, plus the breaker's 5-way and two-code races). What is left rests on Cognito: the second AdminGetUser must already see CONFIRMED after the first commit. That is Question 3.
* **Lock and timeouts:** worst case is a 5 s lock wait plus one `within` of `COGNITO_DEADLINE_MS` (3 s, covering find and set together) plus the database. That is under `PASSWORD_TX.timeout` (12 s), and the second post waits only as long as the first holds the lock. No finding.
* **First-Owner rule:** at accept (`inviterRefusal`, under the firm's lock, adding 0 seats; Owner alone, else refused) and in the tool (production, any `last_sign_in_at`, seats with adding 1 after the old invitation is revoked). It matches concept §5 and is tested pass and fail.
* **setPasswordLink:** the ACTIVE check, the Owner-only rule, Cognito's address equal to the staff row's (else 409), `PASSWORD_ALREADY_SET`, the audit line, and the mail through MailPort inside the transaction. It matches concept §3 N4. Its Owner-only rule has no test (I2).
* **Secrets:** the password, the code and the link appear in no audit detail, no answer and nothing the tool prints. The test scans what the process prints and the audit table, and the breaker scanned Nest's logger with it on. `parseInput` does not echo values.
* **The tool as the service image's one-off task:** `tools/` and `tsx` are in the image (the ignore list keeps out only `tests/`, `evidence/` and `deploy/cdk`). The task definition's secrets carry DATABASE_URL and the secret-box keys. `dispatch` failing on the no-worker JobPort is caught (`mail.ts:98`), so the QUEUED firm row is picked up by the running service's sweep after `SWEEP_AFTER_MS` (2 min). That works, but on staging the mailed link points at localhost (I1).

## Findings

**I1 (Important; bug class: fail-open default, a claim not proved). On staging the first Owner's invitation and every set-password email carry `http://localhost:4400/...`.**
* `links.ts:16-17` refuses a missing `STUDIO_PUBLIC_URL` only when `environment === "production"`. Any other environment falls back to `http://localhost:${STUDIO_PORT ?? 4400}`.
* Staging runs `PLATFORM_ENVIRONMENT=test` (`deploy/cdk/lib/service.ts:139`: `stage === "production" ? "production" : "test"`), and no stack file sets `STUDIO_PUBLIC_URL` (grep of `deploy/`: only `container-entry.mjs`, which uses `STUDIO_PUBLIC_PORT`).
* So `tools/first-owner.ts`, its `link("/")` pre-check included, and `POST staff/:id/set-password-link` both write and mail a localhost link on staging. The founder's staging proof, which is this part's purpose (concept §5: "Host (N5): `STUDIO_PUBLIC_URL`, set by the stack… never relative"), cannot be completed from the email.
* DW3's "mails an absolute link" is proved only with the variable set.
* **Fix:** in `publicOrigin`, refuse with 503 `LINK_HOST_NOT_SET` in every environment except `local`, and accept only https outside `local`. The tool then refuses before writing anything. Add a pass and a fail for `environment: "test"` to `check_pf4bs_callback.ts`. Put the stack line that sets `STUDIO_PUBLIC_URL`, or the founder's run-task override plus the service setting, in the PR. If `deploy/cdk` is outside this row's Touch list, name it under Questions for the Lead.

**I2 (Important; bug class: permission rule with no test). The "an Owner's link only from an Owner" rule, and the door's `agent/staff:manage` refusal, are claimed but no committed test proves them.**
* `service.ts:239` (`OWNER_ONLY`) is exercised only by an Owner caller: `check_pf4bs_callback.ts:200-215` calls the door with `ownerTok` only, and once with no session.
* Removing line 239, or the route's `@PermissionKeys("agent/staff:manage")` (`routes.ts`), leaves all 26 checks green. The breaker showed the behaviour holds by hand, but on a risky PR the claim needs the test.
* **Fix:** add two checks: an Admin asking for an Owner's link gets 403 `OWNER_ONLY` with no email and no audit line; a role without `agent/staff:manage` (for example a case officer) gets 403.

**N1 (Nit; bug class: missing state check). `tools/first-owner.ts --resend` mails any staff member with that email, of any status.**
* `first-owner.ts:73-80` sends to any matching staff member, whatever their `status` (it is selected but never read), their role, or whether they came from the first-Owner invitation.
* The staff door refuses a person who is not ACTIVE (`service.ts:240`), and `setPassword` refuses one too, so a deactivated person would get a link that cannot work.
* Fix: refuse unless `status === "ACTIVE"` and the person holds OWNER. Same cause as the breaker's m3.

**N2 (Nit; bug class: stale state answer). After the password is set, `{code}` alone still answers `{step: "set-password", email}`.**
* `service.ts:199` (via `redeem`, which checks only that the person exists and is enabled) gives this answer for the rest of the code's 60 minutes. The page would show a password form that can only end in 401.
* Fix: in the Cognito branch, answer 401 `SIGN_IN_CODE_REFUSED` when `passwordState` is not pending. Same as the breaker's m5.

**N3 (Nit; bug class: audit lost on an ambiguous outcome). A password Cognito applied, after our 3 s deadline gave up on its answer, has no `platform.staff.password_set` line.**
* `service.ts:224` writes the line before `setFirstPassword`, so the rollback drops it.
* Fix: on a deadline or unknown error, read the status again under the same lock, and keep the line when it says CONFIRMED. Same as the breaker's m1.

## Concept fit (§3, §5)
* **Met:**
  * the `{code}` and `{code, password}` split, the 5 s lock wait, 422 `PASSWORD_RULE` with the code still usable, 401 on FORCE_CHANGE_PASSWORD
  * the new-link door's address rule and its 409
  * `--resend`
  * `invited_by = system:first-owner`, 72 h, the audit words "Staging first Owner (one-off task)"
  * the accept check under the firm's lock
  * sealed 60-minute codes with their own purpose, so a sign-in attempt and a set-password code never open as each other
  * `email_verified=true` (from PF-4bc)
* **Gap:** the host is not "set by the stack" (I1).
* **Deviation:** the hand-off link stays relative (PR Question 1).
* **Screen dimensions:** D1–D20 and BIC-01–BIC-20 are N/A. No screen changes in this PR; the web half is part 3b.

## Journey score (reviewer role, API journeys only): 8/10, pass, no 0
* Journeys: invite (tool) → accept → set password → set up → code → `/api/platform/me` 200; a refused password, then the same code works; replay; two posts at once; expired code → new link → signed in; address differs → 409; tool refusals.
* Walked through `check_pf4bs_callback.ts` on the recorded Cognito fake, with the data read underneath (one invitation, one audit line each, the Owner grant).
* No browser walk: the set-password page is part 3b, and :4400's stand-in flow is unchanged.
* Scores:
  * task completed ½ (the staging email link is localhost: I1)
  * next step obvious ½ (no page)
  * plain words 1
  * feedback and state 1
  * correct data 1
  * error recovery 1
  * accessibility and screen sizes ½ (no page)
  * speed 1
  * visual quality ½ (no page)
  * trust and sources 1 (the password policy words are labelled Sample)
* To raise it: fix I1; the three page criteria are scored on part 3b.

## Questions for the tech lead (left-out work, REVIEW §1)
1. **PR Question 1 (the accept's hand-off link stays relative):** I agree. The browser follows it on the same host, and every emailed link goes through `publicLink`. Record the change from concept §3's "absolute `handOff`".
2. **PR Question 2 (the stand-in keeps who must still set a password in memory):** I agree. It is local only, and after a restart the Sample password still signs in.
3. **Cognito consistency:** the one-use proof assumes AdminGetUser reads CONFIRMED right after AdminSetUserPassword. Worth one line in the staging proof (post one code twice against the live pool).
4. **Not run yet:** the PR's wider neighbour set (pf12b doors, forms_qa53 DOORS, the features registry) says "running; results added in the next push". "ci green" is not yet shown.
5. **Left out, to be named:** the `STUDIO_PUBLIC_URL` stack setting (I1), if it is outside this row; and the web half (part 3b), which today posts `{code}` and would get `{step: "set-password"}` on Cognito.

Reviewer: Changes 0e293dc9a3f2b635aded69a214dd8839c83f1d3b
Verdict: Changes 0e293dc9a3

## Round 2 (since 0e293dc9a3)

0 Important, 1 Nit, 0 Pre-existing

Scope: `git diff 0e293dc9a3..bebc457b5e -- prototype/studio` only (commits 8e52a4eac2, 47b47c01ef, bebc457b5e).

**Run by the reviewer:**
* `tests/check_pf4bs_callback.ts` at bebc457b5e: 34 passed, 0 failed.
* Mutation: the set-password-link route's `@PermissionKeys("agent/staff:manage")` changed to `@AnyStaff` (`routes.ts:45`) makes the case-officer check FAIL (33/34). If the decorator is simply removed, the app refuses to start (default deny, `guard.ts:58`), so that path is covered too.
* The builder's two mutations (links rule back to production-only; the `OWNER_ONLY` line) were not re-run. The new checks assert exactly those outcomes.

### Round 1 findings
* **I1 (staging links fall back to localhost): fixed, root cause.** `links.ts:14-16` now accepts http only when `environment === "local"`, and refuses with 503 `LINK_HOST_NOT_SET` everywhere else. `check_pf4bs_callback.ts:120-126` proves it: `test` with the variable unset and with http is refused, `test` with https passes, and `local` falls back. It also proves the tool on `test` without the variable is refused and writes nothing. The rule matches FO-6's earlier rule (`check_fo6_door_code.ts:116-124`). The stack line is the open question below.
* **I2 (no test for the new-link door's refusals): fixed.** `check_pf4bs_callback.ts:238-246`:
  * an Admin asking for an Owner's link gets 403 `OWNER_ONLY`, with no email and no audit line;
  * a case officer gets 403, with no email and no audit line.
* **N1 (`--resend` any status): fixed** at `first-owner.ts:75-76` (active, and holds OWNER). N2 and N3 were not in this diff; they stay as round 1 left them, Nits for the Lead.

### New findings
**N4 (Nit; bug class: refusal with no test). Two of the new tool refusals have no check.**
* `first-owner.ts:76`: the `status !== "ACTIVE"` half. The test ends the grant, so it exercises only the `!owner` half.
* `first-owner.ts:79`: `no_account` (breaker m4).
* Fix: one check that deactivates the Owner and expects `not_owner`, and one with the fake holding no user that expects `no_account`, both with no mail.

The other new code is sound:
* `passwordBreaksRule`'s `p.trim() !== p` (`provider.ts:46`), with the words updated;
* the `bad_name` control-character test (`first-owner.ts:60`, tested at `:143-145`);
* the every-sender table's two rows (`check_pf19r_every_sender.ts:44-45`).

### Open question: the stack does not set `STUDIO_PUBLIC_URL`
Acceptable as a named follow-up for the Lead. The code now fails closed (503 before anything is written or mailed), so no wrong link can reach anyone. `deploy/cdk` is pipeline-adjacent and the staging host is not known in this lane.

One consequence the Lead should know: this PR also routes the existing staff invitation email through `publicLink` (`identity/service.ts:436`, which was a relative link on main). So until the stack sets an https `STUDIO_PUBLIC_URL`, **every** staff invitation on staging answers 503 `LINK_HOST_NOT_SET`, not just the first-Owner tool. Set the variable before the staging proof is walked. It belongs in STATE.md's next step, not only in the PR.

### Journey score (reviewer role): 8/10, pass, no 0
Unchanged from round 1. "Task completed" stays at ½: on staging the flow now refuses honestly rather than mailing localhost, but it still cannot complete until the stack sets the host. The three page criteria are scored on part 3b.

Reviewer: Approve bebc457b5e8c58a8355f83b5d84532aed1c6f94c

## Round 3 (since cbab64b42d, diff only)

0 Important, 1 Nit, 0 Pre-existing

Reviewed head: c2fbb675ddbfd11a3698293a95d0314bc9a78ad2. Round authority: this is the third round after the round 2 Approve (REVIEW.md §6); the reviewer could not read the PR's comments from this lane, so the `Lead allows round 3:` line on PR #4895 is the Lead's to confirm before the label.

Scope:
* `git diff cbab64b42..524d62977`: records only (bf36ca8e58 and 524d629778; the review-rounds table and the hand-over line). No product code.
* `c2fbb675dd`, a merge of origin/main (252 commits): `git diff 524d62977 c2fbb675dd` over the PR's 22 files (`git diff --name-only origin/main...c2fbb675dd`) is empty. The merge touches none of this PR's files.

**Semantic check of what main brought in (none conflicts):**
* IdentityAdminPort: still two implementers, `LocalIdentityAdmin` and `CognitoIdentityAdmin` (`provider.ts:74`, `:177`), both from this PR. Main adds no implementer and no new caller (`staff-read/service.ts` is unchanged).
* Mail senders: main adds no sender under `api/src`. The only new `MAIL_PORT` use is a test import. `check_pf19r_every_sender` stays 21/21.
* Audit action names, `identity/session/*`, `eslint-suppressions.json`, and the fakes under `tests/fixtures/pf4b*-cognito`: none is touched by the merge.
* `tests/qa/check_qa_r1_5_signin_walk.ts` (main, QA-831 ruling): W5 now expects the same neutral words when the right password is sent while slowed. This PR's `sign-in.ts` change only adds the callback-set password beside the Sample one in `LocalSignIn.password`. The slowing check sits before it and is unchanged, so the ruling holds.

**Run by the reviewer on c2fbb675dd** (`run-suites.sh --only`, isolated `runtime_*` copies, ports +14000, never :4400):
* `check_pf4bs_callback.ts`: 34/34 PASS
* `check_pf19r_every_sender.ts`: 21/21 PASS

The lane's other logs in `var/suites` are dated after the merge commit (10:49) and match the lane's list. `check_pf4_identity` stops on the database-name mismatch already recorded in round 1 (a harness matter, not this PR).

### Findings
**N5 (Nit; bug class: stale record). The hand-over line is already out of date.**
* `product/qa/reviews/claude-laughing-newton-e7iho8.pr-body.md:73` says "no PR yet" and names head bf36ca8e5. PR #4895 now exists, and the head is c2fbb675dd.
* Fix: on the next records push, name PR #4895 and the current head, or drop the line (STATE.md carries the hand-over). Not a reason to block.

Earlier findings: I1 and I2 (round 1) stay fixed, and the round 2a records finding stays fixed. N2, N3 and N4 are unchanged and go to the Lead as before.

### Journey score (reviewer role): 8/10, pass, no 0
Carried from round 2: no product change since bebc457b5e.

Reviewer: Approve c2fbb675ddbfd11a3698293a95d0314bc9a78ad2
Verdict: Approve

## Round 4 (diff-only, 5 Dec)
Reviewed head: 77be1a5330f16a88e5a2facfad53002c5481d0ab, since 9b6d7348e5 (diff only: merge 4c1b43e9f0 of origin/main b325bc9a2b, then records commit 77be1a53). Round authority: a push after Approve counts as a round (P-293, REVIEW.md §6); the reviewer cannot see a `Lead allows round 4:` line from this lane, so it is the Lead's to confirm before the label.

0 Important, 0 Nit, 0 Pre-existing

**What was checked:**
1. Merge on this PR's files: `git diff 9b6d7348e5 4c1b43e9f0 -- <PR files>` changes only `tests/check_pf19r_every_sender.ts` (+3 rows from main: `platform/client-identity/staff/service.ts`, `documents/reupload-ask.ts`, `features/case-document-door.ts`). This PR's two identity rows (`identity/session/service.ts` mailIn 2, `identity/session/first-owner.ts` mailIn 2, lines 44-45) are intact; no row duplicated or lost. Re-run by the reviewer (`run-suites.sh --only`, isolated copy, ports +14000): 21 passed, 0 failed.
2. Interaction with main: main's code adds no `IdentityAdminPort` implementer or caller, no use of `setFirstPassword`, `passwordState`, `handOff`, `redeem`, `publicLink` or `first-owner`; the only hit is `STUDIO_PUBLIC_URL` set in main's own test `check_pf4pw_portal_access.ts:47`. Main's client portal invitation (`platform/client-identity/*`, PF-4pw) sends through `MESSAGE_PORT`, not this PR's `MAIL_PORT` path, and imports nothing from `identity/session/`. Main's two migrations (`20261204090000_shared__pf114_banner`, `20261204190000_audit__aud1c_chain_check`) touch banner and audit-chain tables only; this PR has no migration.
3. 77be1a53 changes only `product/qa/reviews/claude-laughing-newton-e7iho8.pr-body.md` (checks line and hand-over line): records only. It also closes N5 (round 3).

Earlier findings: I1, I2 stay fixed; N2-N4 unchanged, with the Lead as before.

Journey score (reviewer role): 8/10, carried; no product change in this diff.

Reviewer: Approve 77be1a5330f16a88e5a2facfad53002c5481d0ab
Verdict: Approve 77be1a5330f16a88e5a2facfad53002c5481d0ab
