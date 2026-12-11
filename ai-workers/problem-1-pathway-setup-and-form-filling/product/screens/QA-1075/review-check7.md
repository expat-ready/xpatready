# QA-1075 check 7: fresh reviewer, round 1

Commit `e629c135421082eb0c5c05a794e2539c3c1e9c40` (branch `claude/qa1075-check7-1796968650`, on origin/main `7d51b583b2`).
Diff: `tools/deploy-smoke.sh` and `tests/check_pf8cs_smoke_signin.ts` (under `prototype/studio/`). No `.github/` change.
I did not build this change. No journey score: nothing on screen changes.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked

1. **Does it send what the app sends?** Yes.
   * After a click: `web/src/lib/api.ts:50-51` sends `x-actor` always, plus `x-staff-session` on `/runtime/*` when
     `staffToken()` is set. Check 7 sends `x-actor: user-A` with `-H @$TMP/staff.h` (`deploy-smoke.sh:221,225`). It
     never sends Authorization, which belongs to the client link.
   * The route is `useCaseView(id, "agent")` (`web/src/runtime/questionnaire.tsx:58-60`, used at `cases.tsx:400`,
     `review.tsx:46`, `eligibility.tsx:136`), so it is `/runtime/cases/<id>/questionnaire?mode=agent`. The list is
     `runtime/cases.tsx:152`.
   * `user-A` is the default for a browser with no stored person (`api.ts:18`). When the session is valid, IJ-1 (the
     identity join, `case-firm-door.ts` header and `passDoor` at :110) makes the session the person, so `x-actor` does
     not matter. Without a session, `staffSessionRequired` (:175-179) refuses before it reads `x-actor`, so the actor
     makes no difference there either.
   * The first `"id"` in the list's JSON is the first row's case id (`api/src/runtime.ts:1145`, where `id` is the first
     key). The regex `[A-Za-z0-9_-]{1,80}` lets nothing into the path that could inject.
   * The builder's read of the cause holds. The token is kept in page memory only (`session.ts`). `restore()` is
     asynchronous (`session.ts:153-158`). The refresh cookie's Path is `/api/platform/session` (`refresh.ts:5`).
     `/cases/*` sits outside the frame (`App.tsx`). The query key has no token and does not retry on a refusal
     (`noRetryOnRefusal`).
2. **Can it change the exit code or cause a rollback?** No.
   * Check 7 only calls `pass`, `warn` and `skip`. `warn` (`deploy-smoke.sh:57`) does not touch `fails`. The script runs
     with `set -uo pipefail` and without `-e`, so a failing grep or sed inside `$(...)` cannot stop it.
   * `get` ends in `|| true` and prints `000` when nothing answers. A body that is not JSON, or no body at all, leaves
     `id`/`fcode` empty: you get the list fallback and no code.
   * `deploy.yml:237,349` act only on the exit code.
   * Production goes through check 6's SKIP to check 7's SKIP. `SMOKE_INSECURE` reaches check 7 through `get`'s
     `INSECURE`.
   * Worst case it adds 3 × 20 s.
3. **Leaks:** none.
   * The case id appears only in `path`. `what` prints `<case>`, and `id` is cleared (:229).
   * `fcode` is cut down to `A-Z_`, at most 60 characters (:217). `why0`/`curl.err` are not printed in check 7. `$list`
     comes from curl `-w`, so it is only digits.
   * `staff.h` is removed right after check 7 (:206). Nothing returns early between :201 and :206, and the EXIT trap
     removes `$TMP` anyway.
   * The test adds `CASE_ID` to its leak list.
4. **Order and SKIP:** check 7 runs after `/me` and before sign-out (:205-207). The test proves this: the click read's
   token was live and there was 1 sign-out. When check 6 does not sign in (wrong key, production), the result is a
   named SKIP (:238), never a silent gap.
5. **bash 3.2:** it uses only `local`, `${x:+…}`, `grep -oE`, `sed -E`, `tr -cd` and `head -c`. All of these work on the
   Mac's bash 3.2 and BSD tools.
6. **Tests:**
   * `npx tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts` gives **34/34 passed**.
   * With main's script swapped in, it exits 1: the WARN and "sends what the app sends" cases FAIL, then the run crashes
     at :218 (see Nit 1). I restored the script with `git checkout`, and the worktree is clean.
   * The assertions would catch each of these:
     * both reads sending the session: `reads[2].session === undefined`
     * a FAIL: the `FAIL  case-read` line check, plus the failure count equal to the PASS run's (:212)
     * printing the case id: `leaks` includes `CASE_ID`
     * no SKIP: the exact SKIP line
     * reading after sign-out: `reads[1].live` and `signOuts === 1`
7. **Words:** plain, and no personal names.

## Findings

1. **Nit (test robustness): the test crashes instead of reporting, `tests/check_pf8cs_smoke_signin.ts:218`.** Against a
   script with no check 7, `reads[1].live` throws a TypeError. The run still exits 1, but it never prints the summary
   and skips `rmSync(work)`, so the temporary folder is left behind. Fix: `reads[1]?.live === true`.
2. **Nit (misleading message): the fallback wording, `tools/deploy-smoke.sh:227`.** When the list itself is refused or
   nothing answers (403, 000), the line says "no case to open: the list answered 403". That reads as "there are no
   cases" when the real meaning is "the list could not be read". Fix: say "the list answered $list, so no case was
   opened" (or similar).

## Questions (left out, P-582)
* The change detects the problem; it does not fix it. Check 7 only measures it. The app's own fix is still open, and
  the Lead keeps or adds that row: the case pages wait for the session restore, or the case queries re-run once
  `staffToken()` arrives.

Fresh reviewer: Approve e629c135421082eb0c5c05a794e2539c3c1e9c40

## Round 2 (diff only: `git diff e629c135..6a8a5455`)

**0 Important, 0 Nit, 0 Pre-existing**

* **Nit 1: fixed.** `tests/check_pf8cs_smoke_signin.ts:218` now reads `reads[1]?.live === true`. With main's script
  swapped in, the run no longer crashes: 6 QA-1075 cases FAIL and the summary prints `28/34 passed`, exit 1. I restored
  the script with `git checkout`.
* **Nit 2: fixed.** `tools/deploy-smoke.sh:227` now says "the case list (GET /api/runtime/cases answered $list, so no
  case was opened)", and the test at :223 expects that exact text. The line still prints only the status code: no id,
  no token.
* Nothing new in the diff. The rest of the commit is this review file, recorded word for word.
* Suite on 6a8a5455: `npx tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts` gives **34/34 passed**.

Fresh reviewer: Approve 6a8a5455de0b6d80548b2ca2e760f46e6139b833
