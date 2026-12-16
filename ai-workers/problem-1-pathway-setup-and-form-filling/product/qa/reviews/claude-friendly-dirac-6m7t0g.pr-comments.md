# PL-20 (#6354): reviewer lines

Fresh reviewer, whole head eae5900af4afc050287fd1ad2d1f5fd3f34d2760 (REVIEW.md §6), the reviewer's own section as written:


---

# Fresh reviewer (whole head eae5900a)

A fresh reviewer context, with no earlier round on this PR, read the whole change (REVIEW.md §6): `git diff 607c0038..eae5900a`, 26 files. The head is `eae5900af4afc050287fd1ad2d1f5fd3f34d2760`. **0 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Risky paths: none (web only; no money, permissions, schema or CI).

**Re-run at this head**
* Guard: 13/13, exit 0, with 4 marked lines and 20 `NewTabLink` uses. On a scratch copy of `web/src`, a planted `<a href="/x" target="_blank">` in `runtime/fees.tsx` makes it exit 1, and a `reason={r}` in the same file fails the reason check. The repository files were not touched. The suite runner picks the guard up as a plain suite, so batch CI runs it on every change.
* `tsc -p web/tsconfig.json --noEmit`: exit 0.
* Journey `check_pl20_same_tab_browser.ts` on an isolated copy at :4448 (`isolated.sh rv_pl20 4448 start PLATFORM_IDENTITY=local`, stopped afterwards): **48/48, exit 0**. The checks cover:
  * The Configuration link and the Settings › Terms link, opened by click at 375, 1024 and 1440 px and by Tab + Enter. Each keeps one page, has no `target`, moves the URL in place, and Back works.
  * axe finds no serious or critical issue in any state, and there is no sideways scroll at any width.
  * The terms gate's kept link opens beside the gate and the gate stays.
  * There are no console errors.
* My own walk at 1024 and 375 px: Shared library › Forms › IMM 0008, then the kept link "Its page on canada.ca". The icon is visible. The accessible name is "Its page on canada.ca (opens in a new tab)". The link has `rel="noopener noreferrer"`. Enter opens one page beside the app, and in that page `window.opener === null`.

**Checked and holding**
* Every `_blank` and `window.open(` that main has in `web/src` is either gone or goes through `NewTabLink`, or carries a `// new-tab:` reason.
  * The two in-app routes are React Router `Link`s with no target: `configuration.tsx:107` and `acceptances-page.tsx:33`.
  * `acceptances-page.tsx` routes on `href.startsWith("/")`, which is safe: `safeUrl` (`terms/contract.ts:34`) already refuses `//host`.
* `cn` (tailwind-merge) keeps the share dialog's `no-underline` over the component's `underline`.
* The sign-up page used to show an `<a>` with no `href` when a terms address was unsafe. It now shows plain text, which is an improvement.
* Billing's screen-reader words still end "(opens in a new tab)" exactly once.
* The C6.12 and C3.6 test edits follow the new words and do not loosen either check.
* Brand rules (P-994): only `text-text-link`, which is a team token. No text size was added. The 14 px icon is the lucide `ExternalLink` the drawer already uses.
* **The Question for the tech lead is raised honestly.** The PR body's table marks both `/legal` links in bold as a third kind the row does not name. The Questions section gives a recommendation and the other way, and the code names the kind in each reason. The decision stays with the Lead.

**Findings**
1. **Nit: guard blind spot** (`tests/check_pl20_new_tab_guard.ts:60`). The `<NewTabLink\b[^>]*?\breason=` scan stops at the first `>`. A `NewTabLink` with an arrow-function prop such as `onClick={() => …}` before `reason={x}` is therefore never listed, and its reason never checked. None exists today. Fix: make the reason a template-literal type in `new-tab-link.tsx:17`, ``reason: `${"outside site" | "file beside the app" | "in-app page beside an unfinished task"}: ${string}` ``. `tsc` then enforces the kind wherever the link is used, whatever props come before it.
2. **Nit: icon size beside small text** (`components/new-tab-link.tsx:26`). `size-3.5` is a fixed 14 px. In 12 px text, such as the fee sources at `runtime/fees.tsx:136` and the `text-xs` rows, the icon is larger than the letters it follows. Bug class: fixed size in scaled text. Fix: `size-[1em]`, so the icon follows the link's own text size (12 or 14 px, both on the scale).
3. **Nit: Explainer contradicts the table** (`qa/reviews/claude-friendly-dirac-6m7t0g.pr-body.md:4`). The Explainer counts "the terms read beside the sign-up form or the terms gate" among "files opened beside the app". The table and the Question call them in-app pages, a third kind. Bug class: inaccurate summary. Fix: move them to their own clause, "two in-app terms pages beside an unfinished form (see Questions)".
4. **Pre-existing: control overflows at 375 px** (not in this diff). On Shared library › Forms › IMM 0008, the "Draft fields with AI (about US$8.33 · at most US$10.00)" button runs past the sheet's right edge at 375 px (my screenshot, not committed). Bug class: fixed-width control at a narrow width. It belongs to a later layout row.

**D1–D20 and BIC.** This row has no concept file; it is a navigation rule across many screens, so most dimensions are N/A.
* D-accessibility (BIC-20, accessible, keyboard-complete, visible hint): Met. Evidence: axe at 3 widths, Tab + Enter, G201 words and icon, `rel`.
* D-consistency (UXL-04, same look means same job: one link style): Met. Evidence: one `NewTabLink`.
* D17 and D20: simulated only.
* The rest: N/A, or unchanged by a link-target change.

**Journey score (reviewer role, journey-test §6): 8/10, pass with no 0.**

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 48/48 |
| Next step obvious | 1 | Plain link words |
| Plain words | 1 | "opens in a new tab" |
| Feedback and state | 1 | Icon, and Configuration's notice warns before leaving |
| Correct data | 1 | Web only; nothing written by the links |
| Error recovery | ½ | Configuration's link drops the dialog's unsaved details. It is warned, and the row asks for the move. |
| Accessibility and screen sizes | 1 | axe and keyboard at 375/1024/1440 |
| Speed | ½ | No strict LCP or CLS run |
| Visual quality | ½ | Nit 2 |
| Trust and sources | 1 | Outside sources marked and cited |

Fixes that would raise the score, most valuable first: Nit 2; a `JOURNEY_STRICT=1` run.

**Not checked:** a real screen reader; an intended user's unaided walk (D17, D20); 200 % zoom by hand; the sign-up page's kept links in a browser (they are covered by code and by `check_pf5s1` as the builder reported); `graph.mjs`, which writes GRAPH.md, while this review writes only this file.

Fresh reviewer: Approve eae5900af4afc050287fd1ad2d1f5fd3f34d2760

Reviewer: Approve eae5900af4afc050287fd1ad2d1f5fd3f34d2760
