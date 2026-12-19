// CS-98b part 1 (R1.98): the LMIA file's set-up routes (setup.ts). Behind PF-4's guard as features/case-close.ts: each
// route declares its permission keys (AG17-D28: no new key), so a staff session's bearer token and keys decide, never
// x-actor; the firm is the session's (features/case-firm-door.ts). Another firm's client or file is 404.
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import { CaseRead } from "../../core.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { CorporateSetup } from "./setup.ts";
import { CorporateDecisions } from "./decision.ts";
import { CorporateAfter } from "./after.ts";

type R = { platform?: StaffContext };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A malformed id is the one not-found, before the body is read (R1.10, J-10 W5; as form-additions.ts): an unknown field
 *  on a well-formed id still answers 400 naming it. The service checks the id again and does the firm lookup. */
const idOf = (id: string, what: string): string => (typeof id === "string" && UUID.test(id) ? id : problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" }));

// QA-53: a runtime read is a case read (core.ts ConfigReadGuard leaves a keys-declared runtime route to PF-4's guard).
@CaseRead()
@Controller("api/runtime/clients/:id/corporate")
export class CorporateClientController {
  constructor(@Inject(CorporateSetup) private readonly svc: CorporateSetup) {}

  @Get("locations") @PermissionKeys("agent/case:show")
  locations(@Req() r: R, @Param("id") id: string) { return this.svc.locations(staffOf(r), id); }

  @Post("locations") @PermissionKeys("agent/case:edit")
  addLocation(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.addLocation(staffOf(r), idOf(id, "client"), b); }

  @Get("choices") @PermissionKeys("agent/case:create")   // CS-98s1a: the open panel's streams and regions (a read)
  choices(@Req() r: R, @Param("id") id: string) { return this.svc.choices(staffOf(r), id); }

  @Post("stream-proposal") @HttpCode(200) @PermissionKeys("agent/case:create")
  propose(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.propose(staffOf(r), idOf(id, "client"), b); }

  @Post("lmia-files") @PermissionKeys("agent/case:create")
  open(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.openFile(staffOf(r), idOf(id, "client"), b); }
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
  job(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.patchJob(staffOf(r), idOf(id, "LMIA file"), b); }

  @Post("positions") @PermissionKeys("agent/case:edit")
  addPosition(@Req() r: R, @Param("id") id: string) { return this.svc.addPosition(staffOf(r), id); }

  @Delete("positions/:positionId") @PermissionKeys("agent/case:edit")
  removePosition(@Req() r: R, @Param("id") id: string, @Param("positionId") p: string) { return this.svc.removePosition(staffOf(r), id, p); }

  @Get("warnings") @PermissionKeys("agent/case:show")
  warnings(@Req() r: R, @Param("id") id: string) { return this.svc.warnings(staffOf(r), id); }

  @Post("warnings/:code/waive") @HttpCode(200) @PermissionKeys("agent/case:waive-deficiency")
  waive(@Req() r: R, @Param("id") id: string, @Param("code") code: string, @Body() b: unknown) { return this.svc.pass(staffOf(r), idOf(id, "LMIA file"), code, b, true); }

  @Post("warnings/:code/acknowledge") @HttpCode(200) @PermissionKeys("agent/case:edit")
  acknowledge(@Req() r: R, @Param("id") id: string, @Param("code") code: string, @Body() b: unknown) { return this.svc.pass(staffOf(r), idOf(id, "LMIA file"), code, b, false); }

  @Put("step-override") @PermissionKeys("agent/case:edit")
  place(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.placeStep(staffOf(r), idOf(id, "LMIA file"), b); }

  @Delete("step-override") @PermissionKeys("agent/case:edit")
  automatic(@Req() r: R, @Param("id") id: string) { return this.svc.clearStep(staffOf(r), id); }
}

// CS-98d part 1 (R1.98): submit an LMIA file and record its decision (decision.ts). Keys agent/case:submit and
// agent/case:record-decision (no new key); Withdraw and close are the case's own routes (case-close.ts).
@CaseRead()
@Controller("api/runtime/cases/:id/corporate")
export class CorporateDecisionController {
  constructor(@Inject(CorporateDecisions) private readonly svc: CorporateDecisions, @Inject(CorporateAfter) private readonly after: CorporateAfter) {}

  @Get("decision") @PermissionKeys("agent/case:show")
  view(@Req() r: R, @Param("id") id: string) { return this.svc.view(staffOf(r), id); }

  @Post("submission") @PermissionKeys("agent/case:submit")
  submit(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.submit(staffOf(r), idOf(id, "LMIA file"), b); }

  @Post("decision") @PermissionKeys("agent/case:record-decision")
  async decide(@Req() r: R, @Param("id") id: string, @Body() b: unknown) {
    const out = await this.svc.decide(staffOf(r), idOf(id, "LMIA file"), b);
    if (out.decision.outcome === "APPROVED") await this.after.afterDecision(id.toLowerCase());   // break p2 S1: the stored id's case   // CS-98d part 2: arm the validity reminders once committed
    return out;
  }
}

// CS-98d part 2 (R1.98): after the submission (after.ts): officer contact (agent/case:submit), the validity clock (read),
// Re-apply as a linked new file (agent/case:create). No new key.
@CaseRead()
@Controller("api/runtime/cases/:id/corporate")
export class CorporateAfterController {
  constructor(@Inject(CorporateAfter) private readonly svc: CorporateAfter) {}

  @Get("after") @PermissionKeys("agent/case:show")
  view(@Req() r: R, @Param("id") id: string) { return this.svc.view(staffOf(r), id); }

  @Post("officer-contacts") @PermissionKeys("agent/case:submit")
  contact(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.addContact(staffOf(r), idOf(id, "LMIA file"), b); }

  @Put("refusal-root-cause") @PermissionKeys("agent/case:record-decision")
  rootCause(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.recordRootCause(staffOf(r), idOf(id, "LMIA file"), b); }

  @Post("reapply") @PermissionKeys("agent/case:create")
  reapply(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.reapply(staffOf(r), idOf(id, "LMIA file"), b); }
}
