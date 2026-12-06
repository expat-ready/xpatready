// PF-120 part 1: ExpatReady's own templates. Our console's routes under /api/system/templates (PF-4s's guard: the keys;
// each change is @SystemChange, its line written by the service in the change's transaction; a rollback's reason is
// read by the guard onto that line and required by the service, as PF-115's), and a firm's read-only
// routes under /api/platform/global-templates (PF-4's guard: agent/template keys; the firm's own walls).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Req } from "@nestjs/common";
import { PermissionKeys, staffOf, type StaffContext } from "../../identity/keys.ts";
import { SystemChange, SystemKeys, systemStaffOf, type SystemStaffContext } from "../../system-identity/keys.ts";
import type { CallLine } from "../../system-identity/staff.ts";
import { NoFirmData } from "../../audit/access/declare.ts";
import { FirmGlobalTemplates } from "./firm.ts";
import { PlatformTemplates, TEMPLATE_KEY } from "./service.ts";
import { PlatformTemplateTests } from "./test-send.ts";

type S = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: S): CallLine => { if (!r.systemLine) throw new Error("PF-120: a change route without its guard line"); return r.systemLine; };
const OURS = "ExpatReady's own templates, no firm's data";

@Controller("api/system/templates")
export class PlatformTemplatesController {
  constructor(@Inject(PlatformTemplates) private readonly t: PlatformTemplates, @Inject(PlatformTemplateTests) private readonly tests: PlatformTemplateTests) {}

  @Get() @SystemKeys(TEMPLATE_KEY.list) @NoFirmData(OURS)
  list() { return this.t.list(); }

  @Post() @SystemKeys(TEMPLATE_KEY.create) @SystemChange() @NoFirmData(OURS)
  create(@Req() r: S, @Body() b: unknown) { return this.t.create(systemStaffOf(r), lineOf(r), b); }

  @Get(":key") @SystemKeys(TEMPLATE_KEY.read) @NoFirmData(OURS)
  open(@Param("key") key: string) { return this.t.open(key); }

  @Put(":key/draft") @SystemKeys(TEMPLATE_KEY.edit) @SystemChange() @NoFirmData(OURS)
  draft(@Req() r: S, @Param("key") key: string, @Body() b: unknown) { return this.t.saveDraft(systemStaffOf(r), lineOf(r), key, b); }

  @Post(":key/publish") @HttpCode(200) @SystemKeys(TEMPLATE_KEY.edit, TEMPLATE_KEY.publish) @SystemChange() @NoFirmData(OURS)
  publish(@Req() r: S, @Param("key") key: string, @Body() b: unknown) { return this.t.publish(systemStaffOf(r), lineOf(r), key, b); }

  @Post(":key/rollback") @HttpCode(200) @SystemKeys(TEMPLATE_KEY.publish) @SystemChange() @NoFirmData(OURS)
  rollback(@Req() r: S, @Param("key") key: string, @Body() b: unknown) { return this.t.rollback(systemStaffOf(r), lineOf(r), key, b); }

  /** PF-120 part 3a (SA-5-78): "Send me a test", to the caller's own email only (test-send.ts). */
  @Post(":key/test-send") @HttpCode(200) @SystemKeys(TEMPLATE_KEY.testSend) @SystemChange() @NoFirmData(OURS)
  testSend(@Req() r: S, @Param("key") key: string, @Body() b: unknown) { return this.tests.send(systemStaffOf(r), lineOf(r), key, b); }
}

type F = { platform?: StaffContext };
@Controller("api/platform/global-templates")
export class FirmGlobalTemplatesController {
  constructor(@Inject(FirmGlobalTemplates) private readonly t: FirmGlobalTemplates) {}

  @Get() @PermissionKeys("agent/template:list")
  list(@Req() r: F) { return this.t.list(staffOf(r)); }

  @Get(":key") @PermissionKeys("agent/template:show")
  read(@Req() r: F, @Param("key") key: string) { return this.t.read(staffOf(r), key); }

  @Put(":key") @PermissionKeys("agent/template:edit")
  edit(@Req() r: F, @Param("key") key: string) { return this.t.refuseChange(staffOf(r), key, "edit"); }

  @Post(":key/reset") @PermissionKeys("agent/template:edit")
  reset(@Req() r: F, @Param("key") key: string) { return this.t.refuseChange(staffOf(r), key, "reset"); }

  @Post(":key/switch-off") @PermissionKeys("agent/template:edit")
  switchOff(@Req() r: F, @Param("key") key: string) { return this.t.refuseChange(staffOf(r), key, "switch off"); }
}
