# PL-22c part 4: break report, round 1

Branch `claude/screens-pl22c4`, head **09b2bd7ff2** (base main ea3ec0153b). Earlier parts' reports are in git history.
Scope: the brief and the PR body (`qa/reviews/claude-screens-pl22c4.pr-body.md`). This part moves `rounded-md` to `rounded-lg` on the platform pages. It moves the level colours and Pathway accents from `levels.css` (deleted) into the token file, adds the `--color-client-*` tokens for the Branding previews, makes the colour-format refusal take the server's neutral colour, and leaves only `form-embed.js` in the guard's LEFT.

How I tested:
- An isolated copy `brk22c4` on :4487 (`isolated.sh … start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`; `demo-golden.sh 4487` PASS). I stopped it at the end. US$0.
- I read the served bundle (`index-Cjx534U6.css`).
- Browser: Playwright with axe (wcag2a/aa/21aa/22aa). Scripts and screenshots are in my scratch folder.
- Guard attacks: on a scratch copy of `tests/` + `web/src` (node_modules linked). Nothing was planted in the shared tree.

## Verdict: **Approve**

I found no Blocker and no Major, and three Minors. All three are blind spots in the guard. None of them is used by any code today, and nothing users see has changed: every level colour, every stripe and the Branding previews match main.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|------------|----------|--------|-------|
| m1 | Minor | Planted three files outside the embed: `styles/zz.pcss` with `.x{color:#123456;border-radius:6px}`, `modules/platform/zz.json` with `{"box":"rounded-md bg-[#123456]"}`, and `modules/platform/zz.svg` with `fill="#123456" rx="6"`. Then ran the guard. | "The rest of web/src reads 0", so each plant fails. | **23 passed, 0 failed** for each. `read()` takes only `.[jt]sx?`, `.[cm][jt]s` and `.s?css`. Vite still bundles `.pcss`/`.postcss` as CSS with nothing extra installed (`CSS_LANGS_RE` in node_modules/vite has `pcss\|postcss`), and it imports `.json` and `.svg` natively. Tailwind scans `.json` under `@source "../"`, which is why index.css needs `@source not "./tokens.tokens.json"`. So `rounded-md` in a JSON file is generated and applies through `className={cfg.box}`. Part 3's "`form-embed.json` not read, no hiding place" holds only while nothing imports such a file. | check_pl22_tokens_guard.ts:52 (`read` filter). |
| m2 | Minor | Planted `className="bg-[url('data:image/svg+xml,…fill=%22%23123456%22…')]"` in `modules/platform/zz2.tsx`. | A colour is found. | Guard passes (23/0). `HEX` needs a literal `#`, so a URL-encoded `%23123456` in a data URI draws the colour unseen. | tests/lib/token-scan.ts:43 (`HEX`). |
| m3 | Minor | In a scratch copy of `form-embed.js`, changed its 12 px corner to `border-radius:6px` and swapped `#1c2430` for `#ff00ff`. | The embed's LEFT comment says its corners "are already on the 4/8/12 scale" and the ceiling "may never rise", so an off-scale corner fails. | Guard passes (23/0). LEFT counts findings, not values, so an even trade inside the agreed file is free. Part 3's m1 had the same "even trade" gap for neighbour files, which is fixed. This is the in-file version. | check_pl22_tokens_guard.ts:24-31 (LEFT + comment). |

Noted, not findings:
- Light values not emitted. `--color-lv2-t`, `-lv3-t`, `-lv2-b`, `-lv3-b` are missing from the light sheet of the built CSS: Tailwind drops theme colours that no source uses. Their dark values are always emitted, because they sit in the plain `[data-theme='dark']` block. In light, `var(--color-lv2-t)` resolves to the inherited text colour (#2d2d2d); I probed this. No page uses them, on main or here, and the PR body says so. If someone later writes them as `var(--color-lv2-t)` in a `style={}`, they will get a dark band in light only. The `bg-lv2-t` utility would work.
- Neutral colour written twice. The page's refusal now names `d.neutral.colour` (the server's `NEUTRAL_COLOUR`). The server's own refusal still writes `#1f4e79` as a literal (api/src/platform/branding/branding.ts:100), not `NEUTRAL_COLOUR`. The two agree today. If the neutral colour changes, the page and the API would name different examples. This came before this part; the PR's "as its own refusal names it" holds only by coincidence.

