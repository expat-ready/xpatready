// IR-14: the coverage page's open read, GET /api/public/coverage (../coverage.ts).
import type { Feature } from "../features.ts";
import { CoverageController, CoverageService } from "../coverage.ts";
export default { controllers: [CoverageController], providers: [CoverageService] } satisfies Feature;
