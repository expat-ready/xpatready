# PL-20 review, round 1 (P-993 (1): in-app links open in the same tab)

Head `979f56db8dbc0f8b01314f5d0ef98b30528f7d61` against origin/main `607c0038`; branch `claude/friendly-dirac-6m7t0g`. Reviewer: a fresh context that did not build it.
Not a risky PR (REVIEW.md §5: web only; no money, permissions, schema or CI change).

**1 Important, 2 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes).

## What I re-ran (isolated copy `rv_pl20` on :4441, screens lane ports; never :4400)
* Guard `tests/check_pl20_new_tab_guard.ts`: 10/10, exit 0. `tsc -p web/tsconfig.json --noEmit`: exit 0.
* Journey `tests/check_pl20_same_tab_browser.ts 4441 xr_studio_rv_pl20`: **48/48**, the same as the builder's run. The served bundle contains the change (`data-requirement-type-proposals` is in `web/dist/assets/index-Bnk0O_uF.js`).
* My own probe at 1440 and 1024 px, Shared library › Forms › Guide 5256 drawer: the kept link "Its page on canada.ca" shows the link colour rgb(5,78,156) (`text-text-link`), a 14x14 px icon in the same colour, 14 px text, and the accessible words "(opens in a new tab)".
* Probe of the guard regex against 10 planted lines (results below).

## The seven questions
1. **Kept links.** Most are what they say: canada.ca/IRCC sources, the Stripe invoice, the e-signature page and the video join link are outside sites. The held PDF (`/api/intake/held/:id/file`), the stored document and client copy (`window.open` of a fetched file) and the stand-in invoice (`/api/demo/billing/invoices/…`) are files beside the app. No in-app route opens a new tab by accident: after the change every `<a>` with a target goes through `NewTabLink`, and the remaining `.open(` calls are dialog state (`s.open`, `bulk.open`). **The exception is the two `/legal/*` links** (signup-page.tsx:169 and terms-gate.tsx:99). `/legal/terms|privacy|data-processing` are React routes (`modules/platform/routes.tsx:58-60`), not files. Keeping them in a new tab is reasonable: the sign-up form keeps nothing in storage, and the gate keeps the page under it mounted (terms-gate.tsx:1-5), so a same-tab move would lose typed work. Common practice (for example GOV.UK's link guidance) allows a new tab in exactly that case. But they are labelled with a category they do not belong to. See I1.
2. **`NewTabLink`** (new-tab-link.tsx). It sets `rel="noopener noreferrer"`, an `aria-hidden` lucide icon (visible hint, WCAG G201), sr-only "(opens in a new tab)" unless `said`, and `data-new-tab` = the reason. It uses only the team token `text-text-link`, and the icon is `size-3.5` (14 px, on the 12/14/16/18/20/24 scale). `cn` is tailwind-merge (`lib/utils.ts:5`), so share-dialog's `no-underline` override works. Focus uses the browser's own ring, as other plain links do. Met.
3. **Guard.** It meets the row's literal rule (`_blank` / `window.open(` without `// new-tab:` on the same line fails), and the merge-queue batch runs every suite (ci.yml:504-507), so it is enforced. It has no false positives on the branch. It is easy to get round, though. See N1.
4. **Journey.** It proves the row's "Done when" for both changed links. Each is clicked and opened with Tab + Enter, `ctx.pages().length === 1`, the URL changes in place, `target === null`, Back works, and axe and no sideways scroll pass at 375/1024/1440. It fails without the change, because the old link had `target="_blank"` and the check asserts `target === null`. It also proves one kept link (target, rel, reason, icon, words, a second page opens). See N2.
5. **Configuration's notice** (configuration.tsx:107): "…the link leaves this page without saving them." This is acceptable under the row, which names in-app routes as same tab, and it is truthful (the type proposal is already saved, 202; only the line's other details go). It does conflict with the reason given for keeping sign-up's new tab. The question is under Questions, not a finding (P-26: new scope is never a finding).
6. **Test edits.** Both are honest updates to expectations, not weaker checks. `check_c612_fees_browser.ts:115` now requires the exact words `${page} (opens in a new tab)`, so it is stricter. `check_forms_c36_requirement_type_browser.cjs:46` matches the new name with `exact: true` and still checks the href.
7. **PR body** (`qa/reviews/claude-friendly-dirac-6m7t0g.pr-body.md`). It matches the diff: 24 lines in 17 files, 2 removed, every kept link listed with its reason and hint, the mutation lines and the suites. Two inaccuracies: the Explainer and the table call the `/legal` pages "files opened beside the app" (I1), and "Questions: None" leaves the I1 deviation unraised.

