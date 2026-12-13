**What and why.** qa after-merge for #6643 (AG11-DEACT, R1.75) and #6662 (AG1-LICENCE, R1.92, C6.11), asked by Lead 18 through the Founder desk. Both rows PASS. Records only, plus one qa check that is in no suite: report `qa/reports/2026-12-13-after-merge-6643-6662.md`, QA-1086 to QA-1089 (Minor), R1.75 and R1.92 evidence cells (Works kept), `prototype/studio/tests/qa/check_qa_6643_6662_after_merge.ts`.

**Plan.** The builders' suites twice, then an independent check through the product's own doors, twice, on fresh isolated copies of main fd157ca64. Then the records.

**Checks and results** (each command and its exit code):
- `bash product/tools/run-suites.sh --only "check_ag11_deact.ts check_ag1_licence.ts"` ×2 → exit 0 (13/0, 28/0)
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6643_6662_after_merge.ts 4474 xr_studio_qa_am66 qa_am66` ×2 → exit 0 (34/0)
- `bash product/tools/run-suites.sh --only "check_csnt1_timeline.ts"` → exit 0 (36/0; the main-smoke red is QA-1086)

**Before and after:** nothing visible changed (records only). Screenshots of the Ready to file line are local, git-ignored.

**On the demo:** nothing

**Cost:** US$0

**Risk:** low: records and one qa check that runs in no suite.

**How to revert:** revert this PR

Card unchanged: records and a qa check only; no module code
