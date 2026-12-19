# CL-C review: bug cluster C, the Shell frame (R1.80), PR #7808, head 18525cbe546e2a878aa928c5ac27fcd004193b92

Round 1, full review of the head. Reviewer did not build it. Root REVIEW.md wins on severity and rounds.

**0 Important, 3 Nit, 1 Pre-existing**

Verdict: **Ship** (Approve). Journey score (reviewer, the one score for this check): **9/10**, pass (report: `journey-test-reviewer-2026-12-18.md`).

## What I checked
* Diff `origin/main...HEAD`: `lib/page-title.ts`, `components/skip-link.tsx`, `modules/platform/help/help-page.tsx`, `tests/check_cluster_c_shell_frame.ts`, two MODULE rows, the PR body. `components/frame.tsx` untouched, as the brief requires (P-1078, one lane per file).
* `tsx studio/tests/check_cluster_c_shell_frame.ts 4491` on the isolated copy: **19/19, exit 0** (1440 and 390 px, axe 0 at both, no sideways scroll, `/help#retainer-check` focuses `h3#retainer-check-h`).
* My own walk of /help (headless, launch options from `acceptance/lib/launch-options.cjs`) at 1440, 1024, 400 px and 720 px at 200 % zoom: no console or page error, ready in about 0.5 s, no sideways scroll, keyboard Tab runs the topic links in list order, clicking "Recording a submission" moves focus to `submission-h`. Screenshots: `screenshots/review-1440.png`, `review-1024.png`, `review-400.png`, `review-720-zoom200.png`.
* Wiring note against main: `components/frame.tsx:23-26` (APP_NAME, appName, tabName), `:116-124` (the QA-1314 title effect with `staffTab`), `:140` root `data-frame`, `:157` `<main>`; `App.tsx:18,157,161`; `components/where.ts:10,49-50,62-63`; `modules/platform/frame.tsx:256,260` (`Frame` drawn by PlatformFrame; `[data-staff-name]` span); `components/frame.tsx:274,284` (person picker). Anchors are right.

