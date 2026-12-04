**Title:** fix: main red

Batch failures covered: 4898 shard 22

**What failed.** Batch #4898 (Mergify: #3686 + #4876 on main, stacked on #4874), shard 22: `check_pf11_firm_export.ts` "PF-11 DW9 fail (review Major 3): every fo_ table in the schema is a section or named as left out" — `["FoAssessment","FoAssessmentFact","FoAssessmentOverride","FoAssessmentReview"]`.

**Where the red is.** DW9, `FO_TABLES` and `FO_LEFT_OUT` are not on `main`: they come from #3686 (PF-11 part 2a, `api/src/front-office/export/sections.ts`). `main` itself passes; #3686 turned red once FO-15a (#4874, merged 05:31 UTC) put the four assessment tables on `main`, and it fails every batch it joins. So this fix is built on #3686's head (`claude/runtime-pf11-front-office` at 84be45a0ff) with `origin/main` merged in, not on `main` alone. **The PR's base is #3686's branch** (`claude/runtime-pf11-front-office`), or its owner takes the one commit (5e21b8c9bc) onto that branch. Opening it against `main` would also carry all of #3686.

**The fix (one file, 3 lines).** The four tables become export sections, so nothing is left out:
* `assessment-facts` "Assessment answers" (FoAssessmentFact), `assessments` "Eligibility assessments" (FoAssessment), `assessment-overrides` "Assessment overrides" (FoAssessmentOverride), `assessment-reviews` "Assessment reviews" (FoAssessmentReview).
* The file's header line names them. They hold no secret and no stored file. Each is firm-scoped, with an `id` key and a `firm_id`, like the other sections.
* So no follow-up row is needed, and the "left out" reason was not used.

**Checks (local, the lane's own database on :54329, never :4400).**
* `check_pf11_firm_export.ts`: 70 passed / 1 failed (DW9, the four tables) before; **71 passed / 0 failed** after.
* `check_fo15a_assessment_schema.ts` 45/45; `check_prisma_schema.ts` 8/8; eslint on the file clean.

**Review.** One list entry in a data file; the section test (DW1's download of every registered section) and DW9 cover it.

**Cost:** US$0; live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpP9w4KTohow79ZBdE
