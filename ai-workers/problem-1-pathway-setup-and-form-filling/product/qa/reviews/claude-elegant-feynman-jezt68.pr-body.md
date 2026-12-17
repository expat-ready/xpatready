Title: runtime: R1.80 UI-BAR-ENFORCE — the UI bar has a check per rule: copy lint, spacing grid; the UI brief check as a patch for the tech lead

**Pipeline files: this PR stays a draft and the founder merges it (P-964).** It adds checks under `studio/tools/` (a founder-merge path). No migration. No changed shared contract. No app code changed: in `web/src` only four module-card row files (`MODULE.rows/UI-BAR-ENFORCE.md`) are added, so pr-suites runs the new checks. US$0, live AI off.

## Explainer
What changed: the UI bar the founder set (word-by-word copy, the look, same-tab links, his look sign-off per screen; P-993, P-1052) now has a check for each rule that fails on a planted case, so no later session can drop it silently.
* **Copy lint** (`studio/tools/copy-lint.mjs`, new): reads the words a person sees in `web/src` and fails on "Sample" shown with no recording-mode switch, an example.com address, an internal code (QA-, PF-, P-n, R1.n) and a deny-list of untrue advice ("Sign in again" on billing). Main's 235 findings are on a dated allow-list (17 Dec, exact counts per file and rule) for the UI lanes; a new one fails, and a fix must lower its line.
* **Spacing** (`studio/tools/type-scale.mjs --space`): padding, margin and gap off the token file's 4 px grid. Radius was already guarded at zero by `tests/check_pl22_tokens_guard.ts` (PL-22c), so only spacing is added. Main holds 613 off-grid uses (612 when this began; SIGNUP-SOON added one, fresh reviewer I1) (mostly Tailwind fractional steps such as `py-1.5`), so it is a ratchet like `count-hex.mjs`, not zero.
* **UI brief check**, **as a patch for the tech lead** (`product/qa/reviews/claude-elegant-feynman-jezt68.ui-brief-check.patch`; it applies cleanly to main with `git apply`): adds `product/tools/ui-brief-check.py` and `check-ui-brief.sh` and a two-line call in `lane-preflight.sh --hook` beside `focus-check.py` (the same hook path; no settings or hook change, P-387). A lane brief for a screens or UI row that does not cite EXPERIENCE.md, design/TEAM-PATTERNS.md, design/production-look-patterns-2026-12.md, P-993 and P-1052 is refused with the reason. It is a patch, not files, because this copy's stop check refused them (below).
Why: the founder via desk 3, 17 Dec 08:56 IST ("make sure all agents are aware … enforced in upcoming sessions … nobody can surpass these … don't silently drop"), "go" at 09:01 IST; P-611a (each rule an enforcer).
What could break: nothing a person sees. Once the patch is applied, a screens brief that omits the bar is refused at start (the reason says what to add). A PR that adds an off-grid spacing step, or an unconditional "Sample", example.com or internal code in words, now fails these checks.

