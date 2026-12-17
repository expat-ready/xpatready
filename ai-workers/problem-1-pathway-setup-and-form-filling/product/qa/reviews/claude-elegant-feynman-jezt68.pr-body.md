Title: runtime: R1.80 UI-BAR-ENFORCE — the UI bar has a check per rule: copy lint, spacing grid, UI brief check (look-OK named)

**Pipeline files: this PR stays a draft and the founder merges it (P-964).** It changes `product/tools/lane-preflight.sh` (the start hook's script) and adds checks under `studio/tools/`, both founder-merge paths. No migration. No changed shared contract. No app code changed (`web/src` untouched). US$0, live AI off.

## Explainer
What changed: the UI bar the founder set (word-by-word copy, the look, same-tab links, his look sign-off per screen; P-993, P-1052) now has a check for each rule that fails on a planted case, so no later session can drop it silently.
* **Copy lint** (`studio/tools/copy-lint.mjs`, new): reads the words a person sees in `web/src` and fails on "Sample" shown with no recording-mode switch, an example.com address, an internal code (QA-, PF-, P-n, R1.n) and a deny-list of untrue advice ("Sign in again" on billing). Main's 222 findings are on a dated allow-list (17 Dec, exact counts per file and rule) for the UI lanes; a new one fails, and a fix must lower its line.
* **Spacing** (`studio/tools/type-scale.mjs --space`): padding, margin and gap off the token file's 4 px grid. Radius was already guarded at zero by `tests/check_pl22_tokens_guard.ts` (PL-22c), so only spacing is added. Main holds 612 off-grid uses (mostly Tailwind half steps such as `py-1.5`), so it is a ratchet like `count-hex.mjs`, not zero.
* **UI brief check** (`product/tools/ui-brief-check.py`, new): a lane brief for a screens or UI row that does not cite EXPERIENCE.md, design/TEAM-PATTERNS.md, design/production-look-patterns-2026-12.md, P-993 and P-1052 is refused with the reason, by `lane-preflight.sh --hook` beside `focus-check.py` (the same hook path; no settings or hook change, P-387).
Why: the founder via desk 3, 17 Dec 08:56 IST ("make sure all agents are aware … enforced in upcoming sessions … nobody can surpass these … don't silently drop"), "go" at 09:01 IST; P-611a (each rule an enforcer).
What could break: nothing a person sees. A screens brief that omits the bar is now refused at start (the reason says what to add). A PR that adds an off-grid spacing step, or an unconditional "Sample", example.com or internal code in words, now fails these checks.

## Plan (the item's six parts)
1. Copy lint: **built** (this PR).
2. Type and spacing: **built** (spacing added; radius already guarded by PL-22c, which #7443 finishes; type sizes and colours were already guarded).
3. Shell check (side-menu group headers, icons, active state): **not started**: it is written against UI-SHELL-POLISH's agreed design and starts after that design's founder OK.
4. Brief check: **built** (this PR).
4b. Founder look-OK (P-1052): the brief check **names** the requirement (built). The PR-side condition in `ready-opener.sh` waits for the look-OK line's format to be agreed with the tech lead (question below), then lands in this PR.
5. UI fast lane: a feasibility answer only, posted as a PR comment for the tech lead; the build is its own later row, UI-FAST-LANE (after #7373, which changes ci.yml and .mergify.yml).

## Done when
* Each new check fails on a planted case and passes on the head; `check_copy_lint.ts` and `check-ui-brief.sh` exit 0 on the head.
* The copy lint's findings on main are listed by file:line for the UI lanes: `product/qa/reviews/claude-elegant-feynman-jezt68.copy-lint-findings.md` (222: sample 199, example 10, code 13, deny 0).
* Item 5's answer is posted as a PR comment.
Stop after 3 tries a step: 1 try used for the copy lint test (a planted copy holding one file read main's other allow-list lines as stale; fixed with `COPY_ALLOW_ONLY`), 1 for the spacing baseline (a cva `padding: 'none'` key was counted; fixed), 1 for the rest.

## Mutation
* Mutation: a planted `<p>Fees are Sample (QA-1).</p>` appended to `web/src/pages/history.tsx` makes `node studio/tools/copy-lint.mjs` exit 1, naming `history.tsx:37 [sample]` and `[code] QA-1`; restored, exit 0.
* Mutation: `check_copy_lint.ts` plants each rule in a studio-shaped copy (an unconditional "Sample" and a hint "(Sample)", `name@example.com` and an example.org link, P-112 / QA-1110 / PF-19b / R1.80 in words, "Sign in again" on `saas/billing-page.tsx`) and each exits 1; its look-alikes that are code exit 0 (a `recording` switch, `s === "Sample"`, comments, `{ rows: ["R1.26"] }`, className and `to`, "Sign in again" on a session page). An allow-listed file that gains one "Sample" exits 1; one that loses its findings exits 1 until its line is lowered.
* Mutation: `type-scale.mjs --space` at baseline 0 exits 1 on each of `p-1.5`, `md:gap-0.5`, `mt-[13px]`, `px-px`, `style={{ padding: 10 }}`, `marginTop: "6px"`, `[&_li]:pl-2.5`; grid steps, `mt-[8px]`, `var(--er-space-sm)`, `padding: 16` and `"0 auto"` pass (`check_pl10_tokens.ts`).
* Mutation: `check-ui-brief.sh` refuses `/next screens` with no citation, a screens-area row, a UI- screens row, a brief touching a `web/src/*.tsx` file or `tokens.tokens.json`, and a brief missing each of the five citations in turn; removing the new two lines from `lane-preflight.sh` turns its hook case red (18 passed, 1 failed); restored, 19 passed.

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_copy_lint.ts`: **17 passed, 0 failed, exit 0**.
* `bash product/tools/check-ui-brief.sh`: **19 passed, 0 failed, exit 0**.
* `tsx --tsconfig api/tsconfig.json tests/check_pl10_tokens.ts`: **80 passed, 0 failed** (4 new spacing cases).
* `node studio/tools/copy-lint.mjs`: PASS (222 listed). `node studio/tools/type-scale.mjs`: PASS. `node studio/tools/type-scale.mjs --space`: PASS 612 (at most 612).

## Not wired yet (question below)
`check-ui-brief.sh` is not yet called by CI: the tool checks are listed one by one in ci.yml's "the tools' own checks" step, and ci.yml is held by #7373. `copy-lint.mjs` runs in CI through its suite `tests/check_copy_lint.ts` (run-suites picks a changed suite and runs it in full runs).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md, the 51 open PRs (titles and changed files: none touches copy-lint, type-scale, check_pl10_tokens, lane-preflight, focus-check or ui-brief), main's code (`tests/check_pl20_new_tab_guard.ts` keeps same-tab links, P-993 (1); `type-scale.mjs`, `count-hex.mjs`, `check_pl22_tokens_guard.ts` keep sizes, colours and radii; none reads copy or spacing) and qa/BUGS.md; none. #7007 (WORDING-RUNTIME-FORMS) fixes words by hand; this adds the check.
Docs read: none for code (no new library API; the TypeScript parser is used as `type-scale.mjs` uses it).
Docs read: Mergify priority_rules and conditions (files, negation, Python regex) for item 5's answer (https://docs.mergify.com/merge-queue/priority/, https://docs.mergify.com/configuration/conditions/, https://docs.mergify.com/configuration/data-types/, read 17 Dec).
Context share: about 35% of this session.

## Questions
* **Question for the tech lead (4b, look-OK format):** I propose one line per comment, by the founder's login (OWNER), on a line of its own: `Founder look-OK: <screen ids, comma-separated> before <path or link> after <path or link>`, e.g. `Founder look-OK: S-A, S-B before screens/PL-22c/design/shots/1440/S-A-before.png after screens/PL-22c/design/shots/1440/S-A-after.png`. `ready-opener.sh` rule 6: a PR whose branch is `claude/screens-*` and that changes a `web/src` `.css`, `.tsx` className or the token file stays a draft without such a line on a comment posted after the head commit's time. Recommendation: accept this format; I add rule 6 and its fail cases to `check-ready-opener.sh` in this PR.
* **Question for the tech lead (CI wiring):** add `bash "$P/tools/check-ui-brief.sh"` to ci.yml's "the tools' own checks" step after #7373 merges, in this PR or in UI-FAST-LANE? Recommendation: in UI-FAST-LANE, which edits ci.yml anyway.
* WIP: this runtime copy's open PR is #7491 (STRAY-SIGNIN-GATE); this row was started on the Lead's brief.

## On the demo
Nothing changes on :4400 (no app code). The checks run from the studio folder: `node tools/copy-lint.mjs --all` lists the findings.
