# Break report r3: PF-116 part 1 (our own staff's auto-logout), PR #4960

Branch `claude/runtime-pf116-timeout`, head 9df5c805f. Scope: only `git diff fb558049f 9df5c805f` (2 files, +5/-2).
Run on 2026-12-05 against scratch databases on 127.0.0.1:54329. The app was not started, and port 4400 was not touched.

## Verdict: PASS. No Blocker, no Major. 1 Minor and 1 Nit, neither blocks the merge.

## Attempts

1. **Production refusal still names its field.** I ran `npx tsx --tsconfig api/tsconfig.json tests/check_pf116_staff_timeout.ts`.
   It ran without a server (its own Nest apps and scratch databases): 34 passed, 0 failed. The line that matters is
   "with PLATFORM_ENVIRONMENT=production a change to DISABLED is a 422 naming value.mode, no version written". It checks
   `status === 422`, the words in `fields["value.mode"]`, and that `max(version)` is still 2 (tests/check_pf116_staff_timeout.ts:208-209).
   The neighbouring cases also passed: a stored DISABLED is ignored in production (60:01 gives 401 SESSION_IDLE), and a revert
   to the DISABLED version gets 409 with no version written. `["value","mode"].join(".")` gives the same string "value.mode",
   and the check sees exactly that key. **Held.**
2. **B164's engine-key scan.** `tests/check_b164_no_engine_keys.ts` passed 67 of 67 at this head (66/67 on CI before the fix). **Held.**
3. **Other readers of the old literal.** No other file in api/src or web/src reads `"value.mode"`, so no screen or check
   depended on the literal that was removed. **Held.**
4. **Can a request without sign-in, or a J-10 probe, write a plat_system_session row (the table the W4 exclusion now hides)?**
   This table records each signed-in staff session. Rows are written in only two places:
   - `StaffSessionPolicy.find` upsert (session-policy.ts:67). This runs only from `check()`, which the guard calls at
     guard.ts:116. That is after `identity.authenticate(...)` at guard.ts:110, which throws 401/403 for a missing, refused,
     firm or unknown-staff token (system-identity/service.ts:66-78). The upsert also runs only for a token without `sid`
     (Cognito). Local stand-in tokens carry `sid` and take `findUnique` (session-policy.ts:64), which writes nothing.
     Sign-in routes return before the session check (guard.ts:109). So this path is reached only for a signed-in staff member.
     **Held.**
   - `localSignIn` create (system-identity/service.ts:107). This is the sign-in door itself. It writes a row only after the body
     passes `parseInput`, the stand-in is on, the email is a known ACTIVE staff member, and `secondStep === true`. In test and
     production it answers 404 STAND_IN_OFF. J-10's probes of this door send `{pf28Unknown}`, `"[1]"`, `{}`, a 1 MB body or a
     field of the wrong type, and each of these fails before the create. The rows W4 now leaves out come from the walk's own
     `opSignIn()`, called again for every /api/system route (j_10.ts:399). That is the same reason `platform_session`
     was already left out. **Held.**

## Findings

- **Minor: the W4 exclusion covers the whole table, not the walk's known effect** (tests/journeys/j_10.ts:354).
  W4 now ignores every change to `plat_system_session`. If a later route wrote a session row by mistake from a probe (for
  example a future Cognito-path probe without `sid`, or a sign-in door that wrote before checking the body), W4 would not catch it.
  A tighter check: `after - before` for this table equals the number of `opSignIn()` calls in the sweep, or no rows exist with
  `staff_id <> opId`. Today there is no such path (attempt 4), so this is a gap in what the check guards, not a defect.
  It matches the existing `platform_session` precedent.
- **Nit: joining the string to get past B164 is a pattern that can hide real keys** (session-policy.ts:34-35). The comment is
  honest, and "value.mode" is plainly a field path, not a combination key. But `[...].join(".")` defeats the scanner for any
  string, including a real combination key. A future B164 rule could flag `.join(".")` on string literals in engine code, or B164
  could take a written allow-list of field paths (as pf28-allow-list.json does). This needs no change in this PR.

## What held
422 + `fields["value.mode"]` + no version in production; revert to DISABLED gives 409; stored DISABLED is ignored in production;
B164 is green; the session upsert sits behind authenticate; the sign-in door writes only after a valid body and a known active
person; J-10 probes cannot reach either write.
