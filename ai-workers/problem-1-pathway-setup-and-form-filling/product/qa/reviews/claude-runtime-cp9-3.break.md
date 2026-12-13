# CP9-3 break round 1: employer roster read (runtime, API only)

Branch `claude/runtime-cp9-3`, commit 2f11f85eac7dff397090473659e0f74a6877f762, diff `origin/claude/runtime-cp9-2...2f11f85e`.
Focus: permissions and cross-party privacy (concept `screens/CP-9-employer-portal/concept.md` BR-1, BR-3, BR-6, BR-7, BR-12, §6).
Harness: a copy of `tests/check_cp9_3_employer_roster.ts` with an attack block spliced in before R9, own scratch
database on PostgreSQL 127.0.0.1:54329 (dropped at the end), never :4400, US$0, no model call. The copy was deleted
from `tests/` after the run; it is kept outside the repository. The suite as committed: 37 PASS, 0 FAIL. With the
attacks added, the suite's own checks still pass (37/37); the attack results are below.

## Findings

### M1 (Major): a file on two rosters is listed but cannot be opened (BR-1: a listed file must open)
- Set-up: one account, seat at CO ACTIVE with scope LISTED ("Only these files") and nothing listed; seat at C2 ACTIVE
  with scope ALL_ROSTER. File FA3 was put on CO's roster first (created a day earlier) and on C2's roster later.
- `GET /api/portal/employer/files` → 200, FA3 is listed (read through the C2 seat).
- `GET /api/portal/employer/files/<FA3>` → **404 "No such file."**
- Expected: 200, the same file the list shows (BR-1: the seat may read it through C2). Actual: the list and the
  file read disagree; in CP9-4 the employer clicks a row on the roster and lands on "We can't find that file".
- Cause: `employer.ts:60` picks the *first* roster row (oldest `createdAt`) whose company has *any* ACTIVE seat, then
  `employer.ts:62` checks only that one seat's scope. A LISTED seat that does not list the file wins over an
  ALL_ROSTER (or listing) seat at the other company. `files()` takes the union of all active seats, so the two routes
  use different rules. The list's `company` on a file with two rosters also depends on seat order (`employer.ts:46`, `views` dedupe).
  It fails closed (no leak), but a rule path is wrong and no test covers a file on two rosters.

### m1 (Minor): 403 or 404 shows whether a file is on an ended or paused seat's company roster
- An account with an ACTIVE seat at CO and a REVOKED seat at C2 (revoked 5 days ago). FY was put on C2's roster *after*
  the seat ended. `GET …/files/<FY>` → 403 SEAT_REVOKED "Your access to Sample Employer C2's files has ended.";
  a random UUID → 404. A paused LISTED seat asking for a roster file it does not list (FA1) → 403 SEAT_SUSPENDED;
  random → 404.
- So a seat that is ended or paused can still learn which ids are on that company's roster, including files added
  after the seat ended or never listed for it (BR-1: "any other id draws one … page"). The impact is small: the ids
  are random UUIDs and the company name is one the person already knew. Cause: `employer.ts:57-61` looks up the roster
  across every seat (including REVOKED and SUSPENDED) and calls `seatAccess` before the scope or listing check.

### m2 (Minor): the read trusts the roster; a non-LMIA or individual case put on a roster is shown to the employer
- With SQL, the worker's own individual case (WK) was put on CO's roster. `GET …/files/<WK>` as CO's primary → 200
  with the worker's file number, opened day and status (occupation, location and step are null). BR-3 forbids
  "worker … cases". The write-side guard belongs to CP9-1's trigger (`cp91_client_roster_ok` checks only the firm,
  not that the case's client is that company) and to CP9-2b's routes, so this is defence in depth: `views`
  (`employer.ts:86-104`) could require `case_client.fo_company_id = roster company` (or a `corp_job` row) and drop
  anything else. Today no route writes the roster, so the risk is low.

### m3 (Minor): WITHDRAWN is reported as CLOSED, but the withdrawal marker exists
- The PR body (line 56) and `employer.ts:13` say "no withdrawal marker before CS-98d". `runtime_case` already has
  `close_outcome = 'WITHDRAWN'` and `withdrawn_at` (migration `20261115160000_csc1a_case_decision`, check
  `runtime_case_closing_fields_check`). A withdrawn file therefore reads `status: "CLOSED"`, where §6 says
  WITHDRAWN and BR-6 says "This file was withdrawn on <day>". No privacy impact. The tech lead should judge the
  deferral on the PR against this fact.

### m4 (Minor, code read, race only): the sign-in refusal can return a seat row with 200 and no token
- `sign-in.ts:115` decides SEAT_REVOKED inside the transaction, then calls `seatAccess` *outside* it on the newest
  seat's company. If staff re-seat the account in between, `seatAccess` returns the ACTIVE seat
  (`{id, kind, status, scope}`), and the door answers 200 with that object as the body. That body has no token,
  but it does contain the seat id. If no seat remains, the door answers 404 "No such file.". Not reproduced (needs
  an interleaving). It should be one 403 or a normal sign-in.

## Attempts that held
- Another firm's file, in both directions → 404. A firm-B session writing a firm-A listing, or a write with no firm
  session → RLS 42501. RLS is enabled and forced on `platform_client_seat_file`, and firm B counts 0 listings.
- Another company's file where the account has no seat → 404, the same path as a random id (no timing branch: the
  roster lookup is limited to the account's companies).
- A scoped seat asking for an unlisted file → 404. A scoped seat whose last listed file leaves the roster → `[]`
  (BR-12, cascade).
- Revoked then re-seated at the same company (new seat LISTED, nothing listed) → `[]`, FA1 → 404. The old seat's
  rights do not carry over.
- Mixed statuses (ACTIVE at CO, REVOKED at C2): the list shows CO's files only. A file on both rosters opens through CO (200).
- Worker account: roster `[]`, the employer's file → 404, and its own case still opens. The worker's name canary is
  absent from every employer answer. Position rows and later statuses never move the counts (BR-6).
- Id tricks: upper case → 200 (normalised). `%2D` hyphens → 200 (the same id). Leading space, trailing `%0A`,
  braces, trailing dot, `abc`, nil UUID → the one 404, built from no part of the address.
- Trigger: listing another company's file, another firm's file, or a file on a firm-B seat → refused. UPDATE of a
  listing → `platform_client_seat_file_fixed`. A duplicate → unique key. A blank `created_by` → check constraint.
- Sign-in change: ACTIVE seat at CO plus REVOKED seat at C2 → 200. All seats revoked but the person has their own
  *closed* case → 200 (Q2). Re-seated → 200. Paused scoped seat → 200. An individual client with an ended seat →
  200 (suite R8). A seat-only account with every seat ended → 403 SEAT_REVOKED, with the company named and only
  after the right password; a wrong password → the one 401.
- Read-only: POST → 404; no session → 401.

Scratch harness (not committed): `/tmp/claude-0/s/922047256270/scratchpad/zz_break_cp93_tmp.ts`, attack block `/tmp/claude-0/s/922047256270/scratchpad/attack.ts`.

Verdict: Changes 2f11f85eac7dff397090473659e0f74a6877f762
