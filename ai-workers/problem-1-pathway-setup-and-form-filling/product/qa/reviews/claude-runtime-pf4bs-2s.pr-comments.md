Round 1 (a fresh reviewer on 75aa9c53d981f40c15da57fae21660e92b2e39ab, REVIEW.md): Approve, 0 Important, 2 Nit, 2 Pre-existing; journey score 8.5/10 (not walked in a browser: the changed read runs only against a Cognito pool). Nits folded in the next commit (a comment and the PR body), so the Approve line is owed again on the new head (diff only).
* Pre-existing: reset two-step may not reset a verified app on a live pool (`provider.ts:288-296`); the Licence page keeps its own two-step words (`account/licence-page.tsx:14-15`). Rows for the Lead.

Reviewer: Approve 3d50bf42f7390ab7634b4e0abba59ac9ff865ffa

Round 2 (diff only, 75aa9c53..3d50bf42): 0 Important, 0 Nit. Both round-1 nits handled; check 7/7, exit 0. The reviewer's round-2 text, kept here so the staged commit moves nothing else (screens/PF-4bs/review-2s.md keeps round 1):


# Review round 2: PF-4bs-2s, diff only (REVIEW.md §6)

Head reviewed: `3d50bf42f7390ab7634b4e0abba59ac9ff865ffa`. Read only `git diff 75aa9c53d981f40c15da57fae21660e92b2e39ab..3d50bf42f7390ab7634b4e0abba59ac9ff865ffa`:
one commit, 5 files. The only code change is one comment line in `provider.ts`. The rest are records: the PR body, a PR-comments draft, this
review file and the round-1 journey report. The PR is risky (sign-in read, §5).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Round 1 had no Important. Both round-1 Nits are handled:
* **Nit 1 (stale comment): fixed.** `api/src/platform/identity/session/provider.ts:166` now says "`SOFTWARE_TOKEN_MFA` is on or `SOFTWARE_TOKEN`
  is among the configured factors". This matches the code at `provider.ts:285` (`UserMFASettingList` includes `SOFTWARE_TOKEN_MFA`, or
  `ConfiguredUserAuthFactors` includes `SOFTWARE_TOKEN`).
* **Nit 2 (test asserts the fake's guess): handled as recommended.** The Done-when line in `qa/reviews/claude-runtime-pf4bs-2s.pr-body.md:19` no
  longer counts the after-a-reset line. It says that line proves only the fake's model, until the staging walk (Question 1) confirms it. The
  test line is kept, and its name still says "unverified on a live pool".
* **Pre-existing 3 and 4** are written down in the PR body and the comment draft as rows for the Lead. They are not fixed in this PR, which is correct.
* **New findings inside the diff:** none. The added PR-body section reports round 1 correctly: the counts, the files and the numbers (7/7, 58/58, 76/76, mutation 6/1).

**Test (run here, no server, no port):** `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bs_2s_account_two_step.ts` gave 7 passed, 0 failed, exit 0.
The "TooManyRequestsException" log line is the planned "pool not answering" case.

**Journey score:** unchanged at **8.5 / 10** (`journey-test-reviewer-2026-12-10.md`). The diff changes no behaviour, only one comment, so there is nothing new to walk.

**Verdict: Approve** (no open Important; risky path, none to resolve).

Reviewer: Approve 3d50bf42f7390ab7634b4e0abba59ac9ff865ffa
