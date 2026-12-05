# PF-117 part 1: review of the merge-batch fix (diff only)

Reviewer: a Claude reviewer (did not build this). Head reviewed: `605c7c3ec396fd5d55ebee7122e3b6db622a8735`.
Scope: `git diff 26b5b41825 605c7c3ec3` only (P-277, P-293, root REVIEW.md). That is `d26dd239cc` (the check_forms_qa53
door list) and `605c7c3ec3` (the migration re-stamp). The merge `26b5b41825` and the records commit `fd9f33ac36` are not
reviewed. Nothing outside this diff is raised. Live AI off. I used my own copy, `tools/isolated.sh r5pf117 4471`, and
stopped it afterwards. I did not use :4400.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

## Findings

### 1. Important: the fix does not make check_forms_qa53 pass; the PF-4s sweep still fails on both invite doors

- **Where:** `prototype/studio/tests/check_forms_qa53.ts:109-111` (the new `SYSTEM_DOORS` rows), judged by `platformWrong`
  at `:132-133` (with `PROBLEM_FIELDS` at `:131`). The sweep body is set at `:300`.
- **Bug class:** test oracle mismatch. The fix treats the symptom, not the root cause.
- **Evidence:** I ran `tsx tests/check_forms_qa53.ts 4471 xr_studio_r5pf117` on `605c7c3ec3`. Result: **52 passed, 1
  failed**:
  `FAIL PF-4s: our own staff's routes (9 reads, 29 writes) answer nobody and x-actor alone 401 … — ["POST /api/system/invites/look as nobody: 422 …", "… as user-A: 422 …", "… as user-O: 422 …", …]`.
  The doors do answer 422, which is the status now listed. But the 422 body is `parseInput`'s field problem, and it
  carries a `fields` key: `{"type":…,"title":"Check the details","status":422,"detail":…,"message":…,"code":"INVALID","fields":{"token":"This is required.","email":"This field is not allowed here.",…}}`.
  `platformWrong` fails any body key that is not in `PROBLEM_FIELDS` (`type, title, status, detail, message, code`). So
  every actor fails on both doors. The commit message's claim, "422 on the sweep's body", is right about the status only.
  The batch would fail again at this step. The other check, "the system sign-in doors in the code are exactly
  SYSTEM_DOORS", now passes.
- **Root cause:** the sweep sends every door the local door's body, `{email, secondStep:true}`. The invite doors refuse
  that body at the input rule, so the sweep never reaches their real gate.
- **Fix (preferred):** give the sweep one body per door. For example, add a `SYSTEM_DOOR_BODY` map beside `SYSTEM_DOORS`:
  `look → {token:"not-a-link"}`, `accept → {token:"not-a-link", secondStep:true}`, and local keeps its body. Then list
  all three doors at **404**. I checked this on the copy. With a body they can parse, both invite doors answer
  `404 STAND_IN_OFF`, with problem fields only, for nobody and for `x-actor: user-A`. That is because
  `invites.ts` `look`/`accept` run `parseInput` and then `standInOn()`, the same stand-in gate as `localSignIn`. This
  tests what the doors actually do, in the same way the existing door is tested. The doors are also re-read in a copy
  where the stand-in is off, as for local.
- **Not a fix:** adding `fields` to `PROBLEM_FIELDS`. That would let a `fields` key through on every platform, system,
  portal and runtime route the sweep checks, so it weakens the deny-by-default check everywhere.

## The questions asked

- **Is 422 what each door answers to `{email, secondStep:true}`, for every actor?** Yes, the status is 422. It is the
  same for nobody and for `x-actor` alone, because the doors ignore `x-actor`. Look names 3 fields (`token` missing;
  `email` and `secondStep` not allowed). Accept names 2, because `secondStep` is in `AcceptBody`. Nothing is read or
  changed, since `parseInput` throws before `standInOn()` and before `open()`. But the body is not problem-only, so the
  check fails (finding 1).
- **Is listing the doors the right fix, or a bypass?** Listing them is right. `SYSTEM_DOORS` is the reviewed list, and
  its pin, "the doors in the code are exactly SYSTEM_DOORS", is meant to make a new `@SystemSignIn` door get reviewed.
  But a 422 asserted against a body the doors refuse at the input rule only proves the input rule. It never reaches the
  door's gate. The per-door body in finding 1 is the version that really reviews the doors.
