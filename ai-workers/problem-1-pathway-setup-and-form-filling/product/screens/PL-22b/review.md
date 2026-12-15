# PL-22b review, round 1 (shared components on the colour and radius tokens)

Commit reviewed: `1bb3cecfa91110929ce38b1881842b3a417f3fb5` on `claude/screens-pl22b`, base origin/main 077245005. Reviewer: a
fresh context that did not build it, 15 Dec. Rules: root `REVIEW.md` (wins on severity and rounds), `screen-review` skill.
Isolated copy `rv22b` on :4461 (AI_LIVE=off, PLATFORM_IDENTITY=local), started and stopped in the same command. Never :4400. US$0.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** Verdict: Ship (Approve). Not risky (REVIEW §5): no money, permission, schema,
migration, CI or merge-rule path.

## What I ran (all on the reviewed commit)
* `npx tsx tests/check_pl22b_components.ts`: 17 passed, 0 failed. `check_pl10_tokens.ts`: 76/0 (includes `--color-text-ai`
  contrast on all 3 surfaces: light 6.63–7.10:1, dark 8.33–8.94:1). `check_w1_level_tokens.ts`: 31/0. `count-hex.mjs`: 72
  (at most 72). `type-scale.mjs`: PASS. `tokens.mjs --check`: byte for byte.
* **Fail on base:** a worktree of 1bb3cecfa with `web/src/components/ui` checked out from 077245005 → 14 passed, 3 failed
  (controls.tsx 4 hex; `rounded-md` in badge, controls ×3, skeleton, tooltip; ai tone not on the role). The check fails without the change.
* **Radius rule against Tailwind 4.3.1 (installed 4.3.1):** `theme.css:397-404` gives xs 2, sm 4, md 6, lg 8, xl 12, 2xl 16 px
  in `@theme default` (var-based); bare `--radius` (`theme.css:508`) is in an `inline reference` block, so the built CSS has
  `.rounded{border-radius:.25rem}` = 4 px even though `index.css:9` sets `:root{--radius:.5rem}`. No project file redefines
  `--radius-*` (grep). Built `web/dist` (fresh for this commit): `.rounded-lg{border-radius:var(--radius-lg)}`, `--radius-lg:.5rem`.
  So the rule's map (sm/bare → 4, lg → 8, xl → 12, md → 6 off) is right for this Tailwind.
* **Hard to fool:** I probed `offTokenRadii` with 10 more forms: `cn({"rounded-md": x})`, `data-[state=open]:rounded-md`,
  `rounded-ss-md`, `rounded-[6px]`, `borderRadius:"var(--radius-md)"` are all caught; misses are in Nit 1.
* **Dark mode (AI pill as before):** `[data-theme='dark']` is both the dark sheet (`tokens.css:172`) and the `dark:` variant
  (`index.css:8`), so moving `dark:text-[#c4b5fd]` into the sheet keeps the same trigger. Built CSS: `.text-text-ai{color:var(--color-text-ai)}`
  (not `@theme inline`, so the override applies). In the browser on /content, a Pill-classed probe read light `rgb(109,40,217)` = #6d28d9,
  dark `rgb(196,181,253)` = #c4b5fd, tint 12% of #7c3aed in both, Notice bar `rgb(124,58,237)` = #7c3aed, radius 8 px. Unchanged.
  The no-`color-mix` fallback is now the opaque role colour, the same pattern every other role (`bg-ok/12`) already has.
* **Who depends on `rounded-md`:** grep of `tests/`, `acceptance/` for `.rounded-md`/`rounded-md` selectors: only the AUD-4s line
  this PR fixes (`check_aud4s_activity_log_browser.ts:392`), which with the old selector would have passed on 0 matches. No pixel
  snapshot tests exist. The new `hasText: "Support session"` selector has a positive control in the same file (W1 step 3,
  line 185: the two support lines read "ExpatReady support Support session"). I ran the whole check: **63/63 passed** on :4461.
* **axe (WCAG 2.2 A/AA) on /content**, light and dark × 1440/1024/375: 0 violations, no sideways scroll, no page or console error.
* `graph.mjs`: G1 0, G2 0, G4 0, G5 0 (G3 487 and G6 29 are repo-wide, none from this diff).

## Judgements asked for
* **AI colour role in the token file: within the row.** The row says the hex "move to their colour roles"; there was none for
  AI, and mapping violet to an existing role would change the look. The PR adds the smallest thing (one 3-step ramp at the
  drawn values, two roles), says so in its first lines, and asks the Lead to record it against P-994 (brand consistency:
  every UI change stays on the brand). Not settled silently (AGENTS rule 2). The touch list's extra files (token file,
  AUD-4s line) each follow from the row (judgement rule 12: every file belongs to the row).
* **rounded-md → rounded-lg** follows Lead 7's answer recorded in the row (8 px token, `rounded-md` not redefined).

