# PL-22c part 1: reviewer round 2 (diff c7bcb91ea..9ad67a8be)

Kept here, not appended to `screens/PL-22c/review.md`, so the record lands without moving the approved head's app files (READY-RECORDS-TAIL: commits that touch only `qa/reviews/<branch>.*`).

## Round 2 (diff only: c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7..9ad67a8beab14f454dc748e42679c2e3bebca431)

**0 Important, 2 Nit, 0 Pre-existing.** I read only the diff (REVIEW.md round 2). In `web/src` the only change is the three
one-line `MODULE.rows/PL-22c.md` cards, so the app looks and behaves as it did in round 1. I did not open a browser copy
and did not re-run the journey: **journey score 9/10, carried over from round 1** (`journey-test-reviewer-2026-12-15.md`).
Re-run from `studio/` at the head: `npx tsx tests/check_pl22_tokens_guard.ts` 15 passed, 0 failed;
`npx tsx tests/check_pl22b_components.ts` 20 passed, 0 failed. `LEFT` is unchanged and nothing rose or fell. So the
shared scan's change (the `-webkit-` prefix, assignment and setProperty forms, `.js` now parsed as JavaScript) counts
nothing new in web/src. That includes `modules/front-office/embed/form-embed.js`, which is now parsed as JS rather than TS.

### Round-1 findings, checked against the code
* **Nit 1 (the "On the demo" line): fixed.** The PR body now says the cost warning's border is the warning orange at 40% and
  its icon is the warning text colour (#663200 light, #ffb454 dark). This matches `components/cost-warning.tsx:29-30`
  (`border-warn/40`, `text-text-warn`) and `styles/tokens.css:145,187`.
* **Nit 2 (guard not picked per PR): fixed.** I piped one file from each folder into `product/tools/module-suites.py`.
  `components/add-to-structure.tsx` maps to web-components, `pages/ai.tsx` to web-pages and `runtime/add-form.tsx` to
  web-runtime, and each now picks `check_pl22_tokens_guard.ts` "on its card". `modules/_example/routes.tsx` and
  `styles/fonts.css` still pick it through web-shell.
* **Nit 3 / breaker Minor 3 (`LEFT` never tightens): fixed.** `check_pl22_tokens_guard.ts:44` adds `fell`, which includes an area
  that reads 0 (`left[a] ?? {…}`). Line 56 fails on it with a "lower LEFT to …" message. The fail case at lines 68-70 swaps one
  `rounded-md` in a `runtime/` file and gets "runtime/ hex 5/5, radius 17/18". Both the rise and the fall now fail.
* **Breaker Minor 1 (file types): fixed.** The read filter (`:48`) now takes `.cjs/.mjs/.mts/.cts/.scss`. `.cjs/.mjs/.js`
  are parsed as JavaScript (`token-scan.ts:50`), and `.scss` goes through the CSS path (`:49`). Fail cases are at `:76-78`.
* **Breaker Minor 2 (forms the scan misses): fixed for the forms it names.** I planted 25 forms against `scanFile`. These are
  each counted once: `WebkitBorderRadius`, `WebkitBorderTopLeftRadius`, `-webkit-border-radius` in CSS,
  `el.style.borderRadius = …`, `el.style["border-radius"] = …`, a template-literal key (`` el.style[`borderRadius`] ``),
  optional chaining (`el?.style?.setProperty("border-radius", …)`), a template-literal setProperty key, setProperty with
  `--radius-lg`, a variable or computed value (`= r`, `= 6 + "px"`: a value it cannot read counts, which is right),
  `cssText`, `Object.assign(el.style, {…})`, and `{ borderRadius }` in a `.cjs` file. These are not counted, which is
  correct: a token value as a string, as a template literal, with spaces around it, and `-webkit-border-radius: var(--er-radius-md)`.
  The scan still misses these, and none of them matters: `+=` and `||=` (nobody sets a radius that way), a variable key
  (`el.style[k] = …`, `setProperty(k, …)`: the key cannot be known, the same limit as `rounded-${s}`, already noted in the
  header), and `-moz-border-radius` (obsolete). `theme.borderRadius = "6px"` on a non-style object counts. That is a safe
  false positive with a clear message.

### New findings (in the diff)
1. **Nit (false positive: `.scss` line comments read as code):** `studio/tests/lib/token-scan.ts:49` strips only `/* */`
   before scanning a `.scss` file. SCSS also has `//` comments, so `// was #123456 rounded-md` counts 1 hex and 1 radius
   (planted, confirmed). There is no `.scss` in web/src today, and the miss fails loudly rather than letting something through. Fix: for
   `.scss` also strip `//…` to the end of the line when it is not preceded by `:` (so `url(http://…)` stays), with a fail
   case. Alternatively, leave `.scss` out of the read until a file exists.
2. **Nit (gap kept: the token itself redefined at run time):** `token-scan.ts:65` takes `setProperty` keys matching
   `PROP_KEY` or `^--radius`, so `document.documentElement.style.setProperty("--er-radius-md", "6px")` counts 0. The CSS
   form `:root { --er-radius-md: 6px }` outside tokens.css also counts 0 (`RADIUS_VAR`, `:38`). This is the "`--er-radius-*`
   redefined" item already on the PR's open question to the tech lead (from #7184), so it is not new scope. When that question is
   answered, add `er-` to both patterns (`/--(?:er-)?radius/`) in one change.

No other change in the diff: the remaining files are records (pr-body, pr-comments, break-report, journey report, this review).

Verdict: **Approve** 9ad67a8beab14f454dc748e42679c2e3bebca431 (0 open Important; both Nits are optional).

Reviewer: Approve 9ad67a8beab14f454dc748e42679c2e3bebca431
