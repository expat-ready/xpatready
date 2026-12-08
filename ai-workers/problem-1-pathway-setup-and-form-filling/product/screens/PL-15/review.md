# PL-15 NAME-ONE: review (round 1, fresh reviewer, whole head)

Branch `claude/determined-cannon-b34az1`, head `a20792dcf16936d6309660e56cedff9a228b95cd`, base origin/main `8dcbd8138`.
Rules: root `REVIEW.md` (severity, rounds, stopping); `.claude/skills/screen-review/SKILL.md`; journey test per `.claude/skills/journey-test/SKILL.md` (see below).

**0 Important, 2 Nit, 1 Pre-existing**

## What the PR claims and what proves it
Row (BACKLOG.md:1355): one product name "ExpatReady" in tab, header and sign-in. Done when: a text scan of web/src finds no
"Product Studio", "Pathway Configurator" or "Expat Ready" in viewer text.

* The change: the last hit on main, a comment at `web/src/modules/platform/home/release-one-menu.ts:21` ("Product Studio"), is reworded.
  `git grep -niE "product studio|pathway configurator|expat ready" origin/main -- web/src web/index.html` gives exactly that one line; on the head, none.
* The test `studio/tests/check_pl15_one_name.ts`, run from `prototype/`: **6 pass, 0 fail** (568 files scanned).
  It **would fail without the change**: the base's comment matches `OLD`. The scan is stricter than Done-when (all text, comments and records too), so it cannot falsely pass on a comment-vs-string split.
* Robustness checked: case-insensitive (`/i`); extensions `ts tsx js jsx html css json md` cover every file type in web/src (inventory: 331 tsx, 106 ts, 126 md, 3 css, 1 js); `web.length > 100` guards an empty or moved folder (no vacuous pass); the planted-file fail case proves each old name is caught and "ExpatReady" is not.
  `web/public` (brand SVGs are paths, no `<text>`; fonts README) has no old name.
* Tab: `web/index.html:7` `<title>ExpatReady</title>`; every area's tab goes through `tabName`/`appName` (`components/frame.tsx:20-23`), App.tsx:89-90, the console frame, signup pages ("… · ExpatReady").
* Header: `components/frame.tsx:20` `APP_NAME = "ExpatReady"`; the shared header draws the wordmark with `alt={APP_NAME}` and `data-app-name={appName(title)}` (`frame.tsx:113-122`).
* Sign-in pages, all three looked at:
  * `pages/sign-in.tsx:20` tab "Sign in · ExpatReady" (asserted by the test).
  * Staff sign-in (`modules/platform/frame.tsx:133`, `SignInCard` inside the shared `Frame`): header shows the ExpatReady wordmark; tab keeps "ExpatReady"; `password-sign-in.tsx:128,142,144,162` say "ExpatReady". Correct, but not asserted (Nit 1).
  * Client portal (`modules/portal/sign-in-page.tsx:55`, `portal/frame.tsx:44`): firm-branded by design (BR-8, the client shell shows the firm's name, never the platform's), so no product name there is right, not a gap.

## Findings
1. **Nit** (test covers one of three, "partial assertion"), `studio/tests/check_pl15_one_name.ts:31-32`: the "sign-in page" assertion reads only `pages/sign-in.tsx`; the staff sign-in in `modules/platform/frame.tsx` is covered only indirectly by the shared header constant. Fix: name the check "the Studio sign-in page", or add one line asserting `modules/platform/frame.tsx` renders `<Frame …>` (which draws `APP_NAME`) around `SignInCard`.
2. **Nit** (literal match too narrow, "scan blind spot"), `studio/tests/check_pl15_one_name.ts:13,15`: `OLD` needs exactly one ASCII space and scans line by line, so `Product&nbsp;Studio`, `Expat Ready`, `Product{" "}Studio` or a JSX text split over two lines would pass. No such form exists today (grep of web/src: none). Fix: `/Product(\s|&nbsp;|\\u00a0|\{" "\})+Studio|…/i` run on the whole file text, then map the match index back to a line.
3. **Pre-existing** (old internal name heard or seen, "leftover internal name"): "Studio" alone is still viewer text at `web/src/App.tsx:107` (`<nav aria-label="Studio">`, read aloud by screen readers) and `web/src/pages/start.tsx:35-36` ("An empty Studio…", demo Starting points page). Outside this row's Done-when (PRODUCT.md:34 lists only "Product Studio" and "Pathway Configurator" as internal-only), so not a finding here. Fix later: `aria-label="Content"` and "An empty Content area" (or the founder's word); for the Lead to add a row if wanted.

