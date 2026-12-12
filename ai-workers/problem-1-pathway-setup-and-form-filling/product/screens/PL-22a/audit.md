# PL-22a early look: the five screens scored before and after (rubric D1-D14)

**What was scored:** PL-21's five screens on an isolated copy of `origin/main` 529f51a041 (`isolated.sh pl22a 4466`, the finished story loaded with `demo-golden.sh 4466`, its check PASS 12 Dec 12:33 UTC), Chromium at 1440 × 900 and 375 × 900. **Before** = the app as it is. **After** = the same page with one stylesheet injected by Playwright (the stylesheet in `design/early-look/method.md`, `page.addStyleTag`), with no source changes. Actors: S-A and S-B as the Configuration author, S-C and S-D as the Case officer, S-E as Client A (the family case's client, `user-P`).
**Rubric:** `design/ux-2026-11-11/01-rubric.md` (14 dimensions, 0-10, anchors at 5, 8 and 10; weights §4, sum 26; "a BIC check failed caps the matching dimension at 6", §5). Each dimension's Nielsen heuristic and WCAG 2.2 AA link is in the rubric's own heading line and listed in the table below.
**Evidence files** (this folder's `design/early-look/`): `S-?-before.png` / `S-?-after.png` (1440), `375/S-?-*.png`, `measurements.md` (the raw counts: type sizes, radii, button heights, title position, words in the first viewport, filled buttons, sideways scroll, axe; and type sizes per bordered panel). Method: `method.md` (the stylesheet and the two scripts, `shoot.cjs` and `panels.cjs`, as fenced blocks; Playwright `bypassCSP` is set in the test browser only, so axe can be injected; the app's CSP is unchanged).
**Reader:** the evidence lane (it wrote the stylesheet, not these screens). P-303 asks for an independent reader, so the reviewer re-checks these scores on the PR. Scores that this pass did not re-measure are **carried** from round 2 (`score-history.md`, 5 Dec, `inventory/<screen>.yaml`) and say so. CSS cannot move them.

## The method in one paragraph
Measure first, then score. For every screen the script counts what the rubric's D1, D8, D10 and D11 measures name: every computed font size in `main`, the type sizes per bordered panel (BIC-19: at most 3, all from the scale), corner radii, button heights, the page title's position and weight, the column's left edge and width, words in the first viewport, filled buttons in view, sideways scroll at 375 px, and axe-core (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) serious and critical counts. Then each dimension is scored on its anchors, and the BIC-19 cap applies wherever a size is off the team scale. The stylesheet went through 3 passes: (1) the §6 tokens; (2) the 375 px fix, because pass 1 caused sideways scroll on S-A, S-C and S-D and one target-size fault, so all chrome and width rules now apply only from 768 px up; (3) a 24 px floor for raw buttons and 28 → 32 px for `h-7`, put in Tailwind's utilities layer so a button's own `min-h-*` still wins. Pass 3 had first shrunk S-E's 48 px rows to 38 px, and the layer fixed that. The stylesheet stopped at pass 3: every dimension left under 8 needs code, named below.

## Axe-core, serious + critical (nodes)

| Screen | Before 1440 | After 1440 | Before 375 | After 375 |
|---|---|---|---|---|
| S-A Immigration programs | 0 + 0 | 0 + 0 | 0 + 0 | 0 + 0 (pass 1 had 1 serious target-size; fixed in pass 2) |
| S-B Program structure | 0 + 0 | 0 + 0 | 0 + 0 | 0 + 0 |
| S-C Cases list | 0 + 0 | 0 + 0 | 0 + 0 | 0 + 0 |
| S-D Case page | 0 + 0 | 0 + 0 | 0 + 0 | 0 + 0 |
| S-E Client questionnaire | 0 + 0 | 0 + 0 | 0 + 0 | 0 + 0 |

## The measures that moved (1440 unless named)

