// PL-2 (G3): the golden demo copy's routes: GET /api/demo/golden (the Demo menu's "Last reset" line) and POST
// /api/demo/golden/finish (sweep, check, stamp). The logic and the refusal are in demo-golden-check.ts.
import { Body, Controller, Get, Headers, HttpStatus, Inject, Injectable, Post } from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { appendFileSync, mkdirSync } from "node:fs";
import { actorOf, Db, fail, need, VAR_ROOT, Workspace, type Actor } from "./core.ts";
import { checkGolden, GOLDEN_LOG, goldenRefusal, lastLine, RESET_LOG, sweepResidue } from "./demo-golden-check.ts";
import { readDemoFrontOffice } from "./demo-front-office.ts";
import { routesAt } from "./finished-story.ts";
import { firmIdByKey } from "./firms.ts";
import { Leads } from "./front-office/sales/leads.ts";
import { Prospects } from "./front-office/sales/prospects.ts";

@Injectable()
export class DemoGolden {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace, @Inject(ModuleRef) private readonly moduleRef: ModuleRef) {}

  /** The Demo menu's "Last reset" line: the last reset (any kind) and the last golden finish with its check. */
  async last() {
    const reset = lastLine(RESET_LOG()), golden = lastLine(GOLDEN_LOG());
    return { lastReset: (reset?.at as string | undefined) ?? null, golden: golden ? { at: golden.at, ok: golden.ok, check: golden.check } : null, allowed: goldenRefusal() === null };
  }

  async finish(actor: Actor, body: { confirm?: unknown; familyCaseId?: unknown } | null) {
    need(actor, "author");
    const no = goldenRefusal();
    if (no) fail(no, HttpStatus.FORBIDDEN);
    if (body?.confirm !== "RESET") fail('Type RESET to confirm: {"confirm":"RESET"}.');
    const familyCaseId = typeof body?.familyCaseId === "string" && /^[0-9a-f-]{36}$/i.test(body.familyCaseId) ? body.familyCaseId.toLowerCase() : null;
    const get = <T>(cls: new (...a: never[]) => T): T | null => { try { return this.moduleRef.get(cls, { strict: false }); } catch { return null; } };
    const leads = get(Leads), prospects = get(Prospects);
    if (!leads || !prospects) fail("The front-office services are not loaded on this copy.", HttpStatus.CONFLICT);
    const file = readDemoFrontOffice();
    const firmId = await firmIdByKey(this.db, file.firmKey);
    if (!firmId) fail("The Sample firm does not exist: run Demo › Load the finished story first.", HttpStatus.CONFLICT);
    const sweep = await sweepResidue(this.db, firmId!, { leads: leads!, prospects: prospects! }, file);
    // QA-1081: the family case read through the product's own routes, as its case officer sees Forms and Ready to file.
    const routes = routesAt();
    const read = async <T,>(who: string, path: string) => { const r = await routes.call(who, "GET", path); return r.status < 300 ? r.body as T : null; };
    const check = await checkGolden(this.db, await this.ws.id(), familyCaseId, file, undefined, read);
    const at = new Date().toISOString();
    mkdirSync(VAR_ROOT, { recursive: true });
    appendFileSync(GOLDEN_LOG(), JSON.stringify({ at, by: actor.id, ok: check.ok, sweep, check }) + "\n");
    return { at, ok: check.ok, sweep, check };
  }
}

@Controller("api/demo/golden")
export class DemoGoldenController {
  constructor(@Inject(DemoGolden) private readonly d: DemoGolden) {}
  @Get() last() { return this.d.last(); }
  @Post("finish") finish(@Headers("x-actor") a: string | undefined, @Headers("content-type") type: string | undefined, @Body() b: { confirm?: unknown; familyCaseId?: unknown } | null) {
    const who = actorOf(a);
    if (!/^application\/json\b/i.test(type ?? "")) fail('Send the confirmation as JSON: {"confirm":"RESET"}.', HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    return this.d.finish(who, b);
  }
}
