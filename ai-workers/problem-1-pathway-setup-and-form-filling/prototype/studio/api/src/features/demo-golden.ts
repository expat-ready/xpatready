// PL-2 (G3): the golden demo copy's finish step and the Demo menu's "Last reset" line (api/src/demo-golden.ts).
import type { Feature } from "../features.ts";
import { DemoGolden, DemoGoldenController } from "../demo-golden.ts";
export default { controllers: [DemoGoldenController], providers: [DemoGolden] } satisfies Feature;
