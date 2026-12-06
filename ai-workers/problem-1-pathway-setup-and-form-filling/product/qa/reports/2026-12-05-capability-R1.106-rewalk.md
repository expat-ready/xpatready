# qa capability R1.106: re-walk on main 5b02ea8fa (5 Dec, for Lead 32)

Cloud qa, Opus 5.5 medium, started by the desk for Lead 32. Main 5b02ea8fa (merge of #5267). Fresh isolated copy `qa106d` (:4471, `PLATFORM_IDENTITY=local`), live AI off, US$0. The ask: confirm FO-15s is the only gap after AS-1c (#4946), then re-walk when #5263 merges.

## Verdict
**Partial, parts missing: AS-1c (parts 2-4, the cited FSW/CRS grids and the released Express Entry combination; engine prerequisite AS-1x #4993, draft), FO-15s (#5263, draft), CS-106c (no PR). No verdict (P-606).** FO-15s is **not** the only gap.

#4946 (AS-1c part 1: the pass-mark ruling in `withScores`, the official pages read 4 Dec) merged 03:23Z and was already on main at the 50787a2af walk. Nothing for R1.106 has merged since (261 commits, none AS-1*/FO-15*/CS-106*). #4946's own body says the cited grids are not in it: they wait on `screens/AS-1c/questions.md`, answered by Lead 18 as "AS-1x first, AS-1c data only".

## j_106 on main, twice: 4/10 both runs, the same six FAIL (no flakiness)
| Step | Result | Missing part |
|---|---|---|
| setup (Reset to the six, firms) | PASS | |
| W0 door lists releases | PASS (`[]`) | |
| W0 fail unknown release | PASS (RELEASE_NOT_FOUND) | |
| W1 Express Entry (FSW) assessable | FAIL `assessable: []` | AS-1c |
| W1 grids stored, cited | FAIL `grids: none` (tables exist) | AS-1c (on AS-1x) |
| W2 scores with parts | FAIL "no Express Entry release to assess" | AS-1c |
| W3 missing answer named | FAIL same | AS-1c |
| setup lead added | PASS | |
| W4 lead's Assessment lists programs | FAIL 200, empty list | AS-1c (data); FO-15s (panel) |
| W5 case shows scores | FAIL | CS-106c |

So #5263 (FO-15s) merging alone moves no step: W4's list is empty until AS-1c's release exists, and W1-W3, W5 do not touch FO-15s.

## Clauses (A389)
Both `not` on 5b02ea8fa: clause 1 (W1, W2), clause 2 (W3).

## Bugs
None new. No Gap row: every missing part has a backlog row (AS-1c, AS-1x, FO-15s, CS-106c).

## Not tested
Headed walk and 400/1024/1440 replay: no screen for this capability is on main yet (FO-15s is the first). Coverage and suites: unchanged since the after-merge round; not rerun for a no-change re-walk.

## Questions for the Lead
1. The brief assumed AS-1c is done. #4946 was part 1 only; the cited grids and release need AS-1x (#4993, draft since 03:35Z) and then AS-1c parts 2-4. Should the second re-walk wait for those plus CS-106c, not #5263? I will still re-walk when #5263 merges, as asked.

## Suggestions
* *Needed for the proof*, *Capability*: put AS-1x → AS-1c (2-4) → CS-106c on a lane; R1.106 cannot reach Works on FO-15s alone.
