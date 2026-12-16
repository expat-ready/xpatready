7 Important, 3 Nit, 1 Pre-existing

# PL-22a early look: independent review (P-303, the independent reader)

**Reviewed:** branch `claude/magical-bardeen-z0s2at` at `f6dd6cf9e8896234b5b5c55f4aa79120541954a8` against `origin/main` 529f51a041, round 1. This PR is records only: `ui-decision-ledger.md`, `audit.md`, `design/early-look/{index,method,measurements}.md`, 20 PNGs, and the PR body file. Not risky under REVIEW.md §5 (no money, permissions, schema or CI).
**How:** I opened all 10 PNGs at 1440 and the 375 S-E pair. I parsed every JSON block in `measurements.md` and compared it with each number in `audit.md`, `index.md` and the PR body. I recomputed the weighted scores (rubric §4, sum 26, n/a dropped). They match the audit to one decimal. I compared every carried score with `design/ux-2026-11-11/score-history.md` round 2. I checked 20+ ledger rows against `DECISIONS.md` and `decisions/DECISIONS-P-1-to-P-764.md` (by P-number), `EXPERIENCE.md` line numbers, `tokens.css`, `index.css` and `controls.tsx`. I read the stylesheet against the brief and §6 of `design/production-look-patterns-2026-12.md`.
**Journey score (journey-test skill):** n/a. Nothing is built: the after state is an injected stylesheet, and the app on `origin/main` is unchanged, so this PR has no journey to walk. The score belongs to PL-22a proper.

## What holds
* **Stylesheet scope (brief check 4): met, apart from I6.** No brand colour changes; the badge uses the existing warn tokens. Type is remapped only onto 12/14/18/24 (10/11 → 12, 13 → 14, 3xl and up → 24). Radius is 4/8/full. Buttons are 36, with h-8 at 32. S-C and S-D fill the column with 24 px gutters. S-E is 640. The Sample band is hidden from 768 px up, with a header `::after` badge. The where-line is faked, and `method.md`:59-62 and `index.md`:20 say so.
* **Axe:** 0 serious and 0 critical in all 20 runs (`measurements.md`).
* **Scores that match measurements.md:** the title y values (except S-E, I4), type sizes, sizes per panel, radii, and button heights on S-A, S-B and S-E.
* **Carried scores:** they match round 2 for S-B (structure), and for D2 and D4-D14 on S-A (programs), S-C (cases), S-E (client-questionnaire) and S-D (case-page--officer). The exceptions are listed in I1.
* **Ledger quotes I checked are accurate:** P-993 (1) and (3), P-994, P-944, P-1002 (4), P-223 (4), P-795, P-794 (4), P-926, P-473, P-48, P-50, P-240, P-352 and P-101. EXP:11-15, :28, :80, :98. TOK:1, :22, :26-27, :81, :113-115, :124, :129. IDX:7.
* **The founder question:** there is one, with a recommendation (PR body:49-50).
* **No personal names** in project text. The names in the shots and the h1 strings are the app's own Sample data. No immigration values are introduced.

## Findings

**I1 (Important) — before-scores re-scored without saying so; the lifts lean on it.** Bug class: undisclosed baseline drift. `audit.md`:49, :51, :63 and PR body:28-32 differ from score-history round 2 in five cells:
* S-A D1: 7 → 6.
* S-C D1: 7 → 6.
* S-C D3: 9 → 6.
* S-E D1: 8 → 6.
* S-D D1 and D2: 4 → 5.

The weighted before-scores therefore differ from round 2: S-A 6.8 → 6.7, S-C 7.3 → 6.8, S-D 4.8 → 5.1, S-E 6.6 → 6.5. Applying the BIC-19 cap is correct under rubric §5. But round 2 did not apply it, and only S-C D3 names round 2's value. Measured against round 2, S-E D1 is 8 → 8, not "6 → 8". S-C's weighted score is 7.3 → 7.5, not 6.8 → 7.5. S-D's D1 5 and D2 5 give no reason for leaving round 2's 4. **Fix:** add round 2's value next to each re-scored before-cell and the weighted row. Add one line saying the before-scores apply a cap that round 2 did not. Restate "lifts D1 by 1 to 2 points on 4 of 5" (`audit.md`:68) against both baselines.

