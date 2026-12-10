Title: evidence: PL-21 (R1.80) — navigation and visual-system patterns, cited, with a gap table and a token set for PL-22

Records only: one new page, `product/design/production-look-patterns-2026-12.md`, and this body. No migration, no shared contract, no app code. Live AI off; US$0.

## Explainer
What changed: the founder asked (P-993) for a production look and standard link behaviour, built from how the industry does it. This page reads the industry: when a link may open a new tab (W3C G201 and H83, GOV.UK, USWDS, NN/g, MDN), how work tools handle tabs (Atlassian, Material 3, Linear, Notion; Salesforce's console and Clio could not be read here and are marked so), and the header height, type scale, spacing, radius and colour roles of Material 3, Atlassian, Salesforce Lightning, GOV.UK and Carbon. Each source has its URL (or npm package file), a verbatim quote under 15 words, and the date read (10 Dec 2026). It then measures five key screens at 1440 on an isolated copy of main, lists every gap (screen, element, today, recommended, source), scores them on the UX rubric's look dimensions, and proposes the token set PL-22 builds.
Why: P-993 (2), row PL-21; P-994 makes our brand binding, so every recommendation starts from TEAM-PATTERNS, tokens.css, W1, EXPERIENCE, STANDARDS and the UX standard, and outside systems only fill gaps; seven conflicts are named, none overridden.
What could break: nothing in the app. PL-22 and PL-20 read it.

## What and why
Row PL-21 word for word (BACKLOG.md): "One page, design/production-look-patterns-2026-12.md: (a) when a link opens a new tab …, (b) in-app tab strips vs browser tabs in work tools …, (c) header height, type scale, colour and shape tokens from published design systems …, each with its page, quote and date; then (d) a gap table against our app today (screenshots of 5 key screens at 1440) and a recommended token set (type scale, spacing, radius, header height, colour roles) for PL-22."
Main findings: same tab by default, new tab only for files read beside the app or where leaving loses typed input, always labelled (rules N1-N6); keep the 56 px header (Atlassian's default; Carbon 48, M3 64); headings should be Proxima Nova but the app never loads it; the case page uses 7 type sizes (13 px on 634 text elements), 9 button heights and 3 radii; up to 158 px of chrome sits above the page title; four different page widths across five screens.
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PL-21, "production-look", "new tab"), open PRs (PL-20 is #6354, code only; none for PL-21), main's design folder (`production-look-research-2026-12-08.md` is the broader 8 Dec study on trust, help and sales; this page references it and does not repeat it), qa/BUGS.md; none.
Docs read: none (no new library API).

## Plan
1. Read the binding brand sources (P-994). 2. Read the public sources and check every quote word for word against the fetched text. 3. Measure the five screens on `isolated.sh pl21 4465` with the finished story at 1440. 4. Write the page; review; push.

## Done when; stop after 3 tries on any step, then "Question for the tech lead"
Done when (row): "the page has every recommendation tied to at least one cited source (URL, quote under 15 words, date read); the gap table names screen, element, today's value and the recommended value; merged as records."
* Every rule (N1-N6), gap row and token row has a Sources cell naming our brand reference (B1-B9) and/or a cited outside source (T, S, D, W); every outside quote was matched verbatim against the fetched page text on 10 Dec (see Checks). Values no source states (640 px reading width, 36 px control, 24/24/16 spacing) are labelled "our choice on the 4 px grid".
* The gap table's columns are Screen, Element, Today, Recommended, Source.
* Records checks green; merged as records.

## Checks and results
* Quote check: 15 web quotes by my own script, all FOUND (the first NN/g phrasing was MISSING and was replaced by the page's exact words); the reviewer re-fetched all 22 web quotes and grepped all 7 package lines: all found (the two m3.material.io quotes were checked by my rendered fetch only).
* Measurements: `isolated.sh pl21 4465 start` exit 0; finished story `state: done` (249 s); Playwright at 1440 × 900 on `/`, `/structure`, `/cases`, `/cases/<family case>`, the client questionnaire as Client A; screenshots stay on this copy (git-ignored).

## Environment
The cloud session's network refused every design-system host (403 from the proxy); a personal environment `xpatready-design-sources` with 13 exact hosts was created and approved for this lane. Script-rendered pages (M3 type and app bar, SLDS, Salesforce Help) and Carbon's site (host not on the list) were read from the systems' official npm packages instead, named with version and file.

## Review round 1 (reviewer: Changes on 946c1aac2fdac30c057dd5f69e068296805e44a2), each finding answered
Record: `product/screens/PL-21/review.md`.
* I-1 values without a stating source (640, 36/32, 24/24/16): fixed, 32 cites Carbon `$size-sm: 2rem;`, the others are labelled our choice on the 4 px grid.
* I-2 N3 vs P-993 (1) not named: fixed, conflict K8 and Question 4; N3 no longer claims to leave PL-20 unchanged.
* Nit 3 B5 file: fixed (STANDARDS "axe-core on every screen state", EXPERIENCE line 3). Nit 4 hex count: fixed (40 in 18 today, with the command; 37 was the audit's). Nit 5 quote count: fixed (Checks).

## Questions
1. Proxima Nova files into `web/public/fonts` from the team's repo on the Mac **(Recommended)**, or headings stay Inter and that is recorded.
2. EXPERIENCE §1 to list 12/14/16/18/20/24 as P-994 does **(Recommended)**, or PL-22 drops 20.
3. PL-22 moves the "where am I" crumbs into the header as TEAM-PATTERNS says **(Recommended)**, or TEAM-PATTERNS is amended.
4. Outside sites (K8): P-993 (1) keeps them in a new tab, GOV.UK and NN/g say same tab: keep P-993 (1) for PL-20 now **(Recommended)**, or a later row moves them.
5. The rubric is scored on D1, D8, D9 only (what PL-22 changes); a full round goes to the next UX audit **(Recommended)**.
6. The 1440 screenshots stay on the isolated copy (git-ignored); PL-22's before/after shots at 375/1024/1440 will be in its PR. The personal environment `xpatready-design-sources` (13 hosts) may want a line where environments are listed: the Lead's call.

Context share: about 45%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsFLTkozAkWw1JvoUS
