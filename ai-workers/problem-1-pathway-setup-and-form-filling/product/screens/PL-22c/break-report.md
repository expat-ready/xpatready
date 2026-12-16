# PL-22c part 1: break report, round 1

PR #7245, branch `claude/screens-pl22c`, head **c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7**, base origin/main f3a322b561.
Scope: the PR body and BACKLOG row PL-22c (part 1 of 4). This part moves raw hex colours to colour roles and off-token corner radii onto the 4/8/12 px tokens in App.tsx, components/ (outside ui/) and pages/. It also adds the guard `tests/check_pl22_tokens_guard.ts` and the shared scan `tests/lib/token-scan.ts`.
How I tested: an isolated copy `pl22cbrk` on :4471 (`isolated.sh … start --ttl 60 AI_LIVE=off`, then `demo-golden.sh 4471` PASS), stopped at the end. Live AI was off (US$0). Browser: Playwright with axe 4 (wcag2a/aa/21aa/22aa).

## Verdict: **Approve** on c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7

I found no Blocker and no Major. There are four Minors, none caused by a defect this part introduced: three are guard blind spots that do not occur in the code today, and one is a dark-theme contrast shortfall that has the same values as before.

## Findings

### Minor 1: the guard skips some file kinds that Vite will still load
- Reproduction: run `scanFile` through the guard's own filter (`/\.(?:[jt]sx?|m?js|css)$/`, check_pl22_tokens_guard.ts:59) on these planted files:
  - `pages/x.cjs`, `pages/x.mts`
  - `components/i.svg` containing `fill="#123456" rx="6"`
  - `pages/x.scss`
  - `pages/theme.json` containing `{"a":"#123456"}`
- Expected: a raw hex in any file a page can import is counted.
- Actual: none of these files is read, so the guard reads 0 and passes.
- web/src has no such files today (4 css, 1 js, 1 json = tokens.tokens.json, 134 ts, 367 tsx), so this is a latent gap only.
- Severity: Minor.

### Minor 2: some ways of setting a radius or colour in code are not seen
These are planted one-liners in a swept file (`pages/x.tsx`). Each scans as 0:
- `const s={WebkitBorderRadius:6}`. PROP_KEY in token-scan.ts:37 is anchored at `^border`.
- `el.style.borderRadius="6px"`. This is an assignment, not a PropertyAssignment.
- `el.style.setProperty("border-radius","6px")`.
- `border:"1px solid#123456"`.
- A hex inside a regex literal.
- SVG `rx={6}`.

Expected: each is counted. Actual: each reads 0.
- Three of these (`-webkit-`, `setProperty`, `solid#hex`) are already on the author's open question to the tech lead. `style.borderRadius =` assignment is not on that list.
- I grepped App.tsx, components/ and pages/: none of these forms carries an off-token value today. The only hits are `setProperty` for layout variables (workspace.tsx:354, sample-ribbon.tsx:13) and an icon `rx="1"` (levels.tsx:22).
- Severity: Minor.

### Minor 3: the limits for areas not yet swept only catch a rise, not a return to the old level
- Reproduction: in `runtime/`, fix 3 of its 18 radii and leave `LEFT["runtime/"]` at 18. A later PR can then add 3 new `rounded-md` in `runtime/` and the guard still passes.
- Cause:
  - `rose` compares against the fixed LEFT numbers (check_pl22_tokens_guard.ts:44).
  - The `stale` test fires only when an area reaches 0 (:66).
- Expected: the limit follows the count down, as `hex-baseline.json` does with "lower it, never raise".
- Actual: any headroom stays usable until the area's line is deleted.
- Short-lived by design (parts 2–4 delete the lines), so Minor.

### Minor 4: in dark theme the AI icon fill is 2.70:1 against the page (same value as before the change)
- Reproduction (:4471, `xr-theme=dark`, /ai): inject `<span class="text-ai">` into a `bg-surface-raised` panel. Its colour is rgb(124,58,237) on rgb(24,38,52), which is 2.70:1 (2.90:1 on the body).
- This is the `Sparkles` icon in the page title on pages/ai.tsx:66 and :80, job.tsx and combination.tsx, now `text-ai`.
- Expected for WCAG 1.4.11 (graphics need 3:1): at least 3:1.
- This is not a regression: it was `text-[#7c3aed]` before, with no `dark:` value, and the role carries the same value.
- axe does not flag it, because the icon sits next to the title text and adds nothing to it.
- Severity: Minor.

