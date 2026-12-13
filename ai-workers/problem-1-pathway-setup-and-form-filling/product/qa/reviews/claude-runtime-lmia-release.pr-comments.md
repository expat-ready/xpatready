<!-- CS-98r-2 (branch claude/runtime-lmia-release, PR #6665): lines for the qa PR opener, Lead 14 or the Founder desk to post, each as its own PR comment, in this order. A lane's gh api PATCH and gate lines are refused by hook P-911, so they are staged here. -->

0. Two wording fixes to PR #6665's body, from the reviewer's last look (no code change):
   * Change the heading "## Checks and results (on bf625bae46)" to "## Checks and results (on bf625bae46; 3256e6ae5f re-ran `check_cs98r_lmia_rules.ts` 102/102 and typecheck with no new errors; later commits are records only)".
   * In the library bullet, change "The quote must hold words, with no hidden or direction characters;" to "The title, page name and quote must be plain text, with no hidden or direction characters (a soft hyphen allowed), and the quote must hold words;".

1. Review rounds (full history in the PR body's "## Reviews"):
   * Rounds 1 and 2: Changes. Round 2 was stopped after 2 tries with a question to you. Lead 14 answered option A on #5845 (comment 7652713160) and asked for the breaker's re-check.
   * Round 3 on 37f9c22faf: Reviewer Approve, Breaker Pass. The breaker applied every migration on a scratch database, ran rollback.sql with `-1` and re-applied it; its isolated run was 101/101.
   * Rounds 4 and 5, diff-only: Approve on 3256e6ae5f and on 3abb001c79 (the body only), with no findings left.
   * The review-rounds check may count more than two rounds. Round 3 is the re-check Lead 14 asked for in that comment; if the check needs it, please post `Lead allows round 3:` first.
   * Every commit after 3abb001c79 is records only (`product/qa/reviews/claude-runtime-lmia-release.*`). Check that `git diff 3abb001c7946bf9f8a644b1e2b1a51a19008fbfe..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. The migration 20261213050000_forms__cs98r2_online_account is read first: migration-additive.py says "no" because of its ADD CONSTRAINT CHECK, as in the 20261104100000_p319_form_role precedent. Lead 14 said the Lead's read follows on the head.

3. Then: ready, label `review: approved`.

Results on 3256e6ae5f and the commits before it:
- On fresh isolated copies, each exit 0: check_cs98r_lmia_rules.ts 102/102, check_forms_channels 107/107, check_forms_w102_fix 23/23, check_forms_x5_library 78/78, check_c10_1_configured 48/48, check_g1_sources_api 55/55, check_s7_load 23/23.
- typecheck: no new errors (15 known).
- pr-migration-stamp.sh: PASS.
- pr-body-check: PASS.

4. Re-stamp (13 Dec): pr-rules failed on dbb965e772 with "FAIL  migration slots: 1 new migration(s) against main's newest 20261213010000 (20261212170000_forms__cs98r2_online_account)". The folder is renamed to 20261213050000_forms__cs98r2_online_account; the only change is the path written in its rollback.sql. migration.sql is byte-identical (a git rename at 100%). check_cs98r_lmia_rules.ts passed 102/102 on a fresh isolated copy after the rename. The reviewer's diff-only verdict on the new head is posted as a PR comment by the lane. Post the Approve line on the new head only if that verdict says Approve.

5. On dd0c91f69a, CI `fast` failed on the UTC-day check (LR-138), at the read-date refine in contracts/form-library.ts (`new Date(...).toISOString().slice(0, 10)`). A source's read date belongs to no firm and only has to be today somewhere (the UTC+14 bound), so the line now carries the check's own marker `// utc-day: <why>`. Nothing else changed. `utc-day-check.py origin/main` gives ok. The reviewer's diff-only verdict on the new head is posted as a PR comment by the lane.

6. On dd0c91f69a, CI `gates` failed on eslint ("FAIL  eslint: 19 finding(s) beyond the baseline"). The baseline holds 9 `any` for tests/check_cs98r_lmia_rules.ts, and the CS-98r-2 block added more, plus an unused `unmapped`. Fix:
   - typed the sample and fee-table reads (`Src` and row types);
   - the engine fixtures go through `as unknown as Parameters<typeof …>[0]`;
   - removed `unmapped`.
   Test file only. Results: `npx eslint --pass-on-unpruned-suppressions` on every changed .ts gives exit 0; check_cs98r_lmia_rules.ts 102/102 on a fresh isolated copy; typecheck shows no new errors. The reviewer's diff-only verdict on the new head is posted as a PR comment by the lane.

7. Merge queue (13 Dec, 10:20 UTC): Mergify dequeued the PR. Queue PR #6807 (this head on top of main) failed `shard (15)` at check_c116_channels_browser.ts: "FAIL  a11y: focus is back on the row's Change channel after saving" (C11.6, IMM 5257 Paper save). It failed again on the rerun, so twice in a row on CI. The local runs below make a timing flake likely; that is not proven. Fresh isolated copies, same test:
   - origin/main 7fa915cc9e: 55/55.
   - this head 843c4debe5: 54/55 once (the same FAIL), then 55/55 three times. A debug run showed focus on "Change channel: IMM 5257 for Sample Client A" as expected.
   - this head merged with origin/main 7fa915cc9e (what the queue tests): 55/55 twice.
   - This PR changes no web/ file and nothing on the case channel screen. The step waits 5 s for focus after a save (`focusOn`), and the one failure came under load.
   No code fix: this record is the only change (records only, no code). For the Lead: post the reviewer's diff-only verdict on the new head (the lane posts it as a PR comment), then queue #6665 again (tick Mergify's requeue box or `@mergifyio queue`). If check_c116 fails again in the queue, the lane will look into it as a real failure.

8. Re-stamp (13 Dec, 12:15 UTC): `pr-rules` failed on the new head with "FAIL  migration slots: 1 new migration(s) against main's newest 20261213140000 (20261213050100_forms__cs98r2_online_account)". The folder is now 20261213140100_forms__cs98r2_online_account (no repository file names that stamp). Only the rollback.sql path and the stamp in the PR body changed; migration.sql is byte-identical (a 100% git rename). The full run (49103990266, comment-run by the Founder desk) passed shard (15) on the head before this re-stamp. The reviewer's diff-only verdict on the new head is posted as a PR comment by the lane.

9. Gate lines for the Lead (13 Dec, 12:2x UTC). Under P-911 a lane does not post gate or queue lines.
   - `Batch failures covered: 49103990266: shard (15) check_c116_channels_browser.ts`. The full run passed all 24 shards and both regression jobs on ce78bf12df merged with main.
   - Then queue again on the PR's current head, once the reviewer's diff-only Approve on that head is posted on the PR.

10. `pr-suites` parts (18) (run 49108753765) failed in check_pf21b_human_review.ts: "FAIL  HUMAN-REVIEW-1: the migration's stamp is its own and the newest". That check (main's, from 20261213140000_platform-register__human_review) asked `all.at(-1) === NEW`, so any later migration broke it: this PR's 20261213140100, and equally the stamps 150000, 150100 and 150200 the Lead has assigned. pr-rules requires a stamp newer than main's newest, so no re-stamp can pass both.
   - Fix: main merged into the branch (semantic conflict, P-270), and that one line now reads `all.includes(NEW)` plus the unique-stamp test, as in every other migration check (check_as1g, check_aud1a, check_cs98r …).
   - Results on fresh isolated copies: check_pf21b_human_review 22/22, check_cs98r_lmia_rules 102/102. ESLint exit 0.
   - The reviewer's diff-only verdict on the new head is posted as a PR comment by the lane.
