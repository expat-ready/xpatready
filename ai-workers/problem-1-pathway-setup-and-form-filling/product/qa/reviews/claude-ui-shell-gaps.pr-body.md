Title: design: UI-SHELL-GAPS — gap round on the UI-SHELL-POLISH concept (§13, 1 Blocker, 7 Majors fixed in place; mockups re-shot)

## What and why
Row UI-SHELL-GAPS (P-1079), stage DESIGN, no app code. The founder judged all 8 UI-SHELL screens OK (P-1078), then asked for a gap round: "find the best in class industry framework for everything which is proven and then copy it in an aesthetic way".

A fresh challenger checked every element against three sets:
* our rules: EXPERIENCE, STANDARDS, TEAM-PATTERNS, P-993, P-994, P-1019, P-1052, P-1059, P-1060, P-1063;
* WCAG 2.2 AA and the Nielsen heuristics;
* Carbon, Polaris, Material 3, GOV.UK and Stripe, each cited with URL and date.

Where a source could not be read, the concept says "No source found".

## What changed
* `concept.md` §12, copied verbatim from `lead/2026-12-17`: the look-OK and the answers.
* `concept.md` §13, the ranked gap table: G1 Blocker (phone reflow), 7 Majors, 12 Minors. It also lists the changed screens for the founder's look (P-1052), the sources, what is sound, and 2 founder questions (QG-1 tab row on phones, QG-2 unread dot colour).
* Fixes written in place in §2, §3, §8 and §11, so the build lanes read one concept. They cover one primary per view, crumbs, focus ring, scroll padding, spacing scale, the hub labels and the billing card, and the tab row and drawer targets. Headings stay Inter (founder, 17 Dec ~22:0x IST).
* `design/mockups/shell.html` redrawn, and every PNG re-shot at 1440, 390 and 375 (Playwright, scale 1). New shots: `leads-empty-*`, plus `q2-drawer-*-375` for question QG-1.
* `challenge.md`: a gap-round entry.

## Checks
* `product/tools/check-docs.sh`: docs OK.
* Reflow probe on every mockup page: scrollWidth = viewport at 320 and 375. The Documents tab was 398 before G1.
* No app code, no font files, no personal names.

## For the founder
Look again only at the screens §13 lists. Answer QG-1 and QG-2; the recommendation is marked first in each.

Reviewer line: given by a fresh reviewer session, not by this lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpC6AunBcJJRsvi7Bz
