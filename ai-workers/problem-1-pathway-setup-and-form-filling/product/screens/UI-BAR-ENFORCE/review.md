# Review: UI-BAR-ENFORCE (R1.80), PR #7534, round 1

Head reviewed: `910e1c596769ae1232d69ae13437e8270f7954db` (branch `claude/elegant-feynman-jezt68`), base origin/main `79ec80a4a0`.
Kind: pipeline and tooling (no `web/src` change), so there was no running-app walk. Journey test: not run, because no user-facing flow changed (journey score: n/a).

**5 Important, 3 Nit, 1 Pre-existing**

## What I ran (all on the head)
* `tsx --tsconfig api/tsconfig.json tests/check_copy_lint.ts`: 17 passed, 0 failed, exit 0.
* `tsx --tsconfig api/tsconfig.json tests/check_pl10_tokens.ts`: 80 passed, 0 failed, exit 0 (head spacing 612, at most 612).
* `bash product/tools/check-ui-brief.sh`: 19 passed, 0 failed.
* Probes (scratch scripts outside the repository, through the exported `lintFile`, `offGrid`/`onGrid`, the real `ui-brief-check.py`, `select-suites.mjs` and `module-suites.py`). Each finding below quotes its probe's output.

## Important

**1. The new checks do not run on the PRs they guard.** Bug class: check not selected.
`prototype/studio/tests/check_copy_lint.ts` (whole file) and the spacing cases in `tests/check_pl10_tokens.ts:150-158`.
pr-suites runs `run-suites.sh --changed --modules`. For a change to `web/src/runtime/cases.tsx` or `web/src/pages/library-forms.tsx`, `module-suites.py` picks `check_pl22_tokens_guard.ts` (it is on the module rows `web/src/*/MODULE.rows/PL-22c.md`) but neither `check_copy_lint.ts` nor `check_pl10_tokens.ts`. Run as `select-suites.mjs`, `check_copy_lint.ts` is picked only for the two files it names (`review-items.tsx`, `billing-page.tsx`), because it lists no `web/src` folder itself; it shells out to `tools/copy-lint.mjs` instead. `check_pl10_tokens.ts` is picked only for the web-shell module (`app.css`).
So a PR that adds an unconditional "Sample", a P-n code or a `py-1.5` gets a green pr-suites run. The rule is caught first by the merge queue's full set, which ejects the batch. That falls short of "each rule gets an enforcer" for the PR that breaks it.
Fix: add both suites to the `Tests:` line of the web module rows, as PL-22c did (`web/src/MODULE.rows/`, `components/`, `pages/`, `runtime/`, `modules/…`). Proof: `printf '%s\n' <P>/prototype/studio/web/src/runtime/cases.tsx | python3 product/tools/module-suites.py` lists `check_copy_lint.ts` and `check_pl10_tokens.ts`. Then correct the PR body's "Not wired yet" line.

**2. The recording-mode exemption is a text match, so a comment or a string turns the "Sample" rule off.** Bug class: comment counted as code.
`prototype/studio/tools/copy-lint.mjs:197`: `/\b(?:useRecording|isRecording|recording)\b/.test(p.getText(src))` runs on each enclosing function's full text, comments and strings included. The header (`copy-lint.mjs:3-4`) says comments never count.
Probe: `export function P(){ // not a recording page\n return <p>Sample</p>; }` gives `[]` (no finding). So does `const recording = useAudio()`. On main the text match hides 10 lines a token-only match would report (`App.tsx:268-358` DemoControls, `modules/platform/frame.tsx:64`). It matches only because `data-demo-recording`, `?recording=off` and an `IR-1 … never while recording` comment sit in those functions. Here a parent happens to gate them, but the lint cannot know that.
Fix: walk the function's AST and accept only an `Identifier` named `useRecording`, `isRecording` or `recording`. Add a planted fail with the word only in a comment. Allow-list the parent-gated lines on main, each with its reason (or read the gate), and adjust their counts.