### Not caused by this PR (noted only)
- **/c/<id>/preview at 375 px scrolls sideways** (scrollWidth 421 in both themes). The overflowing element is the documents `SECTION.rounded-xl … p-4` (width 405 px) in pages/workspace/preview.tsx. This part changed only radius classes in that file, and a radius cannot change a box's width. The preview is not one of the five PL-21 screens. At 1024 and 1440 it does not scroll sideways.
- The PR check does not run the guard when a shared-shell file changes. With `select-suites.mjs --direct`, a change to e.g. `web/src/runtime/out-of-date.tsx` or `styles/index.css` does not pick `check_pl22_tokens_guard.ts` (without `--direct` it is picked). The merge queue runs every suite, so the guard still gates main; only the warning on the PR comes later. This is a pipeline rule that predates this PR.

## Attacks that held
- **Guard, swept areas:** these all read 0 on the head (guard 11/0, left-to-sweep counts as in the PR body; LEFT hex sum 51 equals `hex-baseline.json` 51). The following planted forms are each counted:
  - `rounded-md` and `rounded-md!`
  - `group-hover:` and `*:` prefixes on `rounded-md`
  - `rounded-s-md`, `rounded-tl-[6px]`, `rounded-xs`, `rounded-2xl`
  - `rounded-[--er-radius-md]` (not a variable to Tailwind 4) and `rounded-[theme(--radius-md)]`
  - `[border-radius:6px]` and `@apply rounded-md` in .css
  - cva and clsx object keys
  - `borderRadius` given by computed key, by template, or as `{"border-radius":…}`
  - css-in-template
  - uppercase hex, hex in a `var(--x,#hex)` fallback, hex in a template with a substitution, hex in JSX text, SVG `fill="#…"`
  - `.module.css`
- Allowed as tokens: `rounded-sm` (4 px), bare `rounded` (4 px), `var(--er-radius-md)` as a string or a template.
- **Guard, area paths:**
  - A new top-level folder, a top-level `runtime-x.tsx`, `pages/runtime/x.tsx`, `styles.css` at the root and `modules/platform-x/` all count as swept and must read 0.
  - Windows separators are normalised (:59).
  - A file moved into an area that is at its limit makes that area rise.
  - The tokens.css exclusion is the single exact path `styles/tokens.css`. `tokens.mjs --check` still catches a hand edit to it.
- **Old class names still used by tests:** no browser suite selects by `rounded-md` or `rounded-[1.75rem]`. The phone frame is now `div.rounded-xl`, and on the person preview (`/c/<id>/preview`) it is the first `div.rounded-xl` containing "IMM 5409". `check_studio_browser.cjs` reads `/c/<id>/preview?view=studio`, where the first match is still the form row. `check_qa270` filters by its Fill button. Neither is affected.
- **Five PL-21 screens + preview + /ai, at 375/1024/1440 in light and dark (42 page loads):**
  - axe: serious/critical 0 and colour-contrast 0 on every load.
  - Sideways scroll: none, apart from the preview at 375 noted above.
  - At 720 and 512 px CSS width (200 % zoom of 1440 and 1024): no sideways scroll on all six.
- **Focus:** I pressed Tab 40 times on each of the six pages, at 1440, in both themes. Every focused element had a visible outline or ring, including the changed `rounded-lg` status tooltip trigger and the Back link.
- **Colours:**
  - AI words `text-text-ai`: 7.10:1 in light, 8.33:1 in dark.
  - Cost warning icon `text-text-warn`: 10.39:1 in light, 8.72:1 in dark. The old `#b45309` was 5.02:1 in light and 3.06:1 in dark, so this is better.
  - The `border-warn/40`, `bg-ai`, `bg-ai/12`, `border-ai/40`, `text-ai`, `text-text-ai` and `text-text-warn` utilities all exist in the built CSS.
  - I could not open the real cost warning with live AI off: its suite needs the fake launcher and a Mac psql path. I checked its classes by injecting them instead.
- **Phone frame:** one frame, computed radius 12 px. With `border-8` the inner corner is 4 px and nothing is clipped at 375, 1024 or 1440.