| Measure | S-A | S-B | S-C | S-D | S-E |
|---|---|---|---|---|---|
| Type sizes in `main`, before → after | 12,13,14,16,24 → 12,14,16,18,24 | 12,14,16,24 → same | 11,12,13,14,24 → 12,14,24 | 11,12,13,14,16,18,24 (7) → 12,14,16,18,24 | 11,12,13,14,16,18,24 → 12,14,16,18,24 |
| Panels with > 3 sizes, or an off-scale size (BIC-19) | 1 off-scale (12/13/16) → 0 | 0 → 0 | 1 (11/12/13/14) → 0 | 1 (11/12/14/16) and off-scale → 0 | off-scale 11 → 0 |
| Radii | 4,6,8,12,full → 4,8,full | 4,8,12,full → 4,8,full | 6,8,12 → 8 | 6 ×132, 8 ×145, 12 ×20, full → 8 ×297, full | 6 ×108, 8, 12 ×15, full → 8, full |
| Button heights | 16,22,28,32,36,44,66 → 24,28,32,36,44,66 | 16,20,28,32,36 → 24,32,36 | 36 → 36 | 14,20,24,28,30,32,36 → 14,20,24,28,30,32,36 | 32,40,48 → 36,48 |
| Page title y / weight | 181 / 700 → 118 / 600 | 181 / 600 → 118 / 600 | 146 → 116 | 146 → 116 | 134 → 118 |
| Content left edge / width | 248 / 1168 → same (menu) | same | 208 / 1024 → 24 / 1392 | 80 / 1280 → 24 / 1392 | 432 / 576 → 400 / 640 |
| Chrome above the title | Sample 24 + header 56 + band 33 + where 45 → header 56 + one 40 row | same | Sample 24 + 56 + where 45 → 56 + 40 | same as S-C | Sample 24 + 56 + where 33 → 56 + 40 |
| Sideways scroll at 375 | no → no | **yes → yes** (pre-existing) | no → no | no → no | no → no |

Two measures did not move. On S-D, 14 buttons at 28 px, one at 30 px, one at 20 px and one at 14 px are not `h-7` or component buttons, so the stylesheet cannot reach them safely. On S-A, 5 buttons stay at 28 px.

## Scores (before → after), with evidence; a cell under 8 after names the code change

