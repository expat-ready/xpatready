# Review: claude/amazing-mccarthy-9boqhz @ 07c0cd840a (round 1, check fix P-214)

0 Important, 0 Nit, 0 Pre-existing

Scope: one file, `prototype/studio/tests/qa/qa_r118_part2_walk.ts` (+4/-2), base origin/main df0d513ef5. This is not a risky PR (REVIEW.md §5): no money, permissions, schema, CI or merge rules.

## What I checked
1. **Goal is met (root cause).** On main, the only place this file named `/opt/pw-browsers` was the usage comment at line 6 (`[PW_CHROMIUM=/opt/pw-browsers/chromium]`). S4 in `tests/check_launch_options.ts:115` is a plain substring sweep, so that comment was why S4 was red. The commit takes the path out of the comment and also moves the launch at line 46 onto the shared rule (LR-183, the single Chromium launch rule). That fixes the cause: the script no longer has a rule of its own. It is not just hiding the path.
   `cd prototype && npx tsx studio/tests/check_launch_options.ts`: **30 passed, 0 failed**. S4 passes and S1 (every launch names the shared options) still passes.
2. **Import path resolves.** Line 10, `../../acceptance/lib/launch-options.cjs` from `studio/tests/qa/`, points to `studio/acceptance/lib/launch-options.cjs`, which exists. The default-import form is the same as `tests/check_a24_2_case_list_browser.ts:17` and is typed by `acceptance/lib/launch-options.d.cts` (`export =`). Ten `tests/qa/*.cjs` scripts `require` the same relative path. `npx eslint tests/qa/qa_r118_part2_walk.ts` is clean.
3. **Behaviour.** In `chromiumOptions` (`launch-options.cjs:43`), `if (extra.channel || extra.executablePath) return { ...extra }` keeps a caller's `PW_CHROMIUM` executablePath exactly as given (test C6). With `{}`, the shared order applies: Mac chrome, then Playwright's own Chromium, then the image link, then chrome. In CI (Playwright's Chromium installed) that adds nothing, so the result is the same as the old `{}` launch. In a cloud session it now finds the image Chromium without the env var. Headless stays at Playwright's default (true), the same as before.
4. **Builder evidence.** The walk gave 10 passed and 8 failed, all 8 tagged "part 3", identical to main's copy. The file header documents those as expected until PF-118 part 3 merges. I accepted this without re-running.

## Questions (left-out work, P-582)
None. The change is complete for its stated goal.

Verdict: Approve 07c0cd840a288f4735060a6870328c34cb812be4