**3. Shown words in props outside a short list are never read (fail-open).** Bug class: allow-list classifier fails open.
`copy-lint.mjs:45` (`SHOWN_ATTR`) with `:187-188`: a string attribute counts as words only if its name is on `SHOWN_ATTR`; every other prop is treated as code. A probe count of sentence-valued string props on main that the lint skips: `sub` 9, `today` 7, `later` 7, `noOne` 4, `does` 4, `yes` 4, `what` 3, `who` 3, `submit` 2, `problem`, `line`, `here`, `done`, `next` … (about 55).
Probes: `<Notice body="Fees are Sample" />`, `<Input value="you@example.com" />` and `<Callout content="Done (P-112)" detail="See R1.80" />` all give `[]`.
The same class shows in `CODE_CALL` (`:49`), which matches by method name only, so `toast.error("Sign in again to pay")` on a billing page gives `[]`. `error`, `info`, `warn`, `get`, `replace` and `track` are taken as code calls. No toast call exists on main today.
Fix: invert the attribute rule. A string attribute is code only when its name is on a code list (`className`, `to`, `href`, `id`, `key`, `data-*`, `tone`, `variant`, `size`, `type`, `reason`, …), or else when it holds no space between words. Match `CODE_CALL`'s ambiguous names only on a known receiver (`console.*`), not `toast.*`. Add the `sub=` and `body=` planted fails.

**4. The spacing check counts the space token itself as off-grid.** Bug class: regex strips a closing paren.
`prototype/studio/tools/type-scale.mjs`, `onGrid`: `.replace(/^[[(]|[\])]$/g, "")` strips the last `)` of `var(--er-space-sm)`, so the `var(...)` test fails. Probes: `onGrid("var(--er-space-sm)")` gives `false`. The CSS `.x{padding:var(--er-space-sm);margin:0 var(--er-space-md)}` gives two findings. `style={{ paddingTop: "var(--er-space-sm)" }}` gives one. Tailwind 4's (`tailwindcss` 4.3.1) token shorthand `p-(--er-space-sm)` gives one.
The FAIL message (`… or a --er-space-* token`) recommends exactly what is flagged. A correct PR that moves a padding onto the token in CSS, or adds one while the count sits at the 612 baseline, fails. The tests pass only the `[var(…)]` bracket form (`check_pl10_tokens.ts:153`).
Fix: unwrap only a matching `[…]`. Read a bare `(--x)` as `var(--x)`. Add pass cases for CSS `var(--er-space-*)`, a style `var(...)` and `p-(--er-space-sm)`.

**5. The brief check refuses the pipeline row it says it exempts, and its test proves that only on made-up data.** Bug class: test proves nothing (synthetic fixture).
`product/tools/ui-brief-check.py:57`: any `UI-` row whose BACKLOG area is not tooling, pipeline, records, qa or lead counts as a UI row. On main, no `UI-` row is in any `BACKLOG*.md` table (`UI-BAR-ENFORCE`, `UI-FAST-LANE` and `UI-SHELL-POLISH` all have area `''`), so every `UI-` row counts as a screens row.
Probe on the real BACKLOG: `/next runtime UI-FAST-LANE` with `Touches: .github/workflows/ci.yml, .mergify.yml` gives `UI BRIEF REFUSED: … (its row UI-FAST-LANE is a UI row) …` and exit 1. The docstring (`:17`) says that row is CI work and is not refused. `check-ui-brief.sh:13` passes only because it writes its own BACKLOG with `| UI-FAST-LANE | pipeline (CI) |`.
Fix: a `UI-` row with no BACKLOG area is not enough on its own. Fall through to the file test, or keep a named list of the non-screens `UI-` rows. Add a case that runs against the real `product/BACKLOG*.md` (no `UI_BRIEF_BACKLOG_DIR`) for `UI-FAST-LANE`.

