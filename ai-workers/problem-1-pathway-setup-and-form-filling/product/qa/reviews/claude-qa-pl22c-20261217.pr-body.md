Title: qa: capability PL-22c — proven, Done-when 7/7 on main 1df4b53f6c; token guard 28/0; UI proven 27/28

**qa capability PL-22c (W1-4 QA-UI-PL22C, for the tech lead, Lead 10).** Records, shots and one replayable qa check only; no app code. Tested on origin/main **1df4b53f6c** (all four parts merged: #7245, #7326, #7369, #7443), isolated copies only, `PLATFORM_IDENTITY=local`, live AI off, US$0. Method: `qa/ui-proven-2026-12-15-pl22b.md`.

**Verdict: PL-22c proven, Done-when 7 of 7, no Must failed. UI proven 27/28** (left PL-11b). Proof: `product/qa/ui-proven-2026-12-17-pl22c.md`; report: `product/qa/reports/2026-12-17-capability-pl22c.md`.

| Check | Result |
|---|---|
| Token guard `check_pl22_tokens_guard.ts` (0 hex, 0 off-token radius in `web/src` but the agreed embed) | **PASS, 28/0, exit 0, twice**; again on main ecf84702e2 after merging it |
| qa's own plants in a page (`#123456`, `rounded-md`, `rounded-[1.75rem]` in `runtime/case-overview.tsx`) | each FAILS the guard (exit 1); restored, 28/0 |
| `count-hex.mjs` · `type-scale.mjs` · `tokens.mjs --check` | 14 (at most 14, the embed) · exit 0 · PASS |
| `check_pl22b_components.ts` · `check_pl10_tokens.ts` · `check_w1_level_tokens.ts` | 20/0 · 81/0 · 31/0, twice |
| Walk `tests/qa/walk_pl22c.cjs`: 28 pages x 375/1024/1440, light twice, dark once | axe serious 0, critical 0, contrast 0, sideways 0, computed off-token corners 0 on **252/252 loads** |
| PL-21's five screens' before/after shots | 30 of 30 present (#7443) |
| Golden journeys (`run-gj.mjs`) | GJ4 10/10 (221/0), GJ6 6/6 (268/0), GJ11 5/5 (83/0), GJ15 2/2 (24/0); each once, on its own copy at this branch (no app code over 1df4b53f6c) |
| Browser suites | w1 visual system 24/24, w1 structure 154/154, PF-13 branding 41/41, K5 case home 26/26, PL-3 pricing 13/13 |

**Bugs:** 0 new. **QA-1351** (Minor, pre-existing) widened: the console 403 is `GET /api/demo/status` and also shows for the Owner on six platform pages; it is the walk's only FAIL line. **QA-1350** closed on retest (fixed by a16d7689cd, #7485): moved to `qa/BUGS-CLOSED.md`.

**Files:** the proof and the report; `qa/BUGS.md`, `qa/BUGS-CLOSED.md`; `prototype/studio/tests/qa/walk_pl22c.cjs` (fails today only on QA-1351); `product/screens/PL-22c/design/shots/qa-2026-12-17/` (27 shots, three axe JSONs, three walk logs).

**Not tested:** the shared demo on :4400 and a headed walk (cloud copy); recorded walks on GitHub (no valid GitHub CLI token in this session); coverage (no API or engine change in PL-22c).

**Questions for the tech lead:** (1) keep QA-1351 as one row (one cause) — recommended; (2) STATE's "UI proven 26/28" line is the Lead's to move to 27/28 with this proof.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrkPArHoozPML3xNwy
