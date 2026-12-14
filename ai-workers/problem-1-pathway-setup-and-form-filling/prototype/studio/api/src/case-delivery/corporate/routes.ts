// CS-98b part 1 (R1.98): the LMIA file's set-up routes (setup.ts). Behind PF-4's guard as features/case-close.ts: each
// route declares its permission keys (AG17-D28: no new key), so a staff session's bearer token and keys decide, never
// x-actor; the firm is the session's (features/case-firm-door.ts). Another firm's client or file is 404.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import { CaseRead } from "../../core.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { CorporateSetup } from "./setup.ts";

type R = { platform?: StaffContext };

// QA-53: a runtime read is a case read (core.ts ConfigReadGuard leaves a keys-declared runtime route to PF-4's guard).
@CaseRead()
@Controller("api/runtime/clients/:id/corporate")
export class CorporateClientController {
  constructor(@Inject(CorporateSetup) private readonly svc: CorporateSetup) {}

  @Get("locations") @PermissionKeys("agent/case:show")
  locations(@Req() r: R, @Param("id") id: string) { return this.svc.locations(staffOf(r), id); }

  @Post("locations") @PermissionKeys("agent/case:edit")
  addLocation(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.addLocation(staffOf(r), id, b); }

  @Post("stream-proposal") @HttpCode(200) @PermissionKeys("agent/case:create")
  propose(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.propose(staffOf(r), id, b); }

  @Post("lmia-files") @PermissionKeys("agent/case:create")
  open(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.openFile(staffOf(r), id, b); }
}

@CaseRead()
@Controller("api/runtime/cases/:id/corporate")
export class CorporateFileController {
  constructor(@Inject(CorporateSetup) private readonly svc: CorporateSetup) {}

  @Get() @PermissionKeys("agent/case:show")
  file(@Req() r: R, @Param("id") id: string) { return this.svc.file(staffOf(r), id); }

  @Get("summary") @PermissionKeys("agent/case:show")
  summary(@Req() r: R, @Param("id") id: string) { return this.svc.summary(staffOf(r), id); }

  @Patch("job") @PermissionKeys("agent/case:edit")
  job(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.patchJob(staffOf(r), id, b); }

  @Post("positions") @PermissionKeys("agent/case:edit")
  addPosition(@Req() r: R, @Param("id") id: string) { return this.svc.addPosition(staffOf(r), id); }

  @Delete("positions/:positionId") @PermissionKeys("agent/case:edit")
  removePosition(@Req() r: R, @Param("id") id: string, @Param("positionId") p: string) { return this.svc.removePosition(staffOf(r), id, p); }

  @Get("warnings") @PermissionKeys("agent/case:show")
  warnings(@Req() r: R, @Param("id") id: string) { return this.svc.warnings(staffOf(r), id); }

  @Post("warnings/:code/waive") @HttpCode(200) @PermissionKeys("agent/case:waive-deficiency")
  waive(@Req() r: R, @Param("id") id: string, @Param("code") code: string, @Body() b: unknown) { return this.svc.pass(staffOf(r), id, code, b, true); }

  @Post("warnings/:code/acknowledge") @HttpCode(200) @PermissionKeys("agent/case:edit")
  acknowledge(@Req() r: R, @Param("id") id: string, @Param("code") code: string, @Body() b: unknown) { return this.svc.pass(staffOf(r), id, code, b, false); }

  @Put("step-override") @PermissionKeys("agent/case:edit")
  place(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.placeStep(staffOf(r), id, b); }

  @Delete("step-override") @PermissionKeys("agent/case:edit")
  automatic(@Req() r: R, @Param("id") id: string) { return this.svc.clearStep(staffOf(r), id); }
}
