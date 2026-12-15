# QA-1110 and QA-1123 (type sizes on the team scale): review, round 1

PR #6883 · head `10286132efefbdd326eca1fcea8fbb43937e9801` · base `e57e8e959a` · reviewer: fresh context, did not build it.
Root `REVIEW.md` governs severity and rounds. Journey score (reviewer role, the one score for this check): **8.5 / 10**, pass (`journey-test-reviewer-2026-12-13.md`).

**2 Important, 2 Nit, 0 Pre-existing**

**Verdict: Ship after fixes.** The sweep is clean and safe. The new check claims "any" off-scale size fails, but it lets several Tailwind 4 forms through (Important 1 and 2).

## What I checked, with commands
* **Diff is size classes only.** `git diff -U0 origin/main...HEAD -- '*/web/src/*'`: I paired all 357 changed lines and normalised the size class. 0 lines differ in anything else, and there is no conflicting second size class on a line. Mappings: `text-[13px]`→`text-sm` ×231, `text-xl`→`text-2xl` ×52, `text-[11px]`→`text-xs` ×43, `text-[12px]`→`text-xs` ×33, `text-[10px]`→`text-xs` ×2, `text-xl`→`text-lg` ×1 (`front-door-page.tsx:47`, an h2). These match the PR body.
* **No overlap with #6833** (PL22-K5-PLAIN, head 68c9a98434). Its hunks: checklist.tsx 11 and 309–320, release-update.tsx 52–60. Ours: checklist 96–291, release-update 69–223. No shared line. #6833 adds no off-scale size, so this check will not turn it red.
* `node tools/type-scale.mjs`: **exit 0** (PASS, scale 12, 14, 16, 18, 24). `npx tsx tests/check_pl10_tokens.ts`: **63 passed, 0 failed, exit 0**.
* **Layout.** I ran an isolated copy `rv_type` on :4490 (configured sample), then stopped and removed it. At 375 and 1440 px: /trust, /account, /platform/terms, /content, /programs, /cases and the case page (all sections). Page sideways scroll: 0 everywhere. No clipped text except `sr-only` spans and the intended `truncate` paths on /content. Wide tables sit inside their own scroll boxes. Computed sizes are only 12/14/16/18/24. The h1 at 375 wraps to two lines cleanly (viewport shot). axe WCAG 2.2 A/AA: 0 violations on 5 pages. No page errors. The builder's before/after shots at 1440 agree: the case tabs and role bar grow slightly with no wrap.
* **13 → 14 rather than 12.** Reasonable. EXPERIENCE §1 [M] reads "14 px UI text, 12/16/18/24 steps; no one-off values". The 13 px lines were UI text, not fine print. Rounding them up also leaves fewer sizes per panel, which serves BIC-19 (at most three type sizes per panel). 11 → 12 for chips is the only option on the scale.

## Findings
1. **Important · false pass (arbitrary value parser) · `tools/type-scale.mjs:30-31,39`.** `px()` only knows px/rem/em. Any other arbitrary length passes, as does the `text-(length:…)` form, which `ARBITRARY` does not match. I compiled them with the studio's Tailwind 4.3.1: each emits `font-size` and the check passes it: `text-[1.5vw]`, `text-[10pt]`, `text-[50%]`, `text-[calc(1rem-3px)]`, `text-[clamp(1rem,2vw,2rem)]`, `text-[larger]`, `text-(length:--x)`. This breaks the claim in the file header (line 3, "any one-off arbitrary size") and the PR body ("any arbitrary size"). **Fix:** flag every `text-[…]` and `text-(…)` that is not a colour. A colour is `#…`, `color:`, `rgb(`/`hsl(`/`oklch(`, or `var(--color-…)`. A more robust option: compile the candidates with Tailwind's `compile().build()` and read their `font-size`. Add `vw`, `%`, `calc`, `text-(length:…)` fail cases to §6.
2. **Important · check coverage gap (inline and CSS forms) · `tools/type-scale.mjs:43,49`.** These forms pass: an SVG or JSX attribute `fontSize={11}` / `fontSize="11"`, the shorthand `{ fontSize }`, `el.style.fontSize = "13px"`, `{ font: "13px Inter" }`, and in CSS `@apply text-[13px]` / `@apply text-xl`, the `font: 13px/1.4 …` shorthand, and an `@theme { --text-xs: 11px }` override. The override would silently make the hard-coded `TAILWIND` map (line 21) wrong. None is in web/src today, so the PASS is true now. But the PR claims "a CSS font-size off the scale, and an inline fontSize off it" fail. **Fix:** check JSX attributes and assignments named `fontSize`. In `.css`, run the class scan over `@apply` lines, read `font:` shorthand sizes, and fail on any `--text-*` redefinition. Add one fail case each.
3. **Nit · false fail (token handling) · `tools/type-scale.mjs:43,50`.** An inline `fontSize: "var(--er-font-size-sm)"` is flagged, though the same token is accepted in CSS. A CSS `font-size: var(--text-sm)` (14 px, on scale) or `inherit` is flagged too. Accept `var(--er-font-size-*)` and `var(--text-{xs,sm,base,lg,2xl})` in both places.
4. **Nit · false fail (JSX text scanned) · `tools/type-scale.mjs:48`.** Visible copy such as `<p>Use text-xl for headings</p>` fails the check. Scan only string and template literals, or only `className`/`cn()` arguments.

