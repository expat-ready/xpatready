Title: qa: capability R1.115 — all 3 clauses confirmed on main 1921de594, no bugs; new j_115 walk (Works on its walks run, P-339)

**Run.** Cloud qa, `/qa capability R1.115`, started by the desk for Lead 26. Main **1921de594** (PF-115 part 1 #4744, part 2 #5031 both merged). Live AI off, US$0. Isolated copies only, never :4400.

**Verdict.** All parts merged (P-606). All three clauses confirmed (`qa/clauses.tsv`). **0 Blocker · 0 Critical · 0 Major · 0 Minor**, no new QA rows. The row stays **Partial** until this PR's `walks` run of j_115 is green on GitHub's runners (P-339). The app tree here is main's: this PR adds only `tests/journeys/j_115.ts` and records. Then it moves to **Works** with that run id.

**Evidence**
* `tests/journeys/j_115.ts` (new, qa's gate A walk by screens): 25/25 twice locally through `walk.mjs`. Sign in on the console card → menu → change the approved domains with a reason → one ALLOWED audit line underneath with before/after/reason → wrong input refused in words (upper case, IDN, space, 254 chars; 253 and punycode accepted; 2,000-char reason) → double click writes one version → revert from the screen (older versions unchanged; the database refuses an UPDATE) → Admin, Auditor, Billing ops, Content publisher and Support read-only, and their direct change and revert get 403 in words (10 REFUSED lines) → a firm token 403, a firm email refused at the console sign-in → reload mid-edit writes nothing → keyboard only → 400, 640 and 1024 px axe clean → next step: Staff loads from the menu.
* `check_pf115_registry_browser.ts` 32/32 twice, `check_pf115_registry.ts` 26/26 on 1921de594. pr-suites 47472001253: 32/32 on #5031's head.
* Report: `product/qa/reports/2026-12-05-capability-R1.115.md` (what could not be tested: headed walk, the :4400 read-only walk, downstream use of the values, which waits on the PF-116 and PF-117 PRs).

**Files:** `prototype/studio/tests/journeys/j_115.ts`, `product/qa/CAPABILITIES.md` (R1.115 row), `product/qa/clauses.tsv` (R1.115 ×3), `product/qa/reports/2026-12-05-capability-R1.115.md` and its run logs, this file and the comments file.

Records and a test only, no app code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPoBrjxUBg335Gdz7k