## Correctness
* `pageTitle`: empty, whitespace-only, the app's name, the area's own name and the full app title all give the app title alone; `pageTitle("Cases","cases")` equals today's `tabName("Cases","Cases")`, so step 3 of the note keeps Cases' words. Good.
* `shortName`: "Alex Sample" → "Alex S."; role words ("Front office", "Second representative"), "Client A", one word and spaces stay whole; every simulated person stays whole and distinct (check line QA-426). "Jean de la Fontaine" stays whole (lower-case particle) — acceptable, documented.
* `helpGroups`: runs of adjacent entries, so the flat order equals HELP (PL-9 H4 kept, check_pl9_help does not depend on h2); a run over 7 splits and is numbered; an unknown id goes to "More topics", never dropped; the mutation line proves the split. Slugs `help-group-*` cannot clash with entry ids.
* Outline H1 > H2 (group) > H3 (entry), no skipped level; nav labels are `<p>` + `aria-labelledby`, so no duplicate headings. Nested `section`s with names add region landmarks; axe 0.
* Check honesty: the module loader turns a missing file into FAIL, not a crash, so every row line fails on main (builder's run: 6/19, exit 13; the 6 are guards that should pass on both). Nothing weakened.
* QA-1303 naming call: "Content" per PRODUCT §4, P-926 and P-984 ("Pathway Configurator" internal only) is right; it is raised as Question 1 for the tech lead rather than settled silently. Agree.

## Findings
1. **Nit** — `tests/check_cluster_c_shell_frame.ts:43-58`, bug class "test name over-claims". The QA-1314, QA-1303, QA-1331, QA-426 and QA-1427 lines test only the unwired helpers, yet read as the rows' fixes ("a firm page's tab names the page"); a retest lane scanning PASS lines could close them. The PR body says "Prepares", so no false claim in the PR itself. Fix: prefix those five labels with "helper:" or add "(on screen after the frame wiring)".
2. **Nit** — `web/src/components/skip-link.tsx:72-73`, bug class "focus obscured by sticky header". `scrollIntoView({block:"start"})` puts `<main>` at the viewport top, under the frame's sticky 56 px header (`components/frame.tsx:141`, `sticky top-0 h-14`), so once wired the page's first ~36 px (after main's `py-5`) sit under the header (WCAG 2.4.11 risk). Fix: drop `preventScroll` and the `scrollIntoView` line (plain `el.focus()` scrolls only when needed), or add `scroll-mt-14` to `<main>` in wiring step 2.
3. **Nit** — PR body, wiring note steps 2 and 4, bug class "incomplete patch note". Step 2 lists three frames with their own `<main>`; `modules/client-money/pay/pay-page.tsx:39` and `modules/front-office/sales/web-form-page.tsx:108` also draw their own `<main>` (public pages) and get no skip link. Step 4 says "two `{ label: "Content" }` crumbs"; `components/where.ts` has four (`:49`, `:50`, `:62`, `:63`) plus `HOME` at `:10`. Fix: name both pages (or say why not) and "the four crumbs".
4. **Pre-existing** — `web/src/modules/platform/help/help-entries.ts:131`, bug class "two names for one area" (QA-1303 family). "Releases and pinned cases" reads `where: "Set-up › a combination"`, now shown directly under the group "Content". Not caused by this diff's logic; log for the QA-1303 retest (one word, "Content › a combination").

## Questions (left-out work, REVIEW.md §1)
* Agree with the PR's Questions 1 and 2. Also left out and named by the PR: QA-1314, QA-1303, QA-1331, QA-426, QA-1427 on screen (await the frame wiring after UI-1b #7785 and UI-4b #7786); QA-1460 (UI-4b); QA-1128's staff-nav parts (UI-2 #7677, UI-4b). The Lead adds the row for the wiring.
* Grouping words: "Signing your agreement" (a client's page) sits in "Home and front office", and the client's "Your questions" in "Cases". Readable; a product preference, not a finding.

## D1–D20 (this PR's surface: /help only)
D1 concept fit: QA-1128 /help part met · D2 words: plain, area names per PRODUCT §4 · D3 layout: 3 columns at 1440, 1 at 390 · D4 hierarchy: H1/H2/H3 · D5 keyboard: links in order, hash focus kept · D6 a11y: axe 0 ×2 widths · D7 responsive: no sideways scroll 390–1440, 200 % zoom · D8 speed: ~0.5 s · D9 errors: unknown id → "More topics" · D10 data: static, order = HELP · D11–D16 N/A (no data entry, no AI, no roles on a public page) · D17, D20 simulated only (no intended user walked it) · D18 team look: tokens only · D19 demo chrome: Sample banner separate.

## BIC-01–BIC-20 (EXPERIENCE.md §6)
N/A: /help is a public page, not a case-side screen (§6 scope).

## Graph (P-86)
New exports are named in MODULE rows with their test; builder reports `graph.mjs --check` G1 0 · G2 0 · G4 0 · G5 0. Not rerun here.

## Could not check
A real screen reader; the skip link and helpers on screen (not wired by design); CI on GitHub; the main-branch failing run (taken from the PR body, consistent with the loader code).

Reviewer: Approve 18525cbe546e2a878aa928c5ac27fcd004193b92

## Round 2 (diff only): `git diff 18525cbe546e..a177ca4e80fa`, head a177ca4e80fae22b3a524cac135d6bf5713a18a2

**0 Important, 0 Nit, 0 Pre-existing** (new). Round 1 had no Important; its three Nits were answered as below.
* Nit 1 (labels over-claim): fixed. `tests/check_cluster_c_shell_frame.ts:43-58`: all eight helper lines (QA-1314 ×3, QA-1303, QA-1331, QA-426, QA-1427) now say "(helper; on screen after the frame wiring)". Only the labels changed; no condition was weakened.
* Nit 2 (focus hidden under the sticky header): fixed. `web/src/components/skip-link.tsx:18` uses a plain `el.focus()`, so the browser scrolls only when needed. Wiring step 2 adds `scroll-mt-14` to `<main>`. Root cause handled: the forced scroll to the top is gone.
* Nit 3 (incomplete note): fixed. Wiring step 2 now lists `pay-page.tsx` and `web-form-page.tsx`. Step 4 now names the four `where.ts` crumbs plus `HOME`.
* Pre-existing 4: recorded in wiring step 4 for the QA-1303 retest. It stays outside this PR's files, which is correct.
* Also in the diff: the PR body's "Review" block, which states round 1 accurately. Two review records were also committed: this file and `journey-test-reviewer-2026-12-18.md`. They are records, so not judged.
* Rerun: the pure part, with no port, gave 9/9, exit 0. No copy was running, so I did not rerun the browser part. The builder reports 19/19 twice on fresh isolated copies of this head.

Reviewer: Approve a177ca4e80fae22b3a524cac135d6bf5713a18a2