## Questions for the tech lead (left-out work, P-582)
* `check_pl10_tokens.ts` is not chosen by `run-suites.sh --changed` when a page changes, so a new off-scale class is caught only by the merge-queue full run (the suite is not quarantined). Open PRs that will now meet the check: #5635 (`text-[12px]`, `text-xl`), #6741 (`text-[13px]`), #6880 (`text-xl`). Running `node tools/type-scale.mjs` in `ci.yml`'s fast step would catch them on the PR. This is the same point raised for `count-hex.mjs`: a founder-merged file, so its own row.
* The /sign/<token> h1 was not seen in a browser (by the builder or by me). It is a source change only.

## D1–D20 (only what this change touches; the rest N/A, no behaviour changed)
D1 Requirement fit: met. EXPERIENCE §1 sizes hold on every page I loaded · D12 Visual quality: met. Sizes are 12/14/16/18/24 only, with no wrap or clip · D13 Accessibility and responsive: met. axe 0 at 375 and 1440, no sideways scroll · D14 Looks like the team's: met (team scale) · D15 Speed: unchanged (class-only diff) · D16 Testability: partly (findings 1 and 2) · D2–D11, D18, D19: N/A (no logic, data or text change) · D17, D20: simulated only.

## BIC scorecard (rows this change can move)
| Check | Result | Evidence |
|---|---|---|
| BIC-19 (low cognitive load: at most three type sizes per panel, all from the team scale) | Partly → scale part Met | Computed sizes only 12/14/16/18/24 on 7 pages at both widths. I did not count sizes panel by panel (the case page uses 5 sizes overall). |
| BIC-01–18, 20 | N/A | No layout, words, flow or data changed (diff proven class-only) |

## Could not check
1024 px at 200 % zoom (I checked 375 instead, which is the stricter width). A real screen reader. The sign page in a browser. The case page's LCP: the networkidle load was 2.8 s, which no class change can cause.

Reviewer: Changes 10286132efefbdd326eca1fcea8fbb43937e9801

---

# Round 2 (diff only, REVIEW.md §6)

Diff read: `git diff 10286132ef..b0cc8eb4f4 -- '*.mjs' '*.ts'` (`tools/type-scale.mjs`, `tests/check_pl10_tokens.ts`) and nothing else. web/src is unchanged since round 1, so the layout checks and the journey score (**8.5 / 10**, from round 1) still hold. I did not re-run them.

**1 Important, 2 Nit, 0 Pre-existing**

## Commands
* `node tools/type-scale.mjs`: PASS (scale 12, 14, 16, 18, 24), **exit 0**.
* `npx tsx tests/check_pl10_tokens.ts`: **68 passed, 0 failed, exit 0**. That is 5 new cases, and each would fail on the round-1 code.
* Probes: I imported `offScale` and gave it about 60 inputs. I also compiled the questionable classes with the studio's Tailwind 4 `compile().build()` to see whether each one emits `color` or `font-size`.

