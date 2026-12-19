qa: after-merge 19 Dec round 13: #7792 (CL-A) and #7793 (UI-5) PASS; capability R1.82 PASS; QA-1492, QA-1493 (Minor)

**What.** qa after-merge round 13 for Lead 21, on isolated copies of main 02839e09e1, live AI off, nothing on staging. Report: `product/qa/reports/after-merge-2026-12-19-0920.md`. Walks: `prototype/studio/tests/qa/walk_after_merge_1219_r13.ts` and `walk_capability_r182.ts`.

**Film 1 first.** Film 1 meets neither new bug (it records at 1440 × 900). It does show the known Leads frame gap (Leads in the Sales frame: concept row F1, fixed by UI-3b).

**Results.**
* #7792 (CL-A, the route guard): **PASS**. Its check passed 31/31 twice. The walk tried every role on the addresses it must not open and the ones it must: Case officer, Client, Configuration author, Owner, and signed out. Sign out lands on the front door.
* #7793 (UI-5, Home and Leads): **PASS** for the page bodies, at 1440, 390 and 375 against the mockups. Its check passed 46/46 twice, plus 8 Home and Leads checks twice. The frame gaps belong to UI-3b and UI-4b.
* R1.82 (capability): **PASS**. Its own check passed 24/24, and I looked at its 12 pictures of all three states. My walk passed 21/21 twice: no readiness percentage on the Cases list or any of the 8 tabs, and each state comes with its reason.
* The walk passed 111/111 twice. The axe journey passed 250/250 twice.
* New: **QA-1492** (Minor: two whole-page notices have no h1) and **QA-1493** (Minor: Leads' search placeholder is cut at 375 px). No Blocker or Major.

Item: none (qa). Cost: US$0, live AI off, never :4400.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
