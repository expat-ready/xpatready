Title: screens: PL-13 — the signing page's consent checkbox is 24 px (QA-924); PL-13's phone walk now fails a smaller box (CR-357)

**PL-13 (CR-357), screens lane; Item R1.61 (signing, J-61).** Taken at Lead 4's brief, 12 Dec 07:53 IST, from origin/main 145bf8b43a. Live AI off, US$0, no migration, no schema, no API change, no money code.

## Explainer
What changed: on the client's signing page (`/sign/:token`, step "Agree to sign electronically"), the consent checkbox is drawn 24 × 24 px (`size-6`) in place of 20 × 20 (`size-5`). PL-13's phone walk (`tests/check_pl13_pay_sign_mobile_browser.ts`) now scores the box on every run: below 24 px it fails, where before it printed a NOTE and stayed green.
Why: QA-924 (UX · Minor, WCAG 2.2 SC 2.5.8 Target Size (Minimum)); PL-13 asks every target ≥ 24 px, and the box met AA only by the spacing exception.
What could break: nothing beyond the box's size; its label, state and behaviour are unchanged. The box is 4 px taller, so its top margin goes from `mt-0.5` to `-mt-0.5` to keep its centre on the label's first line (review round 1, Nit 1: with `mt-0.5` it sat 4 px low).

## Plan
1. `web/src/modules/front-office/public-sign/sign-page.tsx:235`: `size-5` → `size-6`, `mt-0.5` → `-mt-0.5`.
2. `tests/check_pl13_pay_sign_mobile_browser.ts` (lines 215-219): the QA-924 NOTE becomes an `ok(...)` line scored on every run.
3. `tests/qa/check_qa924_consent_checkbox_size.ts`: unchanged.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("PL-13", "QA-924"), qa/BUGS.md (QA-924, the source, Open), main's code (`sign-page.tsx:235` still `size-5` at 145bf8b43a), and the titles and file lists of all 19 open PRs (12 Dec): only #6469 (PL-9 part 1) touches `sign-page.tsx`, at other lines (an import and the summary heading), no overlap; none.

## Done when
* `tests/qa/check_qa924_consent_checkbox_size.ts` passes: 50/50, exit 0 (box `{"width":24,"height":24}`), on a fresh isolated copy built from this branch (`screens_pl13`, :4481, started and stopped in the same command).
* PL-13's walk at 375 × 812 passes sign and pay in test mode: `tests/check_pl13_pay_sign_mobile_browser.ts` 50/50, exit 0, same copy; no sideways scroll at any state; every target ≥ 24 px; no QA-924 NOTE. Said plainly: the walk still prints two NOTEs that are not QA-924 and not in this row's touch list: the inline link "Open the signing page in a new tab" (250 × 17 px, passes by SC 2.5.8's inline exception; qa's PL-13 report counts it as allowed) and QA-923 (open, UX Minor, the return page after paying). See the question below.
Mutation: back to `size-5` in sign-page.tsx -> tests/qa/check_qa924_consent_checkbox_size.ts fails (49/50, exit 1: `{"width":20,"height":20}`) and tests/check_pl13_pay_sign_mobile_browser.ts fails (49/50, exit 1, the same line), on a fresh isolated copy (`screens_pl13m`, :4482)
Stop after 3 tries (1 used).

## Checks
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, unchanged, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (`sign-page.tsx`: "no route found"); per `/next` §4 the suites of the touched files ran here by their usage lines (the two above); the PR's check runs the rest.
* Docs read: none (no new library API).

## Review (Opus, P-303)
* Round 1 on 0a6319a7d336977aa5892f9630874757c660925c: **Approve**, 0 Important, 2 Nit, 1 Pre-existing (`screens/PL-13/review.md`; journey score 9.5/10; the reviewer ran both checks 50/50 on its own copy, `rev_pl13` :4491). N1 (box 4 px below the label's first line): fixed in the next commit (`-mt-0.5`). N2 (this body's alignment sentence was wrong): corrected. P1 (`tests/qa/check_qa924_consent_checkbox_size.ts` header still says "20 × 20 … fails today"): left, the row keeps that file unchanged; qa's when it closes QA-924. On the open question the reviewer agrees: "no NOTE" means the QA-924 NOTE.
* After N1 (head f381c07f6e): both checks again on a fresh copy (`screens_pl13b`, :4483): `check_qa924_consent_checkbox_size.ts` 50/50 exit 0, `check_pl13_pay_sign_mobile_browser.ts` 50/50 exit 0 (box `{"width":24,"height":24}`).
* Round 2 on 7050fa25155dddc762f82649e3adc61629d38e5f, diff-only from 0a6319a7d3 (P-277): **Approve**, 0 Important, 0 Nit, 0 Pre-existing (`screens/PL-13/review-r2.md`; journey score 10/10). On its own copy (`rev_pl13r2`, :4492): box centre on the label's first-line centre at 1440 px and 375 px; both checks 50/50 exit 0. Later commits change only records files (`review-r2.md`, this body).

## Question for the tech lead
Done when says "no NOTE": QA-924's NOTE is gone; the inline-link exception NOTE and the QA-923 NOTE remain (both outside this row's touch list). Recommendation: read "no NOTE" as no QA-924 NOTE and leave the other two to their own rows.

Fixes QA-924 (qa retests and closes it in `qa/BUGS.md`). R1.61 is not completed by this PR alone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQo9RJi4dkm1MLfsSJ
