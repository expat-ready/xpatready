# qa capability R1.106 — 5 Dec 2026 (Lead 30)

Cloud qa lane, Opus 5.5 medium, started by the desk for Lead 30. Main head **50787a2af** (holds #4932 FO-15b, merged 14:24Z, and #4946 AS-1c part 1, merged 03:23Z). Three fresh isolated copies (qa106a :4471, qa106b :4472, qa106c :4473), live AI off, US$0. The shared demo (:4400) does not run in this cloud container: no read-only walk there.

## Verdict
**Partial — parts missing: AS-1c (parts 2-4: the cited FSW and CRS grids, the FSW gates, the released Express Entry combination and the door's `scores`; waiting on AS-1x #4993, draft, and `screens/AS-1c/questions.md` Q1-Q4), FO-15s (the Assessment panel), CS-106c (scores on the case). No verdict (P-606).**
Duplicate check: no open qa PR covers R1.106 (open qa PRs: #5203 R1.34, #5176 R1.15, #5044 after-merge, #5038 R1.112/R1.54, #4987 R1.107).

The row's clauses, both `not`:
1. *Answers give the scores from cited official rules (page, quote, date, P-170), each score with its parts* — not: no Express Entry release is assessable on the six (`listAssessable()` → `[]`, the lead's `assessable` → `{"releases":[]}`); `score_ruleset` holds no grid; the door returns `scores: []` (AS-1c Q4).
2. *A missing answer says what is needed* — not: there is no scored release to leave an answer out of (W3).

## What changed since the last walk (02af9dcbf, 5 Dec ~02:xx UTC)
* **FO-15b merged (#4932): its routes work.** Under `/api/front-office/people/:id/assessment` the probe (`prototype/studio/tests/qa/r1106_fo15b_probe.ts`, new) passed 8/9 on both copies:
  * `GET assessable` 200 `{"releases":[]}`; no session → 401; an unknown person → 404 "No such person in your firm." (Problem Details).
  * `GET facts?release=<unknown>` and `POST run` on an unknown release → 404 `RELEASE_NOT_FOUND` "No such release to assess against."; nothing stored (`fo_assessment` 0 rows).
  * `POST run {release_ids: []}` → 422 "One field needs a change: release_ids: Add at least 1. Nothing was saved."; `PUT facts {facts: "not a list"}` → 422 "facts: This must be a list."
  * `GET history` 200, empty, badge `NOT_ASSESSED`.
  * The only FAIL: Express Entry is not among the assessable programs (AS-1c).
* **AS-1c part 1 merged (#4946):** a FIXED_PASS_MARK grid below its pass mark gives Not eligible (Lead 17's ruling). It is engine-only, tested on Sample fixture grids. The PR body says the cited grids are **not** in it: they wait on the grid language (AS-1x, #4993 draft) and on a browser read of canada.ca (Q2, Q3). So AS-1c stays a missing part. The checklist row lists AS-1c as one part, and it is not finished.

## Journeys
j_106 **4/10 on each of the three copies** (qa106a, qa106b, qa106c), the same steps fail each time; no flakiness.
| Step | Result | Missing part |
|---|---|---|
| setup ×2, W0 ×2 (AS-1m door) | PASS | — |
| W1 Express Entry assessable | FAIL `assessable: []` | AS-1c (release) |
| W1 grids cited | FAIL `grids: none`, `uncited: 0` | AS-1c (grids; AS-1g's tables exist) |
| W2 scores with parts | FAIL "no Express Entry release to assess" | AS-1c (grids, door `scores`) |
| W3 missing answer named | FAIL as W2 | AS-1c |
| W4 the lead's assessment | FAIL: routes answer 200, both FO tables exist, nothing to list | AS-1c; FO-15s (panel) |
| W5 the case | FAIL: `api/src/assessments.ts` has no scores | CS-106c |

W4's label used to name FO-15a/b as missing. Both have merged, so this PR relabels it to name AS-1c's release and FO-15s (journey text only; the assertion is unchanged).

**Like a person:** there is no screen to walk. No web code calls `/assessment/assessable` or `/assessment/run` (grep `web/src`), so a lead has no Assessment panel (FO-15s). The person's path stops at the lead's page.

## Underneath
* Problem Details shape and words are correct on every refusal probed (type, title, status, detail, code, fields).
* Not probed: concurrency, override and review (they need a stored run, and no run can be stored without an assessable release), stale version, wrong role inside the firm.
* Suites: not rerun here. FO-15b's own suites were green on its merge PR (#4932, batch run 47506415435 per its hand-over).
* Coverage (c8) and graph: not run this round (capability mode, no app change of ours).

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## Could not test
The headed walk (no panel to walk); the shared demo :4400 (not running in the cloud container); 1024 px, 200% zoom and axe (no screen); the clauses themselves (no scored release).

## Questions for the Lead
1. AS-1c is marked in the checklist as one part, but only part 1 has merged. Should the checklist split it (AS-1c p1 merged; AS-1x, AS-1c grids pending) so the "parts missing" line stays exact? *Recommended: yes; it is records only.*
2. AS-1c's Q1-Q4 (`screens/AS-1c/questions.md`) block both clauses. Q2/Q3 need a browser read of canada.ca on the Mac. *Recommended: schedule it before AS-1x merges, so the grids can follow at once.*

## Suggestions
* Promote `tests/qa/r1106_fo15b_probe.ts` into FO-15b's own check once an Express Entry release exists, adding run → history → override → review. *Needed for the proof · Capability.*
