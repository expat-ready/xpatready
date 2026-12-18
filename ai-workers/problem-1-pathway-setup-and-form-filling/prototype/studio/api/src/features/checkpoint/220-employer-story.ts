// CORP-GOLDEN (R1.80; P-1040; Film 2, P-1108): after SE-3's cases (210), the finished story's Sample employer: a Company
// client with one LMIA file whose two positions are CASE_LINKED to two worker permit cases (case link WORKER_PERMIT).
// The steps, their order and the one data hook are in api/src/demo-employer-story.ts; the values in
// samples/employer-cases.json `golden`, all Sample. Finished story only; Film 1's cases are not touched. No model call (US$0).
import { loadEmployerStory } from "../../demo-employer-story.ts";
import { routesAt } from "../../finished-story.ts";
import { Leads } from "../../front-office/sales/leads.ts";
import { Corporate } from "../../front-office/sales/corporate/service.ts";
import { Prospects } from "../../front-office/sales/prospects.ts";
import { ConflictChecks } from "../../front-office/compliance/conflict/service.ts";
import { CorporateSetup } from "../../case-delivery/corporate/setup.ts";
import { ProspectWonPoll } from "../../case-clients/live.ts";
import type { CheckpointStep } from "./_context.ts";

export default {
  async run(ctx) {
    if (ctx.story !== "finished") return;
    const poll = ctx.get(ProspectWonPoll);
    const out = await ctx.timed("CORP-GOLDEN employer", () => loadEmployerStory(ctx.db, ctx.workspaceId,
      { leads: ctx.get(Leads), corporate: ctx.get(Corporate), prospects: ctx.get(Prospects), conflicts: ctx.get(ConflictChecks), setup: ctx.get(CorporateSetup), wonCatchUp: () => poll.tick() }, routesAt()));
    ctx.log.push(`  finished story · CORP-GOLDEN employer: ${out.fileCaseId ? `LMIA file opened, ${out.linked} of ${out.workerCaseIds.length} worker case(s) linked` : "not made"}${out.why ? ` (${out.why})` : ""}`);
    ctx.result.employer_story = out;
    const cases = ctx.result.story_cases as Record<string, string | null> | undefined;
    if (cases) Object.assign(cases, { lmia: out.fileCaseId });
  },
} satisfies CheckpointStep;
