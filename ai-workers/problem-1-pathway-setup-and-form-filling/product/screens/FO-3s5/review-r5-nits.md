# FO-3s5 review, round 5 (diff only): the round-4 Nits

PR expat-ready/xpatready#5322, branch `claude/runtime-fo3s45`. Scope: only `git diff e5622d5..61a2462` (root `REVIEW.md` §round 2 diff only, P-277 and P-293), asked for by the Lead after Lead 37 agreed the round-4 Nits.

**0 Important, 0 Nit, 0 Pre-existing**

## What the diff holds

There are 2 files, with 4 lines added and 3 removed. Nothing else changed.

| Nit | Change | Is it what was agreed? | Is it true to the code? |
|---|---|---|---|
| N1 | `api/src/front-office/calendar/routes.ts:63`: `error_subcode: ret` added to the end of `CallbackQuery` | Yes, and it is the only change on that line | Yes. It uses the same `ret` type (`string`, max 4096, optional) as the other provider extras. It is never read, so a Microsoft return that carries it now takes the normal `error` path to `not-connected` and is no longer refused with 422. |
| N2 | `routes.ts:108-110`: the doc comment on `callback` | Yes. It no longer says "never throws" without a qualifier, and it names the 422 | Yes. `parseInput` (`platform/http/input.ts:66-72`) throws `FIELD_ERROR_STATUS` = 422 (`input.ts:14`) before anything is stored. The controller (`routes.ts:150`) awaits `callback` before the cookie-clearing line, so a 422 leaves the cookie in place ("the cookie kept" is correct). After a successful parse, every path returns a `back(...)` link, and the exchange and connect calls sit inside `try`/`catch`. |
| N3 | `tests/check_forms_qa53.ts:78`: the reason on the REVIEWED entry | Yes. It now says 303 or 422 and no longer says 302 | Yes. The controller answers `res.redirect(303, to)` (`routes.ts:156`), and the only other answer is the 422 from N2. The entry's value is still `"open"`, so the check's behaviour is unchanged. |

## Checks run

- `npx tsx --tsconfig api/tsconfig.json tests/check_fo3s4_calendar_sync.ts`: **70 passed, 0 failed**.
- There was no server run. The diff only adds one optional schema field and changes two comments, and nothing in it called for a run.
- `tsc --noEmit` on the API aborted in node (out of memory in this sandbox). That is a tool limit here, not a finding. The new field follows the same pattern as the 12 fields beside it.

## Findings

None. Each of the round-4 Nits (N1, N2, N3) is fixed exactly as Lead 37 agreed, and nothing outside them changed.

Reviewer: Approve 61a24626931bd6c1fa03964832145500e6cdda40
