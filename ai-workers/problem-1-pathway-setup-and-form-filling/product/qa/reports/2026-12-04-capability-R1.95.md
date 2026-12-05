# qa capability R1.95 (and R1.106 check), 4 Dec 2026

Run: `/qa capability R1.95`, cloud qa (new account), Opus 5.5 medium, for Lead 17. Main **0d0e87c12** (the merge of #4923; PF-22s part 4 #4876 and part 5 #4880 on main). Fresh isolated copies :4471-:4474 (`PLATFORM_IDENTITY=local`, `AI_LIVE=off`), each stopped in the same command. US$0, no priced button, the shared demo :4400 not touched.

## Verdict
* **R1.95 Custom fields and saved views: all parts merged; every step passes by screens and underneath, twice.** j_95 **24/24 twice** (was 13/23 on 14b3d5ec1). Break-it pass `tests/qa/check_qa_r195_break.ts` **15/15 twice**. Clauses 1-3 confirmed. **Not moved to Works yet (P-339):** Works needs a walks run of j_95 on main's head on GitHub's runners with its run id; this lane may use only `gh pr` commands, so the Lead runs it (`gh workflow run walks.yml --ref main -f journeys="j_95"`), and the row moves to Works on that run's green. Until then it stays Partial with no missing part.
* **Follow-up #4918 (PF-22 value limits): ready, not merged** at this run; not waited for (Lead 17's ask). It does not gate R1.95's Done when (no clause names value limits); when it merges, the after-merge round re-runs j_95 and this check.
* **R1.106 AS-1 scores: not walked.** Its row still has parts missing: since qa F (3 Dec) only FO-15a (the assessment schema, `prisma/schema/front-office-assessment.prisma`) reached main; AS-1s, AS-1c, FO-15b, FO-15s, CS-106c have not (`engine/eligibility/scores.ts` absent). No verdict (P-606).

## What works (R1.95, j_95 on 0d0e87c12)
* W1 Settings › Custom fields: the Owner adds the required "Choose one" field (two choices) to prospects; stored SELECT, required, both choices. A Case Manager reads "Only an Owner or Admin…", no Add; by the API 403 Problem Details.
* W2 the record panel: saved blank is not blocked: "Saved. 1 required field is still empty." and "Required, not filled in" (Lead 14/15's warn ruling); Maple Law saved and shown; underneath a wrong choice 422 naming the field in words.
* W3 Pipeline › More filters › field is Maple Law as a chip: Ana only; underneath `cf.<key>=Maple Law` the same.
* W4 Views › Save current filters as a view…: lists under Your views; after a reload it reopens with its filter ("Views: <name>"); the Case Officer does not see it.
* W5 the Case Manager's save panel has "Everyone in the firm" off with "Sharing with the firm needs an Owner or Admin."; API 403 SHARE_NOT_ALLOWED; the Owner's shared view lists for the Case Manager.
* W6 archive without a confirm 409 FIELD_IN_USE naming 1 prospect; the screen confirm names "1 prospect has a value in this field"; Keep the field changes nothing; Archive field archives it, never deleted, the value kept.
* W7 (next step, P-348): the field leaves Ana's page; the Case Manager's view opens with "1 filter part no longer applies" and the rest of the list.

## Break-it pass (`tests/qa/check_qa_r195_break.ts`, 15/15 twice)
400-character label 422 "1 to 80 characters." on `label` · a non-English label (French accents, Chinese) stored exactly · the same label in other case and spacing 422 "is already a field here" · two adds of one label at once: one field, the other 422 · a stale field version 409 STALE_VERSION, first change kept · Case Manager archive by API 403, field stays · the same view request twice (double click) one view · the Case Officer cannot see, rename or delete another's view (404) · a 300-character view name 422 in words · a filter on an unknown field 400 INVALID_FILTER naming the part · Settings › Custom fields and the Pipeline (Views, More filters) at 400 and 1024 px, no sideways scroll (screenshots here).

## Bugs
0 Blocker · 0 Critical · 0 Major · 0 Minor new. **QA-839 closed** (moved to `history/qa-bugs-closed-2026-12-04-r195.md`).

## Changed in tests
* `tests/journeys/j_95.ts`: the P4/P5 labels name the merged PRs (#4876, #4880) instead of "no PR" (labels only).
* New `tests/qa/check_qa_r195_break.ts` (above).

## Not tested
* The headed walk (no display in the cloud copy); journeys ran headless at 1440 (j_95) and 400/1024 (break check), not 200% zoom; no axe run.
* The read-only walk on the shared demo :4400 (not reachable from a cloud copy).
* GitHub's walks run (P-339) and c8 coverage; suites not rerun here beyond the two above.

## Questions for the Lead
1. Please run walks.yml j_95 on main's head; on green, R1.95 moves to Works with that run id (or tell me the run id of #4880's item-proof if it walked j_95).

## Suggestions
* *Later · Capability*: at 400 px the Settings tab strip takes half the first screen before Custom fields; a select or a scroll row would put the page's job first.

## Evidence
`2026-12-04-capability-R1.95/`: j95-run{1,2}.txt, break-run{1,2}.txt, r195-{400,1024}-{custom-fields,pipeline}.png.
