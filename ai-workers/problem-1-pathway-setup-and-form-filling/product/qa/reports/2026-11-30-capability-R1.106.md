# qa capability R1.106 — 30 Nov 2026 (Lead 5's ask, founder A512)

**Run:** `/qa capability R1.106`, cloud qa lane, Opus 5.5 medium (P-788), main **d9a950621**, isolated copy `qa106` on :4471 (ttl 30, stopped and removed), US$0, live AI off. Never :4400.

## Verdict
**Partial — parts missing, no Works/Fails verdict (P-606).** Unchanged since 22 Nov (73c4e4dcd) and since this morning's gap line (0b89f3a17).

Parts (MVP-CHECKLIST row 106) and their state on 30 Nov:

| Part | What | State |
|---|---|---|
| AS-1m | EligibilityPort and its configurator door | merged (#2105) |
| AS-1g | score grids as cited data on a release | PR #3478 open, **draft** |
| AS-1s | `engine/eligibility/scores.ts` | no PR |
| AS-1c | FSW gates, FSW + CRS grids, cited (P-170), released | no PR |
| FO-15a | lead's facts and frozen assessments (schema) | no PR |
| FO-15b | lead's assessment API | no PR |
| FO-15s | Assessment panel on a lead | no PR |
| CS-106c | case assessment stores and shows the scores | no PR (brief merged in #1876) |

None of the 76 commits on main between 0b89f3a17 and d9a950621 touches a part (title search: AS-1, FO-15, CS-106).

## Evidence
* `tests/journeys/j_106.ts qa106 4471`, run twice, same result both times (no flakiness): **4/10**.
  * PASS: setup (Reset to the six; Sample firms), W0 door lists releases (returns `[]`), W0 unknown release refused `RELEASE_NOT_FOUND`, setup lead added.
  * FAIL W1: no assessable release (`assessable: []`); no grid tables (AS-1g, AS-1c).
  * FAIL W2, W3: no Express Entry release to assess (AS-1s, AS-1c).
  * FAIL W4: lead assessment route 404, no tables (FO-15a, FO-15b, FO-15s).
  * FAIL W5: `api/src/assessments.ts` stores no scores; no "From the lead" on the case page (CS-106c).
* item-proof: **no run for R1.106**. No merged PR carries `Completes: R1.106`; `auto-verdicts` holds no R1.106 file (59 files checked). Expected while parts are missing.
* clauses.tsv: both R1.106 clauses stay `not` (nothing to confirm).

## What I could not test, and why
* **Headed walk as the persona, 400/1024/1440 px, axe, keyboard, :4400 read-only walk:** no screen exists for this capability (FO-15s and CS-106c unbuilt; W4's route is a 404). There is nothing a person could click. Not skipped by choice; it is not built.
* **API probes (wrong role, stale version, concurrency):** the only endpoint that exists is the door (W0), already covered by `check_as1m_eligibility_move.ts`; the routes under test are 404.
* **Coverage (c8), graph, full suites:** not rerun for a no-verdict row; nothing new merged in its area.

## Bugs
None new. The gap is fully covered by existing BACKLOG rows (AS-1g, AS-1s, AS-1c, FO-15a/b/s, CS-106c); a QA-n Gap row would duplicate them.

## Observation (judgement, medium confidence)
The W0 PASS is weak evidence: the door lists **zero** releases on the six, so "a list, no error" passes on an empty list. When AS-1c lands, j_106's W0 should require a non-empty list including the Express Entry release; today W1 catches it, so no test change now.

## Questions for the Lead
1. R1.106 has been re-walked three times (22 Nov, 30 Nov morning, 30 Nov now) with no part moving. Under the drum (A512) qa time on it is waste until AS-1g leaves draft. Should R1.106 be parked from qa asks until a part merges (the after-merge trigger will catch it)?
2. AS-1c is the critical path: it needs IRCC's FSW and CRS grids cited (page, quote, date, P-170). Six parts wait behind AS-1g/AS-1s/AS-1c. Is a lane assigned to it?

## Suggestions
* *Later · Scaffolding*: tighten j_106 W0 to require a non-empty release list once AS-1c merges.