## Findings
1. **Nit** · `tests/check_pl22b_components.ts:39-43` · bug class: check misses a form. Corner longhands are not seen
   (`{ borderTopLeftRadius: 6 }` and `` `a{border-top-left-radius:6px}` `` → `[]`), nor class names built at run time
   (`` `rounded-${s}` ``, `"rounded" + "-md"` → `[]`), and `rounded-[--er-radius-md]` is accepted although Tailwind 4 reads
   only `rounded-(--x)` or `rounded-[var(--x)]` for a variable. None is in `ui/` today, so the Done-when holds. Fix: widen the
   style pattern to `border(?:-?(?:top|bottom|start|end)-?(?:left|right|start|end))?-?radius` (and the property-name test),
   drop the bare `--er-radius` form from `onToken`, and name the run-time-built limit in the header comment.
2. **Nit** · `product/qa/reviews/claude-screens-pl22b.pr-body.md` "Checks" · bug class: evidence not recorded. Axe, golden
   journeys, AUD-4s browser, run-suites, graph and walk are still "(to come)" at this commit, while they are Done-when lines.
   I re-ran AUD-4s (63/63) and axe on /content (0); golden journeys I did not run (CI `pr-suites` enforces them). Fix: put the
   numbers in the PR body before merge.
3. **Nit** · same file, "Done when" second bullet · bug class: wrong cause in a record. "4 raw hex, not the 5 the row counted
   on 9675287ce, because #6883 changed controls.tsx in between" is not what happened: `countHex` on 9675287ce gives
   controls.tsx 4 and confirm-dialog.tsx 0; the row's fifth "hex" was the issue number `#5775` in a comment at
   `confirm-dialog.tsx:29`. Fix: say the row miscounted a comment.

## Left out (P-582, for the Lead's register; not findings)
* Pages still draw raw AI violet the new role could take: `components/run-card.tsx:70`, `components/status.tsx:66`,
  `components/next-step.tsx:30`, `components/ai-launch.tsx:120`, `App.tsx:241`, `pages/combination.tsx:190`, `pages/preview.tsx:12`;
  and page-level `rounded-md` (e.g. a 6 px chip on /content). These are PL-22c's (pages), as the row says.
* QA-1111 (buttons under 44 px at 375): agree with the PR's question, a row of its own.

