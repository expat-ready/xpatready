# PL-22c part 2: break report, round 1

Branch `claude/screens-pl22c2`. The brief named head f7ae17ffa4 (base main 1556b279de). The branch moved while I worked, so the scan results below are re-run on **04d5e32f3d**. The commits after f7ae17ffa4 touch only the guard, `token-scan.ts` and records, not app code, so the UI results hold for 04d5e32f3d.
Scope: the brief and BACKLOG row PL-22c (part 2 of 4). In runtime/, `rounded-md` becomes `rounded-lg` in 17 files. The readiness ring's stroke and the current stage's inset bar drop their `var()` hex fallbacks. The form viewer's backdrop becomes `bg-text-muted`. The guard now counts runtime/ as swept, and .scss `//` comments are stripped.
How I tested:
- An isolated copy `brk22c2` on :4475 (`isolated.sh … start --ttl 40 AI_LIVE=off`, then `demo-golden.sh 4475` PASS), stopped at the end. Live AI was off (US$0).
- The builder reported a 10-second window in which the working tree held main's studio files. I checked that the copy served the branch: the built `cases-*.js` has `bg-text-muted` on `data-view-scroll`, and there is no `7a7a7a` and no `rounded-md` in the runtime chunk.
- Scan attacks: a scratch script calling `scanFile` and the guard's own logic; nothing was planted in the repo.
- Browser: Playwright with axe 4 (wcag2a/aa/21aa/22aa, `iframes:false`, because the viewer's `sandbox=""` frame hangs axe's frame injection).

## Verdict: **Approve**

I found no Blocker and no Major. There are three Minors and one note on records:
- Two Minors are scan or guard blind spots that do not occur in the code today: there is no .scss file in web/src, and no Sass package is installed.
- One Minor is a dark-theme contrast drop that this part introduced. The page is still easy to tell apart from the backdrop.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|------------|----------|--------|-------|
| m1 | Minor | Ran .scss forms through `scanFile` on 04d5e32f3d. (a) `// see /* below` ⏎ `.a { color: #123456; }` ⏎ `/* end */` (b) `.a { content: "see //b"; color: #123456; }` (c) `background: url( //cdn.test/a.png) #123456` (d) `.a { color:// was #654321` ⏎ `red; }` | (a)–(c) find 1 colour each; (d) finds 0 | (a) 0: block comments are stripped first, so the `/*` inside a `//` comment eats real code up to a later `*/`. (b), (c) 0: a `//` after a space inside a string or `url( ` is taken as a comment. (d) 1, a false positive (a `//` right after `:` is not stripped). On f7ae17ffa4 the earlier rule (`[^:]` before `//`) also missed `"a//b"`, `url(//cdn)`, `url('//cdn')` and `@import url(//…)`; 04d5e32f3d finds those four. | `tests/lib/token-scan.ts:50,54` |
| m2 | Minor | Read the generic rise and fall cases and ran their file picker over each area still in LEFT | They run while any area is left in LEFT, or say why they were skipped | `oneFile` is the first area file whose text contains the literal `rounded-md`. If none exists, `if (oneArea)` skips both cases without printing a line. The comment says they are skipped only "with LEFT empty", but they are skipped as soon as the remaining areas hold no literal `rounded-md`. Today `styles/` (21 hex, 1 radius, which is `--radius:` in index.css) has none. If `styles/` is the last area, the rise and fall cases vanish while LEFT still lists 21 hex, and the pass count drops from 17 to 15 with no FAIL. A hex rise is never self-tested in any part. The real checks in section 1 still run; only the guard's self-tests disappear. | `tests/check_pl22_tokens_guard.ts:67-68` |
| m3 | Minor | Opened the family case › Forms › View form in dark at 375, 1024 and 1440 and measured the backdrop | The white page (a white iframe) stands out from the backdrop at the 3:1 non-text bar | The dark backdrop is now `rgb(169,183,196)` #a9b7c4 (`--color-text-muted`, dark). Against the white page that is **2.05:1**; the old #7a7a7a gave 4.29:1. In the shots the page is still distinguishable by its own black ruling, but the two greys are close. A text colour used as a fill also gives dark mode a light grey band. The backdrop holds no text: the caption, Previous/Next and "Drawing page …" sit on the section's own surface. At 375 the page (817 px) is wider than the region (257 px), so no backdrop shows. | `web/src/runtime/form-view.tsx:95` |
| n1 | Note | Compared the brief and commit wording with the computed colours | The light backdrop is #737373 | In light it is `rgb(89,89,89)` #595959, because `index.css:16` swaps `--color-text-muted` to neutral-700 in light. White against #595959 is 7.0:1, darker and stronger than before. 04d5e32f3d's message says the backdrop colours are now "named right"; I did not re-check the PR body. | `web/src/styles/index.css:16` |