## What held

| Attack | Result |
|---|---|
| Level colours, /structure and /content (Cards and List), light and dark at 375/1024/1440 (30 page states) | Every `text-lv0..3`, `bg-lv1-t` and `border-lv1-b` matches main's `levels.css` exactly. Light: #595959, #37506e, #0b6477, #043a73, #eff1f3, #ebeef0. Dark: #a9b7c4, #a9c0dc, #5fd0de, #9ccbff, #263545, #293848. That covers 32 parts on /structure and 18 on /content. Crumbs on a combination page (`/c/…`), `text-lv0` included, also match in both themes. |
| Pathway stripes | The tree band border is `4px` plus the accent. The Cards `SectionHeader` is `4px` plus the accent. The sticky List header is `inset 4px 0 0` plus the accent. The tab chips use the accent as background. All draw #50d0ff and #0694ff by Pathway order in both themes. The golden story has only 2 Pathways per tab, so I probed accents 3 and 4 directly on the page: light #2d2d2d and #37506e, dark #8a99a8 (main's override) and #37506e. All four are in the light sheet of the bundle. |
| Run-time-built theme names | Across web/src there is no `` `text-${…}` ``/`bg-`/`border-` and no `--color-${…}`, `"--x" +` or `getPropertyValue`. Only the comment at levels.tsx:34 matches. Every `var(--color-*)` named in web/src is defined in the built CSS. No `--lv*`/`--pw-accent-*` (old names) are left in app code or tests. |
| `--radius: 0.5rem` removed | Tailwind's bare `rounded` uses `--radius` from its `@theme default inline reference` block (0.25rem, baked in). So main's `:root --radius` was never read and nothing changes. |
| Branding (Owner, user-R), light and dark, 375/1024/1440 | I typed `blue`. The refusal reads exactly "Brand colour: a colour as #rrggbb, for example #1f4e79.", in the same words as the server. The preview and image boxes stay white in dark. All 25 text runs in the previews and image boxes are at least 4.5:1 against their own background. axe is clean, there is no sideways scroll, and Save is unaffected. |
| Platform pages: activity log, billing, pricing, tasks, Notifications → All, Home + find box (result row "Mei Zhang"), firm export, sign-in, Branding; light and dark at 375/1024/1440 (54 page states) | No element under `main`, the find box or a listbox computes a 6, 2 or 10 px corner. The find result row is 8 px. axe serious/critical/contrast 0. No sideways scroll. No page errors. |
| Guard plants that do fail | `rounded-md` in `platform/*.tsx`. A new `styles/zz.css` with hex. `index.css` with `border-radius:6px` or a hex appended. `@theme{--radius-lg:6px}` in a new sheet. Look-alikes `embed/form-embed.jsx` and `platform/embed/form-embed.js` (swept → fail). |
| Not findings, as documented in the guard header or not bundled | Names built at run time; `rgb()`/Tailwind palette; upper-case `.TSX`/`.CSS` and `.d.ts` (Vite will not compile or bundle these as code). |
| Token checks | `check_pl22_tokens_guard` 23/0; `check_w1_level_tokens` 31/0; `check_pl22b_components` 20/0; `tokens.mjs --check` PASS (client-* tokens are aliases of `email.color.*`, not copies); `count-hex` 14 ≤ 14. |

Not reached: 200 % zoom and keyboard-only passes. The brief did not name them for this part; 375 px covers the narrow layout. `password-sign-in.tsx`'s set-up key `<code>` needs the second-step set-up flow, so I did not see it drawn. The guard counts it as swept, with `rounded-lg`.
