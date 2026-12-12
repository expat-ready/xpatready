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
