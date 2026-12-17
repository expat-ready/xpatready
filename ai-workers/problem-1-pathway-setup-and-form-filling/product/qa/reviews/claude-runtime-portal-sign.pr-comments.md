# PR #6838 (CP1-PORTAL-SIGN): lines for the Lead or the Founder desk (P-911)

Reviewer: Changes cd1bb884ed4fbad1516dec522de613757e81a80c

Round 1, the worse of the reviewer's and the breaker's verdicts: 4 Important, each answered in the PR body ("Review round 1").

Reviewer: Block 739553f5cb1f69df5629677506cde009cda73b9b

Round 2, diff only: the reviewer's Block (one new Important, finding 7: test S8 proved nothing); the breaker's verdict on the same head is Approve. Finding 7 is fixed in the next commit, a test-only change, proven by a mutation run (PR body, "Review round 2").

Question for the tech lead: two rounds are used (REVIEW.md §6). The head after 739553f5cb carries only the S8 test fix and records. It needs either `Lead allows round 3:` or a fresh reviewer's whole-head review before any Approve line; this lane posts none.

Fresh reviewer: Changes dc2c47f10aa8e3b6589d86f8985b5b651030abd8

Fresh reviewer round 1 (whole head, REVIEW.md §6): the fresh reviewer's Changes (Important: no test proved a portal link never binds a sign-then-pay invoice) and the breaker's Changes (Important: the firm export held the portal link's sha256; Nit: Back after the return showed a dead signing frame). All three fixed in the next commit with fail-first tests (PR body, "Fresh reviewer, round 1").