**I2 (Important) — S-A D1 8 and S-A D8 8 are not supported by the rubric's anchors.** Bug class: inflated score.
* **D1 (`audit.md`:49).** The anchor for 8 asks for "one clear focal point per view … no one-off values". The S-A after shot still has 2 filled buttons in view (`filledButtonsFirstViewport: 2`, and the audit's own K3). It also keeps 5 controls at 28 px and one at 66 px (K2). The 13 → 14 px change also leaves "do" alone on its own line in the cards (`S-A-after.png`, Visitor visa and Outside Canada).
* **D8 (`audit.md`:56).** The anchor for 8 says "One frame". The audit holds S-B and S-C at 7 for "two frames remain … 248 vs 24" (K1). S-A uses the same Content frame as S-B, so the same reason applies.

**Fix:** S-A D1 7 (K2, K3) and D8 7 (K1). The weighted score becomes 7.0 → 6.9. Update the PR body table (line 28) and `audit.md`:66.

**I3 (Important) — after-cells under 8 that name no code change.** Bug class: incomplete bar check. The brief and PR body:35 say "every cell under 8 names its code change". These do not:
* S-A D11 7 and S-C D11 7 (`audit.md`:59).
* S-A D14 7 and S-C D14 7 (`audit.md`:62).

`audit.md`:66 also calls S-A D11 "carried", but the cell does not say so. **Fix:** name the K-row (or the UX row from round 2's inventory) in each of the four cells.

**I4 (Important) — numbers in the records that measurements.md contradicts.** Bug class: evidence mismatch.
* **S-B words in view.** `audit.md`:51 says 412 → 452. The measurements show 412 → 412.
* **S-D button heights after.** The measurements show 24, 28, 30, 32, 36: the 24 px floor removed 14 and 20. These places still list 14 and 20 or count "7 button heights":
  * `audit.md`:28 (lists them as unchanged).
  * `audit.md`:34 ("one at 20 px and one at 14 px").
  * `audit.md`:40 (K2).
  * `audit.md`:49 and :56 ("7 button heights"; 5 remain).
  * `index.md`:10.
* **Title rise.** `audit.md`:68 and PR body:34 say the title rises "30 to 63 px". S-E rises 16 (134 → 118).

**Fix:** correct the figures from `measurements.md`.

**I5 (Important) — K6 misreads P-456 (3) (the measure for changes of person).** Bug class: wrong rule reading. P-456 (3) (`decisions/DECISIONS-P-1-to-P-764.md`:315) counts a change of person that "does not go through a hand-off button or the frame's one role picker". The rubric's D9 measure says the same. The header's "Acting as" select is the frame's one role picker, so it is not an unguided change. `audit.md`:44 (K6) and every D9 cell (`audit.md`:57) use it as a reason for keeping D9 under 8, and K6 proposes a code change on that basis. **Fix:** drop K6 from D9. Hold D9 on K1 (the faked row) only, or re-score.

**I6 (Important) — the button rule shrinks touch targets at 375 px; the audit says there is no 375 regression.** Bug class: an unlayered override beats the app's own utility classes. `method.md`:34-35 sets `[data-slot="button"] { height: 36px; min-height: 36px }`. The rule is outside `@layer` and outside the ≥ 768 query, so it overrides the app's `max-sm:h-11` and `min-h-11` touch sizes (for example `tasks-panel.tsx`:37). Measured at 375 px:
* S-D: 42 px × 3 becomes 40 × 1 plus 36s.
* S-E (the client page): 40 × 2 becomes 36.

This goes against §6's 44 px touch step and P-795 (primary buttons at least 44 px at 375). `audit.md`:68 still says "no 375 px regression". The layer note at `method.md`:36-37 covers only raw buttons. **Fix:** put the `data-slot` rule in `@layer utilities` or the ≥ 768 query and re-shoot 375, or name the regression and the K-row that prevents it in PL-22a proper.

**I7 (Important) — the ledger leaves out the decision that makes the BIC checks the bar.** Bug class: missing major decision. The founder asked for "every UI decision". P-407 (`decisions/DECISIONS-P-1-to-P-764.md`:364) made the BIC scorecard every screen is checked against. The ledger cites BIC-11, BIC-13, BIC-14 and BIC-19 only as `EXP` lines, and has no P-407 row. P-456 (3), which the audit relies on (K6), is also missing. P-993, P-994, P-944 and P-223 are present and correct. **Fix:** add two Process rows: P-407 (the BIC checks are the bar) and P-456 (3) (pass is 0 changes of person outside a hand-off or the role picker).

**N1 (Nit) — focus ring.** Ledger A-03 and Conflict 8 (`ui-decision-ledger.md`:197) say "built 2 px wins". The app has both: a 2 px base outline (`index.css`:20-24) and a 3 px ring on components (`controls.tsx`:14, `focus-visible:ring-[3px]`). Say both.

**N2 (Nit) — BIC-19 at 1024 px.** `panels.cjs` ran at 1440 only. BIC-19 and rubric §2 ask for 1024 as well. The type rules are not inside a media query, so the results will very likely hold, but the S-C D3 cap release and the D1 8s cite no 1024 run. Add one.

**N3 (Nit) — S-E column.** `audit.md`:30 gives S-E's column as 432/576 → 400/640, taken from the h1's x. `measurements.md` `column` reads 24/1392, because the script picks a full-width wrapper. Name the measure used.

**P1 (Pre-existing) — S-B sideways scroll at 375.** S-B scrolls sideways at 375 px both before and after (`measurements.md` `sideScroll: true`). It is already named as K4. Logged, not for this PR.

## Questions (left-out work, P-582)
* The 1024 px shots that PC-11 and A-14 ask for are not in this early look. Say whether PL-22a proper owns them.

**Verdict: Changes.** I1-I7 each have a clear fix in records (and I6 a re-shoot at 375). The look itself and the stylesheet's scope match the brief.

Reviewer: Changes f6dd6cf9e8896234b5b5c55f4aa79120541954a8

---

# Round 2 (diff only, P-277): `git diff 22734b5a84..ec8672a8da`

1 Important, 3 Nit, 0 Pre-existing

**Reviewed:** branch `claude/evidence-pl22a-review-179708029827477` at `ec8672a8da9e5c05646187065296d3fa0aaf11bc`. This is one commit on top of #6647's merge (`22734b5a84`). I read only that diff and the "Review findings" answers in `qa/reviews/claude-evidence-pl22a-review-179708029827477.pr-body.md`. I re-parsed `measurements.md` at the new head and opened the re-taken 375 px S-D after shot.

## Round-1 findings
| # | Status | Evidence in the diff |
|---|---|---|
| I1 | Fixed | Every re-scored before-cell and the weighted row now carry round 2's value (`audit.md`:49, :50, :51, :63). The lifts are stated against both baselines (`audit.md` last bullet; PR body:34). |
| I2 | Fixed | S-A D1 is 7 (K3, K2) and S-A D8 is 7 (K1) (`audit.md`:49, :56). The weighted score is wrong: see R2-I1. |
| I3 | Fixed | S-A and S-C D11 now name K7 and UX-9; S-A and S-C D14 name K7, UX-7 and UX-23 (`audit.md`:59, :62). The bar summary is updated. |
| I4 | Fixed, except one place (R2-N1) | S-B words are 412 → 412. S-D button heights after are 24/28/30/32/36 (`audit.md`:28, :34, :40, :49; `index.md`:10). The title rises 16 to 63 px. |
| I5 | Fixed in `audit.md`; one stale pointer (R2-N2) | K6 is now S-E's tab title. The D9 cells no longer use the "Acting as" picker as a reason. |
| I6 | Fixed | The `data-slot` button rule is now inside `@media (min-width: 768px) { @layer utilities { … } }` (`method.md`:34-36). At 375 px, `measurements.md` keeps S-D at 42 px × 3 plus 40 px, and S-E at 40 px × 2, the same as the before shots. The 375 S-D after shot shows the app's own narrow layout. |
| I7 | Fixed | PC-13 (P-407) and PC-14 (P-456 (3)) are added with correct quotes (`ui-decision-ledger.md`:173-174). |
| N1 | Fixed | A-03 and Conflict 8 now say two ring widths are built. |
| N2 | Fixed | The per-panel count also runs at 1024 (`measurements.md` "panels 1024"): no panel has more than 3 sizes or an off-scale size after the change. |
| N3 | Fixed | The S-E column measure is named (`audit.md`:30). |
| P1 | Unchanged (pre-existing, K4) | — |

## New findings (inside the diff only)
**R2-I1 (Important) — S-A's weighted after-score is 6.8, not 6.9.** Bug class: arithmetic error in a headline score. The diff changed S-A's after-scores to D1 7 and D8 7, which makes them identical to round 2 in every dimension (7, 6, 6, n/a, 7, 5, 7, 7, 7, 8, 7, 8, 9, 7). The rubric §4 formula gives 176.5 ÷ 26 = 6.80, as round 2's 6.8 already shows. `audit.md`:63 and PR body:26 say "6.7 → 6.9 (6.8)". That reads as a gain over round 2 that does not exist, which is exactly what this PR set out to stop ("must not overstate"). **Fix:** 6.7 → 6.8 (6.8) in both places. This fixes the root cause (the wrong number) for S-A; I recomputed the other four weighted scores and they are correct.

**R2-N1 (Nit) — one leftover I4 count.** `audit.md`:56, S-D D8 cell, still says "7 button heights". Five remain (the D1 cell beside it was corrected). Fix: "5 button heights".

**R2-N2 (Nit) — index.md still points K6 at the picker.** `design/early-look/index.md`:11 (S-E row) still says "the header's 'Acting as' picker (K6)". K6 is now S-E's tab title, and the picker is allowed under P-456 (3) (PC-14). Fix: "the tab title is only 'ExpatReady' (K6)".

**R2-N3 (Nit) — the PR body repeats a section.** The body file has "## Review findings, each answered once" twice (lines 35 and 50), with the same text. Fix: delete the second copy.

**Verdict: Block** (REVIEW.md §6: an Important still open after round 2 is a Block, and the tech lead decides). R2-I1 is a one-character fix in two files. Every round-1 Important is otherwise fixed. Once 6.9 is corrected to 6.8, I have no objection to the look or the method.

Reviewer: Block ec8672a8da9e5c05646187065296d3fa0aaf11bc

---

# Round 3 (diff only; "Lead allows round 3:" Lead 13 on #6651): `git diff ec8672a8da..65416e1be9`

0 Important, 0 Nit, 0 Pre-existing

**Reviewed:** branch `claude/evidence-pl22a-review-179708029827477` at `65416e1be9c951452071f3fffb60673e124be7d8`. I read only the diff since round 2: the PR body, `audit.md`, `design/early-look/index.md`, and this file as committed (it matches my round-2 text).

| # | Status | Evidence in the diff |
|---|---|---|
| R2-I1 | Fixed (root cause: the wrong number) | S-A weighted now reads "6.7 → 6.8 (6.8)" in `audit.md`:63 and PR body:26. This matches rubric §4 (176.5 ÷ 26 = 6.80). The PR body's I2 answer now says "weighted 6.8, the same as round 2". "6.9" appears nowhere else in the audit or the body, except in the line that answers this finding. |
| R2-N1 | Fixed | `audit.md`:56, S-D D8: "5 button heights (24/28/30/32/36)". |
| R2-N2 | Fixed | `index.md`:11, S-E: "the browser tab title is only 'ExpatReady' (K6)". |
| R2-N3 | Fixed | The body has one "## Review findings" section, with the round-2 answers added. |

The diff adds no new findings.

**Verdict: Approve.** No Important is open. All round-1 and round-2 findings are fixed. This approval is for this head only: a later push needs a diff-only review of that push.

Reviewer: Approve 65416e1be9c951452071f3fffb60673e124be7d8
