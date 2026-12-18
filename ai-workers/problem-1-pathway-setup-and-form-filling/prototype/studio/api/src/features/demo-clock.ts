// CS-98s1a: the demo-only clock fixture's route (POST /api/demo/clock), 404 unless CLOCK_FIXTURE=on on a local copy off :4400 (demo-clock.ts).
// FIX-7659: registered only when the switch is on, so without it the route does not exist (a plain 404, like any unknown path).
import type { Feature } from "../features.ts";
import { clockFixtureOn, DemoClockController } from "../demo-clock.ts";
export default { controllers: clockFixtureOn() ? [DemoClockController] : [] } satisfies Feature;
