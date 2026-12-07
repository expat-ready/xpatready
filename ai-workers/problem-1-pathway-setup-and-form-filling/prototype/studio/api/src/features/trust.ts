// IR-8: the Trust page's live checks (GET /api/platform/trust/live, POST /api/platform/trust/verify-chain).
import type { Feature } from "../features.ts";
import { TrustController } from "../platform/trust/routes.ts";
import { TrustService } from "../platform/trust/service.ts";

export default { controllers: [TrustController], providers: [TrustService] } satisfies Feature;
