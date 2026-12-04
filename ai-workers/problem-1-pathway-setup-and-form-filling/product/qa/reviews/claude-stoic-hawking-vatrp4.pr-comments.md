# #4841 (CS-D1 part 3): lines for the PR (branch claude/stoic-hawking-vatrp4)

Batch failures covered: 47263289797, regression job 144809515477 (16 capabilities on the checkpoint: only C6.4 red twice, C6.4-screen crashed at 6/7 waiting 15 s for Received; C6.17, C6.11, C7.6, C7.7, C8.3, C10.2 and the rest green) and ci job 144824038631 (red only because regression was), cause #4841 (batch of one, tested alone on main: the checklist upload now needs a staff session and gate B started copies without the run line's PLATFORM_IDENTITY=local, so C6.4-screen could not sign in), fix 35cae1916c1142b1bbc6615b4c25f5d3140572b5 (gate-b.mjs passes a run line's start settings; C6.4-screen signs the officer in; check-gate-b's 3 new checks failed first, 236/236 now; gate B on the checkpoint: C6.4-screen 17/17, C6.4 30/30).

Reviewer: Approve ef3af9aadc7745f15e17d78b7d0fc76ddd5bc68d

(Diff review of 0932330..35cae19: 0 Important, 1 Nit, the start-setting filter is a denylist, not an allowlist. ef3af9a adds only the hand-over line in pr-body-part3.md; the commit after it adds only this file.)