## Plan (the item's six parts)
1. Copy lint: **built** (this PR).
2. Type and spacing: **built** (spacing added; radius already guarded by PL-22c, which #7443 finishes; type sizes and colours were already guarded).
3. Shell check (side-menu group headers, icons, active state): **not started**: it is written against UI-SHELL-POLISH's agreed design and starts after that design's founder OK.
   Pending rules for it, listed here and not built (the founder's tab-row ask, desk 3 09:3x IST; tech lead Lead 8 09:5x IST on this PR; P-1063 puts their build and test, `tests/check_tab_row.ts`, in the UI-SHELL-POLISH build PR):
   * no side-menu click adds a workspace tab (only records: client, case, lead); today a menu link opens or focuses a tab (`workspace.tsx:8`);
   * "Close all" exists once 3+ tabs are open, with Close / Close others / Close tabs to the right on each tab's menu;
   * the tab cap is honoured: 12 (`TAB_CAP`), not 10 (decided by the tech lead, 10:1x IST; no founder question). The new design closes the least-recently-used clean, unpinned tab, with Undo, in place of today's refusal of the 13th.
   A tab with unsaved changes asking before it closes is already proven by `tests/check_pf31_multitab_browser.ts` (T6, T7).
4. Brief check: **built, as a patch** (the stop check keeps `product/tools/` for the tech lead; question below).
4b. Founder look-OK (P-1052): the brief check **names** the requirement (in the patch). The PR-side condition in `ready-opener.sh` waits for the look-OK line's format to be agreed with the tech lead (question below); `ready-opener.sh` is under `product/tools/` too, so this copy can only hand it over as a patch.
5. UI fast lane: a feasibility answer only, posted as a PR comment for the tech lead; the build is its own later row, UI-FAST-LANE (after #7373, which changes ci.yml and .mergify.yml).

## Done when
* Each new check fails on a planted case and passes on the head; `check_copy_lint.ts` exits 0 on the head, and `check-ui-brief.sh` exits 0 on main with the patch applied.
* The copy lint's findings on main are listed by file:line for the UI lanes: `product/qa/reviews/claude-elegant-feynman-jezt68.copy-lint-findings.md` (235: sample 212, example 10, code 13, deny 0).
* Item 5's answer is posted as a PR comment.
Stop after 3 tries a step: 1 try used for the copy lint test (a planted copy holding one file read main's other allow-list lines as stale; fixed with `COPY_ALLOW_ONLY`), 1 for the spacing baseline (a cva `padding: 'none'` key was counted; fixed), 1 for the rest; review round 1 fixes: 1 try each.

## Mutation
* Mutation: a planted `<p>Fees are Sample (QA-1).</p>` appended to `web/src/pages/history.tsx` makes `node studio/tools/copy-lint.mjs` exit 1, naming `history.tsx:37 [sample]` and `[code] QA-1`; restored, exit 0.
* Mutation: `check_copy_lint.ts` plants each rule in a studio-shaped copy (an unconditional "Sample" and a hint "(Sample)", "Sample" beside the word recording only in a comment or string (r1 I2), words in `body=`, `value=`, `content=`, `sub=` and in `toast.error(...)` on billing (r1 I3), `name@example.com` and an example.org link, P-112 / QA-1110 / PF-19b / R1.80 in words, "Sign in again" on `saas/billing-page.tsx`) and each exits 1; its look-alikes that are code exit 0 (a `recording` switch, `s === "Sample"`, comments, `{ rows: ["R1.26"] }`, className and `to`, `variant=`, `data-x=`, `console.error`, a `fetch` template (r1 Nit 1), "Sign in again" on a session page). An allow-listed file that gains one "Sample" exits 1; one that loses its findings exits 1 until its line is lowered.
* Mutation: `type-scale.mjs --space` at baseline 0 exits 1 on each of `p-1.5`, `md:gap-0.5`, `mt-[13px]`, `px-px`, `style={{ padding: 10 }}`, `marginTop: "6px"`, `[&_li]:pl-2.5`, `p-0.75` (r1 Nit 3); grid steps, `mt-[8px]`, `var(--er-space-sm)`, `padding: 16` and `"0 auto"` pass, and the space token passes in every form: `p-(--er-space-sm)`, `gap-[var(--er-space-md)]`, style and CSS `var()` (r1 I4) (`check_pl10_tokens.ts`).
* Mutation (the patch, on main): `check-ui-brief.sh` refuses `/next screens` with no citation, a screens-area row, a UI- row on `/next screens`, a brief whose `Touches:` names a `web/src/*.tsx` file or `tokens.tokens.json`, and a brief missing each of the five citations in turn; `/next runtime UI-FAST-LANE` against the real BACKLOG passes (r1 I5), and so does a screen file named only as context outside `Touches:` (r1 Nit 2). Removing the new two lines from `lane-preflight.sh` turns its hook case red (18 passed, 1 failed at the first head); restored, all pass.

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_copy_lint.ts`: **21 passed, 0 failed, exit 0**.
* `bash product/tools/check-ui-brief.sh` on main with the patch applied (a scratch worktree): **20 passed, 0 failed, exit 0**.
* `tsx --tsconfig api/tsconfig.json tests/check_pl10_tokens.ts`: **81 passed, 0 failed** (5 new spacing cases).
* `bash product/tools/run-suites.sh --changed origin/main..HEAD` (started at 910e1c5): **exit 0**, 22 suites PASS, 0 FAIL (among them check_copy_lint 17/0 at that head, check_pl10_tokens 80/0, check_pl22_tokens_guard 21/0, check_contract_seams 140/0, check_csw4_walls 65/0, check_staging_content_staff_job 50/50). The round-1 fixes change only the two tools and their two suites, re-run above at 0c55f8b.
* `node studio/tools/copy-lint.mjs`: PASS (235 listed). `node studio/tools/type-scale.mjs`: PASS. `node studio/tools/type-scale.mjs --space`: PASS 613 (at most 613), on this branch merged with main c69e7067c0; `check_pl10_tokens.ts` 81/0 and `check_copy_lint.ts` 21/0 there too.

## Stop check refusal (P-892, quoted word for word)
At the first head, this copy's Stop hook refused:
> Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead:
> ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-ui-brief.sh
> ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lane-preflight.sh
> ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/ui-brief-check.py

The brief named `product/tools/ui-brief-check.py` and `check-ui-brief.sh` in Touches, but nothing goes around a safety check (AGENTS rule 1). So the three files are undone here and proposed as the patch above, with review round 1's fixes in it.

## Wiring
* `copy-lint.mjs` and `type-scale.mjs --space` run through their suites `tests/check_copy_lint.ts` and `tests/check_pl10_tokens.ts`. Review r1 I1 found that pr-suites' `module-suites.py` did not pick them for a `web/src` change, so a PR adding "Sample" or `py-1.5` would have shown green until the queue. Now four row files (`web/src/{,components/,pages/,runtime/}MODULE.rows/UI-BAR-ENFORCE.md`, `Tests:` both suites) make it pick them. `module-suites.py` picks both for `runtime/cases.tsx`, `pages/library-forms.tsx`, `modules/platform/saas/billing-page.tsx` and `styles/index.css` (2 of 2 each).
* `check-ui-brief.sh` is not yet called by CI: the tool checks are listed one by one in ci.yml, and ci.yml is held by #7373.
* Pre-existing (review r1): `module-cards.py tree` fails on main already (`runtime/MODULE.rows/IR-6.md` names a missing `styles/index.css`; `api/src/MODULE.cases.md` is 41 lines); `check_pl20_new_tab_guard.ts` is not picked for `web/src` changes either.

## Review
* Round 1 (screen-reviewer, `910e1c596769ae1232d69ae13437e8270f7954db`): **Changes**, 5 Important, each fixed in the next commit: I1 the new suites were not picked by pr-suites (module rows added); I2 a comment could switch the "Sample" rule off (identifiers only now); I3 words in props outside a short list and in `toast.*` calls were skipped (props are words unless on a code list; console only); I4 the space token itself was counted off-grid (arbitrary values unwrapped correctly); I5 the brief check refused UI-FAST-LANE against the real BACKLOG (a row's name decides nothing now). Nits 1-3 fixed too. The review file is `screens/UI-BAR-ENFORCE/review.md`.
* Round 2 (same reviewer, the diff since 910e1c5, `0c55f8b8bffeb355c331bd826b47611509db0366`): **Approve**, no open Important; all five fixed at the root (I5 inside the patch); the patch applies cleanly to main and `check-ui-brief.sh` gives 20/0 there. The commit after it adds only this body and the review file's Round 2 section.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md, the 51 open PRs (titles and changed files: none touches copy-lint, type-scale, check_pl10_tokens, lane-preflight, focus-check or ui-brief), main's code (`tests/check_pl20_new_tab_guard.ts` keeps same-tab links, P-993 (1); `type-scale.mjs`, `count-hex.mjs`, `check_pl22_tokens_guard.ts` keep sizes, colours and radii; none reads copy or spacing) and qa/BUGS.md; none. #7007 (WORDING-RUNTIME-FORMS) fixes words by hand; this adds the check.
Docs read: none for code (no new library API; the TypeScript parser is used as `type-scale.mjs` uses it).
Docs read: Mergify priority_rules and conditions (files, negation, Python regex) for item 5's answer (https://docs.mergify.com/merge-queue/priority/, https://docs.mergify.com/configuration/conditions/, https://docs.mergify.com/configuration/data-types/, read 17 Dec).
Context share: about 65% of this session.

## Hand-over (paused, tech lead Lead 8 at 11:03 IST 17 Dec: founder decision, paused until Film 1)
**State.** Draft, founder merges (P-964). Code head d1b6304072: reviewer Approve (rounds 1-3), `Lead read the diff:` posted, reviewer-gate, pr-rules and guard green, no conflict. This hand-over commit changes only this body file. The builder copy is paused; it starts no new row and its PR-watching check-in is cancelled.
**Env overrides (Lead nit, 10:5x IST).** `SPACE_BASELINE`, `COPY_ROOT`, `COPY_ALLOW_ONLY` and `TYPE_ROOT` are for the tests only. No workflow, `.mergify.yml` or `product/tools/` script sets them (grep at d1b6304).
**Fresh review (14:0x IST) on 30dfea4405: Changes, I1:** main had gained a third `mt-0.5` (SIGNUP-SOON), so the spacing count on the merge result was 613 against 612. Fixed in the next commit: main merged in, `SPACE_BASELINE` set to 613 with its date and reason (the ratchet is not on main yet, so this is not a raise of a merged baseline). N1: the row files' wording now names `module-suites.py`, which picks both suites for a `web/src` change (signup-page.tsx: 2 of 2). N2 is the env-override note above. N3 (the spacing ratchet only warns when the count falls, while the copy lint fails on a stale line) is deliberate, as `count-hex.mjs` does. The new head needs a fresh reviewer's line and the Lead's read line.
**Next steps, in order, for whoever resumes (after Film 1):**
1. Tech lead: apply `qa/reviews/claude-elegant-feynman-jezt68.ui-brief-check.patch` from the Lead's copy (`git apply`, then `bash product/tools/check-ui-brief.sh`: 20 passed on main at 79ec80a4a0). Items 4 and 4b's brief side take effect only then.
2. Tech lead: answer the look-OK line format (Questions below). Then the builder writes `ready-opener.sh` rule 6 and its fail cases as a second patch here, since `product/tools/` is the Lead's.
3. UI-FAST-LANE (after #7373): `check-ui-brief.sh` joins ci.yml there; build item 5 as answered in this PR's comment.
4. Item 3 (the shell check, with the three pending tab-row rules) lands in the UI-SHELL-POLISH build PR (P-1063), after its design's founder OK.
5. UI lanes: fix the 235 copy findings (`qa/reviews/claude-elegant-feynman-jezt68.copy-lint-findings.md`), lowering each line of `ALLOW` in `tools/copy-lint.mjs` in the same PR. Lower `SPACE_BASELINE` (613) the same way.
6. Records (tech lead): P-1052 and P-1063 have no `DECISIONS.md` row yet.

## Questions
* **Question for the tech lead (the brief check):** please apply `qa/reviews/claude-elegant-feynman-jezt68.ui-brief-check.patch` from your copy (`git apply`, then `bash product/tools/check-ui-brief.sh`), or name a tooling copy that may. Recommendation: apply it with this PR's merge; the founder merges both (pipeline files).
* **Question for the tech lead (4b, look-OK format):** I propose one line per comment, by the founder's login (OWNER), on a line of its own: `Founder look-OK: <screen ids, comma-separated> before <path or link> after <path or link>`, e.g. `Founder look-OK: S-A, S-B before screens/PL-22c/design/shots/1440/S-A-before.png after screens/PL-22c/design/shots/1440/S-A-after.png`. `ready-opener.sh` rule 6: a PR whose branch is `claude/screens-*` and that changes a `web/src` `.css`, `.tsx` className or the token file stays a draft without such a line on a comment posted after the head commit's time. Recommendation: accept this format. I then write rule 6 and its fail cases in `check-ready-opener.sh`, as a second patch here (the stop check keeps `product/tools/` for you).
* **Question for the tech lead (CI wiring):** add `bash "$P/tools/check-ui-brief.sh"` to ci.yml's "the tools' own checks" step after #7373 merges, in this PR or in UI-FAST-LANE? Recommendation: in UI-FAST-LANE, which edits ci.yml anyway.
* WIP: this runtime copy's open PR is #7491 (STRAY-SIGNIN-GATE); this row was started on the Lead's brief.

## On the demo
Nothing changes on :4400 (no app code). The checks run from the studio folder: `node tools/copy-lint.mjs --all` lists the findings.
