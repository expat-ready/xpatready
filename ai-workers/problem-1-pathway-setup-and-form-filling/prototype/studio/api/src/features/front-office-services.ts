// AG18-CLOSEDa (challenge B2): the firm's one service writer, POST /api/front-office/services (front-office/sales/services.ts),
// on the sales ports (features/front-office-sales.ts provides SALES_PORTS).
import type { Feature } from "../features.ts";
import { ServicesController } from "../front-office/sales/services.ts";

export default { controllers: [ServicesController] } satisfies Feature;
