// FO-12b (R1.36; AG-2-31 §8, AG-2-39 §8, AG-2-56 §8): the Automatic messages routes and a lead's or prospect's automation
// reads, for the screens lane (PF-20s, FO-12s). Contract (kept stable once reviewed; PF-20s and FO-12s build on it):
//   GET    /api/front-office/automation/recipes                         agent/template:configure   the firm's four recipes, steps, people in each
//   POST   /api/front-office/automation/recipes/:key/on | /off          agent/template:configure   on: { key, on }; off also ends runs and cancels queued steps
//   PATCH  /api/front-office/automation/recipes/:key/steps/:position    agent/template:configure   { subject?, body?, delayMinutes?, mode? } (AUTO | ASK | OFF)
//   GET    /api/front-office/automation/leads/:id | prospects/:id        agent/prospect:show        { goingCold: { cold, since, lastActivityAt, openDays, openDaysMore? } | null, enrolledIn: [...] }
//   POST   /api/front-office/automation/leads/:id/follow-up | prospects/:id/follow-up   agent/prospect:sequence   { recipeKey }
// Every body reaches a strict zod schema (unknown field 422) and a path id that is not a uuid is the one not-found (PF-28).
// The going-cold number and Message many's frequency limit are firm settings (library.ts), changed through the platform's
// settings routes with their change key.
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { z } from "zod";
import { StepEditShape } from "../../../platform/automation/engine.ts";
import { idParam, parseInput } from "../../../platform/http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../../platform/identity/keys.ts";
import { AddShape, FrontOfficeRecipes, KEY } from "./service.ts";

type R = { platform?: StaffContext };
type B = Record<string, unknown>;
const position = (v: string) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 20 ? n : 0; };

@Controller("api/front-office/automation")
export class FrontOfficeRecipesController {
  constructor(@Inject(FrontOfficeRecipes) private readonly svc: FrontOfficeRecipes) {}

  @Get("recipes") @PermissionKeys(KEY.CONFIGURE)
  recipes(@Req() r: R) { return this.svc.recipes(staffOf(r)); }

  @Post("recipes/:key/on") @HttpCode(200) @PermissionKeys(KEY.CONFIGURE)
  on(@Req() r: R, @Param("key") key: string, @Body() b: B) { parseInput(z.strictObject({}), b ?? {}); return this.svc.setOn(staffOf(r), String(key).slice(0, 100), true); }

  @Post("recipes/:key/off") @HttpCode(200) @PermissionKeys(KEY.CONFIGURE)
  off(@Req() r: R, @Param("key") key: string, @Body() b: B) { parseInput(z.strictObject({}), b ?? {}); return this.svc.setOn(staffOf(r), String(key).slice(0, 100), false); }

  @Patch("recipes/:key/steps/:position") @PermissionKeys(KEY.CONFIGURE)
  step(@Req() r: R, @Param("key") key: string, @Param("position") p: string, @Body() b: B) { return this.svc.editStep(staffOf(r), String(key).slice(0, 100), position(p), parseInput(StepEditShape, b ?? {})); }

  @Get("leads/:id") @PermissionKeys(KEY.SHOW)
  lead(@Req() r: R, @Param("id") id: string) { return this.svc.ofRecord(staffOf(r), "lead", idParam(id, "lead")); }

  @Get("prospects/:id") @PermissionKeys(KEY.SHOW)
  prospect(@Req() r: R, @Param("id") id: string) { return this.svc.ofRecord(staffOf(r), "prospect", idParam(id, "prospect")); }

  @Post("leads/:id/follow-up") @HttpCode(201) @PermissionKeys(KEY.SEQUENCE)
  addLead(@Req() r: R, @Param("id") id: string, @Body() b: B) { return this.svc.addToFollowUp(staffOf(r), "lead", idParam(id, "lead"), parseInput(AddShape, b ?? {})); }

  @Post("prospects/:id/follow-up") @HttpCode(201) @PermissionKeys(KEY.SEQUENCE)
  addProspect(@Req() r: R, @Param("id") id: string, @Body() b: B) { return this.svc.addToFollowUp(staffOf(r), "prospect", idParam(id, "prospect"), parseInput(AddShape, b ?? {})); }
}
