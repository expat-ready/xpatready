# Review: FORM-RETIRE-RELEASED (round 1)

Row FORM-RETIRE-RELEASED (forms lane; a Minor under R1.80, "IRCC forms per applicant from one set of answers"; requirement C3.7, "retire or delete library items, blocked while in use"). Branch `claude/laughing-hamilton-66cede`, head **fe8d556c731cbfda75558b7001e4b9a5e4f8c692**, base origin/main d1e98e04a1. Reviewer: a fresh screen-reviewer context that did not build it. Rules: root `REVIEW.md` (severity, rounds), then `.claude/skills/screen-review` and `journey-test` (reviewer role).

**Summary: 0 Important, 3 Nit, 0 Pre-existing.** Not a risky PR (no money, permissions, schema, migration, CI or merge rules). Fix PR: it fixes the **root cause**. The `!wasReleased` guard kept released forms out of the "remove it there first, then retire it" branch. With the guard gone, the Delete reason and the Retire reason now come from the same `stillUsed` list.

## What I verified myself (not the builder's numbers)
| Check | Command / evidence | Result |
|---|---|---|
| New check on head | `npx tsx --tsconfig api/tsconfig.json tests/check_forms_minor_f1.ts` (plain `npx tsx` without `--tsconfig` fails on the Nest decorators in `core.ts`; the file's usage line names the tsconfig) | 22 passed, 0 failed, exit 0 |
| Mutation: main's `form-uses.ts` swapped in, then restored (`git status` clean after) | same command | **20 passed, 2 failed**: "released and used by a draft: Delete names the draft…" and "never 'it is retired' on Delete while Retire is refused". Main's Delete said "It was released, so it is retired…" while Retire said "Still used: …". |
| Suites that read these words | `run-suites.sh --only "check_forms_minor_f1.ts check_forms_s4_finder.ts check_forms_s4_runs.ts check_w1_structure_r3.ts"` (isolated `forms_*` copies, ports +12000, never :4400) | 22/22 · 145/145 · 91/91 · 41/41, exit 0 |
| Form library browser suite | `run-suites.sh --only check_forms_s4_library_browser.cjs` | Run 1: 113/114. The only FAIL was the timing budget "Forms first view under 1 s": 1058 ms at load 1.1, and this diff cannot change it (`formCan` is pure and is never called for plain rows). Run 2: **114/114**, exit 0. "P-116 amended: IMM 1295 … Retire, greyed with the guard's reason" passes on both runs. |
| Other wording asserts (grep `never deleted`, `retired line`, `Still used`, `retire it instead`, `can.delete` in tests/) | s4_finder :274, :279, :317, :359; s4_runs :179; qa r69 :105; library_browser :165 | All still hold. The unused cases keep their text, and the used cases keep "never deleted", "retired line" or "Still used". |
| Graph | `node product/tools/graph.mjs --check` | exit 0 (G1 0 · G2 0 · G4 0 · G5 0) |
| Other callers of `can.delete` for forms | `library-items.ts:154,170,259`, `lifecycle.ts:235,301`, `form-row-action.ts:12,14` | They show the text as it is (409 detail, re-check on approval). The row for a released form shows Retire and `can.retire`, which this PR does not change. |

Edge cases I probed with my own `formCan` calls (scratch script, not committed). Released + approved + used gives "Still used: X. Remove it there first, then retire it: its approved official file is kept, never deleted." Main gave "…retire it instead" while Retire was refused, so this is fixed too. Released + used only as a source (`retireOk`) keeps "It was released, so it is retired…" and Retire stays open, which is right. Released + retired + a draft line gives "then retire it" on a retired form. That cannot be reached: an attach is refused for a retired form (`form-lines.ts:48`), and Retire is refused while a draft uses the form. Pending change: unchanged.

## Concept fit (the BACKLOG row)
* One branch in `formCan`: **met**. `form-uses.ts:61` adds a released clause to `kept`, and `:63` drops `!wasReleased &&`.
* Released + used: Delete names the draft and says to remove it there first: **met** (`check_forms_minor_f1.ts:60`; row `:63`).
* Released + unused: the row offers Retire: **met** (`:66`, `:67`).
* One check line per case on `formCan` and on the row: **met**. The mutation fails the new lines: **met**, verified above.

## Findings
1. **Nit: the realistic case is not pinned (bug class: test misses the common case).** In the sample, all six released forms (IMM 1295, 5257 SCH1, 5409, 5475, 5476, 5707) are approved. They take the `approved` words through the new branch, not the `wasReleased` words the test pins (`check_forms_minor_f1.ts:59`, `approved: false`). The removed guard is still pinned, because the plain case fails without it. Fix: add one line with `approved: true, wasReleased: true, blocking: draftUse` that expects "Still used: … Remove it there first, then retire it: its approved official file is kept, never deleted."
2. **Nit: "Remove it there first" now also covers a latest release (bug class: imprecise instruction).** `form-uses.ts:63`. The latest release is a blocking use too (`form-uses.ts:25`, "a later release must drop it first"), so on the sample IMM 1295 Delete now reads "Still used: … With an LMIA; … With an LMIA · release 1. Remove it there first, then retire it: …". Nobody can remove a form from a release. The words are no longer contradictory, which is the row's aim, and the Retire reason lists the same uses. Wording falls under rule 105b, so this is a Nit (REVIEW §9). Fix (optional): when a `release` use is among `stillUsed`, say "a later release must drop it first", as the uses panel already does.
3. **Nit: the PR body's demo line names a place that does not show this text (bug class: claim not shown in UI).** `qa/reviews/claude-laughing-hamilton-66cede.pr-body.md:29` says "its uses panel's Delete says to remove it there first". The Form library drawer (`web/src/pages/library-forms.tsx:388`, `UsesList`) does not show `can.delete`, and a released row's one action is Retire (`form-row-action.ts:14`). People see the new Delete words only as the refusal of a Delete request (409 detail) or as the re-check on approving a Delete change. Fix: reword the demo line to "a Delete request on it is refused with: Still used: …".

## Quality dimensions (only where the diff touches; the rest are unchanged by one pure branch)
D1 requirement fit: met (row above). D2 data integrity: N/A, no write path changed. D4 rule integrity: met, because Delete and Retire now read the same `stillUsed`. D9 flow: met, because Delete no longer points at a Retire that is refused. D10 language: met, with Nit 2. D13 accessibility: unchanged, axe 0 at 1440, 1024 and 400 px, and the greyed Retire is described by its reason (journey report). D15 speed: unchanged, see the timing note above. D16 testability: met, with Nit 1. D17 and D20: simulated only. D3, D5–D8, D11, D12, D14, D18 and D19: not touched by this diff. BIC-01 to BIC-20 (EXPERIENCE §6): N/A, because the Form library is set-up side, not case side.

## Journey score
**9/10 (pass)**: `screens/FORM-RETIRE-RELEASED/journey-test-reviewer-2026-12-13.md`.

## Questions (left-out work, P-582)
* The builder asks whose lane trims `api/src/MODULE.cases.md` (41 lines, over the 40 limit, already on main). That is outside this diff, so it is for the tech lead to decide.
* Nit 2, if the tech lead wants it, is a wording row: "a released form held by its latest release says a later release must drop it".

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). The 409 path in the browser: no Form library control sends Delete for a released row.

