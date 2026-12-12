Title: evidence: PL-22a early look — review round 1 fixes on #6647 (scores against round 2, 375 px touch targets kept, ledger P-407 and P-456 (3))

No migration; no shared contract changed. Records only (`product/screens/PL-22a/` and this body file).

## Explainer
What changed: #6647 (the PL-22a early look) merged from the records queue while its independent review was still running. The review asked for changes. This PR makes them: the audit's scores now show round 2's values next to every re-scored before, and S-A's polish and consistency are scored 7, not 8. Every score under 8 now names its code change, and three numbers are corrected. The button rule in the injected stylesheet no longer shrinks phones' 44 px touch targets; the after shots were taken again. The ledger gains the two decisions it lacked (P-407, P-456 (3)).
Why: the founder's early look must not overstate what the token set does. The founder decides PL-22a on these scores and shots.
What could break: nothing in the app (records only).

## The five screens: after (re-taken)
S-A Immigration programs
![S-A after](https://github.com/expat-ready/xpatready/raw/claude/evidence-pl22a-review-179708029827477/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-A-after.png)
S-B Program structure
![S-B after](https://github.com/expat-ready/xpatready/raw/claude/evidence-pl22a-review-179708029827477/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-B-after.png)
S-C Cases list
![S-C after](https://github.com/expat-ready/xpatready/raw/claude/evidence-pl22a-review-179708029827477/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-C-after.png)
S-D Case page
![S-D after](https://github.com/expat-ready/xpatready/raw/claude/evidence-pl22a-review-179708029827477/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-D-after.png)
S-E Client questionnaire (as Client A)
![S-E after](https://github.com/expat-ready/xpatready/raw/claude/evidence-pl22a-review-179708029827477/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-E-after.png)


## Before → after scores
| Screen | Weighted (round 2) | D1 Polish (round 2) | D8 Consistency | D3 Load | axe serious + critical (1440 / 375) |
|---|---|---|---|---|---|
| S-A Immigration programs | 6.7 → 6.9 (6.8) | 6 → 7 (7) | 7 → 7 | 6 → 6 | 0 / 0 → 0 / 0 |
| S-B Program structure | 6.0 → 6.2 (6.0) | 6 → 7 (6) | 6 → 7 | 5 → 5 | 0 / 0 → 0 / 0 |
| S-C Cases list | 6.8 → 7.5 (7.3) | 6 → 8 (7) | 6 → 7 | 6 → 9 | 0 / 0 → 0 / 0 |
| S-D Case page | 5.1 → 5.4 (4.8) | 5 → 7 (4) | 4 → 6 | 3 → 3 | 0 / 0 → 0 / 0 |
| S-E Client questionnaire | 6.5 → 6.7 (6.6) | 6 → 8 (8) | 7 → 8 | 5 → 5 | 0 / 0 → 0 / 0 |

All 14 dimensions per screen, each with its evidence, are in `audit.md`. Before, D1 is capped at 6 on four screens (and D3 on S-C) because a type size is off the team scale (BIC-19: 11 and 13 px). After, every size is 12/14/16/18/24, every panel holds at most 3 sizes, radii are 4/8/full, and the page title rises 16 to 63 px. The befores are re-scored on today's main, and round 2's values (5 Dec) are in brackets: against round 2, D1 does not move on S-A and S-E, because the re-scored before carries the BIC-19 cap that the after removes.
**Against the bar (every dimension ≥ 8, none under 6):** not met by CSS. Every cell under 8 names its code change (K1-K7 in `audit.md`). The biggest are K5, the case page becoming a case home (UX-13; S-D D2 5, D3 3), K4, Program structure's repeated retire line and its 375 px sideways scroll (S-B D3 5, D11 3), and K1, one real context row in the frame (D9 on all five). D4-D7 and D12-D14 are carried from round 2 (5 Dec) because no stylesheet moves them.

## Review findings, each answered once
* Reviewer round 1 on f6dd6cf9e8, Changes (7 Important, 3 Nit, 1 Pre-existing; `screens/PL-22a/review.md`).
  * I1 (before-scores re-scored without showing round 2): fixed. Each re-scored cell and the weighted row carry round 2's value, and the lifts are stated against both.
  * I2 (S-A D1 and D8 at 8 not supported): fixed, now 7 and 7 (K3, K2, K1); weighted 6.9.
  * I3 (four cells under 8 named no change): fixed (S-A and S-C D11: K7 and UX-9; D14: K7, UX-7 and UX-23).
  * I4 (numbers): fixed (S-B 412 → 412 words; S-D 5 button heights after; the title rises 16 to 63 px).
  * I5 (K6 misread P-456 (3)): fixed. The "Acting as" picker is the allowed role picker, so K6 is now S-E's tab title.
  * I6 (the button rule shrank 375 px touch targets): fixed. The rule now applies from 768 px up, in the utilities layer, and the after shots were re-taken (S-D keeps 42/40 px, S-E 40 px at 375).
  * I7 (ledger missing P-407 and P-456 (3)): fixed (PC-13, PC-14).
  * N1 (focus ring): fixed (A-03 and conflict 8 now say two widths are built). N2: fixed (per-panel count at 1024 too: same result). N3: fixed (the S-E column measure is named).
  * P1 (S-B sideways scroll at 375): pre-existing, named as K4.

## Question for the founder (one, unchanged from #6647)
**Where does "where am I" live?** (a) **One 40 px context row under the header, carrying the crumbs and the release state (Recommended).** The after shots fake this. The header has no free room on Content pages at 1440, as pass 1 showed (the crumbs collided with the demo badge), and one row keeps the crumbs next to the draft and release line that Content needs anyway, within §6's chrome budget. Or (b) the crumbs move into the header itself, as TEAM-PATTERNS says (PL-21 Question 3). That needs the header to give up width (the area name, or the "Acting as" picker moving behind the Demo menu). Either way the rest of the token set is the same; reply "yes" for the look as shown, or name one change.

## Review findings, each answered once
* Reviewer round 1 on f6dd6cf9e8, Changes (7 Important, 3 Nit, 1 Pre-existing; `screens/PL-22a/review.md`).
  * I1 (before-scores re-scored without showing round 2): fixed. Each re-scored cell and the weighted row carry round 2's value, and the lifts are stated against both.
  * I2 (S-A D1 and D8 at 8 not supported): fixed, now 7 and 7 (K3, K2, K1); weighted 6.9.
  * I3 (four cells under 8 named no change): fixed (S-A and S-C D11: K7 and UX-9; D14: K7, UX-7 and UX-23).
  * I4 (numbers): fixed (S-B 412 → 412 words; S-D 5 button heights after; the title rises 16 to 63 px).
  * I5 (K6 misread P-456 (3)): fixed. The "Acting as" picker is the allowed role picker, so K6 is now S-E's tab title.
  * I6 (the button rule shrank 375 px touch targets): fixed. The rule now applies from 768 px up, in the utilities layer, and the after shots were re-taken (S-D keeps 42/40 px, S-E 40 px at 375).
  * I7 (ledger missing P-407 and P-456 (3)): fixed (PC-13, PC-14).
  * N1 (focus ring): fixed (A-03 and conflict 8 now say two widths are built). N2: fixed (per-panel count at 1024 too: same result). N3: fixed (the S-E column measure is named).
  * P1 (S-B sideways scroll at 375): pre-existing, named as K4.

## What and why
Item: none (the tech lead's brief, Lead 12, 12 Dec; the founder's added scope A630). Follow-up to #6647, which merged at f6dd6cf9e8 before the review finished.
Duplicate check: searched open PRs and branches for "PL-22a" and "early-look" (12 Dec ~18:3x IST); only #6647 (merged) and #6633 (PL-10, the token file); none.

## Plan
1. Fix I1-I7 and N1-N3 from `screens/PL-22a/review.md` (committed here).
2. Take the after shots again at 1440 and 375 with the fixed stylesheet; run the per-panel count at 1024 too.

## Done when; stop after 3 tries
Done when: each finding in `review.md` is answered once above, `audit.md`'s every after score under 8 names its code change, the 375 px after shots keep the app's touch sizes (`measurements.md`: S-D 42/40 px, S-E 40 px, as in the before), and the reviewer approves this head (diff-only re-review since f6dd6cf9e8).
Stop after 3 tries.

## Checks and results
* `node shoot.cjs after` at 1440 and 375 (from `design/early-look/method.md`): exit 0; axe 0 serious, 0 critical on all 5 screens.
* `node panels.cjs` at 1440 and 1024, before and after: exit 0; every panel after holds ≤ 3 sizes, all on the scale.
* Push guard: clean.

On the demo: nothing changes. Cost: US$0. Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS3k2pqbQeV4XEBJcD