Code changes named (the row ids are `design/ux-2026-11-11/03-plan-to-9.md` rows; "PL-22a" = this row's own build):
* **K1 (PL-22a):** one context row in the frame: the where-line (`components/frame.tsx`, `WhereLine`) and the draft bar (`App.tsx`, `DraftBar`) become one 40 px row, or the crumbs move into the header (PL-21 Question 3). The Sample note becomes a real header badge (`components/sample-ribbon.tsx`). Today CSS can only fake this, with fixed positioning that would not scroll away (see `index.md`).
* **K2 (PL-22a):** every `<button>` and link-button in `main` uses `Button` sizes `default` 36 or `sm` 32 (S-A cards' 28 px controls, S-D's 14/20/24/28/30 px ones), plus a check that fails on another height. CSS reached only `h-7` and the 24 px floor.
* **K3 (UX-22):** Programs as a calm catalogue: one filled button in view (today "Add combination" plus each card's filled "Open"), and each filter chip shows its count once (today "All 5 5").
* **K4 (UX-9, and PL-22a for the retire line):** Program structure: the repeated "Can't retire yet … See where used" line under every row becomes the Retire control's reason (disabled with the reason on focus and hover, `aria-describedby`), and the tree reflows at 375 px (today the page scrolls sideways).
* **K5 (UX-13, UX-2, UX-3):** the case page becomes a case home. The first viewport holds the title, one status, the next-step panel and the people cards. Case team, employer link, the 485-question line and the IDs (V-numbers, CICC number) fold into Details.
* **K6 (P-456 (3)):** the header's "Acting as" select is an unguided change of person on every screen (D9's 8 anchor needs 0). It is the demo's simulated picker, so it stays for the demo; moving it behind the Demo menu is code.
* **K7:** dimensions that a look change cannot move: D4 forms (UX-10, UX-11, UX-12, UX-14, UX-15), D5 errors (UX-4), D6 feedback (UX-6, UX-25), D7 help (UX-5), D12 speed (UX-17), D13 empty and loading (EXPERIENCE §4), D14 trust (UX-7, UX-23). Each is carried from round 2 with that round's findings in `inventory/<screen>.yaml`.

| Dim (weight) · heuristic / WCAG | S-A | S-B | S-C | S-D | S-E |
|---|---|---|---|---|---|
| **D1 Polish (2)** · aesthetic and minimalist (N8) | **6 → 8.** Before capped at 6 (BIC-19: 13 px on 10 elements). After: 5 sizes, all on the scale; panels ≤ 3 sizes; radius 4/8/full; title 600; title at y 118 | **6 → 7.** After: radius and button steps on the pair. Below 8: the repeated 12 px retire line on every row is noise (K4); 9 icon buttons at 24 px (K2) | **6 → 8.** Before capped (11, 13 px) and a 1024 column leaving the right third empty. After: 3 sizes, full column with 24 px gutters, radius 8 | **5 → 7.** Before capped (7 sizes, 11 px on 168 elements, 13 px on 635). After: 5 sizes on the scale, panels ≤ 3, radius 8/full. Below 8: 7 button heights remain (K2); a dense header block (K5) | **6 → 8.** Before capped (11 px "Done" chips, 107). After: 12 px chips, radius 8, a 640 column, panels ≤ 2 sizes |
| **D2 Next step (3)** · visibility (N1), user control (N6) | 6 → 6 (2 filled buttons in view: K3) | 6 → 6 carried (round 2; "Add" is the one filled button, but every row offers Edit or Retire at equal weight: K4) | 8 → 8 (one filled "Open a case") | 5 → 5 (one filled "Prepare the forms" in a Next step panel, but 3 outlined actions, a "?" and 8 tabs compete in the first viewport: K5) | 8 → 8 carried |
| **D3 Cognitive load (3)** · recognition over recall (N6) | 6 → 6 (180 → 182 words in view; "All 5 5" shows its count twice: K3) | 5 → 5 (412 → 452 words in view; the retire sentence on 8 rows: K4) | **6 → 9.** The BIC-19 cap lifts (all sizes now on the scale); 79 words in view, counts labelled ("2 cases shown"); round 2 scored 9 | 3 → 3 (268 words in view; a 6-count line; V-numbers and the CICC number on the main path, so BIC-19 still fails: K5) | 5 → 5 carried (107 parts in one list; UX-12) |
| **D4 Forms (3)** | n/a | 6 → 6 carried (K7) | n/a | 5 → 5 carried (K7) | 5 → 5 carried (K7) |
| **D5 Errors (2)** · error recovery (N9), prevention (N5); WCAG 3.3.1, 3.3.3 | 7 → 7 carried (K7) | 6 → 6 carried (K7) | 7 → 7 carried (K7) | 6 → 6 carried (K7) | 7 → 7 carried (K7) |
| **D6 Feedback (1.5)** · visibility of status (N1); WCAG 4.1.3 | 5 → 5 carried (K7) | 6 → 6 carried (K7) | 7 → 7 carried (K7) | 5 → 5 carried (K7) | 5 → 5 carried (K7) |
| **D7 Help (1.5)** · help and documentation (N10) | 7 → 7 carried (K7) | 6 → 6 carried (K7) | 6 → 6 carried (K7) | 6 → 6 carried (K7) | 6 → 6 carried (K7) |
| **D8 Consistency (1.5)** · consistency and standards (N4) | **7 → 8.** Title weight 700 → 600, now the same as the other four; one radius set; one type scale | 6 → 7 (button heights 24/32/36; one radius set). Below 8: two frames remain, Content with a menu and Cases without one, so the left edge is 248 vs 24 (PL-22a layout decision, K1) | 6 → 7 (left edge 208 → 24, the same as S-D). Below 8: same two-frame reason (K1) | 4 → 6 (one scale, one radius set, full column). Below 8: several chip, badge and panel styles on one page; 7 button heights (K2, K5) | **7 → 8.** The same chip size, radius and badge as staff pages; a 640 reading width |
| **D9 Navigation (2)** · where am I (N1); WCAG 2.4.8 (AAA, as guidance), 2.4.11 | 7 → 7. Crumbs and release state now share one 40 px row and the title rises 63 px, but that row is a CSS fake (K1), and the "Acting as" change of person stays (K6) | 7 → 7 (same, K1, K6) | 6 → 6 (the where-line is now a 40 px row; same content; K1, K6) | 6 → 6 (Back + crumbs + the cross-area link in one row; K1, K6) | 7 → 7 (K1, K6) |
| **D10 Accessibility (1.5)** · WCAG 2.2 AA floor | 8 → 8 (axe 0/0 at 1440 and 375; target floor 24 met in `main` after pass 3) | 7 → 7 (axe 0/0. Below 8, carried: round 2's keyboard findings, not re-walked here; K7) | 8 → 8 (axe 0/0) | 7 → 7 (axe 0/0; carried keyboard and focus findings from round 2; K7) | 8 → 8 (axe 0/0) |
| **D11 Responsive (1)** · WCAG 1.4.10 | 7 → 7 (375: no sideways scroll) | 3 → 3 (375: sideways scroll before and after: K4) | 7 → 7 (no sideways scroll) | 5 → 5 (re-measured: no sideways scroll at 375 (round 2: 3), but 210 px of chrome before the title and a crumb line wrapping to 3 lines: K1, K5) | 8 → 8 |
| **D12 Speed (1)** | 8 → 8 carried | 8 → 8 carried | 8 → 8 carried | 4 → 4 carried (K7: UX-17) | 8 → 8 carried |
| **D13 Empty and loading (1)** | 9 → 9 carried | 7 → 7 carried (K7) | 8 → 8 carried | 6 → 6 carried (K7) | 7 → 7 carried (K7) |
| **D14 Trust (2)** | 7 → 7 (Sample still marked once per page: header badge instead of the band) | 6 → 6 carried (K7) | 7 → 7 | 6 → 6 carried (K7) | 6 → 6 carried (K7) |
| **Weighted (§4)** | **6.7 → 7.0** | **6.0 → 6.2** | **6.8 → 7.5** | **5.1 → 5.4** | **6.5 → 6.7** |

## Against the bar set for this early look (every scored dimension ≥ 8, none under 6)
* **The dimensions a stylesheet can move (D1, D8, D10, D11)** reach 8 on S-A (D1, D8, D10), S-C (D1, D10), and S-E (D1, D8, D10, D11). Under 8 after: S-B D1 7 (K4, K2), D8 7 (K1), D10 7 (keyboard, carried), D11 3 (K4); S-C D8 7 (K1); S-D D1 7 (K2, K5), D8 6 (K2, K5), D10 7 (carried), D11 5 (K1, K5); S-A D11 7 (narrow layout, carried).
* **Under 6 after (each needs code):** S-A D6 5; S-B D3 5, D11 3; S-D D2 5, D3 3, D4 5, D6 5, D11 5, D12 4; S-E D3 5, D4 5, D6 5. Each names K1-K7 in its cell. None of them is a look problem, so no stylesheet will lift them.
* **What the early look proves:** the §6 token set alone lifts D1 by 1 to 2 points on 4 of 5 screens and D8 by 1 to 2 on 4. It also removes every BIC-19 type-size failure, ends 4 of 5 radius sets, and brings the page title 30 to 63 px up, with axe unchanged at 0/0 and no 375 px regression. The rest of the gap to the stop line is the K-rows, mostly K5 (the case page) and K4 (Program structure).
