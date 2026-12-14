// AG18-CASE (R1.35): the case side registers its import target with the platform's one engine (IMPORT_TARGETS,
// features/platform-import.ts): open cases (api/src/case-import-target.ts), opened through Runtime.createImportedCase.
// Its audit line is the case side's (Audit), in the case's opening transaction.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Feature } from "../features.ts";
import type { ImportTargets } from "../../../ports/import-target.ts";
import { CaseImportTarget } from "../case-import-target.ts";
import { Runtime } from "../runtime.ts";
import { IMPORT_TARGETS } from "./platform-import.ts";

type Tx = Prisma.TransactionClient;

@Injectable()
export class CaseImportTargets implements OnModuleInit {
  constructor(@Inject(IMPORT_TARGETS) private readonly targets: ImportTargets<Tx>, @Inject(Runtime) private readonly runtime: Runtime) {}
  onModuleInit() { if (!this.targets.get("case")) this.targets.register(new CaseImportTarget(this.runtime)); }
}

export default { providers: [CaseImportTargets] } satisfies Feature;
