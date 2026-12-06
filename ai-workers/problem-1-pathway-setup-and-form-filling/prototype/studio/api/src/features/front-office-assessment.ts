// FO-15b: the lead's assessment routes (api/src/front-office/assessment/). EligibilityPort is the configurator's adapter
// (configurator/eligibility.door.ts) bound to this server's workspace (the demo boundary, never a firm id: contract v0.1
// §0), read per call so a demo reset's new workspace is followed; tests bind the port's fake instead.
import { Inject } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { Db, Workspace } from "../core.ts";
import { ConfiguratorEligibility, prismaReleases } from "../configurator/eligibility.door.ts";
import type { EligibilityPort } from "../../../ports/eligibility.port.ts";
import { AssessmentsController } from "../front-office/assessment/routes.ts";
import { Assessments, ELIGIBILITY_PORT } from "../front-office/assessment/service.ts";

/** The adapter, on the workspace as it is at each call. */
export const configuratorEligibility = (db: Db, ws: Workspace): EligibilityPort => {
  const door = async () => new ConfiguratorEligibility(prismaReleases(db, await ws.id()));
  return { listAssessable: async () => (await door()).listAssessable(), requiredFacts: async (id) => (await door()).requiredFacts(id), assess: async (i) => (await door()).assess(i) };
};
[Db, ELIGIBILITY_PORT].forEach((t, i) => Inject(t)(Assessments, undefined, i));
export default {
  controllers: [AssessmentsController],
  providers: [{ provide: ELIGIBILITY_PORT, useFactory: configuratorEligibility, inject: [Db, Workspace] }, Assessments],
} satisfies Feature;
