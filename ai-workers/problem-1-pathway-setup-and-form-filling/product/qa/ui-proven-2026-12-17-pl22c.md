# UI proven, 17 Dec 2026: PL-22c scored after #7443 (R1.80, M3-UI; P-1009, P-1012)

**Run:** qa capability PL-22c (W1-4 QA-UI-PL22C, Lead 10's FULL POWER night, P-1082), cloud session, origin/main **1df4b53f6c** (PL-22c's four parts merged: #7245 part 1, #7326 part 2, #7369 part 3, #7443 part 4 as 55b80eefbf). Isolated copies only (never :4400), `PLATFORM_IDENTITY=local`, live AI off, US$0. Same method as `ui-proven-2026-12-15-pl22b.md`: no `qa/built/PL-22c.md` was filed, so the row is scored on its BACKLOG Done-when, plus what a person sees on the swept pages. Report: `reports/2026-12-17-capability-pl22c.md`.

| Row | What | Score | Musts failed | Counts | Try | On main |
|---|---|---|---|---|---|---|
| PL-22c | Every page takes its colours and corner radii from the tokens, a guard keeps it so, and PL-22's before/after shots exist at all three widths | **Done-when met, 7 of 7 clauses** | none | **yes** | 1 | 1df4b53f6c |

**Count: UI proven 27/28** (26 of `ui-proven-2026-12-15-pl22b.md`, + PL-22c). Left: PL-11b (waits on PL-22c, now proven). Bugs: 0 new; QA-1351 widened (Minor, not PL-22c's); QA-1350 closed on retest.

## Token guard result
`tests/check_pl22_tokens_guard.ts`: **28 passed, 0 failed, exit 0, twice.** 0 raw hex and 0 off-token radius in `web/src` outside the token files, but for the one file the tech lead agreed on #7369, answer (a): `modules/front-office/embed/form-embed.js` (14 hex, 4 radii, each value pinned by exact count). `count-hex.mjs`: "raw hex colours in web/src: 14 (at most 14)" = the embed's 14; `hex-baseline.json` at 14 (76 when the row was shaped). **Still on main ecf84702e2** (merged into this branch before the push): guard 28/0, count-hex 14, type-scale exit 0.

## PL-22c Done-when, clause by clause (each run twice unless static)
1. **The guard exits 0 with 0 raw hex and 0 off-token radius in `web/src` outside the token files** (the agreed embed apart): as above, 28/0 twice. A raw grep of `web/src` for `#rgb`/`#rrggbb`, `rounded-md` and `rounded-[` outside the token files and the embed finds only issue and PR numbers in comments (`#133`, `#924`, …) and the token files' own descriptions.
2. **Mutation lines:** the guard's own planted cases pass (a planted `#123456` in a page, a planted `rounded-md` in a page, in `App.tsx`, in a shared component, in `platform/`, a level colour in a sheet of its own, `LEFT` holding more than the embed). **qa's own plants**, outside the guard's fixtures, in `web/src/runtime/case-overview.tsx`: `"#123456"` → FAIL "runtime/case-overview.tsx: #123456", exit 1; `"rounded-md"` → FAIL, exit 1; `"rounded-[1.75rem]"` → FAIL, exit 1. File restored; 28/0 again.
3. **Before/after shots of the 5 PL-21 screens at 375, 1024 and 1440 in the PR:** `screens/PL-22c/design/shots/{375,1024,1440}/S-{A..E}-before.png` and `-after.png`, all 30 present (#7443, beside parts 1 and 2's). qa's own shots on main: `screens/PL-22c/design/shots/qa-2026-12-17/` (27 jpg: the five screens + one page per swept area, at the three widths).
4. **No sideways scroll at 375 on them:** 0 of 15 loads (5 screens x 3 widths), light twice and dark once; and 0 of 84 loads over all 28 pages walked.
5. **axe 0 serious/critical and contrast 0 at all three widths on those screens:** 0/0/0 on 15 of 15, three runs (light, light, dark: 84 of 84 loads rendered dark). Over all 28 pages (Studio, runtime, front office, front door, platform): serious 0, critical 0, contrast 0 on 252 of 252 loads.
6. **`type-scale.mjs` still exits 0:** "every type size in web/src is on the team scale (12, 14, 16, 18, 24 px)", twice.
7. **The golden journeys and the screens' browser checks pass:** GJ4 10/10 (221/0), GJ6 6/6 (268/0), GJ11 5/5 (83/0), GJ15 2/2 (24/0); each once, on its own copy at this branch (no app code over 1df4b53f6c) (`run-gj.mjs`). `check_w1_visual_system.cjs` 24/24, `check_w1_structure_browser.cjs` 154/154, `check_pf13_branding_browser.ts` 41/41, `check_pl22_k5_case_home_browser.ts` 26/26 (`run-suites.sh --only`), `check_pl3_pricing_browser.ts` 13/13 (on its own copy by its usage line: the runner gave it no copy, as part 4 also found). Token checks: `check_pl22b_components.ts` 20/0, `check_pl10_tokens.ts` 81/0, `check_w1_level_tokens.ts` 31/0, `tokens.mjs --check` PASS, each twice.

**Computed corners (what the guard cannot see):** qa's walk reads every element's computed border radius: **0 off-token** (anything but 0, 4, 8, 12 px or a full round) on 252 of 252 loads, now on every page, the case pages included (part 1 left them out).

**Seen by a person:** Program structure at 1440 draws the level colours and the Pathway stripes (sky and electric blue) as before part 4 moved them into the token file; Branding at 375 keeps its white client previews; buttons, fields and boxes have 8 px corners; nothing looks out of place on the swept pages.

**Not in the Done-when, seen on the walk:** one console 403 (`GET /api/demo/status`, `App.tsx`) on the case screens for the Case officer and on six platform pages for the Owner: QA-1351 (Minor, pre-existing, widened); the walk's 27 FAIL lines are this alone.
