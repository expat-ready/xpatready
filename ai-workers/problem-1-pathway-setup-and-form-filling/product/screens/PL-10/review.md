# PL-10 review (CR-354, one design-token file for web and email): round 1, whole diff

Reviewed commit: `50b76d9afa5e47d90c949dc66b1be3ca0e5e321d` on `claude/tender-edison-yhgzmx`, against base `880cefae76`. I did not build it.
Rules: root `REVIEW.md` (it decides severity, rounds and stopping) and `.claude/skills/screen-review/SKILL.md`. Not a risky PR: no money, permissions, schema, migration or CI files (REVIEW.md §5).

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**
**Verdict: Approve (Ship).** Journey score 9.5/10 (`journey-test-reviewer-2026-12-12.md`).

## What I checked myself (I did not rely on the PR body)
| Claim | How I checked | Result |
|---|---|---|
| Every old custom property keeps its value | Parsed `:root`, `@theme` and `[data-theme='dark']` of main's `tokens.css` and the generated one, with comments removed and whitespace collapsed | 83 of 83 the same (43 / 21 / 20). The only additions: 13 `--er-*` entries in `:root`. No duplicates |
| No Tailwind utility changes (Tailwind 4.3.1) | Ran `vite build` for both commits in scratch copies and compared the built CSS line by line | No utility added, removed or changed. The `--er-*` lines are new. The dark sheet's order differs (same values). There is one new theme variable, see Nit 2. My head build has the same hash (`index-D10Cmr1y.css`) as the copy on :4440 |
| Email HTML is byte-identical | Rendered `emailLayout` from both commits for 3 cases: text with a two-paragraph footer; HTML body that is not replyable, with a logo at the default size; a logo at 120×30 with a footer | `cmp` exit 0 (7137 bytes each) |
| `--check` fails on a hand edit | In a scratch copy: changed one digit in `tokens.css`, then one colour in `email-tokens.ts` | Exit 1 each time, with the file named. The suite fails 3 lines |
| The tests fail without the change | In a scratch copy: put main's `email-layout.ts` back; added `"#123456"` to `pages/ai.tsx` | "PL-10 3" FAIL ×2; "PL-10 4" FAIL (77 > 76) |
| The hex count is sound | `count-hex.mjs --list` and a raw regex over every counted file | 76 real colours. References like `#3005` and `#133` sit only in comments and are not counted. Only the generated `tokens.css` is skipped. `levels.css` counts (21) |
| The `@font-face` rules still work | Compared the old rules with `fonts.css`. On :4440 at 1024 and 1440 px, light and dark: `document.fonts` | Text the same, word for word. `Inter Variable` loads and the computed body font is Inter |
| PR's own checks | `npx tsx tests/check_pl10_tokens.ts` · `node tools/tokens.mjs --check` · `node tools/count-hex.mjs --against 880cefae76` · `graph.mjs --check` | 57/57 · PASS · 76 ≤ 76 · G1 0, G2 0, G4 0, G5 0 |

The "Done when" lines from the task spec, each with its proof:
- (1) `tokens.css` is rebuilt byte for byte, and a hand edit fails: proved by "PL-10 1" at `tests/check_pl10_tokens.ts:118-121`, plus my hand edit.
- (2) The email layout reads its values from the token file: proved by "PL-10 3" at `:145-153`, plus the byte-identical render.
- (3) The hex count is recorded and a rise fails: proved by "PL-10 4" at `:157`, plus my mutation.
- (4) The contrast checks still pass: "PL-10 5". I also re-ran the two existing contrast checks: `check_w1_level_tokens.ts` 31/31 and `check_pf13_branding.ts` 30/30.
- (5) The screenshots show no colour change: 8 of the builder's 9 PNGs in `var/pl10/before` and `after` are byte-identical (`cmp`). `cases-375` differs only in the data, as stated.

## Findings
1. **Nit: test proves nothing (two fail-case lines).** The two "fail case" assertions in `tests/check_pl10_tokens.ts` prove nothing:
   - `:123` checks that a string edited in memory differs from the original, which is always true.
   - `:161` rebuilds the comparison `t + 1 > baseline` itself and never runs `count-hex.mjs`'s own exit-1 path. It stayed PASS when I raised the real count to 77.

   The guarantees still hold, because the lines at `:118`, `:120` and `:157` fail on a real edit (I checked). But if the exit-1 branch of `tokens.mjs --check` or `count-hex.mjs` broke, no test would notice.
   Fix: write the edited file to a temp folder and run the tool on it, asserting exit 1. For example, let `PATHS` or `STUDIO` be overridden by an environment variable, or give `count-hex` a `--root` option.
