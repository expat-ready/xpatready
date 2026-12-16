# PR comments staged by the lane (L-4bp4, PF-4bp part 4 PR 1) for the Lead to post

## Comment 1 — review rounds (lane to Lead 55)
Round 1 on a512fa6e641890909ffe35a5852aadecfb26868c: fresh reviewer (Opus, own context) Approve (0 Important, 3 Nit); breaker Block (M1: an add racing a two-step reset kept its passkey). Round 2 on 5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741 (diff only): M1 fixed (the add finishes under the person's row lock and only while the session is live; `addedAt <= reset`), m1 and nits 1-3 fixed; reviewer Approve (0 Important), breaker Approve (no Blocker or Major). Reports: product/screens/PF-4bp/review-part4.md, break-part4.md. Commits after 5b1d981a2 are records only (review files, this file, the PR body). Lead read paths touched (identity, permissions): passkey-door.ts, refresh.ts, routes.ts, sign-in.ts, cognito-passkey.ts, passkey.ts.

The gate line, for the Lead to post alone on its line:

Reviewer: Approve 5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741
