# PR #5621 (PF-19ms part 1) — diff-only review of the merge of main

Reviewed: merge commit 9b23e84c9f6d4ad6eba06fcedf7e32099f407efe (parents e8de0c7ace00 = the approved PR head, b90a12934e = origin/main). Fresh reviewer, diff only (P-277, REVIEW.md §6); nothing outside the merge is judged.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What was checked

1. **Scope.** `git diff origin/main 9b23e84 --stat` lists only the PR's 31 files (1744+, 388-). The merge brings nothing else into the PR.
2. **The PR's own files at the merge.** `git diff e8de0c7 9b23e84 -- <the PR's 31 files>` changes one file: `web/src/modules/platform/frame.tsx` (10+, 7-). All of those lines come from main's PF-4br part 2: `signOutStaff` replaces the inline sign-out, `useRestoringSession` adds the "Checking who is signed in…" state for a new tab, and `SignInCard` gets the `again` prop ("Please sign in again"). They are in `SignInCard` and `PlatformFrame`, not in the PR's hunk.
3. **The PR's frame.tsx change survives.** At 9b23e84, frame.tsx:85-92 still holds the PF-19ms comment (Lead 46 on #5621) and the three small-screen rows (`overflow-x-auto`, `shrink-0` labels, `shrink-0 whitespace-nowrap` items). `AccountMenu` is the same code. Main's new sign-in code only changes what shows when there is no token, so it does not touch the menu.
4. **Shared code main changed that the PR calls.**
   - `web/src/modules/platform/session.ts` (main, PF-4br): `staffApi` only gains an optional `credentials` field, and `StaffApiError`, `useMe` and `useStaffToken` keep their exports. The PR's mailboxes-page, unmatched-page and thread-panel use only these, so they still fit.
   - lead-page and prospect-page import `staffApi`/`StaffApiError` from `sales/session`. Main did not change it.
   - Main did not change `account-sections.ts`, `platform/routes.tsx`, `home/release-one-menu`, the mailbox api modules, `ports/mail-match*` or any Prisma model the PR reads. Main's schema and migration changes (PF-11c firm deletion, CS-W4 case walls 2) do not touch the mailbox tables, and the PR adds no schema.
   - `tests/pf28-allow-list.json` and `check_pf28_inputs.ts` (main, J10-PROBES): three system-route exceptions were added and the ceiling went from 37 to 40. The PR adds no allow-list entries, so nothing collides.
5. **Type check at 9b23e84.** I ran it in a separate worktree at 9b23e84, so the shared checkout switching branches during the review did not affect it. Setup was clean (`npm ci`, `prisma generate`, the prototype packages as `cloud-setup.sh` installs them), then `node product/tools/typecheck.mjs` with NODE_OPTIONS=--max-old-space-size=12288. Result: `tsc api: 2137 source files, 15 errors` (all in typecheck-known.txt) and `tsc web: 474 source files, 0 errors`, so **PASS, no new type errors**.

## Not run

I did not run the browser checks (`check_pf19ms_browser.ts`) or a journey test: the app was not started, :4400 was not used, and there was no live AI. A clean merge whose only overlap is a separate hunk in frame.tsx gives no new screen behaviour to journey-test. The reviewer journey score from the approved round stays as it was. CI on the merge commit is the check of record for the browser suites.

## Findings

None.

Verdict: Approve 9b23e84c9f6d4ad6eba06fcedf7e32099f407efe
