# Review r2: ONE-FORMATTER (branch `claude/runtime-one-formatter`, head 38683b56af37daded4928fa218c752f46c139cb0)

Round 2, diff only (REVIEW.md §6, P-277). I read only `git diff fed093979771cef2fb24708320b36685b09431c5..38683b56af`, which is one commit and 13 files. Round 1: `one-formatter-review-r1.md` (Changes on fed0939797).
Risky PR (§5: a new `@AnyStaff` route). Both round-1 Importants are fixed, so none is left to resolve.

**Summary: 0 Important, 2 Nit, 0 Pre-existing**

## What I ran on 38683b56af
* `check_one_formatter.ts`: **15 passed, 0 failed**, under the web tsconfig and under the api tsconfig, where run-suites runs it. `npx tsc -p studio/web/tsconfig.json --noEmit`: exit 0.
* `check_one_formatter_browser.ts` on an isolated copy (`review_onefmt`, port 4593, started and stopped in one command): **9/9**.
* My walk (browser set to Asia/Tokyo, lead page): Arrived reads "1 Dec 2026, 22:30" 599 ms after load. With `/api/platform/clock` answering 500, Arrived reads **"2 Dec 2026, 12:30"**, the browser's zone, and no notice is shown (see Nit 2).
* G4 mutation check: changing `arrivedLabel(l.arrivedAt, zone)` to `arrivedLabel(l.arrivedAt)` in `lead-page.tsx` makes G4 fail. Changing it to `arrivedLabel(isoArrived)` lets G4 pass (see Nit 1). The file was restored afterwards.
* I did not rerun the four checks fixed for I1 (fo5sd, r154, pf26s, J-110). I read their diffs, and the builder reports 20/20, 43/43, 66/66 and 14/0 on this head.

## Round-1 findings
| # | Round 1 | Status at 38683b56af |
|---|---|---|
| I1 | Four checks read the old date text | **Fixed.** Each check now builds the expected text with the one formatter in the firm's zone: `check_fo5sd_declined_browser.ts:111` and `journeys/j_110.ts:161`. The other two use the new pattern: `check_fo6ds_r154_browser.ts:172` and `check_pf26s_export_browser.ts:210`. J-110 W6 now tests the firm's zone, not the browser's. |
| I2 | "Sept", not "Sep" | **Fixed.** `lib/format.ts` uses its own `MONTHS` table with numeric parts. F5 has a pass line and a fail line for September. |
| N1 | Guard missed a call with the zone dropped | Fixed in part: G4 added. The gap left is new Nit 1 below. |
| N2 | Blank or broken sentences while loading; blank for the session if the route fails | Fixed while loading ("…", `LOADING_TIME`). The answer for a failed route is new Nit 2 below. |
| N3 | Throws on an unreadable date | **Fixed.** `parts()` returns null for an invalid Date, and F4 covers it. |
| (also) | `sales/time.ts:1` imports `../../../lib/format.ts` | Sound. Both tsconfigs set `allowImportingTsExtensions`, and other web files import with `.ts` the same way (`platform/home/today-bookings.ts:6`). |

## Nit
**N1 (new, in G4). A call with one argument passes G4 if that argument's text starts with "iso"** (`tests/check_one_formatter.ts:56`, the `!m[2].startsWith("iso")` clause). Bug class: guard too loose. The exclusion is meant to skip the helpers' own parameter lists, but those are never matched anyway: `const day = (iso…` has no `day(` in it. In effect it only lets `arrivedLabel(iso…)` through. Fix: drop the `startsWith("iso")` and `startsWith("d:")` clauses, or match only calls that are not part of a definition, then rerun G4 against the files.

**N2 (new, in firm-zone.ts). If the clock route fails, times are written in the browser's zone with nothing to say so** (`web/src/lib/firm-zone.ts:15`, `q.isError ? browserZone() : null`). Bug class: silent fallback to wrong data. This is QA-613's own symptom, now on the failure path only: my walk showed "2 Dec 2026, 12:30" in place of the firm's 1 Dec 22:30. The PR's explainer still says a time is "never in the wrong zone". This is rare (one same-origin GET per session, after retries), and the code comment says it openly, so it is not blocking. Fix: on error, add the zone to the text (for example "2 Dec 2026, 12:30 (your computer's time)"), or keep "…" with a title that says why. Either way, correct the explainer's sentence.

## Verdict
Both round-1 Importants are fixed, the checks pass on this head, and the two Nits may stay. This is round 2 of 2: a further push needs a diff-only review, which counts as round 3 and needs the tech lead's line (§6).

Reviewer: Approve 38683b56af37daded4928fa218c752f46c139cb0
