# PL-22c part 2 of 4 (runtime/ sweep): review, round 1

0 Important, 3 Nit, 0 Pre-existing

Branch `claude/screens-pl22c2`, reviewed head `1e9cf37adc16ebb0e235380888c0d25e44c26828` (diff `1556b279de..1e9cf37adc`; the first look
was at `f7ae17ffa4`, and `1e9cf37adc` changes one test line, read separately). `5492e4c9cf` after it adds only the PR-body record
(`qa/reviews/claude-screens-pl22c2.pr-body.md`), no code. Part 1's review is in git history (Approve `c7bcb91ea3…`).
Isolated copies `rvpl22c2` :4471 and `rvpl22c2b/c` :4472, live AI off, US$0. The builder asked me to confirm the copy served the
branch after their working tree briefly held main's files: the served CSS bundle `index-C5c_rIfp.css` has `bg-text-muted` and no
`#7a7a7a`, `form-view.tsx` reads `bg-text-muted`, the tree is at HEAD, and the guard was re-run afterwards.

## Verdict: Ship (Approve)
The sweep does what it claims. In 17 runtime files every `rounded-md` (6 px) is now `rounded-lg` (8 px token, PL-22b's decision). The
ring and stage-bar `var()` fallbacks are gone, and all three vars are defined in `styles/tokens.css`. The guard sweeps `runtime/`,
and a planted `rounded-md` or `#123456` there fails it. `grep` finds no `rounded-md` or `rounded-[` left in `runtime/`.

## Checks run (mine)
* `check_pl22_tokens_guard.ts` 17/0 at `f7ae17ffa4` and again at `1e9cf37adc`. `count-hex.mjs` 46 ≤ 46. `type-scale.mjs` PASS.
* `check_b170d1_view_form_browser.ts` 64/0 (View form panel: keyboard, axe at 1440 and 1024, no sideways scroll).
  `check_ir6_case_overview_browser.ts` 46/46 (readiness ring). `check_c617_stages_browser.ts` 42/42 (current-stage bar).
* Form viewer backdrop measured in the browser at 1440 and 1024: light `rgb(89,89,89)` = #595959, dark `rgb(169,183,196)` = #a9b7c4.
  White page against the backdrop: light about 7:1 (was 4.2:1 on #7a7a7a), dark about 2.0:1. In both themes the page edge is clear
  in my shots (`formview-{light,dark}-{1440,1024}.png`, scratchpad, not committed).
* `axe-part2.json`: 15 entries (S-A to S-E × 375/1024/1440): 0 serious, 0 critical, 0 contrast, no sideways scroll, no page errors.

## Findings
1. **Nit: the guard can now miss a finding (comment stripping too greedy).** `tests/lib/token-scan.ts:52`:
   `(^|[^:])\/\/[^\n]*` treats a protocol-relative URL or a `//` inside a string as a comment. Probe:
   `.a { background: url(//cdn.x/a.png); color: #123456; }` in `x.scss` gives 0 hex (the same text in `.css` gives 1), and so does
   `.a { content: "a//b"; color: #123456; }`. Not Important: `web/src` has no `.scss` file and the studio has no `sass` package,
   so today nothing reaches this path. Fix: strip only a `//` at line start or after whitespace and outside quotes or `url(`
   (e.g. `/(^|\s)\/\/[^\n]*/gm` after removing strings), and add the `url(//…)` probe as a fail case.
2. **Nit: the PR claims the wrong light value (claim not matching code).** PR body line 8
   (`qa/reviews/claude-screens-pl22c2.pr-body.md:8`) says the light backdrop is `#737373`, "a visible change in dark only".
   `styles/index.css:16` overrides `--color-text-muted` with neutral-700 in light, so the measured value is #595959, a visible
   (darker) change in light too. That is harmless and reads well, but the sentence should be corrected.
3. **Nit: a text role is used as a fill (token role misuse).** `web/src/runtime/form-view.tsx` puts `bg-text-muted` on the drawn
   page's backdrop. The token file's header keeps `--color-text-*` for text on surfaces. It works today, but a later contrast fix to
   muted text would silently move this backdrop too. My judgement on dark: acceptable. The white page on #a9b7c4 is about 2:1, but
   the page edge is plain, the region also has `border-border`, and WCAG 1.4.11 does not cover a page backdrop. Fix, when
   PL-22c's open question on non-hex colours is answered: a backdrop role in `tokens.tokens.json` (for example
   `--color-surface-backdrop`) set to today's values.

## D1–D20 (this diff only)
D1 concept fit: no element, state or word changed · D2 words: unchanged · D3 team look: runtime corners on the 4/8/12 tokens,
colours via roles · D4 a11y: axe 0 serious/critical/contrast ×15 (builder) and my b170d1 axe passes · D5 sizes: no sideways
scroll 375/1024/1440 · D6 keyboard: b170d1's keyboard walk 64/0 · D7–D16: untouched by the diff · D17, D20: simulated only (no
intended user walked it) · D18 tests: the guard fails on a planted runtime finding, and the rise/fall cases now pick an area
generically (they ran on `modules/front-door/`) · D19 cost: US$0.

## BIC-01–BIC-20 (EXPERIENCE §6)
S-C, S-D and S-E change only by 2 px of corner radius on chips, links and boxes, plus the form viewer's backdrop shade. Every BIC
check reads the same as on main, so **N/A for this diff**. Evidence: `design/shots/{375,1024,1440}/S-{C,D,E}-part2.png`
against `-part1`, and my form-viewer shots.

