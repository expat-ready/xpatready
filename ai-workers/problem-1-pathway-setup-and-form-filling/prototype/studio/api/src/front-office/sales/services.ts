// AG18-CLOSEDa (R1.35; challenge B2; MS-D18(8)): the one writer of a firm's services (fo_service), beside the sales
// routes. POST /api/front-office/services {label}: key agent/prospect:edit (403 without it, PF-4's guard); the firm is the
// session's; the label is 2-80 characters, one line, unique in the firm ignoring case (an inactive service's too); it goes
// last in the firm's order; one audit line. Used by the import's Programs step ("Add a service") and later by the
// Services settings row. Until now only the seeds wrote fo_service.
import { Body, Controller, Inject, Post, Req } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { parseInput, strict } from "../../platform/http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { actorOf, conflict, unprocessable } from "./common.ts";
import { SALES_PORTS, type SalesPorts } from "./public.ts";

export const SERVICE_KEY = "agent/prospect:edit";
export const ADD_SERVICE = strict({ label: z.string().max(1000) });
const CONTROL = /[\p{Cc}\p{Cf}\u2028\u2029]/u;

/** Adds one service to the firm (see the header). */
export async function addService(db: PrismaClient, ports: Pick<SalesPorts, "audit">, ctx: StaffContext, body: z.output<typeof ADD_SERVICE>) {
  const label = body.label.normalize("NFC").trim().replace(/\s+/g, " ");
  const n = [...label].length;
  if (n < 2 || n > 80) return unprocessable("Name the service in 2 to 80 characters.", { label: "Name the service in 2 to 80 characters." });
  if (CONTROL.test(label) || !/[\p{L}\p{N}]/u.test(label)) return unprocessable("Name the service in ordinary words.", { label: "Name the service in ordinary words." });
  const firmId = firmScope(ctx.firmId).firmId;
  return db.$transaction(async (tx) => {
    // One writer at a time per firm, so two "Add a service" at once never make the same name twice.
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${`fo_service:${firmId}`}, 0))`;
    if (!(await tx.foSalesSetup.findFirst({ where: firmScope(firmId), select: { firmId: true } }))) return conflict("Your firm's front office is not set up yet, so a service cannot be added.", "NO_FRONT_OFFICE");
    // Breaker M3 and its wildcard minor (#6425, 7e90c4be): compared here, not by the database's insensitive match (ILIKE
    // under the C collation folds only ASCII letters, and reads % and _ as wildcards): NFC, then Unicode lower case.
    const key = (x: string) => x.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
    const same = (await tx.foService.findMany({ where: firmScope(firmId), select: { id: true, label: true } })).find((x) => key(x.label) === key(label));
    if (same) return unprocessable("Your firm already has a service with this name.", { label: "Your firm already has a service with this name." }, { serviceId: same.id });
    const last = await tx.foService.aggregate({ where: firmScope(firmId), _max: { sortOrder: true } });
    const s = await tx.foService.create({ data: { firmId, label, sortOrder: (last._max.sortOrder ?? 0) + 1, createdBy: actorOf(ctx) }, select: { id: true, label: true, sortOrder: true, combinationId: true, active: true } });
    await ports.audit.record(tx, { firmId, actor: actorOf(ctx), action: "fo.service.created", entity: "fo_service", entityKey: s.id, summary: `Service "${label.slice(0, 80)}" added.`, before: null, after: { label, sortOrder: s.sortOrder } });
    return s;
  });
}

@Controller("api/front-office")
export class ServicesController {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(SALES_PORTS) private readonly ports: SalesPorts) {}
  @Post("services") @PermissionKeys(SERVICE_KEY)
  add(@Req() r: { platform?: StaffContext }, @Body() b: unknown) { return addService(this.db, this.ports, staffOf(r), parseInput(ADD_SERVICE, b ?? {})); }
}
