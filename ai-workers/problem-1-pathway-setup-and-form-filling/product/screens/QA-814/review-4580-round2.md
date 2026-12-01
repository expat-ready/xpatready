# Review round 2: PR #4580 (QA-814, FO-1a seed for manual leads), diff only

Reviewed: `git diff 6c02c9e591082622c18023f45039191a22b1e1d3..73be7b6d33197ef1ecf59f5de9a4fea8afeb4ac8` (3 files, +13 -8), per REVIEW.md §6.2.

0 Important, 0 Nit, 0 Pre-existing

## Round-1 findings
| # | Round 1 | Round 2 | Root cause or symptom |
|---|---|---|---|
| I1 Important | seed-failure stop used `${0:A}` after `cd "$STUDIO"` | **Fixed.** `studio/tools/isolated.sh:17` resolves `SELF="${0:A}"` before any cd; `STUDIO` comes from it, and the seed-failure stop at `:113` calls `zsh "$SELF" … stop \|\| true`. | Root cause (one resolution, before the cd, used by every later self-call) |
| P1 Pre-existing | TTL timer had the same path problem | **Fixed as a side effect.** The timer gets `"$SELF"` (`isolated.sh:103`). | Root cause |
| N1 Nit | unseedable firm answered a raw 500 | **Fixed.** `sales/arrival.ts:78` now calls `conflict(…, "NO_FRONT_OFFICE")` (409, the same code and form as `assignment/rules.ts:63`). `conflict` returns `never`, so the arrival stops there. No test covers this path, which is fine for a Nit. | Root cause |
| N2 Nit | S4 claimed as proof | **Fixed.** `tests/check_qa814_manual_lead_seed.ts:12,79` now call it a regression guard and say why. | n/a (wording) |
| N3 Nit | seed step skipped if either the env value or an argument said `off` | **Fixed.** `isolated.sh:110`: the env value (default `on`) is the start, and the last `PLATFORM_SAMPLE_SEED=` argument wins. That matches the server start at `:90`, where `env … PLATFORM_SAMPLE_SEED=… "$@"` lets a later argument override. The `"$@"` here is the `rest` list (`set --` at `:22`), so `--ttl` is already gone from it. | Root cause |

The builder's own find: the seed step hung `product/tools/check-isolated-ttl.sh` because its stand-in studio's fake `tsx` never exits. The step now runs only when `api/src/front-office/firm-seed.ts` exists (`isolated.sh:112`, cwd is `$STUDIO`). That is a fair fix inside the lane's area. On the real studio the file exists, so the seed still runs (S1 below proves it, and S1 would fail if a later move of the file made the step skip without a word).

## Verification (run by me, ports 4491/4492, never 4400)
1. `zsh studio/tools/isolated.sh r2a 4491 start PLATFORM_IDENTITY=local && trap … stop EXIT && tsx … check_qa814_manual_lead_seed.ts 4491 xr_studio_r2a` from `prototype/`: **7 passed, 0 failed**. The copy stopped and its database and files were removed.
2. Forced seed failure: I added `throw` as the first line of firm-seed.ts's CLI block (`:234`), then ran `zsh studio/tools/isolated.sh r2f 4492 start PLATFORM_IDENTITY=local` from `prototype/` (a relative call). Result: **exit 1** with the line "stopped r2f (database and files removed …)". Afterwards there was no listener on 4492, no `xr_studio_r2f` database, no `var/isolated-r2f`, and no `isolated-ttl` process. Only the two logs in `var/isolated-logs/` remain, which is the documented outcome. I restored the file with `git checkout --`.
3. `bash …/product/tools/check-isolated-ttl.sh` from the repository root **finished**, not hung: 14 passed, 2 failed (the two dropdb checks, "dropping its database and files" and the 25 s dropdb check from OS-78). With main's `isolated.sh` swapped in it gave the **same 14 passed, 2 failed, on the same two checks**, so those come from this machine's postgres tool links and not from this PR. I restored the file afterwards.

The working tree is clean at 73be7b6d3.

## Questions
None. This PR leaves nothing out that needs a new row.

Reviewer: Approve 73be7b6d33197ef1ecf59f5de9a4fea8afeb4ac8