## Findings
**I1 (Important). Two in-app pages are kept in a new tab under a false category, and the deviation from the row is not raised.** Bug class: mislabelled exception, silent deviation.
`web/src/modules/platform/signup/signup-page.tsx:169` and `web/src/modules/platform/terms/terms-gate.tsx:99` give the reason "file beside the app: …" for links to the in-app routes `/legal/*`. The row (BACKLOG PL-20) and P-993 (1) allow a new tab only for an outside site or a file or preview the user asked for. The guard's category check (`check_pl20_new_tab_guard.ts:44-45`) accepts only those two prefixes, so the builder had to mislabel the links for the check to pass. The behaviour is defensible, but CLAUDE.md says "never deviate silently".
*Fix:* name the case truthfully, for example `reason="in-app page beside an unfinished form: …"`, and add that third category to the guard's regex with the GOV.UK form-loss source in a comment. Move both rows in the PR body's table out of "files". Put one line under Questions so the Lead accepts it or sends it to PL-21. Alternatively, make both same-tab and keep the form state. Either way, no new feature is needed.

**N1 (Nit). The guard misses other ways to open a new tab.** Bug class: incomplete pattern.
At `tests/check_pl20_new_tab_guard.ts:16,21` these probe lines pass the guard unmarked: a named target (`target="other"` or `"_new"`, which open a new tab too), `window["open"](`, `window.open?.(`, `globalThis.open(` / bare `open(`, `window\n.open(`, a target built by joining strings, a code line that starts with `/* … */`, and a `// new-tab:` hidden inside a string on the same line. A `reason={var}` is also never checked for its category (line 43 reads only `reason="…"`).
*Fix:* also match `target=` with any value other than `_self|_parent|_top`, and `\b(?:window|globalThis)\s*(?:\.|\?\.|\[["']open)` / `(?<![\w.])open\s*\(`. Skip only lines that are entirely comments. Require `reason` to be a string literal.

**N2 (Nit). The journey is not run with the strict harness, and its usage line names a port outside the lane.** Bug class: weaker proof than the skill asks.
`tests/check_pl20_same_tab_browser.ts:1-9,31` collects only `pageerror`, so console errors, LCP and CLS go unchecked (journey-test skill §3, `JOURNEY_STRICT=1`, LR-125). The usage line uses :4561, but the screens lane's ports are 4440-4449 (WAY-OF-WORKING.md:18).
*Fix:* also add `p.on("console")` errors to `errors` (or use the `acceptance/lib/browser.ts` strict context), and change the usage line to a 444x port.

## D1-D20 (this row's scope: link behaviour across `web/src`)
D1 Met: both in-app links are same tab, all kept links are listed, the guard passes. D2 N/A (no data written). D3 Met: one shared `NewTabLink` replaces 20 copies of the anchor markup. D4 N/A. D5 Partly: Back works on both changed links, but following Configuration's link drops the dialog's unsaved details (warned in words, see Questions). D6 N/A. D7 N/A. D8 Met: the URL moves in place and the history entry exists. D9 Met: the link lands on `?group=combination:<id>`. D10 Met: plain words, "opens in a new tab" for screen readers. D11 Met: the notice says what is lost. D12 Met: team token and an icon on the type scale (screenshot at 1440). D13 Met: keyboard Tab + Enter, axe at 375/1024/1440 (journey). D14 Met: link style unchanged, lucide icon already used in documents-drawer. D15 Met: no request added. D16 Partly: the journey fails without the change, but the guard has gaps (N1). D17 and D20 simulated only (no intended user walked it). D18 Met: every source link still opens its official page. D19 N/A.

