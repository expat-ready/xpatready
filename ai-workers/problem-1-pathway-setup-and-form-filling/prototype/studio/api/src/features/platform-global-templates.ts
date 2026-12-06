// PF-120 part 1 (R1.120): ExpatReady's own templates (api/src/platform/messages/platform-templates/): the catalogue,
// drafts, publish with its refusals and rollback for our staff under /api/system/templates, and the firm's read-only view
// under /api/platform/global-templates. Not platform-templates.ts: that is PF-19c's feature (the firm's own templates).
// SystemIdentity is PF-4s's provider (features/platform-system-identity.ts). FIRM_TEMPLATE_FEATURES answers "no" for
// every feature until R1.121's firm capability switches exist (a feature-only template is offered to no firm).
// PF-120 part 3a: PlatformTemplateTests, "Send me a test" (its mail is the messages feature's MESSAGES_MAIL by its
// Symbol.for key, TEMPLATE_TEST_MAIL, as PF-117's staff invites).
import type { Feature } from "../features.ts";
import { FIRM_TEMPLATE_FEATURES, FirmGlobalTemplates, NoFirmFeatures } from "../platform/messages/platform-templates/firm.ts";
import { FirmGlobalTemplatesController, PlatformTemplatesController } from "../platform/messages/platform-templates/routes.ts";
import { PlatformTemplates } from "../platform/messages/platform-templates/service.ts";
import { PlatformTemplateTests } from "../platform/messages/platform-templates/test-send.ts";

export default {
  controllers: [PlatformTemplatesController, FirmGlobalTemplatesController],
  providers: [PlatformTemplates, PlatformTemplateTests, FirmGlobalTemplates, NoFirmFeatures, { provide: FIRM_TEMPLATE_FEATURES, useExisting: NoFirmFeatures }],
} satisfies Feature;
