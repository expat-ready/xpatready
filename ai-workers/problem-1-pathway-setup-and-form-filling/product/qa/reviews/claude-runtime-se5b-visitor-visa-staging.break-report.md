# Break report: PR #7865, SE-5b (the staging reset's step e loads the Visitor visa program), head b6e8d4d6

Breaker: a fresh Claude breaker. The scope is the six attack areas the caller named, at b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8.
Copy: `git archive b6e8d4d6` of `prototype/` went into a scratch folder, because the shared working tree holds another
session's uncommitted edits to `demo.ts`, `staging-reset.ts` and the check. Those edits were not reviewed here. Each run
used its own scratch database (`xr_studio_se5bbreak_*`, all dropped afterwards), PLATFORM_ENVIRONMENT=test, Cognito with
test key sets (no network) and the three Sample content staff linked to their pool users, set up as
`tests/check_se5b_staging_visitor_visa.ts` sets it up. Every bad session was also sent to the Studio door (GET /api/catalogue
with `x-system-session`), so each result can be compared with the door's. "Writes" is a row count of every public table
before and after. Port 4400 was never used, no model was called, cost US$0. Scratch scripts:
`/tmp/claude-0/s/371289896425/scratchpad/breaker/break_a_wt.mts`, `break_b2_wt.mts`, `main_probe.sh`.

## Findings

**M1. Major: step e approves other people's waiting library changes across the whole workspace, as the Sample approver.**
- What I did: before step e, I added one WAITING `library_change` (a new field) proposed by a different, real content author
  (`ourstaff:<other id>`). This is what staging can hold after its provincial streams, or after staff have worked in the Studio.
  Then I ran `loadProgram` with the three valid sessions.
- Expected: step e writes only the Visitor visa's content. It leaves another person's undecided work for their own reviewer
  (BR-7, second-person approval).
- Actual: `APPROVED decided by ourstaff:<Sample approver> note: Approved by the sample loader as the second person (C10.1
  checkpoint).` Nobody looked at that change, and the audit trail says the Sample approver approved it.
- Where: `api/src/demo.ts:595-612` (loadProgramOnly) runs PROGRAM_STEPS on a workspace that already holds content. Every
  demo load refuses such a workspace ("Reset the demo first"); this one drops that guard. The approval is
  `features/checkpoint/070-library-approvals.ts:8`, which finds every WAITING change in the workspace with no filter by
  combination. The reviewer's Important 1 names the same kind of unscoped decision in 040, 107 and 130. I proved only 070
  by running it.
- Note: the uncommitted edits in the shared tree add an "undecided work" refusal for this. It is not in b6e8d4d6 and was
  not tested here.

**m1. Minor: refusal reasons are lost.** When a session is deactivated, ended (`sessionsEndedAt`), from a firm, past its
maximum age, or empty, the step prints only `...refused by the sign-in check: Http Exception` (or `...auto-logout check:
Http Exception`). The door gives STAFF_NOT_ACTIVE, SESSION_REVOKED, FIRM_SESSION_REFUSED or SESSION_MAX_AGE in words. The
loser of a two-task race also prints a bare `Http Exception`. Where: `tools/staging-reset.ts:233` and `:235` read
`e.message` of a Nest HttpException; the reason is in `e.getResponse()`.

**m2. Minor: a refused session writes no audit line.** The door writes one REFUSED line in `plat_system_audit` for a refused
session that names one of our staff (SA-7-20, refusal audit). Step e calls `authenticate(token)` with no `refused`
callback, and passes `async () => undefined` to the PF-116 check (staff auto-logout). Where: `tools/staging-reset.ts:233`
and `:235`. The access decision itself is equal to the door's or stricter (see Held).

**m3. Minor: `STUDIO_APP_CONTEXT=1` in a service's environment makes a server that looks up but does not listen.**
`main_probe.sh` results: with the flag set, `deploy/container-entry.mjs` stays alive with its 0.0.0.0 forwarder up and the
API never listening (no log line), and `tsx api/src/main.ts` exits silently. Nothing in `deploy/` sets the flag today.
With the flag unset, the container entry listens and answers through both ports (401 on /api/catalogue, as expected).
Where: `api/src/main.ts:298`. A refusal in words, or a check that the flag is set only in-process, would make the misuse
loud.

**m4. Minor: the step writes a made-up family, though its words say "no ... person".** A first run adds `sample_profile` 1
and `sample_fact` 149 ("Client A family (existing sample record, made-up)"). This is preview test data on the
configuration side: no case, client, party, firm staff or firm is written. Where: `api/src/demo.ts:443-449`, comments at
`tools/staging-reset.ts:26-33`. Either the step's wording should say so, or the step should leave the family out.

## Held (what I tried and what happened)
| Attempt | Result |
|---|---|
| Author deactivated (status DEACTIVATED) | Refused by the sign-in check, nothing written. The door gave 401 staff-not-active |
| Reviewer's content role ended (grants ended_at) | Refused: "does not hold the sme duty" (`need`, demo.ts:596), nothing written. The door gave 403 |
| Sample author now holds Support only | Refused: no author duty, nothing written. The door gave 403 NOT_CONTENT_STAFF |
| Approver's `sessionsEndedAt` set after the token was issued | Refused, nothing written. The door gave 401 SESSION_REVOKED |
| One token given as both author and reviewer | Refused: "the reviewer's session is another person's" (email match, staging-reset.ts:234) |
| Support-only staff member with a valid token from the right pool | Refused by the email match. The door gave 403 |
| A real content author (not the Sample one) as author | Refused by the email match, even though the door lets that person in (200): stricter than the door |
| Firm pool token as approver | Refused, nothing written. The door gave 403 FIRM_SESSION_REFUSED |
| Approver signed in 13 h ago (maximum age 720 min) | Refused by the PF-116 check, so `SYSTEM_SESSION_POLICY` does resolve in appContext. The door gave 401 SESSION_MAX_AGE |
| Empty author token | Refused, nothing written |
| `--dry-run` through `stagingReset` with every writing step set to throw | Code 0, only `survey` called, zero rows changed in any table |
| Production-named role | Code 2 before `steps()` is called |
| Release one made to fail partway (a planted throw) | The step fails in words and the in-memory flag is cleared. A rerun refuses: "here with 0 releases and 8 form lines ... a person looks at it first", zero writes. The dry run says the same |
| Two tasks at once (flag disabled, as two processes) | One wins, the other fails. There is exactly 1 `vv.single`, no duplicate `program_def` keys, releases 1 SUPERSEDED and 2 RELEASED, and row counts are identical to a single run |
| Third run | "already here with 2 releases; nothing changed", zero writes |
| Case, client, party, firm staff, firm after a full load | 0/0/0/5/2 before and after (unchanged). Release author, submitter and approver are three distinct `ourstaff:` ids, never user-A/B/C |
| An HTTP route reaching `loadProgramOnly` or `programState` | None. The only caller is `tools/staging-reset.ts:237`. DemoController has no dynamic dispatch |
| main.ts flag unset or "0" (container entry and plain main) | Listens; "Product Studio on http://localhost:4471" |
| appContext skips `seedSampleOnStart`, `fillCaseFirmIdsOnStart` and the clock-fixture refusal | No firm write from start-up. The fixture clock is only the recruitment clock (features/case-corporate.ts:28), which this step does not touch |

Not a finding (scope): the dry run's "Sample firms here: none" line after the firms were seeded is the survey line from
before this PR, unchanged here.

Verdict: Changes b6e8d4d6982656d5e6a9d43fe7d576889f9e47c8
