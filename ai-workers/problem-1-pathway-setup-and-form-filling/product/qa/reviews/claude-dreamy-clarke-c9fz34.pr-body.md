Title: qa: capability R1.5 — Partial 4/5 (c2 now on GitHub; c3 passkey on the real pool not proven, QA-1059)

Records only (qa/ and one qa check under studio/tests/qa/). Task QA15W: the founder's "Yes, start it" (9 Dec ~03:5x IST, Founder desk 16), Lead 77, trigger lane 3. Cloud qa lane, main **61972a74c**, live AI off, no AWS call, US$0.

## Verdict: R1.5 Partial, 4 of 5 clauses (no Works: P-606, P-339)
* **c1, c4, c5** confirmed: j_5 41/41 on GitHub run [48155112596](https://github.com/expat-ready/xpatready/actions/runs/48155112596), main 116570148 (#5948's merge); also 41/41 after #5884 (run [48108665725](https://github.com/expat-ready/xpatready/actions/runs/48108665725)).
* **c2** (wrong code, expired code, repeated wrong tries, in words) **now confirmed on GitHub** (j_5 W5, same run; was local only). Locally `tests/qa/check_qa_r1_5_signin_walk.ts` 22/22 · 22/22 · 24/24 at 400/1024/1440.
* **c3** (a passkey signs in on the real pool) **not**: no sign-in on the Cognito pool made or recorded; `deploy/cdk/lib/service.ts:212` turns passkeys off on a no-domain stack. New **QA-1059** (Gap · Major).

## Passkey add / list / remove on Profile (#5884, #5948), fresh isolated copies
* `check_pf4bp_passkey_list_browser` 22/22 twice; `check_pf4bp_passkey_page_browser` 42/42 twice.
* New qa check `prototype/studio/tests/qa/check_qa_r1_5_passkey_profile.ts`: **13/13 at 400, 640 (200% zoom), 1024, 1440, twice each**: keyboard-only add and remove, double click on Remove passkey removes once (one DELETE 204, one audit line), reload, no-session GET/DELETE → 401, another person removing A's passkey id → 404 in words with A's kept, an odd id → 4xx with words; axe clean, no sideways scroll, no page error.

## Not tested (said)
Coverage (c8) not run this round; shared demo :4400 not running in a cloud lane; j_10's 3 local FAILs are copy configuration (signup token route, system operator session), none passkey.

## Bugs
0 Blocker · 0 Critical · 1 Major (QA-1059, new) · 0 Minor new (QA-623, QA-832, QA-840 unchanged; QA-643's text is out of date, see questions).

## Questions for the tech lead
1. Where is c3's real-pool proof made: staging with its domain (passkeys on), or the founder's walk on a domain stack? Recommendation: give staging its domain for one recorded proof run.
2. Close QA-643 into QA-1059? Recommendation: yes (the pool setting now exists on domain stacks).

Report: `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-09-capability-R1.5.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJptw4thCmKGCmiRWPh
