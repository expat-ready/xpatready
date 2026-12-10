Title: screens: NF-2 — R1.100 and R1.98 journeys green again (j_98 fills the Add contact form's own fields; j_100 W4 reads the version as the page shows it)

**NF-2** (nightly fix, 10 Dec nightly run 48472556068, walks batch 4, job 148900805431; shaped by Lead 97, Lead 98 current). Test files only: no app code, no migration, no shared contract.

## Explainer
What this PR does, in plain words:
* **j_98 (R1.98, a Corporate prospect's contacts) crashed after its third step.** Root cause: on the prospect page, `getByLabel(/Email/i).first()` resolved to the mailbox's "Email" section (`thread-panel.tsx`, a `<section aria-labelledby>`), which cannot be filled, so `locator.fill` threw at `j_98.ts:115` and the walk exited 1 with no FAIL line. Fix: the journey reads Given names, Family name, Email and Role inside the Add contact form (`form[data-add-contact]`), by their exact labels.
* **j_100 W4 (R1.100, recorded acceptance of our terms) failed on a correct page.** Root cause: Settings → Terms shows a dated version in words ("15 Nov 2026", `versionWords` in `terms/contract.ts`, the same words as the sign-up tick and the terms gate), while the check looked for the raw id "sample-2026-11-15". R1.100's Done when (J-100 W4: "Settings → Terms shows who accepted which version and when") is met by the page: the document, its version and when are each shown. So **the check was wrong**, not the page. Fix: the check writes the expected words out itself (not importing the page's function, so it stays the page's judge) and looks for them; an undated version (W5's `sample-j100-…`) is looked for as it is.

Why: the demo is on 13 Dec and the nightly must be green. What could break: nothing in the app; only these two journeys changed.

## Plan
1. Read the job log (done: j_98's crash line; j_100's FAIL rows). 2. Fix each in its journey (done). 3. Each journey exits 0 twice in a row with `walk.mjs` on isolated copies (done). 4. Mutation on the fixed W4 rule (done). 5. Fresh reviewer on the head.

## Done when; stop after 3 tries on any failing step
* `node studio/tests/journeys/walk.mjs j_98` exits 0 twice in a row: run 1 12/12 PASS, exit 0; run 2 12/12 PASS, exit 0 (W2 passed through the screen, not the API stand-in).
* `node studio/tests/journeys/walk.mjs j_100` exits 0 twice in a row: run 1 27/27 PASS, exit 0; run 2 27/27 PASS, exit 0.
* Root cause j_98: a page-wide `getByLabel(/Email/i).first()` matched the mailbox's Email section, not the Add contact form's field.
* Root cause j_100: the W4 check compared the raw version id with the page's version words.

Mutation: in `web/src/modules/platform/terms/acceptances-page.tsx` the version shown one day off (`a.version.replace(/-15$/, "-14")`, "14 Nov 2026") → `tests/journeys/j_100.ts` fails: 26/27, exit 1, "FAIL R1.100 W4: Settings → Terms shows the Owner's three acceptances …". Restored. j_98's rule is unchanged (a locator fix); its before is the nightly's crash (exit 1, 3 PASS).

## Checks and results
* Walks on this cloud copy, live AI off, US$0, at 1440 px on isolated copies (j98 :4478, j100 :4436), commit e9cf578475: as above, two in a row each.
* Before (nightly, job 148900805431): j_98 "FAIL (exit 1, 3 PASS, 0 FAIL, 0 HELD)", crash "locator.fill: Error: Element is not an <input> … locator resolved to <section data-email-section=\"true\" …>"; j_100 "FAIL (exit 1, 26 PASS, 1 FAIL, 0 HELD)" on W4 with rows "owner.j100.… Terms of service 15 Nov 2026 …".

* \`run-suites.sh --changed origin/main..HEAD\` selected the whole set (a journey file is read by every suite list); stopped, as \`/next\` §4 says: the touched files are the two journeys, walked twice each above; the PR's GitHub check runs the rest.
* \`node product/tools/graph.mjs --check\`: G1 0 · G2 0 · G4 0 · G5 0 (exit 0). \`count-any.mjs --against origin/main\`: 413, the same as the base.

## Fresh review (Opus, whole head c0b256c31c92422a413dbf3cdce1473b72df61d8): answers
Fresh reviewer: Approve (0 Important, 2 Nit, 1 Pre-existing; \`screens/NF-2/review.md\`, journey test 8.5/10 in \`screens/NF-2/journey-test-reviewer-2026-12-10.md\`). It re-ran j_98 (12/12, exit 0) and j_100 (27/27, exit 0), compared \`inWords\` with \`versionWords\` on 2,190 dated ids (agree on every real date, leading-zero days included), and confirmed W2 of j_98 added Omar through the screen.
* **N1 (Nit), \`inWords\` is stricter than \`versionWords\` (no trim, no impossible-date check):** left as is. On such an id the check fails rather than passing a wrong page; the versions stored are dated ids the app writes.
* **N2 (Nit), "US$0" read "US/bin/bash" in this body (shell expansion):** fixed in this body.
* **P1 (Pre-existing), the Accepted column's numeric date (12/10/2026) beside "15 Nov 2026":** not this PR's; see Questions.

Duplicate check: searched `product/BACKLOG.md`, `product/history/BACKLOG-done-*.md` (PF-5t done), open PRs (none touching j_98, j_100, R1.98, R1.100 or NF-2), main's code at 6076ff2fbb, `qa/BUGS.md`; none.
Docs read: none (no new library API; Playwright's `locator.getByLabel` already used here).
Card unchanged: test files only.
Migration: none.
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes on the page; the nightly walks j_98 and j_100 should read PASS.

## Questions
* Question for the tech lead (from the fresh review, P1): Settings → Terms shows "Accepted" as \`toLocaleString()\` ("12/10/2026, 3:39:15 PM"), which reads either way round, beside the version in words ("15 Nov 2026"). Recommendation: a small screens row to show it as "10 Dec 2026, 15:39", not in this nightly fix.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpXWiPbnYfV6XtTiyN
