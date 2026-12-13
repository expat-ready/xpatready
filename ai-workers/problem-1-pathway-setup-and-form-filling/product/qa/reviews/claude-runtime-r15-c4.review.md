# Review, round 1: claude/runtime-r15-c4 (R15-C4, R1.5 clause 4 "a deactivated member is signed out at the next request"; QA-1090)

**0 Important, 3 Nit, 0 Pre-existing**

Reviewed at 8e199d4a7b40b3eb5ce7dca8bcf549b40acd17c1 (the full diff against origin/main). Also covers head
e82697d9530bde46336edce3ce968741814808ae. Its only change: the two workflow edits moved to
`product/screens/R15-C4/staging-walk.yml.proposed` and `staging-wall-user.yml.proposed`, plus `workflows.diff`, and the
PR body says so. I checked that both proposed files are byte-identical to 8e199d4a7b's `.github/workflows/*.yml` and
that `git diff origin/main...e82697d9 -- .github` is empty. Neither workflow changed on main since fd0a6e0bd, so the
proposed diff still applies. The workflow findings below refer to the proposed files.

Journey score: not applicable. This PR has no screen. The clause is "at the next request", so the HTTP walk below is
the user-level evidence. This PR gives no score out of 10.

## Evidence (run by the reviewer on e82697d953; port 4827)
* `check_r15c4_deactivation_walk.ts 4827 --local` on a fresh `rv_r15c4` copy (PLATFORM_IDENTITY=local): **7 PASS, 0 FAIL, 0 WARN, exit 0**. The kept token gave 401 STAFF_NOT_ACTIVE and the case list gave 401. A second run on the same copy also got 7 PASS, exit 0, so the walk leaves the leaver reactivated and reusable.
* The same copy with `R15C4_CONTROL=skip-deactivate`: **1 PASS, 2 FAIL, exit 1** (the kept token and the case list both answer 200). The control run proves the 401 comes from the deactivation, not from the walk itself.
* `check_staging_leaver_member.ts`: **15/15, exit 0**. `check_staging_wall_user_job.ts`: **45/45, exit 0**.

## What holds (the focus questions)
* **Can the walk pass falsely?** No, in any way that matters. Step 3 runs only after `deactivate` returned 200 with status DEACTIVATED (walk:160). The guard checks status before the revocation row (`identity/service.ts:173`, then :188), so after a real deactivation the 401 is STAFF_NOT_ACTIVE. The check after reactivation (walk:189-191) would catch a deactivation that wrote no revocation row (the token would answer 200 again). The control run shows the walk fails when nothing is deactivated. "Every device" rests on the one-session rule (`service.ts:197-224`, a newer sign-in revokes older ones). The header says so, and the PASS line says "device 1 of 1", so nothing is overclaimed. Nit 2 is about hardening.
* **Never the smoke user, never an Owner.** The walk refuses a leaver with the same email (walk:78), the same staffId (:143), another firm (:141) or the OWNER role (:142; `me` returns `roles`, `service.ts:277`). `staging-member.ts` gives only CASE_OFFICER (:32, :82). It refuses the inviter's own email (:64) and an inviter without `agent/staff:manage` (:76; the test fails under that mutation).
* **Never production.** `staging-member.ts` uses `inTaskSettingsRefusal` (the same guard as first-owner, tested ×4). `staging-wall-user.sh` keeps the main-only, staging-role-only guard of the existing job. The walk refuses `--local` off loopback and anything other than HTTPS (walk:38-39).
* **Prints no secret.** The walk prints no email, token, staff id or case id (ids appear as `<id>`). The leaver fields are masked in the proposed staging-walk.yml (line after the smoke masks). Generated values in the job are masked first. Both tests check this.
* **Cannot clobber the secret.** The merge only adds a field that is absent (`select(has($f) | not)`) and keeps the smoke and wall fields. Wall and leaver must be different people. If the field already exists, the job only signs it in and reports. The job test's real leaver run checks that the smoke fields and the wall survive byte for byte.
* **Leaves the leaver reactivated.** A `finally` reactivates after any stop past step 2 (walk:180-204). If reactivation fails, the run prints FAIL and exits 1, and the message names the way out ("reactivate them in Team"). A rerun of the seed job then refuses with exit 2 and names the deactivated state (`staging-member.ts:68`, tested). See Nit 3 for the gap.
* **Deploy-smoke and the browser walk share the smoke user.** The deactivation walk starts only after a second check that no deploy is open (proposed staging-walk.yml:145-146). It keeps every sign-in inside its own 240 s budget (walk:46, :113), the same rule the browser walk uses, and it starts after the browser walk has signed out. `personOf` sets `lastStep` to the current step, so the next authenticator code cannot reuse a step the browser walk used. The exit code joins the job's only when the browser walk passed (`[ "$rc" != 0 ] || rc=$rc2`). The proposed staging-wall-user.yml now waits for no open staging-walk run. The reverse wait is Nit 1.

