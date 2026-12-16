// PL-8 part 1 (CR-352): the public status page's read, GET /api/health/status (api/src/platform/status/).
import type { Feature } from "../features.ts";
import { PublicStatusController, PublicStatusService } from "../platform/status/routes.ts";

export default { controllers: [PublicStatusController], providers: [PublicStatusService] } satisfies Feature;
