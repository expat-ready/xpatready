## Fresh diff-only review (Opus, 8 Dec) of c01833ebfff94ae13c7f629895caf95f27f3ec08 — eslint fix

Scope: one file, tests/runtime/check_runtime_r1d.ts, line 401 (+1 −1): `counted`, `stillHeld`, `pressing` declared with types and no dead initial values.

1. eslint on the file: clean (exit 0). The parent's version: the 3 `no-useless-assignment` errors at 401:7, 401:24, 401:43.
2. tsc strict on the file: no "used before being assigned" for the three (all assigned inside the try; the finally neither returns nor swallows). The only errors, TS2322 at 225 and 227 (Buffer typing), are the same on the parent: they were there before.
3. Behaviour: unchanged on every path. The old initial values were never read: on success they are overwritten before use; on a throw the finally releases the lock and the error propagates as before. tsx strips the types.

Reviewer: Approve c01833ebfff94ae13c7f629895caf95f27f3ec08