2. **Nit: Tailwind now scans the token file.** `tokens.tokens.json` sits under `web/src`, and `web/src/styles/index.css:5` (`@source "../"`) scans it.
   - Its `$description` (`tokens.tokens.json:2`) names `--color-primary-contrast`, so the build now writes `--color-primary-contrast:#fff` into Tailwind's theme layer. It was not in main's build (my built-CSS diff).
   - Nothing reads it today, so nothing changes on screen.
   - But any future description that contains a word shaped like a utility (`p-4`, `bg-danger`) would add CSS that no component asked for.

   Fix: add `@source not "./tokens.tokens.json";` in `index.css`.
3. **Nit: PR body not filled in.** `product/qa/reviews/claude-tender-edison-yhgzmx.pr-body.md:29` still says "Suites of the touched files … RESULTS_PENDING". Fill in the result, or say the PR check carries it.

## Questions for the tech lead (left out, P-582)
- **PDFs** do not read the token file yet, although the row title says "web, email and PDF". The builder's Question 1 raises this; I agree it needs a follow-up row.
- **CI wiring.** On a pull request, `count-hex.mjs` and `tokens.mjs --check` run only inside `check_pl10_tokens.ts`. Only some changes pick that suite: `index.css` does (I checked with `select-suites.mjs` and `module-suites.py`); `pages/review.tsx` and `components/ui/button.tsx` do not.
  - So a new hex colour on a page is caught only in the merge-queue batch, where every suite runs. It is still caught, but it fails the whole batch.
  - Recommend adding both commands to the fast step in `ci.yml`, next to `count-any.mjs`. `ci.yml` is a founder-merged pipeline file, so it needs its own row.
- **Touch beyond the row's file list.** This PR also touches `fonts.css` and one import line in `index.css` (builder's Question 3). Accept: the rules moved word for word and fonts load (rule 12, every file belongs to the row).

## Screen-review skill items
- **Concept fit.** There is no `screens/PL-10/concept.md`: this is a row with no screen. I checked it against the row text (task spec): DTCG file, a type scale of 5 sizes (at most 5), spacing, radius, shadow; our own script, no package; colours unchanged. All met.
- **D1–D20 and the BIC-01–BIC-20 scorecard.** N/A: no screen, element or state changed. The built CSS differs only in variables no component reads. Email bytes are identical. D17 and D20 are simulated only.
- **Standards.** No new package (STANDARDS §1: `typescript` is already used by `count-any.mjs`). No personal names. No immigration values. US$0.
- **Graph (P-86).** G1, G2, G4 and G5 are 0. The PR adds no page or route.

