# Review: PR #4580 (QA-814, front office seeded on first manual lead; `isolated.sh` seeds the Sample firms)

Round 1, full review of head `6c02c9e591082622c18023f45039191a22b1e1d3` (branch `claude/runtime-qa814-seed`, base origin/main).
Fix PR: the arrival change fixes the **root cause** (the manual door was the one arrival path with no FO-1a first-use seed); the `isolated.sh` change fixes the lane-copy gap at its source.
Not a risky PR in REVIEW.md §5 terms (no money, permissions, schema, migration or CI workflow). No UI change, so no screen walk; journey score: not applicable (no screen or journey touched).

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran (own copies, never :4400)
Postgres on 127.0.0.1:54329 was down (stale `postmaster.pid`); I started the demo cluster with `pg_ctl … start` (as `studio/start.sh` does) and left it running.

| Run | Copy / port | Result |
|---|---|---|
| The check as built | rv4580 / 4481 | **7 passed, 0 failed, exit 0** |
| Mutation: `await setupFirst(tx, firmId);` commented out in `arrival.ts` | rv4580m / 4482 | **3 passed, 4 failed, exit 1**; S2 answers 500 "Server error", S3 500; api.log shows `fo_arrival_receipt_firm_id_fkey` (the QA-814 symptom) |
| Mutation: origin/main's `isolated.sh` | rv4580c / 4483 | S1 **FAIL**, 6 passed: the seed step is what makes S1 pass |
| Reviewer probe (scratchpad `race.mjs`): 6 first Adds at once on one unseeded firm; same `requestId` twice at once on another; an ABANDONED firm | rv4580r / 4484 | 6 x 201; one setup row, 16 stages, 14 reasons, 1 web form, 6 leads; same key: 201/201 with the same lead id, one lead; no deadlock, P2002 or P2003 in the log. API connected as `xr_app` (the walled role). ABANDONED: Owner signs in (200), Add answers **500** from `arrival.ts:78` |
| `start PLATFORM_SAMPLE_SEED=off` | rv4580o / 4485 | starts, exit 0; 0 firms, 0 setup rows (seed step skipped) |
| Seed failure forced (temporary `throw` in `firm-seed.ts`'s CLI block, restored) | rv4580f / 4486 | prints the refusal, then `zsh: can't open input file: …/prototype/studio/studio/tools/isolated.sh`, **exit 127**; the copy is **left running** (database, listener on 4486, `var/isolated-rv4580f`, TTL timer). See I1. Cleaned up by hand with `isolated.sh rv4580f 4486 stop` |

All temporary edits restored with `git checkout -- <file>`; working tree clean; no `xr_studio_rv4580*` database, listener or timer left.

## Findings

### I1. Important: the new failure path does not stop the copy (wrong script path after `cd`)
* `studio/tools/isolated.sh:109`, bug class: **relative path resolved after cd**. The failure branch runs `zsh "${0:A}" "$NAME" "$PORT" stop`. `${0:A}` is expanded here, after `cd "$STUDIO"` (line 76), so a relative `$0`, the documented call (`zsh studio/tools/isolated.sh …` from `prototype/`), resolves to `…/prototype/studio/studio/tools/isolated.sh`. Proven on rv4580f: the stop call fails with "can't open input file", `set -e` ends the script with **127** before `exit 1`, and the half-set-up copy keeps running with its database, files and listener. That contradicts the PR's claim "if the seed fails it stops the copy and refuses to start" and adds exactly the left-over copy that this script's header exists to prevent (3 Nov, 977 databases). The refusal still fails the `&&` chain, so the caller's `trap … stop` never gets set.
* Fix: take the script's own path once at the top, before any `cd` (for example `SELF="${0:A}"` beside `STUDIO=` on line 17, or use `"$STUDIO/tools/isolated.sh"`), and call `zsh "$SELF" "$NAME" "$PORT" stop || true; exit 1`. Add a check of the failure path (a forced seed failure ends with exit 1, and no database, listener or `var/isolated-<name>` is left).

### N1. Nit: an ABANDONED firm still gets a plain 500 on its first Add
* `api/src/front-office/sales/arrival.ts:78`, bug class: **unmapped error, raw 500**. When FO-1a seeds nothing (DELETED or ABANDONED), `setupFirst` throws a plain `Error`, which reaches the user as the generic "Server error". DELETED firms cannot sign in (`platform/identity/service.ts:142`), but an ABANDONED firm's Owner can: on rv4580r the sign-in answered 200 and `POST /api/front-office/leads` answered 500. Not worse than main (P2003 500 before), and the arrival stays all-or-nothing, so not blocking. Fix: `conflict("This firm's front office is not open, so leads cannot be added.", "NO_FRONT_OFFICE")` as `assignment/rules.ts:63` does (the booking port at `arrival-port.ts:139` has the same plain Error).

### N2. Nit: test S4 passes without the fix
* `tests/check_qa814_manual_lead_seed.ts:75-78`, bug class: **test proves nothing (for this fix)**. The source check in `leads.ts` add runs before `arrive()`, so S4 is 422 with or without `setupFirst` (it passed on the mutation run too). It is a fair regression guard; label it that way in the header (line 12) so nobody counts it as proof. S2 and S3 alone carry the proof, and they do (the mutation turns them into 500s).

### N3. Nit: the seed step's skip test does not match the server's own rule
* `studio/tools/isolated.sh:108`, bug class: **inconsistent precedence**. The server takes the argument over the exported value (`env … PLATFORM_SAMPLE_SEED="${PLATFORM_SAMPLE_SEED:-on}" "$@"`, line 90). The new check skips when *either* says off. So with `PLATFORM_SAMPLE_SEED=off` exported and `PLATFORM_SAMPLE_SEED=on` passed, the server seeds the Sample firms but their front office is not seeded. Fix: work out the effective value once (the last `PLATFORM_SAMPLE_SEED=` argument, otherwise the exported value, otherwise on) and use it in both places.

### P1. Pre-existing: the TTL timer gets the same wrong path
* `studio/tools/isolated.sh:102` (on main), bug class: **relative path resolved after cd**. The self-stop timer is passed `"${0:A}"` after the `cd`; on rv4580f its argv held `…/prototype/studio/studio/tools/isolated.sh`, so on a relative call the 60-minute self-stop cannot run the stop. Same cause as I1 but not added by this diff. The I1 fix (`SELF` taken before the `cd`) fixes both at once if the builder chooses to; otherwise it needs its own row.

## Checked and fine
* **Correctness and transactions:** `setupFirst` runs first in `arrive()`, in the arrival's transaction, so a failed arrival rolls the seed back and a retry seeds again. Same `has → seed → has` shape as `PrismaArrival.setup` (`arrival-port.ts:135`) and `fo-person-port.ts:61`.
* **Locks, two first adds at once:** the losers block on `fo_sales_setup`'s key in `createMany(skipDuplicates)`, then `select … for update` finds `seeded_at` and returns (`firm-seed.ts:103-106`). Lock order is setup row first, then the advisory match locks, the same as the booking path (setup, then locks, then `arrive`), so I found no deadlock. The probe showed 6 at once give one seed, and the same key twice gives one lead. A seeded firm takes no setup lock (one indexed read only).
* **PF-12 firm walls (PF-12 = the per-firm row walls in the database):** no `firmInTransaction` or bypass in the app path. The seed runs in the request's own firm context under `xr_app` (confirmed in `pg_stat_activity`), and reads its own `platform_firm` row through the walls. The CLI step uses `seedSampleFirmsFrontOffice` and `seedCreatedFirms`, which set each firm themselves (PF-8b F8).
* **Doors:** manual is fixed. Web form: a form row exists only after the seed, so `has()` is true and nothing changes (its door does `enterFirm` before `arrive`). Booking: the port seeds first, so the second `has()` returns at once.
* **`isolated.sh`:** the zsh syntax is valid (`${seeded[1,600]}` is a scalar slice; a failing `$(…)` inside `||` does not trip `set -e`). The seed runs after the server answers, and PF-3's Sample seed runs before `listen` (`main.ts:243`), so the firms exist by then. The step also runs on `restart` (it is idempotent).
* **Scope:** the four files are within the allowed set (arrival.ts, isolated.sh, the test, and its MODULE row).

## Questions (left-out work, P-582)
* An ABANDONED firm's Owner can sign in and reach front-office routes (only DELETED is refused, `identity/service.ts:142`). Is that intended (resuming a sign-up)? If not, it needs a row.
* `firm.created` still has no in-app subscriber, so an app-made firm stays unseeded until some first-use path runs. Seeding at creation would need its own row.
* No check covers two first Adds at once. My probe shows it holds; a named S5 in the check would keep it held.
* CI was still running on this head when I reviewed (`parts (1..12)`, `fast`, `types` in progress). `isolated.sh` now seeds the Sample firms' front office on every isolated copy, and the builder ran only 8 suites, so only the full CI run shows whether any suite assumed unseeded Sample firms.

Reviewer: Changes 6c02c9e591082622c18023f45039191a22b1e1d3
