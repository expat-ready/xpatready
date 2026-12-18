Title: screens: R1.80 CL-C — bug cluster C, the Shell frame: one helper for tab titles, area names and short names, a skip link, and /help in named groups (QA-1128); the frame's wiring as a patch note

## What and why
Brief CL-C (bug cluster C, the Shell frame; `night/briefs/2026-12-18-2.md` on `lead/2026-12-18-l21b`, newest "Refreshed" block: Lead 21, 21:04 IST). Root cause: `components/frame.tsx` builds the tab title, the area's name and the person's name inline, and has no skip link. The frame is held tonight (UI-1b https://github.com/expat-ready/xpatready/pull/7785, then UI-4b https://github.com/expat-ready/xpatready/pull/7786; P-1078, one lane per file), so this PR builds the shared code in new files and fixes the one row that needs no frame:

* `web/src/lib/page-title.ts` (new): `pageTitle(page, area)` ("Home · ExpatReady", "Clients · ExpatReady · Cases"), `usePageTitle`, `appTitle`, `AREA_NAMES` (each area's one on-screen name; the set-up area is "Content"), `shortName(words, kind)` ("Alex Sample" → "Alex S."; with `kind` "role", a role's label such as "Case Manager" always stays whole; "Case officer" and "Client A" stay whole too).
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
* This branch (after the fresh review's fixes), `tests/check_cluster_c_shell_frame.ts` on a fresh isolated copy each time (`isolated.sh cl_c 4491 start AI_LIVE=off PLATFORM_IDENTITY=local`, started and stopped in the same command): run 1 **22/22, exit 0**; run 2 **22/22, exit 0**. New since round 2: the role-label line (QA-1331) and the skip link by behaviour with the app's own CSS at both widths (QA-1427: out of sight until focused, then `position: fixed`, in view, 44 px tall; Enter puts focus on `<main>`). Before that, 19/19 twice on a177ca4e80.
* Pure part with main's files after the fixes: **0/10**. The browser lines run at 1440 and 390 px; axe (WCAG 2.2 A/AA, whole page) **0** at both widths; no sideways scroll at 390.
* `run-suites.sh --only "check_cluster_c_shell_frame.ts check_pl9_help.ts check_adopt04_chunks.ts check_pf18s_help_browser.ts check_copy_c1_shell_words.ts"`: 19/19, 164/164, 12, 30/30, 17/17, each by its usage line. `--changed` chose all 447 suites (a new `lib/` file reads as shared by every page), so per `/next` §4 only the touched files' suites ran here; the PR's GitHub check runs the rest.
* Main's files (help-page.tsx from origin/main, the two new files removed; same check, fresh copy): **6/19, exit 13**. Every row line fails: QA-1314 ×3, QA-1303, QA-1331, QA-426, QA-1427, QA-1128 ×2 pure and ×2 at each width ("lists":[{"label":"","links":14}]). The 6 that pass on main are guards that must hold on both: no sideways scroll, axe 0, `/help#<id>` focus, at each width.
* `npm run typecheck`: no new type errors (15 known). eslint on the four files: 0. `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `count-any.mjs --against origin/main`: 413 = base.
* Walk at 1440 and 390 px (`product/screens/CL-C/screenshots/help-1440.png`, `help-390.png`, git-ignored): five named lists at the top (three columns at 1440, one at 390), each group's entries below under its h2. First Tab still lands on the first topic (the skip link is not wired yet).

Mutation: the check's own line "QA-1128 (mutation)" feeds `helpGroups` nine entries of one group and demands 7 + 2 with the second numbered: with `MOST_IN_GROUP` set to 99 the line fails (one group of 9; run: 8/9, exit 1; reverted). Main's files (above) fail every row line.

## Frame wiring (patch note for after UI-4b merges; `components/frame.tsx`, `modules/platform/frame.tsx`, `App.tsx`)
By anchor, not line number (UI-1b and UI-4b move the lines). About 15 minutes; then the check gains browser lines for QA-1314, QA-1427, QA-1331 and QA-426.
1. `components/frame.tsx` imports: `import { SkipLink, MAIN_ID } from "./skip-link";` and `import { APP_NAME, pageTitle, usePageTitle } from "@/lib/page-title";`; replace `export const APP_NAME = "ExpatReady";` with `export { APP_NAME };` (callers keep their import). Keep `appName` and `tabName` for their callers, written as `appName = (area) => \`${APP_NAME} · ${area}\``.
2. QA-1427: first child of the root `<div … data-frame={area}>`, before `<header>`: `<SkipLink />`. The `<main className="min-w-0 flex-1 …">` gains `id={MAIN_ID} tabIndex={-1}`, `outline-none` and `scroll-mt-14` (the check's QA-1427 lines set the same id and tabindex) (its top stays clear of the 56 px sticky header). The same two lines in each page or frame with its own `<main>`: `modules/portal/frame.tsx`, `modules/front-office/public-sign/frame.tsx`, `modules/front-office/booking-public/frame.tsx`, `modules/client-money/pay/pay-page.tsx`, `modules/front-office/sales/web-form-page.tsx` (PlatformFrame draws `Frame`, so it gets it from there). Check: on Clients, first Tab = "Skip to main content", Enter → focus on `main#main-content`, next Tab inside the page.
3. QA-1314: replace the title `React.useEffect` (the one with `staffTab`) by `usePageTitle(page, area === "cases" ? "cases" : "outside", shown && (area === "cases" || staffTab));`. Same words as today for Cases; a firm page reads "Home · ExpatReady". Note: main already has a QA-1314 branch in that effect (BASICS-SWEEP-NAV N2), so a retest may find the firm tabs fixed already; the hook makes it one rule.
4. QA-1303: `App.tsx`'s `title="Content"`, `tabName(here.label, "Content")` and `appName("Content")` read `AREA_NAMES.studio` / `pageTitle(here?.label, "studio")`; `where.ts`'s `HOME` label and its four `"Content"` crumbs (the `content` and empty-path cases, and the two combination crumbs) read `AREA_NAMES.studio`. Also `help-entries.ts`'s "release-pin" says `where: "Set-up › a combination"` while /help groups it under "Content" (reviewer, Pre-existing): retest with QA-1303. "Immigration programs" is not in `web/src` on main ec1e19bec3 (grep), so that part looks already gone: retest.
5. QA-1331: `modules/platform/frame.tsx`'s `[data-staff-name]` span: keep `title={personWords(pageWho)}`, and compute `const words = personWords(pageWho), kind = words === pageWho.displayName.trim() ? "name" : "role";` and draw `<span className="sm:hidden" aria-hidden>{shortName(words, kind)}</span><span className="max-sm:sr-only">{personWords(pageWho)}</span>` inside it, so 390 px shows "Alex S." and a screen reader the full name. UI-4b (#7786) rewrites this header: put it in UI-4b's version.
6. QA-426: the person picker's `<select>` keeps `{p.name}` (the simulated names are role words and stay whole through `shortName`); give the `<label data-person-picker>` `max-sm:min-w-32` so "Configuration author" is not cut to "C…". Local copies only (never in recording).
7. QA-1460 (the staff menu at 390 px) is UI-4b's phone menu drawer, not this note.

Duplicate check: searched origin/main ec1e19bec3 at about 22:20 IST 18 Dec: branches (`claude/bug-cluster-*`: a, b, g, s only), 66 open PRs by title for every row id and by file for help-page.tsx, page-title.ts, skip-link.tsx and the check; none.
Docs read: none (no new library API; React `useEffect`, `react-dom/server` `renderToStaticMarkup` and Playwright/axe calls as the studio's other checks use them).
Card unchanged: entries added in `web/src/MODULE.rows/CL-C.md` and `web/src/components/MODULE.rows/CL-C.md`.

On the demo: open /help: five named groups of topics.
Cost: US$0, live AI off, never :4400.

## Review
Round 1 (fresh screen-reviewer, read-only) on 18525cbe546e2a878aa928c5ac27fcd004193b92: **0 Important, 3 Nit, 1 Pre-existing. Approve.** check 19/19 on :4491; own walk at 1440, 1024, 400 and 720 px at 200 % zoom.
* Nit 1 (check labels read as if the rows were fixed): fixed, the helper lines now say "(helper; on screen after the frame wiring)".
* Nit 2 (the skip link's `scrollIntoView` would put `<main>` under the sticky header): fixed, plain `focus()` and `scroll-mt-14` in wiring step 2.
* Nit 3 (wiring note missed two pages with their own `<main>` and undercounted `where.ts`'s crumbs): fixed in the note.
* Pre-existing (help-entries' "Set-up" vs the group "Content"): noted in wiring step 4 for the QA-1303 retest; `help-entries.ts` is outside this PR's files.

Round 2 (same reviewer, the diff since 18525cbe546e) on a177ca4e80fae22b3a524cac135d6bf5713a18a2: **0 Important, 0 Nit. Approve.** All three Nits fixed; no condition weakened. The check on a177ca4e80: 19/19, exit 0, twice on fresh isolated copies.

Reviewer: Approve a177ca4e80fae22b3a524cac135d6bf5713a18a2 (posted on the PR)

Fresh reviewer (whole head, REVIEW.md §6) on fcb6d2b5cf0ce6d611307d5cb158c523c13c0c4e: **1 Important, 2 Nit. Changes.** Its report: `product/screens/CL-C/review-fresh.md`.
* Important 1 (`shortName` cut title-case role labels: "Case Manager" → "Case M.", which personWords passes for a person with no plain name): fixed. `shortName` takes `kind`, "role" never cut; wiring step 5 passes "role" when personWords fell back to a role. New check line over every ROLE_WORDS label: FAIL on the old code ("Case M.", "Case O."), PASS now.
* Nit 2 (/help set its tab title inline): fixed, `usePageTitle("Help")`.
* Nit 3 (`sr-only`/`focus:not-sr-only` against `focus:fixed`, and the check read class names): fixed. The link is always `fixed` and moved off-screen until focus (one position rule), and the check now tests behaviour in the browser with the app's CSS.

Fresh reviewer, round 2 (diff only): `git diff fcb6d2b5cf0c..2adaa111d82b`, head 2adaa111d82bc22a7b696022f731be7250326e2d

**0 Important, 0 Nit, 0 Pre-existing (new).** I read only the diff. Each round-1 finding is checked below.
* Important 1 (`shortName` cut role labels): **fixed, root cause.** `page-title.ts:50` takes `kind`, and "role" never cuts the words. Capital letters cannot tell a role from a name, so the caller now says which it is. Wiring step 5 (PR body) sets `kind` to "name" only when `personWords` returned the trimmed `displayName`, which is its plain path (`header-identity.ts:29-31`), and to "role" otherwise. The new check line runs every `ROLE_WORDS` label through `kind` "role". On the old code it fails ("Case M.", because the old function ignores the second argument), and it passes now: `["Owner","Admin","Case Manager","Case Officer","Billing and finance","Read only","Sales / Intake"]`.
* Nit 2 (inline tab title): fixed. `help-page.tsx:48` now calls `usePageTitle("Help")`. The words are the same ("Help · ExpatReady"), and leaving the page now gives the tab back the app's name.
* Nit 3 (two utilities both setting `position`; the check read class names): fixed. `skip-link.tsx:23` is always `fixed` and sits `-translate-y-[200%]` off-screen until `focus:translate-y-0`, so one rule sets `position`. The new browser line (`check_cluster_c_shell_frame.ts:100-113`) puts the markup into live /help with the app's CSS. It checks four things: the link is out of sight before focus; on focus it has `position: fixed`, is in view and is 44 px tall; Enter moves focus to `main#main-content`, set as in wiring step 2.
* Rerun on a fresh isolated copy at :4492 (stopped after): **22/22, exit 0**. Both QA-1427 lines read `{"hiddenBefore":true,"pos":"fixed","inView":true,"height":44,"mainFocused":true}` at 1440 and 390 px. The /help lines and axe 0 still pass at both widths.
* Also in the diff: the PR body's records and this file as committed. They are records and match what I wrote.

Journey score unchanged: 9.5/10, pass. The /help journeys are untouched apart from the title hook. No Important is open.

Fresh reviewer: Approve 2adaa111d82bc22a7b696022f731be7250326e2d (posted on the PR, with the `Reviewer: Approve` line for the gates). The round 2 notes live here, not in `screens/CL-C/review-fresh.md`, so the approved head keeps its approval (a qa/reviews-only commit is a records tail).

CI's `fast` job failed on 6f885dcad1: a comment in `web/src/lib/page-title.ts` named the set-up module's internal name, which the PL-15 plain-words scan bans anywhere in `web/src`. Fixed in 448e5c091e (comment reworded; `check_pl15_one_name.ts` 6/6, `check_ir9_plain_words.ts` 21/21).

Second fresh reviewer (whole head, REVIEW.md §6, did not build or review this PR before) on 448e5c091ed67192cbb1691555325a543823aa7f: **0 Important, 0 Nit, 0 Pre-existing (new). Approve.** Check 22/22, exit 0, on a fresh isolated copy at 1440 and 390 px (skip link `{"hiddenBefore":true,"pos":"fixed","inView":true,"height":44,"mainFocused":true}` at both; axe 0; no sideways scroll; H1 > H2 > H3). Own walk of /help at 1440, 1024, 512 at 2x and 400 px: ready in 0.45 to 0.60 s, no console errors, tab "Help · ExpatReady", and leaving for /trust retitles the tab "Trust · ExpatReady". Journey score 9.5/10, pass (half a point for the "Set-up" wording of help-entries' release-pin, already noted for the QA-1303 retest). Posted on the PR as `Reviewer: Approve 448e5c091ed67192cbb1691555325a543823aa7f`.

Lead 21 on the PR (18 Dec): yes to both questions below.

## Questions
1. Question for the tech lead: QA-1303 expects "Pathway Configurator" on screen, but PRODUCT §4 and P-926 (and P-984) say that name is internal only and the set-up area reads "Content" on screen. Recommendation: one on-screen name, "Content" (`AREA_NAMES.studio`), as built; the row closes on "one name, and no link from the firm's pages" (the link part is already on main: `frame.tsx`'s "Content" link shows only to a Studio person). Taken, since it can be undone in one line.
2. Question for the tech lead: QA-1128 has three parts; this PR fixes only /help. Recommendation: the qa retest lane closes the /help part and keeps the row open for the staff-nav parts until UI-2 (#7677) and UI-4b (#7786) merge.
