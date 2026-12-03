// PF-115 part 1 (R1.115): ExpatReady's platform settings registry (api/src/platform/platform-settings/): the security
// settings, versioned and global, changed only by the Platform Owner after a step-up. PlatformSettingService.get is the
// one read for consumers (PF-114, PF-116). SystemIdentity is PF-4s's provider (features/platform-system-identity.ts).
import type { Feature } from "../features.ts";
import { PlatformSettingsController } from "../platform/platform-settings/routes.ts";
import { PlatformSettingService } from "../platform/platform-settings/service.ts";

export default {
  controllers: [PlatformSettingsController],
  providers: [PlatformSettingService],
} satisfies Feature;
