// AG18-CLOSEDa: SCAFFOLDING (check only; AG18-CASE removes this file, sample-matter-check.ts and IMPORT_CHECK_TARGET).
// IMPORT_CHECK_TARGET=1 registers "Sample matters (check)" (front-office/import-targets/sample-matter-check.ts), the one
// target with a PROGRAM field until the case target exists, so tests/check_ag18_closeda_browser.ts can walk the Programs
// step on an isolated copy. Unset (the default): nothing is registered. A production configuration with the switch on
// stops the start-up.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Feature } from "../features.ts";
import type { ConsentPort } from "../../../ports/consent.ts";
import type { ImportTargets } from "../../../ports/import-target.ts";
import { SampleMatterCheckTarget } from "../front-office/import-targets/sample-matter-check.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { platformConfig } from "../platform/config/settings.ts";
import { CONSENT_PORT } from "../platform/messages/consent/index.ts";
import { IMPORT_TARGETS } from "./platform-import.ts";

type Tx = Prisma.TransactionClient;

/** Whether the check-only target is registered: only with IMPORT_CHECK_TARGET=1, and never in production (thrown). */
export function checkTargetWanted(env: NodeJS.ProcessEnv, environment: string): boolean {
  if (env.IMPORT_CHECK_TARGET !== "1") return false;
  if (environment === "production") throw new Error("IMPORT_CHECK_TARGET=1 is refused when PLATFORM_ENVIRONMENT=production: the check-only import target never runs there (AG18-CLOSEDa scaffolding).");
  return true;
}

@Injectable()
export class ImportCheckTarget implements OnModuleInit {
  constructor(@Inject(IMPORT_TARGETS) private readonly targets: ImportTargets<Tx>, @Inject(CONSENT_PORT) private readonly consent: ConsentPort<Tx>) {}
  onModuleInit() {
    if (process.env.IMPORT_CHECK_TARGET !== "1") return;
    if (checkTargetWanted(process.env, platformConfig().environment) && !this.targets.get("sample_matter_check")) this.targets.register(new SampleMatterCheckTarget(auditEvent, this.consent));
  }
}

export default { providers: [ImportCheckTarget] } satisfies Feature;