## Nit
1. `copy-lint.mjs:220`: a TemplateHead is classified one level too high (`node.parent.parent`). A TemplateMiddle or TemplateTail is classified at its own template, so a head skips its call's `CODE_CALL` test. Probe: ``fetch(`/api/R1.2/${id}`)`` gives `code:R1.2` (false positive). Fix: pass `node.parent` for a head. Bug class: off-by-one in the tree climb.
2. `ui-brief-check.py:26,61`: `SEEN_FILE` searches the whole brief, not its `Touches:` line, so a runtime brief that names a screen only as context is refused. Probe: `/next runtime B500` with `Touches: studio/api/src/x.ts` and a context line naming `web/src/pages/review.tsx` gives REFUSED. Fix: read `Touches:` (as `touch-overlap.py` does). Bug class: scope read too wide.
3. `type-scale.mjs` `SPACE_CLASS` matches only `\d+\.5` half steps. Tailwind 4 also accepts quarter steps (`p-0.75`, `gap-1.25`, which are off the 4 px grid). Probe: both give `[]`. There is none on main. Bug class: pattern too narrow.

## Pre-existing
1. `tests/check_pl20_new_tab_guard.ts` (the P-993 same-tab enforcer) is not picked by `module-suites.py` for a `web/src/runtime/cases.tsx` or `pages/library-forms.tsx` change either. Only the full set runs it. Same class as Important 1; this is for a later row.

## Checked and fine
* Allow-list logic (`copy-lint.mjs:232-238`): a rise above a file's count fails, a fall fails as stale until the line is lowered, and the test proves both (`check_copy_lint.ts:50-53`). Main's total is 222, matching the findings list. Known limit, not a finding: within one file and rule, fixing one finding while adding another passes.
* Spacing regex: variant prefixes (`md:`, `[&_li]:`), negative margins (`-mt-1.5`, `md:-mx-0.5`), `!` before or after, arbitrary off-grid values and `px` are all caught. Integer steps are on the grid by construction.
* Hook line (`lane-preflight.sh:34-36`): the quoting matches the neighbouring lines (`--arg r`, `${ui:-…}`). It fails closed the same way as `focus-check.py` (a crash denies with "could not run"), which looks intended and consistent. `/qa`, `/lead`, "You are the tech lead" and "Records only" starts pass (`NOT_BUILDER`, the same pattern as `focus-check.py`, test-pinned).

