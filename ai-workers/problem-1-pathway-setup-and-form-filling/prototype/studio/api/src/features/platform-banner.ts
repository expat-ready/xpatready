// PF-114 part 1 (R1.114; SA-12-23, SA-12-25): the platform banner (api/src/platform/banner/): our staff's console routes
// (publish, edit, End now, the list; the Platform Owner changes, every staff role reads) and a firm's staff's read and
// dismissal. SystemIdentity is PF-4s's provider (features/platform-system-identity.ts); PlatformClock the one clock.
import type { Feature } from "../features.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { BannerConsoleController, FirmBannerController } from "../platform/banner/routes.ts";
import { BannerConsole, FirmBanner } from "../platform/banner/service.ts";

export default {
  controllers: [BannerConsoleController, FirmBannerController],
  providers: [PlatformClock, BannerConsole, FirmBanner],
} satisfies Feature;
