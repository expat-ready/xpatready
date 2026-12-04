// PF-119 part 1: GET /api/system/integrations, read-only (SA8-D15: the Owner, Admin and Support view; nobody edits). No
// other verb is routed here, so POST, PUT, PATCH and DELETE answer 404 and change nothing.
import { Controller, Get, Inject } from "@nestjs/common";
import { NoFirmData } from "../audit/access/declare.ts";
import { SystemKeys } from "../system-identity/keys.ts";
import { Integrations } from "./checks.ts";

/** SA-07 v2.17 Appendix A, Platform row "Integrations status page — view, read-only (SA8-D15)": Own, Adm, Sup. */
export const INTEGRATIONS_VIEW = "system/integrations:view";

@Controller("api/system/integrations")
export class IntegrationsController {
  constructor(@Inject(Integrations) private readonly integrations: Integrations) {}

  @Get() @SystemKeys(INTEGRATIONS_VIEW) @NoFirmData("ExpatReady's own outside services, no firm's data")
  list() { return this.integrations.list(); }
}