## Questions (left-out work, P-582)
* Should the bare word "Studio" count as an old name (Pre-existing 3)? If yes, a small row extends the scan with `\bStudio\b` in viewer text.

## Graph, scaffolding, scope
No new page, route or capability; the only app change is a comment, so no graph element changes. No scaffolding path. Nothing outside the row's Done-when raised as a finding (P-26).

## Journey test (reviewer role)
**Not scored in this check:** the app change is one comment (no behaviour, no rendered text changes), and per the brief no app run is needed; the browser check of the names on screen (BK-384) runs separately and carries the journey evidence. Static evidence above stands in for "plain words" only. Could not test: a real screen reader (relevant to Pre-existing 3), an intended user's unaided walk (D17/D20 stay with the founder).

Reviewer: Approve a20792dcf16936d6309660e56cedff9a228b95cd

**Verdict: Approve** (no open Important).

## Round 2 (fresh, whole head a9fb5a9dea)

Fresh reviewer, no earlier round on this PR; whole diff `git diff 8dcbd8138...a9fb5a9dea4ccd17c903a28e5b2731b42cfe1888` (5 files) read in a new context (REVIEW.md §6).

**0 Important, 1 Nit, 0 Pre-existing** (round 1's Nit 1, Nit 2 and Pre-existing 3 still hold as written; not repeated)

Checked myself:
* App change: one comment at `web/src/modules/platform/home/release-one-menu.ts:21`; no rendered text or behaviour changes. `git grep -niE "product studio|pathway configurator|expat ready" 8dcbd8138 -- …/web/src` gives that one line; on the head none.
* Wider scan of `web/src`, `web/index.html`, `web/public` with any separator (`\s`, U+00A0, `_`, `-`) between the words: the only hits are the brand file paths `/brand/expat-ready-*.svg` (`components/frame.tsx:115-116`, `maintenance-page.tsx:25-26`), which are URLs, not viewer text (the img `alt` is `APP_NAME`); lower-case `expatready` hits are domains and `data-expatready-*` attributes. Done-when holds.
* `studio/node_modules/.bin/tsx studio/tests/check_pl15_one_name.ts` from `prototype/`: 6 pass, 0 fail, exit 0 (568 files).
* Mutation: base `release-one-menu.ts` restored → 5 pass, 1 fail, exit 1, naming `release-one-menu.ts:21: Product Studio` (file restored after; tree clean). The PR body's mutation line is true.
* PR body claims against the diff: title, file list, "comment-only change in app code", card `MODULE.rows/PL-15.md` (same one-line `Tests:` form as other cards), 568 files, 6 checks: all match. The suite-run counts are the builder's runs; not re-run here (the PR's GitHub check runs them).
* Judgement rules (REVIEW.md §9): none breached; rule 12, every file in the diff belongs to the row. Not a risky PR (§5): no money, sign-in logic, schema, CI or merge-rule change.

Findings:
4. **Nit** (self-proving test, "test proves nothing"), `studio/tests/check_pl15_one_name.ts:34`: the last "fail" case runs the regexes on a literal string written in the test, so it cannot fail whatever the app holds; the real fail case for the tab is the planted `c.html` in line 23-25. Fix: drop line 34, or point it at a planted `index.html` text run through the same `<title>` check used on line 29.

Journey test (reviewer role): **not scored**, same reason as round 1: no screen, text or flow changes at this head (one code comment), so a walk would measure the unchanged app, not this PR; no app was started (never :4400). Could not test: a real screen reader, an intended user's unaided walk.

Questions (P-582): as round 1 (whether the bare word "Studio" is an old name; a follow-up row if yes).

Fresh reviewer: Approve a9fb5a9dea4ccd17c903a28e5b2731b42cfe1888

**Verdict: Approve** (no open Important).
