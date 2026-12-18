// CS-98s1a: the demo-only clock fixture's route (POST /api/demo/clock), 404 unless CLOCK_FIXTURE=on on a local copy off :4400 (demo-clock.ts).
import type { Feature } from "../features.ts";
import { DemoClockController } from "../demo-clock.ts";
export default { controllers: [DemoClockController] } satisfies Feature;
