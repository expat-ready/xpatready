// FO-15b routes under /api/front-office/people/:personId/assessment (service.ts says the rules). Keys: the platform
// catalogue's agent/assessment:view (reads), :run (answers and runs), :override, :review (PF-3's seed: a Case Officer runs
// and views, cannot override or review). Every body and query through a strict schema (PF-28); a path id that is not a
// uuid is the one 404. A required reason the person left out is the service's 400 naming the field (the row's Done when).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query, Req } from "@nestjs/common";
import { z } from "zod";
import { idParam, parseInput, strict } from "../../platform/http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { Assessments } from "./service.ts";

type R = { platform?: StaffContext };
const Id = z.string().min(1).max(200);
const FACTS = strict({ facts: z.array(strict({ role: z.enum(["principal", "spouse"]), key: z.string().min(1).max(120), value: z.unknown() })).min(1).max(200) });
const RUN = strict({ release_ids: z.array(Id).min(1).max(20), reason: z.string().max(4000).nullish(), prospect_id: z.string().max(100).nullish() });
const OVERRIDE = strict({ consultant_label: z.string().max(100), reason: z.string().max(4000).nullish(), note: z.string().max(8000).nullish() });
const REVIEW = strict({ note: z.string().max(8000).nullish() });
const FACTS_Q = strict({ release: Id });
const HISTORY_Q = strict({ limit: z.coerce.number().int().min(1).max(100).optional(), before: z.string().max(100).optional() });

@Controller("api/front-office/people/:personId/assessment")
export class AssessmentsController {
  constructor(@Inject(Assessments) private readonly svc: Assessments) {}

  @Get("assessable") @PermissionKeys("agent/assessment:view")
  assessable(@Req() r: R, @Param("personId") id: string) { return this.svc.assessable(staffOf(r), idParam(id, "person")); }

  @Get("facts") @PermissionKeys("agent/assessment:view")
  facts(@Req() r: R, @Param("personId") id: string, @Query() q: Record<string, unknown>) { const pid = idParam(id, "person"); return this.svc.facts(staffOf(r), pid, parseInput(FACTS_Q, q ?? {}).release); }

  @Put("facts") @PermissionKeys("agent/assessment:run")
  putFacts(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { const pid = idParam(id, "person"); return this.svc.putFacts(staffOf(r), pid, parseInput(FACTS, b ?? {})); }

  @Post("run") @HttpCode(201) @PermissionKeys("agent/assessment:run")
  run(@Req() r: R, @Param("personId") id: string, @Body() b: unknown) { const pid = idParam(id, "person"); return this.svc.run(staffOf(r), pid, parseInput(RUN, b ?? {})); }

  @Post(":aid/override") @HttpCode(201) @PermissionKeys("agent/assessment:override")
  override(@Req() r: R, @Param("personId") id: string, @Param("aid") aid: string, @Body() b: unknown) {
    const pid = idParam(id, "person"), a = idParam(aid, "assessment"), body = parseInput(OVERRIDE, b ?? {});
    return this.svc.override(staffOf(r), pid, a, { consultant_label: body.consultant_label, reason: body.reason ?? "", note: body.note });
  }

  @Post(":aid/review") @HttpCode(201) @PermissionKeys("agent/assessment:review")
  review(@Req() r: R, @Param("personId") id: string, @Param("aid") aid: string, @Body() b: unknown) { const pid = idParam(id, "person"), a = idParam(aid, "assessment"); return this.svc.review(staffOf(r), pid, a, parseInput(REVIEW, b ?? {})); }

  @Get("history") @PermissionKeys("agent/assessment:view")
  history(@Req() r: R, @Param("personId") id: string, @Query() q: Record<string, unknown>) { const pid = idParam(id, "person"); return this.svc.history(staffOf(r), pid, parseInput(HISTORY_Q, q ?? {})); }

  @Get("badge") @PermissionKeys("agent/assessment:view")
  badge(@Req() r: R, @Param("personId") id: string) { return this.svc.badge(staffOf(r), idParam(id, "person")); }
}
