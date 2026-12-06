// PF-21d part 1a (SA-11-16 (d)): platform switches, the minimal home the tech lead accepted on #3189 until SA-12's feature
// flags exist. One row per switch, on by default; turning one off or on needs a reason and writes one insert-only event
// and one line in our staff's trail (plat_system_audit, ALLOWED inside the change's transaction, REFUSED otherwise).
// Only staff holding system/compliance:dsr-manage (the Platform Owner; Sample: SA-12 names no key) read or change them.
// The one switch today: "Data erasure" (platform.data-erasure), the erasure job's own stop, separate from the worker start.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import { forbidden, problem } from "../identity/keys.ts";
import { DSR_KEY, type CallLine, type RequestCaller } from "../register/requests/service.ts";
import { SystemIdentity } from "../system-identity/service.ts";

export const DATA_ERASURE_SWITCH = "platform.data-erasure";
export const SWITCH_WORDS: Record<string, string> = { [DATA_ERASURE_SWITCH]: "Data erasure" };
export type SwitchView = { key: string; name: string; on: boolean; changedBy: string | null; changedAt: string | null };
/** The body; the route's @SystemReason reads it with this schema, so one 422 names every field (QA-882 (a)), as maintenance does. */
export const SetBody = z.strictObject({
  on: z.boolean({ error: "On or off." }),
  reason: z.string().trim().min(1, "Give the reason.").max(500, "At most 500 characters.")
    .refine((r) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(r), "Write it as ordinary text."),
});
const KEY = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/;
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
type Row = { key: string; is_on: boolean; changed_by: string | null; changed_at: Date | null };

@Injectable()
export class PlatSwitches {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">) {}
  private allowed(c: RequestCaller) {
    if (!c || !c.keys.includes(DSR_KEY)) forbidden("Only ExpatReady staff who manage privacy requests can read or change the platform switches.", "MISSING_PERMISSION");
  }
  /** GET /api/system/switches. */
  async list(c: RequestCaller): Promise<{ switches: SwitchView[] }> {
    this.allowed(c);
    return { switches: (await this.rows()).map((r) => ({ key: r.key, name: SWITCH_WORDS[r.key] ?? r.key, on: r.is_on, changedBy: r.changed_by, changedAt: r.changed_at?.toISOString() ?? null })) };
  }
  /** POST /api/system/switches/:key { on, reason }: 200 with the switch as this call left it; 404 an unknown switch; 409
   *  already so. The route is @SystemReason (the guard's own rule: a reason with a letter or digit, or 400). */
  async set(c: RequestCaller, line: CallLine | null, key: string, body: unknown): Promise<SwitchView> {
    this.allowed(c);
    try {
      return await this.db.$transaction(async (tx) => {
        if (!KEY.test(key)) problem(404, "Not found", "No such switch.", { code: "NOT_FOUND" });   // break m2: never a NUL or odd key to the database
        const p = SetBody.safeParse(body ?? {});
        if (!p.success) problem(FIELD_ERROR_STATUS, "Check the highlighted fields", "Some fields need a change.", { code: "SWITCH_FIELDS", fields: fieldsOf(p.error) });
        const [{ out }] = await tx.$queryRaw<{ out: string }[]>`SELECT plat_switch_set(${key}, ${p.data.on}, ${p.data.reason}, ${`staff:${c.staffId}`}) AS out`;
        if (out === "NOT_FOUND") problem(404, "Not found", "No such switch.", { code: "NOT_FOUND" });
        if (out === "SAME") problem(409, "Already so", `The switch is already ${p.data.on ? "on" : "off"}; nothing was changed.`, { code: "SAME_STATE" });
        if (line) await this.identity.audit({ ...line, target: { ...line.target, switch: key, on: p.data.on }, outcome: "ALLOWED", code: null }, tx);
        const [r] = await tx.$queryRaw<Row[]>`SELECT key, is_on, changed_by, changed_at FROM plat_switch_list() WHERE key = ${key}`;   // break m3: as this call left it
        return { key: r.key, name: SWITCH_WORDS[r.key] ?? r.key, on: r.is_on, changedBy: r.changed_by, changedAt: r.changed_at?.toISOString() ?? null };
      });
    } catch (e) {
      if (line) await this.identity.audit({ ...line, outcome: "REFUSED", code: codeOf(e) });
      throw e;
    }
  }
  /** Is the switch on? An unknown switch is an error, never a silent on or off. */
  async isOn(key: string): Promise<boolean> {
    const hit = (await this.rows()).find((r) => r.key === key);
    if (!hit) throw new Error(`plat_switch: no switch ${key}`);
    return hit.is_on;
  }
  private rows() { return this.db.$queryRaw<Row[]>`SELECT key, is_on, changed_by, changed_at FROM plat_switch_list()`; }
}
