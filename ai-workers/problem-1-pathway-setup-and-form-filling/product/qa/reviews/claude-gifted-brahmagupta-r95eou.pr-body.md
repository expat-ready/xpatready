## What and why
SHAPE-5 (shaping, no app code, US$0, no AWS call): `product/design/ready-ahead-briefs-2026-12-06.md` holds five lane briefs, each one **DRAFT for Lead 36**, written ahead of its trigger:
* (a) R1.52: PF-19mi, then PF-19ms. Starts when #5300 (PF-19mc) merges. Gmail is the build path (Lead 35's ruling, as relayed in the shaping ask).
* (b) R1.62: PF-4ps parts b1, b2 and b3. Starts when (c) is open; Lead 36 gave the go on #5333.
* (c) R1.120: PF-120 part 3, the console Templates page. Starts when #5281 merges.
* (d) R1.98: CS-98r and CS-98a, from 7 Dec. They point at EV-98's `evidence/r198-lmia-values-2026-12-06.md`.
* (e) R1.1: the production deploy, written for the founder, with console page names, costs, checks and what is still unknown.

Each brief quotes decision IDs and the founder's words (P-916, P-876, P-896, P-842, P-621, P-875, A556, A565, and the Lead comments on #5300 and #5333).

## Checks
`focus-check.py`: (e) passes on main's list. (a) to (d) are refused, because R1.52, R1.62 and R1.98 are not on `product/focus-list.md`, and PF-120 is not listed under R1.120. With the four proposed list lines added (file §"Lines proposed"), all five pass (exit 0). The table is in the file.

## Question for the tech lead 1: focus list
Add the four proposed lines to `product/focus-list.md` (R1.52 PF-19mi, PF-19ms; R1.62 PF-4ps; R1.98 CS-98r, CS-98a; PF-120 added to R1.120's rows)? Recommend yes: each item has a live trigger today. I did not edit your file, and I did not reword the briefs to get past the lock.

## Question for the tech lead 2: R1.120 "Send me a test" has no server route on main
Recommend a small runtime part 3a (the test-send route) before the screens PR 3b (brief (c), question 1).

## Question for the tech lead 3: production's first create and firm address (brief (e) X1 and X2)
Neither is solved in the repository: production cannot start at 0 tasks (aws-staging-needs risk 4), and the production smoke needs a firm address, which edge mode has none of. Recommend two rows before the founder runs steps 4-8. Steps 1-3 are US$0 and can run now.

## Other open points named in the briefs
#5300's question 3 (where the callback lands) has no answer. PF-19gg and PF-4ps-ck are not in BACKLOG on main at ca40ef729. The 16 Nov CS-98 briefs say effort high, but P-788 says medium.

Kind: records only (design file and this PR body). No app code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiR7F6NbMmrj5p7pZsc
