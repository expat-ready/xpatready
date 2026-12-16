Title: evidence: PL-22a early look — five before/after pairs with the §6 token set, a UI decision ledger, and the five screens scored on the D1-D14 rubric

No migration; no shared contract changed. Records only: no product code, no test, no app file (`product/screens/PL-22a/` and this body file).

## Explainer
What changed: the founder's early look for PL-22a (the app-wide visual system) is now in the repository, ready for a "yes" or one change. It has three parts. (1) Five before/after pairs at 1440 × 900 of PL-21's five screens on the same finished story. The after is the app with one stylesheet injected in the page (design/production-look-patterns-2026-12.md §6's token set), with no source changes. (2) `ui-decision-ledger.md`: every UI decision so far, latest wins, with superseded rows marked and duplicates and conflicts named. (3) `audit.md`: the five screens scored before and after on the 14-dimension rubric with axe-core counts, and for every score left under 8, the code change that would move it.
Why: the founder's early look gates PL-22a (autonomy plan A628 item 1: without it, UI-complete moves past Tue 15 Dec), and the founder asked (A630) for the ledger, the scored audit and the method alongside the screenshots, not the screenshots alone.
What could break: nothing in the app. The files are records; the stylesheet is not loaded by the app.

## The five screens: after (with the §6 token set)
S-A Immigration programs
![S-A after](https://github.com/expat-ready/xpatready/raw/claude/magical-bardeen-z0s2at/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-A-after.png)
S-B Program structure
![S-B after](https://github.com/expat-ready/xpatready/raw/claude/magical-bardeen-z0s2at/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-B-after.png)
S-C Cases list
![S-C after](https://github.com/expat-ready/xpatready/raw/claude/magical-bardeen-z0s2at/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-C-after.png)
S-D Case page
![S-D after](https://github.com/expat-ready/xpatready/raw/claude/magical-bardeen-z0s2at/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-D-after.png)
S-E Client questionnaire (as Client A)
![S-E after](https://github.com/expat-ready/xpatready/raw/claude/magical-bardeen-z0s2at/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/PL-22a/design/early-look/S-E-after.png)

The before shots sit next to them (`S-?-before.png`), the 375 px pairs are in `375/`, and `design/early-look/index.md` gives one line per pair: what changed, and what CSS alone could not show.

## Before → after scores (rubric `design/ux-2026-11-11/01-rubric.md`, weighted §4)

| Screen | Weighted | D1 Polish | D8 Consistency | D3 Load | axe serious + critical (1440 / 375) |
|---|---|---|---|---|---|
| S-A Immigration programs | 6.7 → 7.0 | 6 → 8 | 7 → 8 | 6 → 6 | 0 / 0 → 0 / 0 |
| S-B Program structure | 6.0 → 6.2 | 6 → 7 | 6 → 7 | 5 → 5 | 0 / 0 → 0 / 0 |
| S-C Cases list | 6.8 → 7.5 | 6 → 8 | 6 → 7 | 6 → 9 | 0 / 0 → 0 / 0 |
| S-D Case page | 5.1 → 5.4 | 5 → 7 | 4 → 6 | 3 → 3 | 0 / 0 → 0 / 0 |
| S-E Client questionnaire | 6.5 → 6.7 | 6 → 8 | 7 → 8 | 5 → 5 | 0 / 0 → 0 / 0 |

All 14 dimensions per screen, each with its evidence, are in `audit.md`. Before, D1 is capped at 6 on four screens (and D3 on S-C) because a type size is off the team scale (BIC-19: 11 and 13 px). After, every size is 12/14/16/18/24, every panel holds at most 3 sizes, radii are 4/8/full, and the page title rises 30 to 63 px.
**Against the bar (every dimension ≥ 8, none under 6):** not met by CSS. Every cell under 8 names its code change (K1-K7 in `audit.md`). The biggest are K5, the case page becoming a case home (UX-13; S-D D2 5, D3 3), K4, Program structure's repeated retire line and its 375 px sideways scroll (S-B D3 5, D11 3), and K1, one real context row in the frame (D9 on all five). D4-D7 and D12-D14 are carried from round 2 (5 Dec) because no stylesheet moves them.

## Method, and why
* **How:** an isolated copy of `origin/main` 529f51a041 (`isolated.sh pl22a 4466`), the finished story (`demo-golden.sh 4466`: PASS), and Playwright Chromium at 1440 × 900 and 375 × 900. Actors: Configuration author (S-A, S-B), Case officer (S-C, S-D), Client A (S-E). Before = as is. After = the stylesheet in `design/early-look/method.md` through `page.addStyleTag`. The stylesheet and the scripts (`shoot.cjs`, `panels.cjs`) are committed as fenced blocks in `method.md`, and the raw counts are in `measurements.md`, so the branch stays records only (`records-only.sh`: only .md, images, .txt and .html under `product/`). `bypassCSP` is set in the test browser only so axe can be injected; the app's CSP is unchanged.
* **Why this way:** the early look has to show the §6 tokens on real screens before anyone edits product code (P-223's early look before build). One injected sheet is reversible, costs nothing (US$0, live AI off) and shows the founder exactly what the tokens alone do and what they cannot. The audit measures first (computed font sizes, sizes per panel, radii, button heights, title position, words in view, filled buttons, sideways scroll, axe) so that each score is backed by a measurement, as the rubric's §2 asks.
* **3 passes of the stylesheet:** (1) the §6 tokens. (2) Pass 1 caused sideways scroll at 375 px on S-A, S-C and S-D and one target-size fault, so the chrome and width rules now apply only from 768 px up. (3) A 24 px floor for raw buttons and `h-7` → 32. These went in Tailwind's utilities layer after the floor first shrank S-E's 48 px rows to 38 px.
* **The where-line can only be faked by CSS** (`main > [data-where]`, `frame.tsx`). Without the draft bar it becomes a 40 px row. On Content pages it is laid over the draft bar's empty middle with fixed positioning, which would not scroll away. The "Sample data" badge is a header `::after`. Pass 1 tried the crumbs inside the header itself: on Content they collided with the "Prototype · demo workspace" badge, so there is no free room for them at 1440 today.
* **Not done:** Proxima Nova is not in the app, so headings stay Inter (PL-21 Question 1). Brand colours are unchanged.
* **Folder:** the brief named `screens/PL-22a/early-look/`. `.gitignore:71` keeps images under `screens/` out of git except design boards (`screens/<item>/design/**`, "records, not test output"), so the pairs are in `screens/PL-22a/design/early-look/`.
* **Who scored:** the evidence lane, which wrote the stylesheet but not the screens. P-303 asks for an independent reader; the reviewer re-checks the scores.

## Ledger (`ui-decision-ledger.md`)
115 rows in 10 topics (Type, Colour, Spacing and width, Radius, Controls, Chrome and navigation, Sample marking, Links, Accessibility and widths, Process). Each row cites its DECISIONS P-number or file and line with a short quote, and superseded rows say what replaced them. The ledger names 16 conflicts. Open ones: Proxima Nova vs the app; size 20 (P-994 lists it, EXPERIENCE, W1 and PR #6633's scale do not); crumbs in the header (TEAM-PATTERNS) vs the separate where-line; outside links in a new tab (P-993 (1)) vs GOV.UK and NN/g; radius 12 and spacing steps (PL-21 vs PR #6633); 400 px in the journey-test skill vs 375 (P-794); orange for overdue (EXPERIENCE) vs orange only for "needs you" (P-473); how Sample is marked; and `tokens.css` becoming a generated file in PR #6633. The team's style guide is Mac-only and is cited only where the repo quotes it.

## Question for the founder (one)
**Where does "where am I" live?** (a) **One 40 px context row under the header, carrying the crumbs and the release state (Recommended).** The after shots fake this. The header has no free room on Content pages at 1440, as pass 1 showed (the crumbs collided with the demo badge), and one row keeps the crumbs next to the draft and release line that Content needs anyway, within §6's chrome budget. Or (b) the crumbs move into the header itself, as TEAM-PATTERNS says (PL-21 Question 3). That needs the header to give up width (the area name, or the "Acting as" picker moving behind the Demo menu). Either way the rest of the token set is the same; reply "yes" for the look as shown, or name one change.

## What and why
Item: none (the tech lead's brief, Lead 12, 12 Dec, night 12-13 Dec); founder's added scope A630. Touch: `product/screens/PL-22a/` (new) and this body file.
Duplicate check: searched open PRs and branches for "PL-22a" and "early-look" (12 Dec 17:5x IST, origin/main 529f51a041); none. Two open PRs name PL-22a only in passing: #6633 (PL-10, the token file, head of the PL-10 → PL-22a/b/c chain) and #6571 (runtime). Neither is an early look.

## Plan
1. Before shots and measurements on an isolated copy with the finished story.
2. The injected stylesheet (§6 tokens); after shots; iterate against the measurements and the 375 width.
3. The ledger from the decision sources; the audit on the rubric with axe; the index; this body.

## Done when; stop after 3 tries
Done when: `ui-decision-ledger.md`, `audit.md`, `design/early-look/index.md` and 20 PNGs (10 at 1440 × 900, 10 at 375) are in the PR, each pair on the same story, and every after score is at the bar or names its code change (`audit.md`, K1-K7). The PR body lists the after shots for the founder's yes or one change. Checked by: `node shoot.cjs` (from `design/early-look/method.md`) (exit 0, both modes, both widths, against the isolated copy) and `file design/early-look/*.png` (1440 × 900).
Stop after 3 tries. The stylesheet stopped at pass 3; what remains needs code.

## Checks and results
* `node shoot.cjs before|after <dir> [css] [width]` at 1440 and 375: exit 0, both modes; raw counts in `measurements.md`.
* `node panels.cjs [css]`: exit 0 (in `measurements.md`).
* `zsh studio/tools/isolated.sh pl22a 4466 start` → `demo-golden.sh 4466`: PASS (4 pipeline stages; 3 of 4 filings submitted; no residue names).
* axe-core (the package in `studio/node_modules`): 0 serious, 0 critical on all 5 screens, before and after, at 1440 and 375.
* Push guard: clean.

On the demo: nothing changes (records only; the demo copy on :4400 was not touched).
Cost: US$0 (no model call, live AI off). Context share: this lane's session only.
Docs read: none (no new library API; Playwright `addStyleTag`, `bypassCSP` and axe-core `run` as already used by the repo's browser checks).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS3k2pqbQeV4XEBJcD
