# QA-1060 review rounds (lines for the Lead to post on #6213)

- Round 1 (screen-reviewer, 28224283a1831f52d424fc1b00599561b830b762): Changes. I1 the server's relying-party wiring untested; N1 the suffix default. Fixed in a208de5d564ab360fc063d59f43ee804f5fe1bcf. Posted on the PR.
- Round 2 (diff only, 28224283a1..a208de5d56, then records-only e3fed3dc97): Approve e3fed3dc9739243c995f5555d20654bdd0e3674f. Posted on the PR. Lead read the diff: e3fed3dc97 (Lead 92).
- CI on e3fed3dc97: two parts red, both this PR's (page browser suite's stub port lacked decoyOptions; pf24w: the wiring read PLATFORM_ADDRESS_SUFFIX outside the loader). Fixed in fea64d1d8cb9a5c0424147b8f6797c05d86a2a80.
- Fresh reviewer (REVIEW.md §6, whole head fea64d1d8c): Approve, 0 Important, 1 Nit (N1: `passkey.ts` local stand-in's options written twice; left as is). Breaker (permissions path) on fea64d1d8c: Approve, 0 Blocker or Major; minor m1-m3 and pre-existing p1-p3 in product/screens/QA-1060/break-report.md. 0a4c3d6ab1 adds only those records; the fresh reviewer confirmed it records-only. The commit adding this file is records-only too (this file alone).

Fresh reviewer: Approve 0a4c3d6ab1210aa4b470a7e4a8929a0746dae002
