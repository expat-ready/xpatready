// RQ-07 part 1 (AG-7-53): links between two cases of one firm (api/src/case-links.ts). Behind PF-4's guard with declared
// keys, as features/case-close.ts: a staff session's bearer token and keys decide, never x-actor. Making and ending a link
// need agent/case:edit (AG-7-53 rule 5; ending: the same key until AG-07 D9 Q133 is answered); reading them
// agent/case:show (§8).
// CS-V1 (STANDARDS §6): the POST body is read through the contract's zod schema here, before the service is called; a
// missing, malformed or unknown field is 422 naming the field (platform/http/input.ts, as the other case routes), and
// nothing is written. The routes read no query.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { CaseRead } from "../core.ts";
import type { Feature } from "../features.ts";
import { CaseLinks } from "../case-links.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../platform/http/input.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../platform/identity/keys.ts";
import { CaseLinkBody } from "../../../contracts/runtime.ts";

type R = { platform?: StaffContext };

@CaseRead()
@Controller("api/runtime/cases/:id/links")
export class CaseLinksController {
  constructor(@Inject(CaseLinks) private readonly svc: CaseLinks) {}

  @Get() @PermissionKeys("agent/case:show")
  list(@Req() r: R, @Param("id") id: string) { return this.svc.list(staffOf(r), id); }

  @Post() @PermissionKeys("agent/case:edit")
  link(@Req() r: R, @Param("id") id: string, @Body() b: unknown) {
    const body = CaseLinkBody.safeParse(b ?? {});
    if (!body.success) return problem(FIELD_ERROR_STATUS, "Check the details", "Send toCaseId (the other case's id) and kind, and nothing else.", { code: "INVALID_BODY", fields: fieldsOf(body.error) });
    return this.svc.link(staffOf(r), id, body.data);
  }

  @Post(":link/end") @HttpCode(200) @PermissionKeys("agent/case:edit")
  end(@Req() r: R, @Param("id") id: string, @Param("link") link: string) { return this.svc.end(staffOf(r), id, link); }
}

export default { controllers: [CaseLinksController], providers: [CaseLinks] } satisfies Feature;