**Verdict: Approve** (no open Important).

Reviewer: Approve fe8d556c731cbfda75558b7001e4b9a5e4f8c692

# Round 2 (diff only, P-277)

Diff read: `git diff fe8d556c731cbfda75558b7001e4b9a5e4f8c692..6e27d975ea89b1221c2b51031bb8af2a92e95cd2`, both commits: a1dc6c0a4b (round 1 records, body Nit 3) and 6e27d975ea (head, body edits only). The tech lead asked for a review of a1dc6c0a. The head then moved to 6e27d975 with body edits that change only records, and this diff covers both commits.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Nothing new is raised: the diff changes only records.

## Records only: confirmed
`git diff --name-only` lists 4 files, none under `prototype/`, and no code, test, app or CI file:
* `product/qa/reviews/claude-laughing-hamilton-66cede.pr-body.md` (body)
* `screens/FORM-RETIRE-RELEASED/review.md`, `journey-test-reviewer-2026-12-13.md`, `staged-review-lines.md` (round 1 records, new)

So the round 1 checks (22/22, the mutation's 2 failures, the suites, graph) still hold for the code at this head.

## Earlier findings, against the body at 6e27d975
1. **Nit 1** (realistic approved case not pinned): listed as proposed row **FORM-RETIRE-APPROVED-PIN** (forms, Minor, test only). It matches the finding: approved + released + used by a draft, and "all six released sample forms are approved". It stays open as a row, which is allowed for a Nit.
2. **Nit 2** (latest release told to "remove it there first"): listed as proposed row **FORM-RETIRE-LATEST-RELEASE-WORDS**. Checked against the code. `form-uses.ts:63` at head is the Delete branch `${usedWords}. Remove it there first, then retire it: ${kept}.`, as the body says. The uses panel's "a later release must drop it first" is at `form-uses.ts:27` at head (round 1 cited `:25`, which was my slip; the finding stands). Rule 105b is named. It stays open as a row.
3. **Nit 3** (demo line named the drawer): **fixed**. The body now says the row's greyed Retire says what uses it, and that the new Delete words show "where a Delete is refused (the 409, and the re-check when a Delete change is approved), never in the drawer". That matches round 1's evidence: `library-items.ts`, `lifecycle.ts` and `form-row-action.ts:14` (a released row's one action is Retire).

## Module-cards line: present and true where checkable
The body's Checks list now says: "`module-cards.py pr`: fails on main too (`api/src/MODULE.cases.md`, 41 lines over 40), fixed by #6958 (runtime, MODULE-CASES-TRIM); this PR leaves that card alone." What I checked:
* `MODULE.cases.md` has 41 lines at origin/main f52a4a8d44, at fe8d556c and at the head. The card is not in this diff.
* Commit e96ff5f894 "runtime: MODULE-CASES-TRIM — the cases module card back to 40 lines" is on `origin/claude/runtime-module-cases-trim`. Its message says "module-cards.py pr: FAIL on main, PASS here".

The old "whose lane trims it?" question is gone from Questions ("None."), so round 1's first question is settled.

## Could not check
That the trim branch's PR number is #6958. Reading GitHub was not allowed in this session (the `gh pr view` call was denied), and nothing was posted. The branch and commit agree with the body.

**Verdict: Approve** (no open Important; Nits 1 and 2 are proposed rows, Nit 3 is fixed). This is round 2, the last round without a `Lead allows round 3:` line.

Reviewer: Approve 6e27d975ea89b1221c2b51031bb8af2a92e95cd2
