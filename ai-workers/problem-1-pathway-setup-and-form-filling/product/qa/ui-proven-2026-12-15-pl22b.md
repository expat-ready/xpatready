# UI proven, 15 Dec 2026: PL-22b scored after #7184 (R1.80, M3-UI; P-1009, P-1012)

**Run:** qa capability GJ14-RETEST, cloud session, origin/main **15b954ed2e** (#7184 merged as dff03896ea). Isolated copies only (never :4400), live AI off, US$0. Report: `reports/2026-12-15-capability-gj14-retest.md`. No `qa/built/PL-22b.md` was filed by #7184, so the row is scored on its BACKLOG Done-when (as PL-4 was in round 5), plus what a person sees of the shared components on the GJ14 walk.

| Row | What | Score | Musts failed | Counts | Try | On main |
|---|---|---|---|---|---|---|
| PL-22b | The shared components (`web/src/components/ui/`) take every colour and corner radius from the token file | **Done-when met, 7 of 7 clauses** | none | **yes** | 1 | 15b954ed2e |

**Count: UI proven 26/28** (round 5's 25, + PL-22b). Left: PL-22c (page sweep and guard; part 1 of 4 open as [expat-ready/xpatready#7245](https://github.com/expat-ready/xpatready/pull/7245)) and PL-11b. Bugs: 0 new.

## PL-22b Done-when, clause by clause (each run twice unless static)

1. **0 raw hex and 0 off-token radius in `components/ui/`:** `check_pl22b_components.ts` **20/20, twice**, exit 0. A grep for `#hex`, `rounded-md` and `rounded-[` in `components/ui/` finds only comments (issue and PR numbers).
2. **The same step fails on the old shape:** the check's "fail case" line (main's earlier `controls.tsx`: 4 raw hex and `rounded-md`, found by both rules) passes, so the rule catches them.
3. **Mutation:** a planted `#123456` and a planted `rounded-md` each fail the rule (two check lines, pass).
4. **`count-hex.mjs` passes, baseline lowered, never raised:** "raw hex colours in web/src: 72 (at most 72)", exit 0; `hex-baseline.json` 76 → 72 in #7184. (The row said 5 hex in `controls.tsx` and `confirm-dialog.tsx`; the check counts 4 in `controls.tsx`. In `confirm-dialog.tsx` the match is in a comment, which the counter skips. Not a defect.)
5. **axe colour contrast 0 at 1440, 1024 and 375 on /cases/<id> and /content:** qa's `tests/qa/check_qa_pl22b_contrast.ts` (new; the builder's check is static) **7/7 and 6/6** on qa_pl22b :4474, exit 0 both.
6. **#6883's `type-scale.mjs` still exits 0:** "every type size in web/src is on the team scale (12, 14, 16, 18, 24 px)", exit 0.
7. **`check_pl10_tokens.ts`, `check_w1_level_tokens.ts` and the golden journeys still pass:** 76/76 and 31/31; the recorded walks are green on #7184's merge (walks run 49483569811, dff03896ea) and on 15b954ed2e (walks run 49485344179); GJ14 re-walked by screens 29/29 twice on 15b954ed2e (`golden-journeys-2026-12-15.md`).

**Seen by a person (the GJ14 walk, 1440 px, headed):** buttons, the Add status expiry dialog, the warn and danger notices, the field error in red under the date, pills and the toast all draw in token colours with 8 px corners. Nothing looks out of place against the rest of the case page.