## Findings
1. **Nit** (missing mutual-exclusion check), `product/screens/R15-C4/staging-walk.yml.proposed:145-146`. staging-walk checks only for open deploy runs, not for an open staging-wall-user run. The leaver kind signs in as the smoke user (`staging-wall-user.sh`, leaver block), and on a rerun it also signs in as the leaver. A walk dispatched by hand, or a deploy that finishes during that job, can end the walk's manager session. Reactivation then answers 401, and the leaver stays deactivated (see Nit 3). Fix: in the same `open=` check, also count `staging-wall-user.yml` runs that are not completed, and print SKIP when one is open.
2. **Nit** (assertion too loose), `tests/check_r15c4_deactivation_walk.ts:168` and `:190`. Any 401 passes. Step 3 should require `a.code === "STAFF_NOT_ACTIVE"`, and the check after reactivation should require `SESSION_REVOKED`. A 401 caused by something else, such as SIGNED_IN_ELSEWHERE from a concurrent sign-in by the leaver, would then not count as proof of the clause. Today's result does not change, because the server checks status first.
3. **Nit** (cleanup not retried), `tests/check_r15c4_deactivation_walk.ts:184-187`. If `mTok` was ended before reactivation (Nit 1's race, or a deploy-smoke sign-in), the walk does not sign the manager in again and retry. The leaver then stays DEACTIVATED, and every later run only prints a sign-in WARN and exits 0. Fix: on a 401 from reactivate, call `signIn(manager)` once (inside the budget) and retry once.

## Questions (work left out, for the tech lead)
* The staging proof itself waits for the founder merge of the two proposed workflow files, a deploy that contains `tools/staging-member.ts`, the seed run with kind `leaver`, and one staging-walk run. Until then R1.5 c4 is proven only locally. The proposed R15-C4 backlog row in the PR body covers this.
* Every deploy adds one audit pair, `platform.staff.deactivated` and `reactivated`, plus a STAFF_DEACTIVATED module event for the leaver on the smoke firm. No consumer of that event exists in `api/src` today. If one is added, it will fire on every deploy.

Verdict: Approve e82697d9530bde46336edce3ce968741814808ae (also covers 8e199d4a7b40b3eb5ce7dca8bcf549b40acd17c1; the workflow content was reviewed as the proposed files)

# Review, round 2: diff only (`git diff e82697d953..9df2fa6a9e`, P-277)

**0 Important, 2 Nit, 0 Pre-existing**

Reviewed at 9df2fa6a9ef8e0258e38708f4a910c6e5ac27689. I read only the diff since e82697d953: `tools/staging-member.ts`,
`tests/check_staging_leaver_member.ts`, `tests/check_r15c4_deactivation_walk.ts`, `screens/R15-C4/staging-walk.yml.proposed`
and `workflows.diff`, plus the records. `git diff origin/main -- .github` is still empty, so both workflow files remain
proposals that the founder merges. Journey score: not applicable, as in round 1 (no screen; the HTTP walk is the user-level evidence).

## Evidence (run by the reviewer on 9df2fa6a9e; port 4827)
* `check_staging_leaver_member.ts`: **18/18, exit 0**. This includes the new M1 fail/pass pair and the M2 locked-firm check.
* Fresh `rv2_r15c4` copy (`AI_LIVE=off PLATFORM_IDENTITY=local`) running `check_r15c4_deactivation_walk.ts 4827 --local`: **7 PASS, 0 FAIL, 0 WARN, exit 0**.
  The kept token gives 401 STAFF_NOT_ACTIVE and the case list gives 401. After reactivation the kept token gives 401 SESSION_REVOKED.
* The same copy with `R15C4_CONTROL=skip-deactivate`: **1 PASS, 2 FAIL, exit 1**. A third pass run on the same copy gives 7/0, exit 0, so the walk still leaves the leaver reactivated. The copy is stopped.

## Round-1 findings: each checked
* **Nit 1 = break M4 (staging-walk does not wait for staging-wall-user): fixed** (`staging-walk.yml.proposed:146-158`). The busy check now counts open `deploy.yml` and `staging-wall-user.yml` runs and prints SKIP when any is open. The two jobs check each other, so the worst case is that both skip; neither waits forever. See new Nit A for the case where `gh` fails.
* **Nit 2 = break M5 (any 401 counts as proof): fixed** (walk:177-185, :197-198). `me` must answer 401 with STAFF_NOT_ACTIVE. A case read must be refused with any code except SIGNED_IN_ELSEWHERE. After reactivation the kept token must answer 401 SESSION_REVOKED, which matches the guard's order (`identity/service.ts:173`, then :188). The control run still FAILs.
* **Nit 3 = break M3 (the leaver can be left deactivated): fixed** (walk:160, :189-195). `deactivated = true` is set before the POST, so a deactivation that commits but times out on the client is still undone. On a 401 from reactivate, the walk signs the manager in once more and retries. A 409 NOT_DEACTIVATED is a WARN (`service.ts:413`). This fixes the root cause: the finally block now always tries to reactivate. See new Nit B for a refusal that is reported as "stays deactivated".
* **Break M1 (exit 4 for a Case officer who holds more roles): fixed** in both places. `staging-member.ts:70` gives exit 4 only when the roles are exactly `[CASE_OFFICER]`, and walk:145 refuses any leaver whose roles are not exactly `["CASE_OFFICER"]`. The new test adds an ADMIN grant and gets exit 2 with the roles named. It ends the grant again and gets exit 4. The old `includes` check would have returned 4, so the test catches the bug.
* **Break M2 (a locked firm still gets an invitation): fixed** (`staging-member.ts:59, :65`). The firm's status is read inside the same transaction. SECURITY_LOCK, DELETED, ABANDONED and PROVISIONING are refused, dry run or real, before anything is written. TRIAL, ACTIVE and PAYMENT_HOLD go ahead (enum `prisma/schema/platform.prisma:16-24`). The test sets SECURITY_LOCK, gets exit 2 for both the real and the dry run, and finds no invitation row. Before this fix the invitation was written, so the test catches the bug.
* **Break M6 ("every device" claimed from one token): fixed.** The PASS lines no longer say "device". The header (walk:13-15) says the clause's "every device" rests on the one-session rule and that no second device is tried here.

## Findings (new, all inside the round-2 diff)
A. **Nit** (check fails open), `product/screens/R15-C4/staging-walk.yml.proposed:149-150`. If `gh api` fails (a rate limit or a transient 5xx), `n` is empty and `$((open + n))` counts it as 0. The deactivation walk then runs without the busy check. I confirmed this in bash: `n=$(false); open=$((open + n))` gives `open=0`. The round-1 single check, `open=$(gh …)`, left `open` empty in the same case and printed SKIP, so this change turns a check that failed safe into one that does not. It stays a Nit because it needs a `gh` failure and an open run at the same moment, the earlier check at :119 runs under `set -e`, and the file is a proposal. Fix: `n=$(gh …) && [[ "$n" =~ ^[0-9]+$ ]] || n=1`.
B. **Nit** (wrong diagnostic on cleanup), `prototype/studio/tests/check_r15c4_deactivation_walk.ts:160-162`. `deactivated` is now true even when the server answered a definite refusal that changed nothing. Two examples follow, both of which need a change in the middle of the walk, because :134 has already checked the key.
  * A 403 because the manager lost `agent/staff:manage` (both routes need that key, `identity/routes.ts:68, :71`): reactivate also answers 403, and the walk prints FAIL "the leaver stays deactivated" and exits 1, although nobody was deactivated.
  * A 409 ALREADY_DEACTIVATED: the walk reactivates someone that another person deactivated.
  Fix: after the response, set `deactivated = false` before the `Stop` when the answer is a 4xx other than 401. Keep it true for 200, 401, 5xx and a thrown timeout.

## Questions (work left out, for the tech lead)
* As in round 1: the staging proof waits for the founder to merge the two proposed workflow files, a deploy, the leaver seed run and one staging-walk run. Every deploy still writes one deactivate/reactivate audit pair and one STAFF_DEACTIVATED event for the leaver.

Reviewer: Approve 9df2fa6a9ef8e0258e38708f4a910c6e5ac27689
