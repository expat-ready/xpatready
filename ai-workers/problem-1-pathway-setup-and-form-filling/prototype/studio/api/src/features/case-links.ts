// RQ-07 part 1 (AG-7-53): links between two cases of one firm (api/src/case-links.ts). Behind PF-4's guard with declared
// keys, as features/case-close.ts: a staff session's bearer token and keys decide, never x-actor. Making and ending a link
// need agent/case:edit (AG-7-53 rule 5; ending: the same key until AG-07 D9 Q133 is answered); reading them
// agent/case:show (§8).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { CaseRead } from "../core.ts";
import type { Feature } from "../features.ts";
import { CaseLinks } from "../case-links.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../platform/identity/keys.ts";

type R = { platform?: StaffContext };

@CaseRead()
@Controller("api/runtime/cases/:id/links")
export class CaseLinksController {
  constructor(@Inject(CaseLinks) private readonly svc: CaseLinks) {}

  @Get() @PermissionKeys("agent/case:show")
  list(@Req() r: R, @Param("id") id: string) { return this.svc.list(staffOf(r), id); }

  @Post() @PermissionKeys("agent/case:edit")
  link(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.link(staffOf(r), id, b); }

  @Post(":link/end") @HttpCode(200) @PermissionKeys("agent/case:edit")
  end(@Req() r: R, @Param("id") id: string, @Param("link") link: string) { return this.svc.end(staffOf(r), id, link); }
}

export default { controllers: [CaseLinksController], providers: [CaseLinks] } satisfies Feature;