## BIC (EXPERIENCE.md §6), only the checks this row touches
BIC-14 (help in place) Met: the icon comes with words. BIC-19 (load by layout) Met: no new control. BIC-20 (accessible, keyboard-complete) Met: journey keyboard and axe checks at 375/1024/1440, plus the kept link's words. BIC-01 to 13 and 15 to 18: N/A (no case-side flow changed).

## Journey score (reviewer role; the one score for this check)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 48/48 on :4441; both links move in place |
| Next step obvious | 1 | lands on the waiting group and on the recorded /legal page |
| Plain words | 1 | "Open To review › Proposals"; "(opens in a new tab)" |
| Feedback and state | ½ | the notice warns about loss, but nothing asks before leaving |
| Correct data | 1 | `?group=combination:<id>` and the /legal path equal the recorded href |
| Error recovery | ½ | Back works; the dialog's details do not come back |
| Accessibility and screen sizes | 1 | axe and no sideways scroll at 375/1024/1440; keyboard Enter |
| Speed | ½ | not timed under the strict harness (N2) |
| Visual quality | 1 | icon and colour match (Forms drawer screenshot, 1440/1024) |
| Trust and sources | 1 | outside sources say so and keep rel noopener noreferrer |
**8.5 / 10, pass (8 or more, no 0).** The journey section sits in this file, because the brief allowed one file.

## Questions (left-out work, for the Lead)
* Configuration's waiting-type link now drops the dialog's unsaved details. Sign-up kept a new tab for the same reason. Should Configuration also keep a new tab (form-loss category, I1), or warn before leaving? That needs a row decision, not this PR.
* The kept list may change with PL-21's sources (the row's "Waits on").

## What I could not check
A real screen reader; an intended user's unaided walk (D17, D20); 200 % zoom by hand (axe and width checks only); `graph.mjs` (not re-run, because it writes GRAPH.md and this review writes only this file; the builder's `--check` passed); the 11 other suites (not re-run, the builder's results are taken).

Reviewer: Changes 979f56db8dbc0f8b01314f5d0ef98b30528f7d61

---

# Round 2 (diff only: `git diff 979f56db..ddd2d9c8`, P-277)

Head `ddd2d9c82cd8321ec2b632a30243147028dd8cc1`. **0 Important, 0 Nit, 0 Pre-existing** (none new). Verdict: **Ship** (Approve).

Re-run at this head:
* Guard: 13/13, exit 0. Kept marks fell from 5 to 4 because a header comment no longer counts as a marker, which is correct.
* `tsc -p web/tsconfig.json --noEmit`: exit 0.
* A planted fees.tsx line with `target="_new"`, `window["open"](`, a marker inside a string and an unmarked `window.open(` makes the guard exit 1. File restored.
* Journey: not re-run. This diff changes only a reason string, the console listener and the port. The builder reports 48/48 on :4447.

Round-1 findings:
* **I1: fixed (root cause).** `signup-page.tsx:169` and `terms-gate.tsx:99` now give the reason "in-app page beside an unfinished task: …". The guard names that third kind (`check_pl20_new_tab_guard.ts`, `KIND`), and the journey asserts it. The PR body's table and Explainer count the two links separately. Its Questions section carries a "Question for the tech lead" with a recommendation, so the deviation is raised, not silent. The Lead still has to accept the third kind or send it to PL-21.
* **N1: fixed** for the probed cases: `window["open"](`, `?.(`, `globalThis`/`self`, named targets other than `_self|_parent|_top`, code after a closed `/* */`, and a marker inside a string (quote-aware trailing-comment scan). A `reason={var}` now fails the reason check. The body names what stays uncaught: a bare `open(` and a call split across lines. That is accepted.
* **N2: fixed.** Console errors fail the journey. The one exception, the browser's log of the gate's designed 428 TERMS_PENDING, is narrow and named. The port is now 4447 (screens lane). LCP and CLS are still not measured; the row does not ask for them. Accepted.

Nothing new in this diff. A possible false positive (`ev.target = "x"` on one line would trip the guard) is theoretical and has no hit in `web/src`. Not raised.
The Configuration question from round 1 stays with the Lead. It is not a finding.

Reviewer: Approve ddd2d9c82cd8321ec2b632a30243147028dd8cc1