## Questions (left-out work, for the tech lead to row)
* `check-ui-brief.sh` is not called by CI yet. The PR asks whether to wire it here or in UI-FAST-LANE; until then a regression in `ui-brief-check.py` goes unseen.
* P-1052 (the founder's look-OK) has no row in `product/DECISIONS.md` on main, so the refusal tells lanes to cite a code that does not resolve yet. It needs its records row (Lead).
* Items 3 (shell browser check) and 4b (the ready-opener look-OK condition) are not built; the PR names both, and 4b waits on the format question.

**Verdict: Changes** (REVIEW.md §4: open Important findings with clear fixes; the screen skill's word for this is Block). The list to fix is Important 1 to 5.

Reviewer: Changes 910e1c596769ae1232d69ae13437e8270f7954db

---

# Round 2 (diff only): `910e1c596769ae1232d69ae13437e8270f7954db..0c55f8b8bffeb355c331bd826b47611509db0366`

**0 Important, 0 Nit, 0 Pre-existing (new).** I read only the diff and ran the checks on a detached worktree of `0c55f8b`. I then ran the patch on a worktree of main `79ec80a4a0`, as the builder asked, and removed both worktrees afterwards.

## Runs
* `tests/check_copy_lint.ts`: 21 passed, 0 failed, exit 0. `node tools/copy-lint.mjs`: PASS (235 listed).
* `tests/check_pl10_tokens.ts`: 81 passed, 0 failed, exit 0. `type-scale.mjs --space`: PASS 612 (at most 612).
* The patch on main: `git apply` is clean (`lane-preflight.sh` modified, 2 files added). `check-ui-brief.sh`: 20 passed, 0 failed.
* `module-cards.py tree`: the same output on main and on the head (its FAIL lines are all pre-existing; the four new row files add none).

## Round-1 findings
1. **Important 1 (checks not selected): fixed.** The four `MODULE.rows/UI-BAR-ENFORCE.md` row files make `module-suites.py` pick `check_copy_lint.ts` and `check_pl10_tokens.ts` for `runtime/cases.tsx`, `pages/library-forms.tsx`, `components/stand-in.tsx`, `App.tsx`, `modules/platform/saas/billing-page.tsx`, `modules/front-office/sales/person-email.tsx`, `lib/demo-chrome.ts` and `styles/index.css`. Root cause fixed: the root `web/src` row covers every folder under it.
2. **Important 2 (comment counted as code): fixed.** `readsRecording` now walks the AST for identifiers only. The round-1 probe (`// not a recording page` plus `<p>Sample</p>`) now gives `sample:Sample`. The new test (`check_copy_lint.ts:35`) plants the word in a comment and in a string. The 11 parent-gated lines this exposes are allow-listed (`App.tsx` 1→10, `frame.tsx` 2). Root cause fixed.
3. **Important 3 (fail-open classifier): fixed.** Props are now words unless they are on `CODE_ATTR`, and the console names count as code only on `console.`. Every round-1 probe now reports: `body=`, `value=`, `content=`/`detail=`, `sub=` (in the test) and `toast.error("Sign in again…")` on billing. `console.error`, `variant=` and `data-x=` stay code (the test at `:38`). The inversion added only 2 lines on main (`record-page.tsx` 2→3, `findings.tsx` 1→2). Root cause fixed.
4. **Important 4 (`var()` paren stripped): fixed.** `onGrid` now unwraps only a whole `[…]` and reads `(--x)` as `var(--x)`. Probes: `p-(--er-space-sm)` and a style `paddingTop: "var(--er-space-sm)"` give `[]`. The new test (`check_pl10_tokens.ts:156-157`) covers `p-(--x)`, `[var(--x)]`, style and CSS `var()`. The baseline is unchanged at 612.
5. **Important 5 (UI- row refused on real data): resolved in this PR, fixed in the patch.** The branch no longer carries `ui-brief-check.py`, `check-ui-brief.sh` or the hook line. The runtime copy's Stop hook refused `product/tools/` (P-314), and the PR body quotes that refusal word for word (P-892). In the patch, the `UI-` prefix rule is gone, and a new case runs `/next runtime UI-FAST-LANE` against the real BACKLOG (I reproduced the pass: exit 0). `/next screens UI-SHELL-POLISH` and a `Touches:` naming `web/src/pages/review.tsx` are still refused. The PR body's title, plan line 4 and Done when now say "as a patch", and a Question asks the tech lead to apply it.
* **Nit 1 (template head): fixed** (`copy-lint.mjs:230`; ``fetch(`/api/R1.2/${id}`)`` gives `[]`, in the test at `:38`). **Nit 2 (`Touches:` only): fixed in the patch** (the context-only case passes; a `Touches:` bullet list on the next line is still read). **Nit 3 (quarter steps): fixed** (`p-0.75` and `gap-1.25` are flagged; `p-0.75` is in the test).

## Notes (not findings)
* Item 4 (the brief check) and 4b now depend on the tech lead applying the patch. Until then the founder's "enforced in upcoming sessions" holds for copy and spacing only. This is already a Question in the PR body, so the Lead decides it; I raise it once here and do not repeat it.
* The builder committed round 1's `review.md` into the branch at `0c55f8b`. This round-2 section is only in the working copy, as asked (not committed).

**Verdict: Approve** (no open Important; risky-path rule, REVIEW.md §5: this PR is a pipeline-file PR the founder merges, and every round-1 Important is fixed).

Reviewer: Approve 0c55f8b8bffeb355c331bd826b47611509db0366