## Already true on main (the removed fallbacks were never drawn, so these are not caused by this part)
- **Readiness ring, warn arc in light:** `--color-warn` is #ff8500, 2.34:1 on the light card. The removed fallback #b45309 would have given 4.81:1, but it was never drawn, because `--color-warn` is always defined (tokens.css:144).
- **Readiness ring, "attention" arc in dark:** `--color-primary` is the tint #0694ff38, about 1.38:1 on the dark surface.
- **Current stage's inset bar in dark:** it uses the same tint, so it too is about 1.38:1.
- **Other cues:** the ring has its % text, its pill words and an `aria-label`. The current stage has `aria-current="step"` and a status pill. Colour is never the only cue. Candidates for PL-11b.

## What held
- **Scan attacks:**
  - Found: hex after `url(https://…)` on the same line, `a[href^="http://"] { color:#123456 }`, `url("//cdn")` and `url(//cdn)` (on 04d5e32f3d), `a { b: c } // #123456` (0, correct), `color: red;// #654321` (0, correct).
  - In runtime .tsx, found: a `stroke-[var(--er-x,#123456)]` fallback, `bg-[#7a7a7a]/50`, `rounded-md` inside a template substitution, and a CSS string with `//` before a hex.
  - Out of reach of today's code: SVG `rx="6"`, `.sass` and `.less` files (the guard reads none of them, and no such files or Sass/Less packages exist).
- **Guard:** it exits 0 (17 passed) on 04d5e32f3d. Runtime planted cases: a `rounded-md` and a `#123456` in `runtime/zz-planted*.tsx` each fail it (the 1e9cf37adc fix counts only the planted files). The rise and fall cases run today against `modules/front-door/`. `hex-baseline.json` 51→46 matches the five hex removed.
- **Built CSS:** it contains `shadow-[inset_3px_0_0_var(--color-primary)]`, so the class still compiles. None of #0862c5, #1a7f37 or #b45309 is left in the runtime chunk.
- **Readiness ring, read live:**
  - ready: #0f5c2e light (7.8:1), #4ade80 dark (9.5:1).
  - warn: #ff8500.
  - attention: not in the seeded story; computed from tokens as #0862c5 light (5.65:1).
  - The stage strip needs 2 or more stages. The four golden cases have 1 each, so it is not drawn, and I computed it from tokens.
- **Form viewer by keyboard:** Tab reaches `data-view-scroll` (`:focus-visible` true). The 3 px ring draws outside the region in both themes, and PageDown scrolls it (383 px). axe on the viewer section, light and dark: 0 violations.
- **Case pages:** family, ready and thin, light and dark, at 375/1024/1440. axe gave 0 violations on every load where it finished, which is all loads before the viewer was opened. After the viewer opened, a whole-page axe timed out on the 37,000 px page at 375. I re-ran axe on the viewer section, as above.
- **Changed chips:** `[data-help]` takes 8 px corners (`rounded-lg`), and its focus ring is visible and follows the 8 px corner (shots below). `[data-state-chip]`, `[data-case-at-risk]` and `[data-sample-mark]` were not on the golden cases. Their class change is the same, and the build has `rounded-lg` there.

Shots: `/tmp/claude-0/s/928809183418/scratchpad/shots/view-{light,dark}-{375,1024,1440}.png`, `kbfocus-*`, `ring-bc05-*`, `focus-datahelp-*` (scratch, not committed).
