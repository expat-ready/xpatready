// PL-8 part 1 (CR-352): GET /api/health/status, the public status page's read (no sign-in; the reader: public-status.ts).
// Under /api/health, so PF-113's maintenance guard leaves it open; ConfigReadGuard lets it through as an open read.
import { Controller, Get, Inject, Injectable, Res } from "@nestjs/common";
import { OpenRead } from "../../core.ts";
import { HealthService } from "../../health.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { Integrations } from "../integrations/checks.ts";
import { MAINTENANCE_CACHE, type MaintenanceCache } from "../maintenance/state.ts";
import { PlatformClock } from "../identity/port.ts";
import { Readiness } from "../observability/health.ts";
import { PublicStatusReader } from "./public-status.ts";

@Injectable()
export class PublicStatusService extends PublicStatusReader {
  constructor(@Inject(Readiness) ready: Readiness, @Inject(HealthService) health: HealthService, @Inject(Integrations) integrations: Integrations,
    @Inject(MAINTENANCE_CACHE) cache: MaintenanceCache, @Inject(PlatformClock) clock: PlatformClock) {
    super({ ready: () => ready.ready(), health: () => health.check(), integrations: () => integrations.list(), maintenance: () => cache.get(), now: () => clock.now() });
  }
}

@Controller("api/health")
export class PublicStatusController {
  constructor(@Inject(PublicStatusService) private readonly status: PublicStatusService) {}
  @NoFirmData("ExpatReady's own service status, no firm's data")
  @OpenRead("the public status page: anyone, signed out") @Get("status") async read(@Res({ passthrough: true }) res: { setHeader(k: string, v: string): unknown }) {
    res.setHeader("Cache-Control", "no-store");
    return this.status.read();
  }
}
