# Merge review: PR #6769 (claude/runtime-rq07-p2), merge commit 70ba87a094

Diff-only reviewer confirm (P-270) of `git merge origin/main` (parent 2 1624c66b80) into the approved head 2fde02ade7. The PR's code was approved earlier at 5cdf72f542 and 2fde02ade7. This review covers only what the merge resolution changed.

0 Important, 0 Nit, 0 Pre-existing

## What I checked

1. **`git show --cc 70ba87a094`:** only two files show a combined diff, `studio/api/src/runtime.ts` and `studio/web/src/runtime/cases.tsx`. No other file needed resolving.
2. **cases.tsx conflict (the one hand resolution):**
   - Main's PL-22-K5 case home is intact: the `data-case-home-area` wrapper, the `data-case-home` block, the h1 (title, status pill, at-risk pill), and `CaseDetails` keyed by case holding the case number, reference, `ReleasePill` and the client line.
   - Main's import change is kept: `CaseDetails, CaseOverview, NotesLine, PeopleCards`, and `peopleLine` dropped from the rules import.
   - The RQ-07 part 2 lines (the comment, `<CaseLinksLine caseId={c.id} />` and `<NewCaseFromThisCase caseId={c.id} clientId={c.client_record?.id ?? null} />`) sit right after `<CaseEndLine caseId={c.id} />`. They come before `CaseDetails`, which matches where they were before the merge (right under the end line).
   - The `CaseLinksLine, NewCaseFromThisCase` import from `./case-links` is kept.
   - `git diff 70ba87a094^2 70ba87a094 -- cases.tsx` is exactly +4 lines (the import plus those three lines) and nothing else. So none of main's lines were dropped, and the JSX nesting is main's own, unchanged.
   - No conflict markers in any file the PR touches.
3. **runtime.ts (auto-merged):**
   - The RQ-07 part 2 wiring is present: `import { CaseLinks } from "./case-links.ts"`, and `mayLinkFrom` / `linkOpening` / `openingLinkOf` passed into the `openCaseForClient` door (lines 31 and 313-315).
   - Main's IJ-3 change is intact: `offLocal` replaces QA-621's `inProduction`, no leftover `inProduction` reference, and the simulated-person refusal still uses `offLocal()` (line 326).
   - Branch over main for this file is +6/-1, the same as the branch over the merge base (c3c1ea62df).
4. **`git diff 70ba87a094^2 70ba87a094 --stat`:** 20 files, +1035/-13, all of them this PR's own files (RQ-07-P2 records, `case-links`, `open-for-client`, contracts, the two checks, `clients.tsx`, `cases.tsx`, `runtime.ts`). That is identical to the branch's diff over the merge base, so the merge added nothing and lost nothing on the PR's side.

## Evidence

- **Builder's run on 70ba87a094 (accepted):**
  - typecheck PASS (15 known, 0 new)
  - graph --check exit 0
  - eslint on `cases.tsx`: 6 errors, identical to origin/main's (pre-existing, not from this merge)
  - `check_case_rq07b_links_page` 18/18
  - `_browser` 24/24
  - `check_case_rq07_case_links` 26/26
  - `check_case_rq03_second_case` 38/38
- **My re-run of `check_case_rq07b_links_page.ts`** against the copy on :4741 (DB `xr_studio_rt_rq07b`): the setup step passed, then it stopped at local sign-in (403 `local-sign-in-off`: from my shell, the copy does not answer as `PLATFORM_IDENTITY=local`). I did not restart or stop the copy, as instructed. This is an environment limit of my re-run, not a finding against the merge. The resolution is a pure textual union with no new logic, so the builder's runs stand.

## Findings

None.

Reviewer: Approve 70ba87a094af6e2d398e0f031018bbb98dec7e76