- **Is anything weaker than `POST /api/system/session/local`?** Not in this diff. All three run the body through one
  input rule, then the same stand-in gate (`404 STAND_IN_OFF` here). None takes `x-actor`. The invite doors hold the
  proof (a hashed single-use token) in the body, never in the path. The difference is that look and accept are listed at
  422 and local at 404, so the invite doors' gate goes untested. Finding 1 fixes that.
- **How `platformWrong()` judges a door:** it compares the status exactly with the listed one. An unlisted door gets
  `-1`, so it always fails. It also fails any body key outside `PROBLEM_FIELDS`. The second rule is the one that fails
  here.

## The re-stamp (605c7c3ec3)

- `migration.sql` is renamed with similarity 100%, so the SQL is unchanged.
- In `rollback.sql`, only the folder name changes, in the `psql` comment and in the `_prisma_migrations` `DELETE` row.
  Both now read `20261205161700_shared__pf117_staff_invites`.
- The schema header comment and `NEW` in `tests/check_pf117_invites.ts:22` are renamed with it.
- `git grep 115600 605c7c3ec3 -- …/prototype` finds nothing. The only places outside the prototype are earlier records:
  `qa/reviews/…pr-comments.md:53` and `screens/PF-117/review-r4-diff.md`. They stay as written.
- `migration-slots.py check origin/main..605c7c3ec3` gives `PASS … against main's newest 20261205130010`.

No findings on the re-stamp.

## Journey score

Not re-run. This diff changes one test list and a migration's folder name, and nothing a person sees. The reviewer
journey score from the earlier rounds (`journey-test-reviewer-2026-12-04.md`) stands.

**Verdict: Block** at `605c7c3ec396fd5d55ebee7122e3b6db622a8735`.
To fix: finding 1. The PF-4s sweep in `tests/check_forms_qa53.ts` must pass. Give the invite doors a body they can parse
and list them at their real status (404 `STAND_IN_OFF` in this copy). Do not widen `PROBLEM_FIELDS`. The re-stamp is
fine as it is.

---

# Round 2 (diff only): `git diff 605c7c3ec3 0f77afc9e2`

Head reviewed: `0f77afc9e26307d6e3b19795a99f0b1a98062d0b`. This round covers one commit. It changes
`tests/check_forms_qa53.ts` (8 lines) and adds this file. Nothing outside the diff is raised.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Finding 1 from round 1: fixed (the root cause)

- **The change:** `SYSTEM_DOORS` now lists look and accept at 404. A new `SYSTEM_DOOR_BODIES` gives look
  `{token:"not-a-link"}` and accept `{token:"not-a-link", secondStep:true}`. The sweep (`check_forms_qa53.ts:302`) sends
  the door's own body, or the local door's default body, `{email, secondStep:true}`.
- **Fields check not widened:** `PROBLEM_FIELDS` and `platformWrong` are unchanged.
- **My run:** on my own copy (`isolated.sh r5b 4472`, now stopped), the result is **53 passed, 0 failed**. "PF-4s: our own
  staff's routes … never data" passes with `[]`. "The system sign-in doors in the code are exactly SYSTEM_DOORS" passes too.

## An unreviewed door is still caught

- **The code:** `:300` (`SYSTEM_DOORS[…] ?? -1`) is unchanged. No HTTP status is ever -1, so `platformWrong` always fails
  an unlisted door. A body entry alone does not review a door: `SYSTEM_DOOR_BODIES` sets only what is sent, never the
  expected status.
- **Negative run:** I ran a scratch copy of the test with the accept row removed from `SYSTEM_DOORS` (the scratch file is
  deleted). Both PF-4s checks FAIL: `POST /api/system/invites/accept as nobody: 404 …` (judged against -1), and the
  exact-set pin. The run's other failure, `setup: the demo loads — 409`, came from asking the same database a second time.
  It is not a finding.

**Verdict: Approve** at `0f77afc9e26307d6e3b19795a99f0b1a98062d0b`. No open Important.
