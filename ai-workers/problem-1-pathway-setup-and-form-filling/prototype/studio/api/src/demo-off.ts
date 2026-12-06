// DEMO-OFF (Blocker, Lead 43's ruling on #5518): every /api/demo/* route (reset, load, checkpoints/*, reset-to-six, inbox,
// platform-inbox, sample-case, billing's stand-in page and any added later) is demo scaffolding: off a local copy (the
// test environment and production) it answers 404 with no body, before any controller, body parser or guard runs, so a
// Demo › Reset can never empty a real firm's cases and the demo inbox can never list a real firm's mail.
// "Local" is the same check the case door uses (#5518, features/case-firm-door.ts offLocal): the loaded configuration's
// environment is "local"; a configuration the loader refuses is a test app that never started a server, read as local.
// The cloud task leaves STUDIO_WORKSPACE_KEY unset, so its workspace is named "demo" (core.ts): the name is not the gate,
// this is (deploy/cdk/lib/service.ts says so beside the task's settings).
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigRefused, platformConfig } from "./platform/config/settings.ts";

/** True off a local copy (PLATFORM_ENVIRONMENT test or production). */
export function offLocal(): boolean {
  try { return platformConfig().environment !== "local"; } catch (e) { if (e instanceof ConfigRefused) return false; throw e; }
}

/** The demo prefix, matched as Express matches a mount path: case-insensitive, /api/demo itself and everything under it. */
export const DEMO_PREFIX = "/api/demo";

/** Mount before every other handler: off local, /api/demo and /api/demo/* end here with a bare 404. */
export function demoOff(app: NestExpressApplication): void {
  app.use(DEMO_PREFIX, (_req: unknown, res: { status: (n: number) => { end: () => void } }, next: () => void) => {
    if (offLocal()) { res.status(404).end(); return; }
    next();
  });
}