## D1–D20 (shared-component row; only the dimensions it touches)
D1 fit: met (row's two rules proved, base fails). D2–D6: N/A (no data). D7 AI trust: met (AI tone unchanged, still marked).
D8–D11: N/A (no flow change). D12 visual quality: met (team tokens; 8 px corners). D13 a11y: met (axe 0, contrast checked
both sheets). D14 team look: met (one radius set). D15 speed: met (/content LCP 476 ms). D16 testability: met (check fails
on base and on mutations). D17, D20: simulated only. D18 provenance: N/A. D19 closure: N/A (component row).

## BIC-01–BIC-20
No case-side screen changes behaviour; BIC-01 to BIC-18 N/A. BIC-19 (load by layout): N/A. BIC-20 (accessible and
keyboard-complete): Met for what changed (axe 0 at 1440/1024/375, light and dark, on /content; the AUD-4s keyboard walk passed).

## Journey score (reviewer's, the one for this check)
**9.5 / 10, pass** (no criterion at 0). Report: `screens/PL-22b/journey-test-reviewer-2026-12-15.md`.

## Could not check
/cases/<id> in my own browser (no sample case on a fresh copy without the pack set-up; the builder's axe walk covers it);
a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder). `screens/PL-22b/break-report.md`
(an untracked file from a separate QA breaker) was not read or used.

Reviewer: Approve 1bb3cecfa91110929ce38b1881842b3a417f3fb5

# Round 2 (diff only, REVIEW.md §6, P-277)

Commit reviewed: `f3da498dad21c2047171f5b52c88d4ac7ae6522f`. Read only `git diff 1bb3cecfa..HEAD`: d68db439f (the check's new
`scanFile`) and f3da498da (PR body "Review findings, each answered once"; break-report, round 1 review and journey report
added as records). No file under `web/` changed (`git diff --stat 1bb3cecfa..HEAD -- '*/web/*'` is empty), so the screens and
the round 1 journey score stand. No server started. US$0, never :4400.

**Summary: 0 Important, 3 Nit, 1 Pre-existing.** Verdict: Approve. Not risky (REVIEW §5).

## What I ran
* `npx tsx tests/check_pl22b_components.ts` on HEAD: **20 passed, 0 failed, exit 0**.
* Same with `web/src/components/ui` checked out from base 077245005: **17 passed, 3 failed, exit 1** (controls.tsx 4 hex;
  `rounded-md` in badge, controls ×3, skeleton, tooltip; ai tone not on the role). Restored with `git checkout HEAD --`; tree clean.
* Tailwind 4.3.1's own `compile()` on the three variable forms: `rounded-(--er-radius-md)` and `rounded-[var(--er-radius-md)]`
  give `border-radius: var(--er-radius-md)`; `rounded-[--er-radius-md]` gives `border-radius: --er-radius-md` (invalid CSS).
  So refusing the bracket form (check line 38-39, `onToken`) is right.
* 24 one-line fixtures through the exported `scanFile` (runner in the session scratchpad, not committed). Caught as they should be:
  `max-sm:`, `data-[state=open]:`, `group-hover/x:`, `has-[>p]:`, `rounded-s-md`, `rounded-(--radius-md)`,
  `rounded-[calc(var(--er-radius-md)-2px)]`, `{"border-top-left-radius":"6px"}`, hex inside a `_`-joined gradient (2 found),
  hex in `.jsx`, `.mjs` and a CSS custom property. Not counted, as they should not be: "Values are rounded up" (JSX text),
  `rounded-[var(--er-radius-md)]`. Misses and false hits are below.

## Round 1 findings
* Breaker B1 (Major, `_`-joined hex): **fixed, root cause** for this check (own `HEX`, `_` no longer in the lookbehind or
  lookahead; the higher of it and `countHex` is used). The same hole in `count-hex.mjs:24` repo-wide is answered with a
  reason (PL-22c's guard replaces it; none in `web/src` today) and a Question for the Lead. Accepted.
* Breaker B3–B5 (Major, one-corner radii): **fixed, root cause** (`PROP` line 45 covers every physical and logical corner, kebab
  and camel; used for keys, CSS declarations and arbitrary properties). Fixtures in the check and mine pass.
* Breaker minors: m1 `--radius-*` redefined, m4 `calc()`/computed/shorthand keys, m5 subfolders and `.css`/`.jsx`: fixed, each
  with a fixture. B7/B8 run-time names: answered with a reason (a code check cannot know the value), named in the header.
  B9/B10 non-hex colours: outside the row's "raw hex"; sent to PL-22c with a Question. Both reasons accepted.
* Reviewer r1 Nit 1: fixed (as B3–B5, plus the `rounded-[--er-radius-*]` refusal confirmed above). r1 Nit 3: fixed.
  r1 Nit 2: partly fixed (axe and walk 12/12 now recorded); golden journeys and the lane's AUD-4s run still read "running"
  at lines 36–37. Not raised again; CI `pr-suites` still holds it.

## Findings (round 2, all inside the diff)
1. **Nit** · `prototype/studio/tests/check_pl22b_components.ts:49` and `:67` · bug class: check misses a form (fixes the
   symptom of m1, not its class). A redefined Tailwind `--radius-*` is now refused, but a redefined token variable is not:
   `"[--er-radius-md:6px] rounded-(--er-radius-md)"`, `{ "--er-radius-md": "6px" }` and `.a{--er-radius-md:6px}` in a `.css`
   file each give `radii: []`, and the element draws 6 px. None in `ui/` today. Fix: `/--(?:er-)?radius(?:-[a-z0-9]+)?\s*:/i`
   at line 49 and `/^--(?:er-)?radius/i` at line 67, with one fixture.
2. **Nit** · `product/qa/reviews/claude-screens-pl22b.pr-body.md:24`, `:25`, `:31` · bug class: stale evidence. The body
   still says 17/0 on HEAD and 14/3 on base; the round 2 check gives 20/0 and 17/3. Fix: update the three numbers.
3. **Nit** · `check_pl22b_components.ts:62-70` (`walk`) · bug class: check misses a form. A radius set by assignment is not
   seen: `el.style.borderRadius = "6px"` and `el.style.setProperty("border-radius", "6px")` give `[]` (only object keys,
   strings and CSS are read). Fix: also test `ts.isBinaryExpression` with a `PropertyAccessExpression` left side named by
   `PROP_KEY`, and a `setProperty` call whose first argument matches `PROP_KEY`; or name the limit in the header as for run-time names.

Dropped (Nit limit): `{ borderRadius: 0 }` and `border-radius: 9999px` are refused while `rounded-none`/`rounded-full` pass
(a safe false hit, inherited from round 1's rule).

## Pre-existing
* **Pre-existing** · `prototype/studio/tools/count-hex.mjs:24` (copied into the new `HEX`, check line 52) · bug class: false
  hit. Visible text or anchors that look like hex are counted: `<p>Step #123</p>` and `href="#add"` each give 1. Since PL-10;
  for PL-22c's guard (a `#` after `href="`, or JSX text, is not a colour). Not this PR's to fix.

## Journey score
Unchanged from round 1: **9.5 / 10, pass** (`screens/PL-22b/journey-test-reviewer-2026-12-15.md`). The round 2 diff changes
no screen, so no new journey run.

Reviewer: Approve f3da498dad21c2047171f5b52c88d4ac7ae6522f
