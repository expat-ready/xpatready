# PR #7462 (FILM-SCENE7-HANDOFF, R1.80, QA-1361): lines and steps for the Lead (P-911)

1. Reviewer agent, round 1 on 68f517be: Changes, 2 Important (unawaited checks; scenes 8-10 passed on scene 6's frame), 1 Nit. All three were fixed in ef5b3222, together with CI `types` (TS2801, the same bug). Round 2 on ef5b3222 reviewed the diff only: Approve, 0 Important, 1 Nit (not taken; the reason is in the PR body). The commit after ef5b3222 changes records only (this file, the review's round-2 section and the PR body): `git diff --stat ef5b3222..HEAD`.
2. The lane cannot post these gate lines or add the label (P-911). The Lead posts both lines below and, after reading the diff, adds `review: approved` (tests and the demo script only; no app code).
3. Questions for the Lead: (a) the film shows the client's spouse on their own link, because the principal's family link has no Send on the case page. If the film must show the principal, that needs a screens row. (b) Nothing asserts scene 10's "Not ready · 77%" (it never did). Should it?

Reviewer: Changes 68f517be347fdef907d63f6ac52a345cd398be33

Reviewer: Approve ef5b32224a9bf215f55fe675c27f70c3f8d44456
