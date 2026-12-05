# qa capability R1.87 — Works (1 Dec 2026, main fac7ed0f5)

**Run:** cloud qa (Opus 5.5 medium), after #4507 (j_87) merged; the founder desk's recovery lever 2 for Lead 12. US$0, live AI off; GitHub's runners only for the verdict.

## Verdict: Works (P-339)
* **Walk on main's newest commit, on GitHub's runners:** walks run [46621164363](https://github.com/expat-ready/xpatready/actions/runs/46621164363) (workflow_dispatch by Lead 12, main fac7ed0f5), job `walk j_87` (142551202988): **13/13 PASS, exit 0**, 8 video, 5 trace, 8 step screenshots.
* **Walk on #4507's merge** (main 657021352): walks run [46595115417](https://github.com/expat-ready/xpatready/actions/runs/46595115417), job `walk j_87` 13/13, exit 0; item-proof [46595115490](https://github.com/expat-ready/xpatready/actions/runs/46595115490) `prove (R1.87)` success.
* Read from the job logs (each step's PASS line); the walk-result artifact cannot be downloaded from this cloud copy (its storage host is not on the network allowlist).
* All parts on main: AUD-3 parts 1-3 (#3209, #3491, #3657), the breach-read line (#3660, P-834), AUD-3b part 1 (#3675). All three clauses confirmed (`qa/clauses.tsv`).

## What j_87 walks (13 steps)
W1 our staff's read of firm A's health: two lines, one correlation id, naming our staff member, at the database's time; none on firm B · W2 by screens: our console's Breaches page › the breach naming firm A writes an OUR_STAFF line on firm A's trail, none on firm B · W3 the line cannot be deleted or changed · W4 a read inside a support session carries the session id and the reason as entered (the why, ruled on #3675) · W5 firm A's Owner signs in on the card, opens Activity log from the menu (R1.88's first step) and sees W1's, W2's and W4's lines, W4's marked Support session, opened by keyboard, at 1440, 1024 and 400 px · W6 firm B's Owner, its list loaded, sees none · W7 no sideways scroll, axe clean at each width, no page error. Through the API where no screen exists: the health read (no console firm page) and the support session (no session screen, PF-6sb).

## Open findings naming R1.87
* QA-802 (UX, Minor): the reason shows only in the raw detail; a stale "once support sessions are recorded" sentence. No Blocker, Critical or Major.

## Suggestions
* The "Support session" marker is hidden at phone width (the Who column is `hidden sm:table-cell`) — *Later*, *Capability* (with QA-802's fix).