## What I could not check
- A real screen reader.
- Safari and Firefox font rendering (Chromium only).
- Outlook rendering of the email: not needed, because the bytes are unchanged.
- The full pr-suites run (the PR's GitHub check carries it).
- The `/content` page as `user-O` (the Case officer role) gets 403 from the authoring endpoints. That follows from the role, not from this PR, and I did not compare it against main.

Reviewer: Approve 50b76d9afa5e47d90c949dc66b1be3ca0e5e321d

---

# Round 2: diff only (`50b76d9afa..d9e522f829`)

Rules: root `REVIEW.md` §6.2. I read only `git diff 50b76d9afa..d9e522f829`: 4 files, 22 lines added and 5 removed (`tests/check_pl10_tokens.ts`, `tools/tokens.mjs`, `tools/count-hex.mjs`, `web/src/styles/index.css`). Round 1 had no Important findings. This round checks that Nits 1 and 2 are fixed and that the diff adds no new problem. Still not a risky PR (§5).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Round 1's Nits 1 and 2 are fixed. Nit 3 is still open in the committed file (see below). It does not block.
**Verdict: Approve.** Journey score: 9.5/10, carried over from round 1 (`journey-test-reviewer-2026-12-12.md`). I did not run a new journey. The only built output that changed is one theme variable that no component reads (shown below), and a diff-only round raises nothing outside the diff.

## What I checked myself
| Claim | How I checked | Result |
|---|---|---|
| The suite passes at head | `npx tsx tests/check_pl10_tokens.ts` · `node tools/tokens.mjs --check` · `node tools/count-hex.mjs` (Node 24.21.0, working tree at d9e522f) | 57 passed, 0 failed · PASS · 76 ≤ 76. Nothing left over in the OS temp folder after the run |
| Nit 1a: the `--check` fail case now runs the real tool | Scratch copy of d9e522f (`git archive`). Replaced `process.exit(bad.length ? 1 : 0)` with `process.exit(0)` in `tools/tokens.mjs` | The "PL-10 1 fail case" line FAILs (`{"asIs":0,"edited":0}`): 56/1. It was PASS on this mutation in round 1 |
| Nit 1b: the hex fail case now runs the real tool | Same scratch copy. Removed `process.exit(1)` from the rise branch of `tools/count-hex.mjs:55` | The "PL-10 4 fail case" line FAILs: 56/1 |
| The env override is what the fail cases use | Removed `process.env.TOKENS_ROOT \|\|`, then `process.env.HEX_ROOT \|\|`, one at a time | Each fail case FAILs, because the tool then checks the real tree and not the copy. So the tests really run on the copies |
| Normal behaviour does not change when the variables are unset | Read `tools/tokens.mjs:17` and `tools/count-hex.mjs:17`. Grepped the repository for both names | `process.env.X \|\| join(import.meta.dirname, "..")`: unset or empty falls back to the old path. Only the test sets them, and only in the child's `env`. The test's own in-process import of `PATHS` and `countHex` is unaffected. The test never runs `tokens.mjs` without `--check`, so it writes only into its temp copies |
| Nit 2: `@source not` is valid in Tailwind 4.3.1 and removes only that variable | `node_modules/tailwindcss` is 4.3.1. Built 50b76d9afa and d9e522f in scratch copies (`vite build --config web/vite.config.ts`, plus `prototype/contracts`), then diffed the CSS split at `;{}` and the md5 of every file in `web/dist` | The build passes. Round 1's CSS hash is the same (`index-D10Cmr1y.css`). The only CSS line removed is `--color-primary-contrast:#fff`, and nothing is added. The JS bundle's content is identical (same md5, new file name); `index.html` changes only through the asset names. My head build is byte-identical to this copy's `web/dist/assets/index-D-D6mHTs.css` |

Root cause or symptom (fix PR): **root cause** for both. Nit 1: the fail cases now run the tools' own exit-1 paths, and the mutations prove it. Nit 2: the token file is no longer scanned at all, so a future `$description` cannot add a utility.

## Round 1 findings
1. Nit 1 (test proves nothing): **fixed** in d9e522f (`tests/check_pl10_tokens.ts:36-43`, `:81-87`).
2. Nit 2 (Tailwind scans the token file): **fixed** in d9e522f (`web/src/styles/index.css:6`).
3. Nit 3 (PR body not filled in): **still open in the committed file.** `product/qa/reviews/claude-tender-edison-yhgzmx.pr-body.md:29` at d9e522f still says `RESULTS_PENDING`. The builder says the fix goes in the PR body only. I could not read the live PR body (`gh` was refused here). It is a Nit and does not block.

## Questions for the tech lead
None new. Round 1's questions still stand: the PDF follow-up row, and adding CI wiring for `count-hex.mjs` and `tokens.mjs --check` to the fast step.

Reviewer: Approve d9e522f829c7cfa70bcb719b14b9a8c069f5b6e6

# Round 3 (diff only, dc89573a25)

Allowed by the Lead in PR comment 7652401639 as a diff-only round. Scope: `git diff 899bbf099b..dc89573a253be013d8834dc4aa0970101a5b7ada` only. Commits from d9e522f to 899bbf099b were records only. The diff adds two files, 7 lines: `prototype/studio/tools/tokens.d.mts` and `prototype/studio/tools/count-hex.d.mts`. They fix the `types` CI check, which failed with TS7016 (no declaration file) on the imports at `tests/check_pl10_tokens.ts:14-15`.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**
**Verdict: Approve.** Journey score: 9.5/10, carried over from round 1 (`journey-test-reviewer-2026-12-12.md`). Type declarations do not change anything a user sees, so I did not run a new journey.

## What I checked myself
| Claim | How I checked | Result |
|---|---|---|
| `tokens.d.mts` matches what `tokens.mjs` really exports | Read `tools/tokens.mjs:17-21` (`PATHS`), `:51` and `:131` (`build(doc)` returns `{ css: cssText, ts: tsText }`), and grepped every `export` | The only two exports are `PATHS` (keys `json`, `css`, `ts`, each a `join(...)` string) and `build`. The declarations `PATHS: { json: string; css: string; ts: string }` and `build(doc: unknown): { css: string; ts: string }` match. `doc: unknown` is right for free-form JSON, and the test passes its `Doc` record to it |
| `count-hex.d.mts` matches what `count-hex.mjs` really exports | Read `tools/count-hex.mjs:19` (`GENERATED`, an array of strings), `:26-36` (`countHex(file, text)` returns the count `n`), `:38-40` (`perFile()` returns `Object.fromEntries` of `[file, count]`) | The three exports and their shapes match: `string[]`, `(string, string) => number`, `() => Record<string, number>`. Nothing is missing and nothing extra is declared |
| The files follow the pattern of `tools/item-proof.d.mts` | Compared them side by side | Same layout: a one-line comment ("Types for X.mjs (row), so tests/... is type-checked (no implicit any)"), then `export const` and `export function` declarations, with no body |
| The typecheck passes at head | `node ../../product/tools/typecheck.mjs` from the studio folder (Node 24.21.0, working tree at dc89573a25, clean) | `PASS  no new type errors (15 known, 0 fixed)`. api: 15 errors, all already known; web: 0 |
| The suite still passes | `npx tsx tests/check_pl10_tokens.ts` | 57 passed, 0 failed |

No runtime code changed: `.d.mts` files are only read by the type checker, and the `.mjs` tools are the same as at the round 2 commit.

## Earlier findings
Round 1 Nits 1 and 2 stay fixed; this diff does not touch them. Round 1 Nit 3 (PR body `RESULTS_PENDING`) is outside this diff and is not raised again.

## Not covered
After my checks (run on a clean tree at dc89573a25), uncommitted edits appeared in the shared working tree that I did not make: `tests/check_pl10_tokens.ts`, `tools/tokens.mjs`, `tools/count-hex.mjs` and both `.d.mts` files (new `SCRIPT` and `baselineOf` exports). They are not part of dc89573a25 and are not reviewed here. Once they are committed, they need a diff-only review of that push, which counts as a round (P-293, a push after Approve).

Reviewer: Approve dc89573a253be013d8834dc4aa0970101a5b7ada

# Round 4 (diff only, 5570307cc3)

Allowed by the Lead in PR comment 7653516981 as a diff-only round. Scope: `git diff dc89573a25..5570307cc3a0141a0f5da54d6abde9f62ef69450 -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` only. It touches 5 files: `tests/check_pl10_tokens.ts`, `tools/tokens.mjs`, `tools/count-hex.mjs` and their two `.d.mts` files. The rest of the commit is the round 3 record. This is a fix PR for the CI `fast` failure in `product/tools/check-select-suites.sh:34`. It fixes the **root cause**: the test no longer names the `tools` folder in strings, and `select-suites.mjs` read those strings as a use of every file in `studio/tools/`. The fix does not loosen the check's limit.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**
**Verdict: Approve.** Journey score: 9.5/10, carried over from round 1 (`journey-test-reviewer-2026-12-12.md`). This diff changes only test wiring and tool exports, nothing a user sees, so I did not run a new journey.

## What I checked myself
| Claim | How I checked | Result |
|---|---|---|
| `count-hex.mjs` behaves the same | Read the diff. `baselineOf(root)` is `join(root, "tools", "hex-baseline.json")`, the same expression the old `count-hex.mjs:45` used. The `HEX_ROOT` handling, the count and the exit path did not change | Same baseline path, same behaviour |
| `SCRIPT` is the script's own path, and the run-as-script guard still fires when the test spawns it | `SCRIPT = fileURLToPath(import.meta.url)` in both tools. The guard `import.meta.url === file://${process.argv[1]}` is unchanged. The fail cases below exit 1 only if the guard runs | The guard fires (the fail cases pass, and they fail when the exit path is removed) |
| The fail cases still run the real tools on temp copies and still bite | Scratch copy of the studio in my scratchpad (node_modules symlinked; the working tree was not edited). (a) `tokens.mjs:142` changed to `process.exit(0)`. (b) `process.exit(1)` removed from `count-hex.mjs:59` | Unchanged copy: 57/57. (a) 56/1: "PL-10 1 fail case … {asIs:0, edited:0}". (b) 56/1: "PL-10 4 fail case … atBase 0, above … PASS". Both restored afterwards |
| The selector no longer picks the PL-10 test for `xfa_texts.py` but still picks it for its real inputs | `echo <path> \| node product/tools/select-suites.mjs --direct` | `prototype/p1/xfa_texts.py`: test not chosen, 93 non-smoke suites (the limit is fewer than 94). Test chosen for `web/src/styles/tokens.css`, `tokens.tokens.json`, `tools/tokens.mjs`, `tools/count-hex.mjs` and `api/src/platform/messages/layout/email-layout.ts` |
| The selector check passes | `bash product/tools/check-select-suites.sh` | 105 passed, 0 failed |
| The `.d.mts` files declare the new exports | Read them: `SCRIPT: string` in both, and `baselineOf(root: string): string` in `count-hex.d.mts` | They match the `.mjs` exports |
| Typecheck | `node ../../product/tools/typecheck.mjs` from the studio | `PASS  no new type errors (15 known, 0 fixed)`; web 0 |
| Suite | `npx tsx tests/check_pl10_tokens.ts` | 57 passed, 0 failed |

Note (not a finding): `xfa_texts.py` is now at 93 against a limit of fewer than 94, so there is one suite of headroom. That limit was set in review round 2 on #6459 and is outside this diff. Any new suite that reaches `xfa_texts.py` will fail it again, and that is the check working as intended.

## Earlier findings
Round 1 Nits 1 and 2 stay fixed; this diff does not touch them. Round 3's "Not covered" note (uncommitted `SCRIPT` and `baselineOf` edits) is now resolved: those edits are this commit, and this round reviewed them.

Reviewer: Approve 5570307cc3a0141a0f5da54d6abde9f62ef69450
