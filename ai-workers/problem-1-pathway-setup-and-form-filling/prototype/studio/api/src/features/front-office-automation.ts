// FO-12b and FO-12c (R1.36): the front office's lead recipes on PF-20's engine (their events poller and going-cold scan)
// and Message many, with their routes (api/src/front-office/automation/). Recipes and the FO_PERSON quiet check register
// into the one automationRegistry at start-up.
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { auditEvent } from "../platform/audit/audit-event.ts";
import { Automation } from "../platform/automation/engine.ts";
import { automationRegistry } from "../platform/automation/registry.ts";
import { PlatformJobs } from "../platform/jobs/platform-jobs.ts";
import { consentStore } from "../platform/messages/consent/index.ts";
import type { Messages } from "../platform/messages/send/messages.ts";
import { Leads } from "../front-office/sales/leads.ts";
import { Prospects } from "../front-office/sales/prospects.ts";
import { MessageManyController } from "../front-office/automation/bulk/routes.ts";
import { MessageMany } from "../front-office/automation/bulk/service.ts";
import { RecipesPoll } from "../front-office/automation/recipes/poll.ts";
import { FrontOfficeRecipesController } from "../front-office/automation/recipes/routes.ts";
import { FrontOfficeRecipes } from "../front-office/automation/recipes/service.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";

export default {
  controllers: [FrontOfficeRecipesController, MessageManyController],
  providers: [
    { provide: FrontOfficeRecipes, useFactory: (db: Db, automation: Automation, leads: Leads, prospects: Prospects) => new FrontOfficeRecipes({ db, automation, registry: automationRegistry, audit: auditEvent, reads: { lead: (c, id) => leads.read(c, id), prospect: (c, id) => prospects.read(c, id) } }), inject: [Db, Automation, Leads, Prospects] },
    { provide: RecipesPoll, useFactory: (db: Db, svc: FrontOfficeRecipes) => new RecipesPoll(db, svc), inject: [Db, FrontOfficeRecipes] },
    // WhatsApp: no firm's provider is connected in Release 1's reference app (PF-19mc), so Message many offers email only.
    { provide: MessageMany, useFactory: (db: Db, messages: Messages, jobs: PlatformJobs) => new MessageMany({ db, consent: consentStore, messages, jobs, audit: auditEvent, whatsAppReady: async () => false }), inject: [Db, MESSAGE_PORT, PlatformJobs] },
  ],
} satisfies Feature;
