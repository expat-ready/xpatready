# CL-K review: bug cluster K, one release number (QA-310 audit part, QA-408 part 1 API)

PR #7810, branch `claude/bug-cluster-k-release-number`, head a3d4056348305d0009f3afb1df1f90b3b9fe5a3b, against main ec1e19bec3.
This is round 1, run by a reviewer context that did not build the change. It follows root `REVIEW.md`, where the tags are Important, Nit and Pre-existing.

**0 Important, 2 Nit, 0 Pre-existing**

## What was checked
* **The diff** covers 4 files: `api/src/runtime.ts`, `contracts/runtime.ts`, the new `tests/check_cluster_k_release_number.ts`, and the PR body file. Every file belongs to the row (rule 12, files staged by name).
* **The check, on my own isolated copy.** I ran it on `rev_clk` at :4471, with live AI off, US$0, and started and stopped the copy in one command. Result: **22/22, exit 0**. That covers 1440 and 390 px, axe found 0 serious or critical issues on the notes and timeline panel, and there was no sideways scroll at 390.
* **Would it fail on main?** I read this from the code and did not run it. Main has no `place` field, so K1's first three lines fail. Main's audit line was `on "Visitor visa" released version 2 (…)`, so K2's three lines fail. K3's pass and fail lines fail at both widths, which is 4 more. That makes 10 failures and 12/22, which matches the PR body's run on main. The mutation claims (put `released version` back, or drop `place`) follow from the same lines. Each row line fails when its rule is removed.
* **Who reads the old audit text or `OpenableRelease`.** I grepped `tests/`, `acceptance/`, `web/src`, `api/src` and `engine/`. Nothing reads the case-opened summary text:
  * `check_open_cases_at_once`, `check_qa278_open_48` and `check_case_rq03_second_case` only count rows or read `action`/`entity`.
  * The timeline words the line by its type, `case:opened`.

  `OpenableRelease` is used only in `web/src/runtime/cases.tsx` and `web/src/runtime/stages.tsx`. The new field is additive, and no test checks the exact set of keys on an openable row. `combination` keeps the bare name, which the qa checks and the sort read.
* **Audit line wording.** The new line reads `opened case X on "Visitor visa · Retail › Temporary residence › Visitors", Release 7 (<fingerprint>); …`.
  * The release number now comes from `releaseLabel`, the same helper behind the case header's `release.label` (`api/src/runtime.ts:551`) and the Open a case list (`:592`). That meets founder decision P-1028 (one release number, the pack's "Release N", everywhere) for this line.
  * The fallback when a release has no pack is the same in every place.
  * The combination name comes from `placeOf`, which follows the Forms library's "name first" order. It is a plain-language line with no keys.
* **Cost of `combinationTrails` on every case open.** It runs 2 queries per call, each reading one workspace's `program_def` and `combination` rows (dozens of rows). `openable()` already ran it alongside `routesOf` in one `Promise.all`. That is acceptable for this reference build; see Nit 1 for the one place it repeats.
* **Is this a risky PR (§5)?** No. It touches no money, permissions, schema, migration or CI.
* **Judgement rules (§9).** None is broken. The PR body uses plain words, signs up for nothing (rule 80) and names the evidence for each claim (rule 92).

## Is this a root-cause fix or a symptom fix?
For the case-opened line it fixes the **root cause**: the line now goes through the one helper (`releaseLabel`) and no longer formats its own number.

For QA-310 as a whole it fixes **one symptom**. The class of bug is a release number formatted by hand outside `releaseLabel`, and the PR body lists 6 API places and 5 web places that still do this. The PR says this itself.

## Are the PR body's claims honest?
* **QA-310, "part in scope".** Honest. Only the audit line changes, and the body says QA-310 stays open for the other places, which it lists.
* **QA-408, API only.** Honest. The panel in `web/src/runtime/cases.tsx` still shows `{c.combination}`, and the body says the row is not closed.
* **The patch note.** I checked its line numbers against main: line 380 (`askedOff.combination`), lines 391 and 400 (option and not-ready text) and line 672 (the `ReleasePill` fallback). All are correct.
* **The other lanes' file.** This PR does not edit `cases.tsx`, as the brief requires.

## Findings
1. **Nit (repeated workspace read; `api/src/runtime.ts:475`).** To name one combination, `createCase` reads every program node and combination in the workspace through `combinationTrails`. `createImportedCase` (`:488`) goes through `createCase`, so a case import repeats this read for every case. It is cheap at this scale.
   * Fix: walk only this combination's chain (its program node and its parents), or read the trails once per import batch and pass them in.
2. **Nit (database read after the commit; `api/src/runtime.ts:475`).** The trail read sits inside the audit template, after the case's transaction has committed. If that read throws, the case exists with no "Case opened" audit line, and the person gets a 500 error for a case that did open. The `audit.log` call was already after the commit before this PR; the PR adds one more database read in that gap.
   * Fix: read the trail with the release at `:379`, before the transaction starts, and only format it at `:475`.

## Questions (left out, for the Lead to row, P-582)
* **QA-310, remaining places.** `api/src/case-stages.ts:323`, `finished-story.ts:208`, `form-uses.ts:27-28`, `library-items.ts:104`, `lifecycle.ts:192` and `lines-bulk.ts:351`, plus the web places in the PR body's list. These need a row, or several, with the goal of sending every release number through `releaseLabel`.
* **QA-408 part 1 on screen.** This waits for the `cases.tsx` patch note to land through the lane that holds that file.
* **Audit lines written before this PR keep their old words.** The audit log is never rewritten, so cases opened before this PR, including any in a loaded checkpoint, still show "released version N" on their timeline. The QA-310 retest should open a new case rather than read an old one.

## Journey score (reviewer's one score for this check): 8/10, pass
This is a scoped walk of the part this PR changes. I ran the check headless at 1440 and 390 px as the case officer: open a Visitor visa case, then read the header's release pill and the "Case opened" line on the timeline.

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | The case opens (201) and the line is on the timeline. |
| next step obvious | ½ | Unchanged. Open a case still lists bare names (QA-408 on screen, other lane). |
| plain words | 1 | "Release 7", and the place is in words. |
| feedback and state | 1 | The header pill and the timeline line agree ("Release 7"). |
| correct data | 1 | Checked underneath: pack number from `pack_version`, trail from `program_def`. |
| error recovery | ½ | Not exercised. See Nit 2 for the failure after the commit. |
| accessibility and screen sizes | 1 | Axe found 0 serious or critical issues at both widths, and no sideways scroll at 390. |
| speed | ½ | Not timed. There are 2 more small reads per case open. |
| visual quality | ½ | Not compared by screenshot; this is a text change only. |
| trust and sources | 1 | The fingerprint is still shown and nothing is AI-made. |

**What I could not test:**
* A walk in a visible browser and a keyboard-only walk.
* 1024 px and 200 % zoom.
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).
* A separate journey-test report file: the brief allowed only this file.

There are no concept or BIC (the case-side checks in `EXPERIENCE.md` §6) tables, because this is a bug-cluster API change with no `concept.md`.

Reviewer: Approve a3d4056348305d0009f3afb1df1f90b3b9fe5a3b
