// PF-10t (R1.35): the front office registers its import targets with the platform's one engine (IMPORT_TARGETS,
// features/platform-import.ts): people now (api/src/front-office/import-targets/person.ts); companies and leads later.
// Audit is PF-0p's AuditPort; consent is PF-19a's ConsentPort (CONSENT_PORT), in the engine's row transaction.
// AG18-PEOPLE (2): a client row's case client is made through the case side's ImportClientPort adapter
// (case-clients/import-client.ts), in the workspace the firm's clients live in.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import type { Feature } from "../features.ts";
import type { ConsentPort } from "../../../ports/consent.ts";
import type { ImportTargets } from "../../../ports/import-target.ts";
import { PersonImportTarget } from "../front-office/import-targets/person.ts";
import { CaseImportClients } from "../case-clients/import-client.ts";
import { Workspace } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { CONSENT_PORT } from "../platform/messages/consent/index.ts";
import { IMPORT_TARGETS } from "./platform-import.ts";

type Tx = Prisma.TransactionClient;

@Injectable()
export class FrontOfficeImportTargets implements OnModuleInit {
  constructor(@Inject(IMPORT_TARGETS) private readonly targets: ImportTargets<Tx>, @Inject(CONSENT_PORT) private readonly consent: ConsentPort<Tx>, @Inject(Workspace) private readonly ws: Workspace) {}
  onModuleInit() { if (!this.targets.get("person")) this.targets.register(new PersonImportTarget(auditEvent, this.consent, new CaseImportClients(() => this.ws.id()))); }
}

export default { providers: [FrontOfficeImportTargets] } satisfies Feature;