## Graph
`graph.mjs` not re-run: the diff adds no element, page or API route.

## Could not check
A real screen reader. An intended user's unaided walk (D17/D20 stay with the founder). The builder's other suites
(c95, a24_2, adopt05, x1, the golden journeys): taken from the PR. Dark-theme axe for S-C to S-E: `axe-part2.json` is light only.
The 331 px blank band in `S-D-part2.png` at 1440 is identical in `S-D-before.png` and `-part1`, so it is not this diff.

## Questions (left-out work, P-582)
Parts 3–4 (front-office, front-door, platform, styles/) remain, as do part 1's open questions (non-hex colours, the `--radius-*`
link). Finding 3's backdrop role belongs with the non-hex-colours question.

Reviewer: Approve 1e9cf37adc16ebb0e235380888c0d25e44c26828

## Round 2 (diff only: `git diff 1e9cf37adc..6bb599fe6a`)

0 Important, 2 Nit, 0 Pre-existing

Read only the fix commits `04d5e32f3d` and `6bb599fe6a` (code: `tests/lib/token-scan.ts`, `tests/check_pl22_tokens_guard.ts`,
`web/src/runtime/form-view.tsx`; plus the PR body). Round 1 had no Important. Its Nits: 1 is fixed (root cause: the regex is
replaced by a one-pass reader), 2 is fixed, and 3 stays open by design (a backdrop role waits on part 1's open question). The
breaker's m1 to m3 are fixed as claimed. Isolated copy `rvpl22c2r2` on :4476 (`--ttl 40`), live AI off, US$0, stopped afterwards.

### Checks run (mine)
* Guard 18/0, `check_pl22b_components.ts` 20/0, `tsc -p web --noEmit` exit 0, all on 6bb599fe6a (the studio tree matches HEAD).
* **`cssCode` break attempts** (old and new `scanFile` side by side, scratchpad probe). No hex the browser would draw is hidden
  in .css or .scss in these cases: an unterminated string (ends at the line break, as CSS does), an escaped quote, `"a\"//b"`,
  `'` inside `"…"`, `url(a(b).png)`, `url(x(//y).png)`, an unterminated `url(//a.png`, `URL(//…)` in upper case, `myurl(//a)`,
  quoted `url("//…")`, CRLF `//` and block comments, `/* "x */`, and `// it's` before code. Old .scss lost the colour in 6 of these
  cases; new loses it in none. One behaviour changed: an unterminated `/*` now blanks to the end of the file (it used to be read as
  code), which matches how CSS parses it. **The real style sheets give the same numbers:** fonts 0/0, index 0 hex/1 radius,
  levels 21/0, tokens 64/0, old = new.
* **Rise and fall logic, simulated** on copies of the guard. With LEFT holding only `styles/`, radius rise ("radius 2/1"), hex rise
  ("hex 22/21") and the whole-file fall ("radius 0/1") each fail as they should. Section 1 fails on the other areas, as expected.
  With LEFT empty, the new "no area is left to sweep" line passes and no rise or fall case runs. On the real tree the cases now
  pick `styles/`, not `modules/front-door/`.
* **Form viewer backdrop in the browser** (case Forms → View, IMM 5257, 1440 and 1024): light `rgb(89,89,89)` #595959 against the
  white page is 7.00:1. Dark `rgb(70,88,108)` #46586c is 7.31:1. Shots `fv-{light,dark}-{1440,1024}.png` (scratchpad, not
  committed); the page edge is clear in both. The served CSS has `dark\:bg-border-strong` (the `[data-theme=dark]` variant) and
  no `#7a7a7a`. `check_b170d1_view_form_browser.ts` on :4476: **64/0**.

### Findings
4. **Nit: the PR body still has two stale lines (claim not matching code).** `product/qa/reviews/claude-screens-pl22c2.pr-body.md:58`
   ("On the demo") still says dark is "a lighter slate grey (#a9b7c4)". The browser now draws #46586c, a darker slate. Line 8 has
   this right. Line 14 still says the rise and fall cases "take the first area still to sweep that has a `rounded-md` (they named
   `runtime/`)", which line 16 contradicts. Fix: put #46586c in line 58 and cut line 14's rise/fall clause.
5. **Nit: the fall case can pick a file the guard never reads (test fixture selection).** At `tests/check_pl22_tokens_guard.ts:68`,
   the `find` does not skip `GENERATED`. If `readdirSync` lists `styles/tokens.css` before the other `styles/` files (the order
   depends on the file system), `oneFile` becomes tokens.css. Removing tokens.css changes nothing, so the fall case FAILS by
   mistake. I simulated this order: 16/2. The guard fails loudly, so it never passes in error, and on this tree the order is sorted.
   Fix: `!GENERATED.includes(f) && areaOf(f) && …`.

Round 1 Nit 3 (a text role used as a fill) is not repeated here. The dark half now borrows `border-strong`, a form-control
outline role, which is the same cause.

### Journey
Re-walked only the changed state: the read-only form viewer in light and dark, at 1440 and 1024. The score stays **9.5/10, pass**
(`journey-test-reviewer-2026-12-16.md`, Round 2). In dark, Visual quality goes from "lighter but plain" to a clear 7.3:1 edge.

### Could not check
Dark-theme axe on the viewer after this change: b170d1's axe runs in light, and axe does not judge a backdrop. A real screen reader.
An intended user's unaided walk (D17/D20 stay with the founder).

Reviewer: Approve 6bb599fe6a9071eb6f31ffc261f205948d2043d2