## Round-1 findings
* **Important 1 (arbitrary forms): fixed.** `text-[1.5vw]`, `[10pt]`, `[50%]`, `[calc()]`, `[clamp()]`, `[larger]`, `text-(length:--x)`, `text-[length:var(--x)]`, `!text-xl`, `text-xl!` and arbitrary variants (`[&>p]:`, `data-[…]:`, `has-[>p]:`, `*:`, `[@media(…)]:`) are all found. Every colour form that Tailwind reads as `color` passes: `#…`, `rgb()`, `color:`, `var(--color-…)`, a bare `var()`/`(--x)`, `inherit`, `currentcolor`. This is the root-cause fix (default to "size unless colour").
* **Important 2 (inline and CSS forms): fixed for every form I listed.** These are now found: JSX `fontSize={11}` / `fontSize="11"`, `{ fontSize }`, `el.style.fontSize =`, `{ font: "13px Inter" }`, `setProperty("font-size", …)`, `@apply text-[13px]` / `text-xl` / `!text-xl`, `font: 13px/1.4`, `font-size: 10pt`, and an override of `--text-xs` and the other built-in names. One related form is still open; see new finding 5.
* **Nit 3 (tokens): fixed.** `var(--er-font-size-*)` passes inline and in CSS, as do `var(--text-sm)` and `inherit`.
* **Nit 4 (JSX text): fixed.** A sentence naming `text-xl` is no longer counted.

## New findings (all in the diff)
5. **Important · false pass (new theme size) · `tools/type-scale.mjs:62` (and `:32`).** The `@theme` check matches only the built-in names (`xs|sm|base|lg|[2-9]?xl`). Round 1 asked it to fail on any `--text-*`. Adding a new size is still missed: with `@theme { --text-2xs: 10px; }` or `--text-tiny: 11px` in a sheet, Tailwind 4.3.1 emits `.text-2xs { font-size: var(--text-2xs) }`, and the check passes both the sheet and the class (`text-2xs` → `[]`, `--text-2xs` → `[]`). Redefining `--er-font-size-sm: 13px` outside the generated tokens.css is also missed. Adding a `--text-2xs` step is a common Tailwind habit, and it is exactly the off-scale size this check exists to stop. The header's "Fails on any size off it" (line 2) is therefore not yet true. This is the same cause as Important 2, which is not fully closed. **Fix:** at line 62, match any `--text-<name>:` that is not a `--…--line-height`/`--letter-spacing`/`--font-weight` sub-key (for example `/(?<![\w-])(--text-[a-z0-9]+)\s*:/`), and likewise `--er-font-size-*` in any sheet other than `GENERATED`. Add `--text-2xs: 10px` as a fail case.
6. **Nit · false fail (CSS value parsing) · `tools/type-scale.mjs:41-43,58`.** Valid on-scale CSS fails: `font-size: 14px !important` and `font-size: var(--er-font-size-sm, 14px)`. Strip a trailing `!important` and accept a token with a fallback. Also at `:36`/`:54`: named colours and `theme()` (`text-[red]`, `text-[theme(colors.red.500)]`) are reported as "a one-off size". Tailwind emits `color` for both. These are rare here because of the hex/colour rules, so this is a Nit.
7. **Nit · false pass (font size inside a code string) · `tools/type-scale.mjs:76-87`.** These are not read: `el.style.cssText = "font-size: 13px"`, a CSS template string (`` `.x { font-size: 13px }` `` for a `<style>`), a `"font-size"` key or a computed `["fontSize"]` key in a style object, `setProperty("font", …)`, and a destructuring default `{ fontSize = 13 }`. None is in web/src today. **Fix:** run the CSS `font-size`/`font:` regexes over string and template literals too, and accept the kebab and computed key names.

## Verdict
Round 1's four findings are fixed. One Important is open after round 2 (5). Under REVIEW.md §6 that is a Block, and the tech lead decides: either a one-line fix with a fail case, or accept it with a one-line reason. Not a risky PR (§5).

Reviewer: Block b0cc8eb4f4911e92b6088b59af9449c125f0142a
