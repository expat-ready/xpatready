Title: screens: R1.80 CL-C — bug cluster C, the Shell frame: one helper for tab titles, area names and short names, a skip link, and /help in named groups (QA-1128); the frame's wiring as a patch note

## What and why
Brief CL-C (bug cluster C, the Shell frame; `night/briefs/2026-12-18-2.md` on `lead/2026-12-18-l21b`, newest "Refreshed" block: Lead 21, 21:04 IST). Root cause: `components/frame.tsx` builds the tab title, the area's name and the person's name inline, and has no skip link. The frame is held tonight (UI-1b https://github.com/expat-ready/xpatready/pull/7785, then UI-4b https://github.com/expat-ready/xpatready/pull/7786; P-1078, one lane per file), so this PR builds the shared code in new files and fixes the one row that needs no frame:

* `web/src/lib/page-title.ts` (new): `pageTitle(page, area)` ("Home · ExpatReady", "Clients · ExpatReady · Cases"), `usePageTitle`, `appTitle`, `AREA_NAMES` (each area's one on-screen name; the set-up area is "Content"), `shortName` ("Alex Sample" → "Alex S."; role names such as "Case officer" and short names such as "Client A" stay whole).
* `web/src/components/skip-link.tsx` (new): `<SkipLink />`, "Skip to main content" to `#main-content`, hidden until focused, moves focus into `<main>`.
* `web/src/modules/platform/help/help-page.tsx`: /help's 14 topic links come in 5 named groups of at most 7 (Plans and signing up 2, Home and front office 5, Cases 5, Content 1, My account 1); the entries below follow the same groups (group h2, entry h3). A group is a run of entries next to each other in HELP, so the list's order and PL-9 H4 are kept; a new entry with no group joins "More topics", never dropped.
* `tests/check_cluster_c_shell_frame.ts` (new): one line per row, pure part and a browser part at 1440 and 390 px.

Fixes QA-1128 (the /help part: grouping. Its staff-nav parts, "Firm settings" with 17 entries and no menu button at 375 px, are the menu's: UI-2 https://github.com/expat-ready/xpatready/pull/7677 and UI-4b's phone drawer; retest after those.)
Prepares, fixed on screen only when the frame wiring below lands: QA-1314, QA-1303, QA-1427, QA-1331, QA-426. Not in this PR: QA-1460 (the staff menu at 390 px: UI-4b's phone menu drawer, #7786); QA-1130 (closed on retest in https://github.com/expat-ready/xpatready/pull/7784, not touched).

## Plan
1. Duplicate check. 2. Helpers in new files with the check's pure lines. 3. /help grouping with its browser lines. 4. Check on a fresh isolated copy twice at 1440 and 390 px; fails on main. 5. Frame wiring patch note. 6. Fresh reviewer. 7. Label.

## Done when; stop after 3 tries
`tests/check_cluster_c_shell_frame.ts` passes twice on a fresh isolated copy (exit 0) at 1440 and 390 px and fails on main for every row in scope; axe 0 on /help at both widths; CI green; a fresh Opus reviewer approves the head; the frame wiring note is below. Stop after 3 tries on any step.

## Explainer
A person opening /help saw 14 equal links in one block. Now they see five short labelled lists, each under its group's name, and each group's entries below under that name. Tonight nothing else on screen changes: the helpers wait for the frame's wiring.

## Checks and results
* Pure part (no server): pending.
* Browser part, fresh isolated copy: pending.
* Main: pending.

Mutation: pending.

## Frame wiring (patch note for after UI-4b merges; `components/frame.tsx`, `App.tsx`)
pending

Duplicate check: searched origin/main ec1e19bec3 at about 22:20 IST 18 Dec: branches (`claude/bug-cluster-*`: a, b, g, s only), 66 open PRs by title for every row id and by file for help-page.tsx, page-title.ts, skip-link.tsx and the check; none.
Docs read: none (no new library API; React `useEffect`, `react-dom/server` `renderToStaticMarkup` and Playwright/axe calls as the studio's other checks use them).
Card unchanged: entries added in `web/src/MODULE.rows/CL-C.md` and `web/src/components/MODULE.rows/CL-C.md`.

On the demo: open /help: five named groups of topics.
Cost: US$0, live AI off, never :4400.

## Questions
pending
