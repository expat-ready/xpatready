// IR-4: the staff Home's "Get your firm ready" checklist (api/src/platform/home/firm-ready.ts), read-only.
import type { Feature } from "../features.ts";
import { FirmReadiness, FirmReadyController } from "../platform/home/firm-ready.ts";

export default { controllers: [FirmReadyController], providers: [FirmReadiness] } satisfies Feature;
