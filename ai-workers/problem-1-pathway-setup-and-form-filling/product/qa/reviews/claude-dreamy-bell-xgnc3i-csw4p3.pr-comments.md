# #5606 (CS-W4 part 3a): steps for the Lead (P-911: a lane cannot PATCH, label, mark ready or merge)

1. **Retitle #5606** (the qa PR opener's title is stale: `party` is out, and it has run):
   `schema: R1.3 QA-897 CS-W4 part 3a — the four evidence tables walled, no-firm guard first`
2. **Post the staged line** (Opus reviewer, diff-only 246a1de817..71abe4081d; 698f61dde4 and this file are records only):
   `Reviewer: Approve 71abe4081d7259e0eece952c3d4ad3b6946dd8e4`
3. **Order:** stacked on #5534. Merge #5534 first, then this lane merges main into #5606 and re-runs `check_csw3_firm_scope` and `check_csw2_cases*` (reviewer Nit N2).
