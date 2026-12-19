# CL-L (bug cluster L, R1.80): fresh review of the whole head

Fresh reviewer (REVIEW.md §6: no earlier round on this PR). PR #7809, branch `claude/bug-cluster-l-display-name`, head da4fb636961b9248cef28c83a3fb0631eb26504d, whole diff against origin/main ec1e19bec36a. The reviewer did not build this change.
Bugs covered: QA-412 (a co-filed sponsor's filing was named "A person" or "this") and QA-1114 (the simulated persona "Client A" was named instead of the case's client). Both are in `product/qa/BUGS.md`. I formed my own view before reading `review.md`.

**0 Important, 1 Nit, 3 Pre-existing**

**Verdict: Ship (Approve).** This is a fix PR. On the two pages it touches (Prepare application and Record the submission), it fixes the root cause: one pure helper, `web/src/lib/display-name.ts`, now names a filing, with no fallback local to each page. QA-1114 stays Open for the case page, which another lane owns tonight. The PR is not risky under LR-133 (the risky-PR rule): it changes no money, permission, schema, migration or CI.

## What I ran (isolated copy frcll on :4487, configured checkpoint, live AI off, US$0; stopped and dropped after)
* The web bundle was rebuilt by `web-fresh.sh` for this head. `dist` contains "the unnamed person".
* `tests/check_cluster_l_display_name.ts 4487 xr_studio_frcll`: **34 passed, 0 failed**, exit 0, on a copy I started with no data loaded beforehand. So the check now loads the configured checkpoint itself, which is the change in da4fb63696.
* Mutation checks (node, run against main's sources from `git show ec1e19bec36a`):
  * Both WIRED lines fail on main's `forms.tsx` and `submission.tsx`.
  * Changing the legend back to `{whoOf(f)}` makes the atStart WIRED line fail.
  * Without the helper, the run stops at the import. So the check fails on main for real reasons, not only through its two "evidence, always true" lines.
* My own Playwright probe of case C-2026-00001 as the case officer:
  * Widths: no sideways scroll at 1024 px (scrollWidth 1024) or at 200 % zoom (CSS width 640).
  * Keyboard: focus "Add a form to Priya Raman's filing", Enter opens a panel with the same title, Escape returns focus to the button.
  * Speed: the page settled in about 3.0 to 3.3 s under networkidle.
* `graph.mjs --check`: G1, G2, G4 and G5 are all 0.
* Name order:
  * `filingDisplayName` (`lib/display-name.ts:28-32`) uses the same order as main's `filingWho` (`runtime/minor-batch-b.ts:52-55`): owner among applicants, then the applying person, then the first applicant, then the owner's label.
  * The only change: blank labels are skipped and names are trimmed, where main's `??` let `""` through ("Add a form to 's filing").
  * `clientDisplayName` matches `clientOf` (`runtime/filing-changes.tsx:41-42`), with COMPANY first as at `cases.tsx:551`.
* Capital letters:
  * Every name that starts a sentence or a legend goes through `WhoOf`: `submission.tsx:183, 232` (first name), `252` and `289`.
  * The mid-sentence uses stay `whoOf`: `:120`, `:196`, `:232` (second name) and `add-form.tsx:37,65`.
* Case-page patch note (PR body, "Waits for the case page"), checked against `runtime/cases.tsx` and `runtime/case-overview-rules.ts`:
  * `:551` and `:558` match the code word for word.
  * `named === NO_NAME ? null : named` keeps the `null` that `caseTitle` (`case-overview-rules.ts:12`, "Client not named yet") and `nextStepOf` (`:76`, "The client") need.
  * `:582` is the Details line's own fallback chain, and the note replaces it with one chain.
  * The client-card sentences are at `:613-617` (the note says `613-618`, and `:618` is the closing tag). The note's split between sentence-start ("The client") and mid-sentence ("the client") matches the code.
  * Keeping `client` for `handToClient.to`, the `!client` test (`:611`) and the `:583` link is consistent: that link opens `/cases/clients/<persona>`. The note is correct as written.

## Findings
1. **Nit: the gate-lines file now says something untrue about the head.** Bug class: stale record claim. `product/qa/reviews/claude-bug-cluster-l-display-name.pr-comments.md:9` says "Pushes after 984037fee1 touch only product/qa/reviews and product/screens/CL-L records, no app or check code". But da4fb63696 changes `tests/check_cluster_l_display_name.ts` (19 lines: it loads the checkpoint itself and has a new usage line). This fresh review covers that push, so nothing is left unreviewed. Fix: replace the sentence with this review's `Fresh reviewer:` line.
2. **Pre-existing: the case page logs two console errors for the case officer.** Bug class: console noise. Each load as user-O logs 403 on `GET /api/demo/status`. I saw it at 1024 px and at 200 %, as `review.md` finding 5 did. A JOURNEY_STRICT run would fail on it. This diff does not cause it.
3. **Pre-existing: other name lines still read the raw label.** Bug class: bypassed helper. `submission.tsx:142, 148, 155` (`f.label`) and `:268` (`${p.label}’s UCI`). This is `review.md` finding 6. It is outside the brief's "name lines only" scope.
4. **Pre-existing: the case page still names the persona.** Bug class: persona over case name (QA-1114, case-page part). On my copy the client card still reads "Client A answers on their phone, for everyone travelling." This is out of scope tonight by the brief, and the PR body carries a correct patch note for it.

## D1-D20 (only what this change touches)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | Met (for scope) | QA-412 met. QA-1114 met for the forms and submission parts. The case-page part waits, by the brief. |
| D2-D4, D6, D7, D18, D19 | N/A | No data, rule, AI or provenance change. |
| D5 Stability and recovery | Met | Escape returns focus. No page error in 34 checks. |
| D8 Orientation, D9 Flow | Met | Unchanged. Each "Add a form" names its person. |
| D10 Language | Met | Sample names. "this's" and "A person" are gone from both pages. |
| D11 Feedback and state | Met | The toast and the missed-receipt lines name the filing, starting with a capital. |
| D12 Visual, D14 Team look | Met | Wording only. |
| D13 Accessibility and responsive | Met | axe 0 on both parts at 1440 and 390 px. No sideways scroll at 1024 px or 200 %. Keyboard path works. |
| D15 Speed | Met | About 3 s settle. No new request. |
| D16 Testability | Met | Fails on main through the import and the WIRED lines. The atStart wiring is guarded (mutation caught). |
| D17, D20 | Simulated only | No intended user walked it. |

## BIC scorecard (EXPERIENCE.md §6; rows this change touches)
* BIC-08 (people by name in the case structure): **Met**. Each filing, including the co-filed sponsor's, is named by its person.
* BIC-13 (errors say what and where): **Met**. The missed-receipt lines name the filing.
* BIC-20 (accessible and keyboard-complete): **Met**. axe 0, keyboard path works.
* All other rows are N/A: this change edits name text only.

## Journey score (the one score for this check)
**9/10, pass**, no criterion at 0 (`journey-test-fresh-reviewer-2026-12-18.md` beside this file).

## Questions (left-out work, for the Lead's row)
* `filingWho` stays exported in `runtime/minor-batch-b.ts:52`, with an "A person" fallback. Only `check_minor_batch_b.ts` uses it. The PR body already asks to remove it together with the case-page patch.
* QA-1114's case-page lines and the "CLIENTA" passport given name (sample answers) need their own rows. The body names both.

## What I could not check
* The Record dialog, the correction dialog and the receipt toast in the browser: no sample filing is Ready to file, so I read them in the code and through the WIRED mutation.
* A real screen reader.
* A walk by an intended user.

**Verdict: Approve.** No Important is open. The Nit is optional.

Fresh reviewer: Approve da4fb636961b9248cef28c83a3fb0631eb26504d
