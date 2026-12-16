# qa after-merge 12 Dec (round 2) — #5855 (IR-12) on main 582b18c48

Asked by Lead 5 ("run the after-merge round now and include #5855"; Enforcer C03). Cloud qa, Opus 5.5 medium; live AI off, US$0. Fresh isolated copies on 4477 and 4478 (`PLATFORM_IDENTITY=local`, ttl 30, stopped in the same command), never :4400; headless only.

## Why a second round
IR-12 was already scored PASS on 9ef2cc8e1 (`2026-12-12-after-merge-5855-IR-12.md`, #6508, merged 6150ccbc5). `qa-due.sh` still printed `DUE 4562b81c8 #5855` because it reads only the **newest** after-merge merge (#6503, a6c0d3fd4). That PR's branch was cut from d69a4e5ae, before #5855, so #5855 is not an ancestor of it. This round's branch is cut from main 582b18c48, which contains #5855, so the next `qa-due.sh` sees it as tested.

## Range
9ef2cc8e1..582b18c48: no app code (`api/src`, `web/src`, `engine`, `prisma`, `contracts`, `samples`). Only tests (`check_demo_script.ts`, qa checks), records and qa PRs #6503, #6508, #6509 changed.

## Verdict
**PASS, unchanged. No new bug; no Blocker or Critical. R1.100 stays Works (clause 4, IR-12, confirmed again).**

| Check | Result (each twice, exit 0) |
|---|---|
| `check_ir12_front_door_browser.ts` | 55/55 |
| `check_ir12_root_links.ts` | 27/27 |
| `check_ir12_claims.ts` | 9/9 |
| `tests/qa/check_qa_ir12_after_merge.ts` (with the Copilot-strengthened assertions) | 15/15 |
| GitHub walks on main's head 582b18c48 | [48927761714](https://github.com/expat-ready/xpatready/actions/runs/48927761714) success |

## Not tested
Headed walk and :4400 (no display; the demo is not running in this cloud copy), staging, c8. R1.21 and R1.113 were not re-run: no app code changed since #6503 scored them on d69a4e5ae and 9bab7e04f.

## Questions for the Lead
1. `qa-due.sh` reads only the newest after-merge merge, so two after-merge PRs merged out of order (#6508 before #6503) leave an older tested merge flagged DUE. Should it accept any after-merge merge whose branch head contains the app merge? Recommendation: yes. It is a pipeline file, so the founder merges it; until then, a round like this one closes the gap.
