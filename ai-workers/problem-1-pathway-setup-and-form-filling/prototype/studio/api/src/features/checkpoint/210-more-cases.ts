// SE-3 (founder A629 "one form, four cases"; design/sample-estate-2026-12.md §2b): after the family case is recorded
// (200), the finished story opens two more Visitor visa cases on the newest release, so the golden copy shows IMM 5257
// at four stages: new (the thin case, 125), collecting documents (SAMPLE-VV-DOCS-1, a couple: facts answered and
// confirmed, about half the checklist received, the rest Requested), Ready to file and not submitted (SAMPLE-VV-READY-1,
// one applicant: facts confirmed, IMM 5257 filled, the representative of record's review), and submitted with a fee
// receipt (the family case, 200). Through the product's own routes as the people who act (api/src/finished-story.ts
// openMoreCase: the family story's own stages, run in part); no new door, no direct write. Values from
// samples/finished-story.json `more_cases`, all Sample. No model call (US$0).
import { openMoreCase, routesAt, type MoreCaseResult } from "../../finished-story.ts";
import type { CheckpointStep } from "./_context.ts";

export default {
  async run(ctx) {
    if (ctx.story !== "finished") return;
    const out: Record<string, MoreCaseResult | { caseId: null; why: string }> = {};
    for (const which of ["docs", "ready"] as const) {
      out[which] = ctx.vvId ? await ctx.timed(`SE-3 ${which} case`, () => openMoreCase(routesAt(), ctx.vvId!, which)) : { caseId: null, why: "Waits for the Visitor visa (a case runs on a release)." };
      const o = out[which];
      ctx.log.push(`  finished story · SE-3 ${which} case: ${o.caseId ? "opened" : "not opened"}${o.why ? ` (${o.why.slice(0, 300)})` : ""}`);
      for (const s of "stages" in o ? o.stages : []) ctx.log.push(`    ${s.title}: ${s.status}${s.why ? ` (${s.why.slice(0, 200)})` : ""} · ${s.shows.slice(0, 200)}`);
    }
    ctx.result.more_cases = out;
    const cases = ctx.result.story_cases as Record<string, string | null> | undefined;
    if (cases) Object.assign(cases, { docs: out.docs.caseId, ready: out.ready.caseId });
  },
} satisfies CheckpointStep;
