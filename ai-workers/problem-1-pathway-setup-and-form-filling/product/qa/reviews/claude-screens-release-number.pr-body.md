Title: screens: R1.80 QA140-RELEASE-NUMBER — the case check tab names its release by the pack's number (P-1024)

No migration, no schema, no money or permission change. No shared contract changed (`contracts/` untouched); the case check API answers one more field, `release_label`.

## Explainer
What changed: on a case, the case check tab now names the case's release the same way the Studio and the case header do, by the content pack's number ("Release 3"). That covers the tab's top line, every case check run's line, and the "From the lead (Release N, date)" block.
Why: QA-140, and the founder's answer P-1024 ("one release number: the pack's, everywhere"). Before, the Studio and the case header said "Release 3" while the case check tab said "release 2". "release 2" was the combination's internal counter, `config_release.version`.
What could break: a suite that reads the old lowercase "release N" on the case check tab or in "From the lead". `check_cs106c_case_scores.ts` was the only one, and its regex now reads "Release N". The run's stored record (`packVersion`, the internal counter) is unchanged. Only the words on screen change.

## What and why
* `api/src/assessments.ts`: each case check run (POST, list, one, and the override/review reads through `fresh`) answers `release_label`, which is `releaseLabel` of the release the run read (from the case's pins). The pack's number is used, and the internal counter is used only when a release has no pack. "From the lead" results also answer `release_label` (read by release id, with the pack).
* `web/src/runtime/eligibility.tsx`: the tab's line shows `c.release.label` (`[data-case-check-release]`), and each run shows `a.release_label` (`[data-run-release]`).
* `web/src/runtime/eligibility-scores.tsx`: "From the lead (Release N, date)" and each lead result line (`[data-lead-release]`).
* `tests/check_qa140_release_number.ts` (new): the row's test. `tests/check_cs106c_case_scores.ts`: one regex follows the wording.

Plan, as built: the API names the label, because a run can be on an earlier pin and the page only knows the current one. The web side prints it, and one test proves the API and both pages.

## Done when
Row: "A test: a case opened on a pack released as Release 2 reads "Release 2" wherever the case names its release; a mutation (the internal version shown) FAILS it. axe 0 on the touched pages at 375 and 1440."
* Test: `tests/check_qa140_release_number.ts` on an isolated copy. This copy reproduces QA-140 on its own: the case's release is pack Release 3, internal counter 2. When the two happen to match, the test moves the release onto a Sample pack row and restores it after. Run: `zsh studio/tools/isolated.sh qa140 4486 start && tsx --tsconfig api/tsconfig.json studio/tests/check_qa140_release_number.ts 4486 xr_studio_qa140` gives **24/24, exit 0**. It covers the case API label, a new run, the list and one run; the case header pill (Details opened, as a person opens it); the case check tab line and each run; no "Release 2" or "release 2" anywhere in either page's main text; and axe 0 on both pages at 1440 and 375 px, with no page error.
* Stop after 3 tries: 2 tries used (the first test version waited on a hidden pill inside the closed Details fold-out).

Mutation: `fresh` in `api/src/assessments.ts` changed to `release_label: \`Release ${env.packVersion}\`` (the internal version shown), copy restarted. **18/24, exit 1**. Failed: the list and one-run API lines, and at both widths each run's line and "never prints the internal counter". Restored, restarted: 24/24, exit 0.

## Checks
* `tests/check_qa140_release_number.ts`: 24/24, exit 0 (above).
* `tests/check_c69_runs.ts` (case check runs, the touched service): 94/94, exit 0.
* `tests/check_cs106c_case_scores.ts` (From the lead, own copy with `PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=3600000`): 48 passed, 0 failed, exit 0, with two new R1.80 lines.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (eligibility.tsx sits in the shell around every page), so per `/next` §4 the touched files' suites ran here and the PR's check runs the rest.
* `npm run typecheck`: no new type errors (15 known, 0 fixed). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* Walk at 1440 and 375 px: case page, Details open, header pill "Release 3"; case check tab with a run, "Release 3" on the tab line and the run line (the test's browser part).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (QA-140, QA140, "release {"), open PRs (title and body for QA-140 or RELEASE-NUMBER), main's code ("release {c.pin.release_version}", "release {a.packVersion}", "release ${first.version}") and qa/BUGS.md. Found expat-ready/xpatready#6885 (MINOR-BATCH-S1, open). It fixes QA-140's other place, the "Open a case" dialog (`runtime.ts` openable `label`, `cases.tsx`), and touches none of this PR's files. Not a duplicate: together they close QA-140. This PR left the dialog alone for that reason.

Docs read: none (no new library API).

## Review findings, each answered once
* Reviewer round 1 on 52eb40ccf1218979797359047901f615241b06b6: Changes.
  * Important 1 ("From the lead" label untested): fixed in the next commit. `check_cs106c_case_scores.ts` now reads the lead's release's pack number from the database. It asserts that the API's `from_lead.results[].release_label`, the block heading "From the lead (Release <pack>, date)" and every `[data-lead-release]` read "Release <pack>". It also asserts the block never prints the internal counter, and it fails loudly if the two numbers ever match. On this copy they are pack 4 and internal 3. Green: 48 passed, 0 failed, exit 0. Mutation (`release_label: \`Release ${r.version}\`` in `fromLead`): 45 passed, 3 failed, exit 1 (the API line, the heading and the lead lines, each reading "Release 3"). Restored.
  * Nit 2 (fallback to the internal counter on the tab line): fixed. The fallback is now `?? ""`.
* Reviewer round 2 (diff only, 52eb40cc..246abeaa): Approve, 0 Important, 0 Nit. The reviewer reran CS-106c on its own copy (48/0), then with the round-1 mutation (45/3, exit 1). Journey score 9.5/10.
  The commit after 246abeaa adds only the reviewer's round-2 notes (`screens/QA140-RELEASE-NUMBER/review.md`) and this body. It changes no code.

Reviewer: Approve 246abeaa7b48404a35dc4adcaa2fd711acac85fd

  * Lead question (audit text at `case-stages.ts:277` says "on release <internal>"): outside this row. Added under Questions.

## Questions
* Question for the tech lead (from the reviewer): the admin audit line at `api/src/case-stages.ts:277` says "on release <internal counter>". Under P-1024 it could say "Release <pack>". Not a case page, so this needs a row of its own if wanted. I recommend a one-line runtime row.
* Question for the tech lead: QA-140 closes only when both this PR and #6885 merge. I recommend qa closes it then, after one walk: Open a case, then the case header, then the case check tab, all reading the same "Release N".

On the demo: after merge, at :4400, open a Visitor visa case and its case check tab. The tab line and each run read "Release N", the number the Studio shows under Releases and the case header shows in Details.
Cost: US$0, live AI off. Context share: about 35%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowDTuiSfghGguv633Q
