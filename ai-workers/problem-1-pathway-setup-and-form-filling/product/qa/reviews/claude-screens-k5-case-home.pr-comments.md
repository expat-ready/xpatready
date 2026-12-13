# PR #6660 (PL-22-K5, case home): lines for the Lead to post (P-911)

Reviewer: Changes 7fa10e08a87a74c4373832b00fdbe623ccec171c

Reviewer: Approve 5c831837e2670cb72c07ea2bd79c13a0dfe91735

Fresh reviewer: Changes 60be249e9464e2419c54f312fa7e74e5cbadab61

Fresh reviewer: Approve 08faba91c8b8c81979c8a63601c8f201f7e45e09

Fresh reviewer: Approve 9938854a912241071702fa5ef89b312a4ec7831f

Fresh reviewer: Approve 646065fd3e5dcebdd459b457a7481f7989633ea5

Fresh reviewer: Approve 9db57982bcbc218b884c2c701f30c7252d510ca1

## For the Lead
* Head after 9938854a91: one records-only commit (this file and the fresh reviewer's one-line note in `screens/PL-22-K5/review.md`); no app, test or body change. If the gate needs an Approve on that exact head, a diff-only look or claude[bot]'s review (PIPE-GATE-BOT) covers it.
* Then: `gh pr ready 6660` and the label `review: approved`.
* The 4 questions are answered (Lead 16, comment 7654734812) and written into the PR body.
* Open for the Lead's eye: R1c's speed-budget line (case page first view) misses at ~1050 ms inside a full R1c run on this 4-core machine; same-data comparison shows the branch no slower than origin/main (median 701 vs 733 ms). If CI's R1c run fails on it, that is the suite's measure, not this diff (details in the PR body).
* CI parts (7) on e58ea5882c was this PR's: three suites waited for the client line, now in Details. Fixed in the next commit (tests only), needs a diff-only review; parts (6) and (8) are main's (#6682), re-run after it merges.
* After 646065fd3e (Approved, diff-only): one records-only commit (this file and the reviewer's one-line note in review.md). Then the label `review: approved` again (P-318), and the re-run of parts (6) and (8) once #6682 merges.
* Merge queue left on shard (6): the demo smoke walk found the case page by the reference in the h1 (moved to Details by K5). Fixed in the next commit (`tools/demo-smoke.mjs`, one line; M4 13/13 on a fresh copy); needs a diff-only review, the label again and a re-queue.
* After 9db57982bc (Approved, diff-only): one records-only commit (this file and the reviewer's note). Then the label `review: approved` again and a re-queue (the Mergify box on its queue comment).
* Merge queue left on C6.5-24 (Lead 3, label removed): a count with no wait, racing the Agent view's draw under CI load (red then green on batch #6733's retry, same code). Fixed in the next commit (`acceptance/C6.5-screen.test.ts`, a wait before the count; 33/33 on the checkpoint, merged with main). It needs a diff-only review, then the label again and a re-queue.
Fresh reviewer: Approve 5342bb3dc2fe3ff7443189e30d34bd0e34870566
* After 5342bb3dc2 (Approved, diff-only: the C6.5-24 wait): one records-only commit (this file and the reviewer's note). Then the label `review: approved` again and a re-queue.
