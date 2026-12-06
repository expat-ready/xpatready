// PF-113 part 1 (R1.113; SA-12-20, SA-12-22, SA-12-25): platform-wide maintenance mode's state.
// * MaintenanceCache: what the guard reads on every request. It asks the database (plat_maintenance_current(), the one
//   definer any session may call) once the last read is REFRESH_MS old (Sample 4 s), and a read counts as failed after
//   READ_TIMEOUT_MS (Sample 1 s; the definer itself gives up a lock wait sooner, lock_timeout 900 ms, so its connection
//   goes back to the pool): a change made on another process is seen within 5 seconds, the row's figure. A new read never
//   starts while an earlier one is still out (breaker M1: a hung read must not take a second connection, then a tenth),
//   for at most OUT_FORGET_MS (round-2 Nit 2 / breaker n2: a read hung on a lost connection must not freeze the state);
//   while a read has not yet answered or timed out, every caller waits for that same read (round-2 Important R2-I1: a
//   fresh process starting during maintenance must not answer off before its first read).
//   A change made here is seen at once (put), and a read that started before it can never undo it (a version count;
//   review Nit 1). When a read fails it keeps the last value it read and logs it: a database error never opens or closes
//   every route. Until this process has read the state once, it cannot know whether maintenance is on, so it answers
//   closed (UNKNOWN: 503, Retry-After 5) and the next request asks again (review f-22eafd59 and f-dd78193d; Lead 5, 3 Dec,
//   option C: the row's "never opens or closes every route on a database error" is for a process that has read once).
//   A late answer is kept only if no later read has answered (review round 5 Nit 2).
//   Part 1b (Lead 6's ruling on Copilot's review of #4657): the read runs in its own transaction with statement_timeout
//   READ_STATEMENT_MS, under READ_TIMEOUT_MS, so the database itself cancels a hung read and its connection goes back to
//   the pool before the cache asks again (forgetting a promise never freed a connection); and a non-finite date the driver
//   hands back (PostgreSQL's infinity, -infinity) reads as no date, never a throw (finiteDate), as the database now refuses
//   one in every timestamp of the facts (20261203060000_shared__pf113_finite_times).
// * PlatMaintenance: our staff turn it on or off (POST /api/system/maintenance, key system/maintenance-mode:toggle, the
//   Platform Owner only, Sample). Turning on needs the English and the French message (Sample: at most 500 characters each)
//   and the guard's reason; an estimated end is optional and, when given, in the future. Each change, in one transaction on
//   its declared bypass use (maintenance.bypass.ts): the definer's update and insert-only event, our staff's ALLOWED line
//   with the before, the after and the reason (SA-12-25). After the commit, one platform account email to each active
//   Platform Owner (PF-19p; SA-12-22), each in its own transaction, tried twice, logged if it still fails, never undoing the
//   change (review f-ba551dab). Anything refused writes one REFUSED line instead and changes nothing.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { MessagePort } from "../../../../ports/messages.ts";
import { Db } from "../../core.ts";
import { asBypass, touchPlatform } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import { forbidden, problem } from "../identity/keys.ts";
import { PlatformClock } from "../identity/port.ts";
import { logPort } from "../observability/log.ts";
import type { SystemStaffContext } from "../system-identity/keys.ts";
import { SystemIdentity } from "../system-identity/service.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { MAINTENANCE_CHANGE } from "./maintenance.bypass.ts";

type Tx = Prisma.TransactionClient;
export const TOGGLE_KEY = "system/maintenance-mode:toggle";
/** Sample: how long the guard trusts the state it read before asking again (with READ_TIMEOUT_MS: within 5 seconds). */
export const REFRESH_MS = 4_000;
/** Sample: how long the guard waits for one read before it keeps the last value (a hung database never holds every request). */
export const READ_TIMEOUT_MS = 1_000;
/** Sample: how long a timed-out read may still be out before the cache asks again anyway (one more connection at most every 10 s). */
export const OUT_FORGET_MS = 10_000;
/** Sample: the database's own limit on the read (statement_timeout), under READ_TIMEOUT_MS: a hung read is cancelled by
 *  the database and frees its connection before the cache gives up on it (part 1b). */
export const READ_STATEMENT_MS = 900;
/** Sample: the latest estimated end, in days from now (breaker m4: a year 9999 end promised nothing). */
export const END_MAX_DAYS = 30;
/** Sample: the longest message, in characters, each language. */
export const MESSAGE_MAX = 500;
export const MAINTENANCE_PORT = Symbol.for("platform.MaintenanceMessages");
export const MAINTENANCE_CACHE = Symbol.for("platform.MaintenanceCache");

export type MaintenanceView = { on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: Date | null; unknown?: true };
export const OFF: MaintenanceView = Object.freeze({ on: false, messageEn: null, messageFr: null, estimatedEnd: null });
/** Before this process has read the state once (Lead 5, option C): closed, with its own short words (Sample). */
export const UNKNOWN: MaintenanceView = Object.freeze({ on: true, unknown: true, estimatedEnd: null,
  messageEn: "ExpatReady is starting up. Please try again in a few seconds.", messageFr: "ExpatReady démarre. Veuillez réessayer dans quelques secondes." });

export class MaintenanceCache {
  private last: MaintenanceView | null = null;
  private readAt = Number.NEGATIVE_INFINITY;
  private reading: Promise<MaintenanceView> | null = null;
  private out: Promise<unknown> | null = null;
  private outAt = Number.NEGATIVE_INFINITY;
  private version = 0;
  private seq = 0;
  private answered = 0;
  constructor(private readonly read: () => Promise<MaintenanceView>, private readonly now: () => number, private readonly timeoutMs = READ_TIMEOUT_MS) {}
  /** The state, read again when the last read is REFRESH_MS old or more; one read at a time for every caller. */
  async get(): Promise<MaintenanceView> {
    if (this.reading) return this.reading;
    if (this.now() - this.readAt < REFRESH_MS || (this.out && this.now() - this.outAt < OUT_FORGET_MS)) return this.last ?? UNKNOWN;
    const asked = this.version;
    this.reading ??= this.within(asked).then((v) => this.last ?? v, (e: unknown) => {
      logPort.warn("maintenance_read_failed", { kept: this.last ? (this.last.on ? "on" : "off") : "none (closed until read)", error: e instanceof Error ? e.name : "error" });
      // With a value read before, keep it for REFRESH_MS; with none yet, answer closed and ask again on the next request
      // (a hung read stays "out": no second read until it settles or OUT_FORGET_MS, breaker M1).
      if (this.last) this.readAt = this.now();
      return this.last ?? UNKNOWN;
    }).finally(() => { this.reading = null; });
    return this.reading;
  }
  /** One read, or a refusal once it takes longer than timeoutMs; the read itself stays "out" until it settles. */
  private within(asked: number): Promise<MaintenanceView> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`no answer within ${this.timeoutMs} ms`)), this.timeoutMs); });
    const read = this.read(), n = ++this.seq;
    // Every answer is kept here, on time or late (review f-22eafd59), unless a change made here came since or a later
    // read has already answered (review round 5 Nit 2: an older answer never overwrites a newer one).
    const out = read.then((v) => { if (asked === this.version && n > this.answered) { this.answered = n; this.last = v; this.readAt = this.now(); } }, () => undefined).finally(() => { if (this.out === out) this.out = null; });
    this.out = out; this.outAt = this.now();
    return Promise.race([read, late]).finally(() => clearTimeout(timer));
  }
  /** A change made by this process: seen at once here (others within 5 seconds); a read already out cannot undo it. */
  put(v: MaintenanceView) { this.version++; this.last = v; this.readAt = this.now(); }
}

type Row = { is_on: boolean; message_en: string | null; message_fr: string | null; estimated_end: unknown };
/** A date the guard can format, or null: PostgreSQL's infinity and -infinity reach us as Infinity, an invalid Date or text
 *  (part 1b: toISOString() threw inside the guard and stopped the process). */
export const finiteDate = (v: unknown): Date | null => {
  const d = v instanceof Date ? v : typeof v === "string" || typeof v === "number" ? new Date(v) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
};
const viewOf = (r: Row | undefined): MaintenanceView => r ? { on: r.is_on, messageEn: r.message_en, messageFr: r.message_fr, estimatedEnd: finiteDate(r.estimated_end) } : OFF;
type ReadTx = { $executeRaw: (q: TemplateStringsArray, ...v: unknown[]) => Promise<number>; $queryRaw: <T>(q: TemplateStringsArray, ...v: unknown[]) => Promise<T> };
/** The guard's read: the one definer any session may call (a firm's request runs in that firm's session), in a transaction
 *  of its own whose statement_timeout (READ_STATEMENT_MS) has the database cancel a hung read and free its connection.
 *  It waits for a pooled connection up to OUT_FORGET_MS (Code Review f-18186f1b on #4740): a shorter wait settled the read
 *  while pg-pool's checkout stayed queued, so the cache asked again every REFRESH_MS on a full pool and each late
 *  connection was destroyed; now a read waiting for a connection stays "out", one queued checkout at most every 10 s. */
export const readMaintenance = (db: { $transaction<T>(fn: (tx: ReadTx) => Promise<T>, opts?: { maxWait?: number; timeout?: number }): Promise<T> }) => async (): Promise<MaintenanceView> =>
  viewOf(await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('statement_timeout', ${`${READ_STATEMENT_MS}ms`}, true)`;
    return (await tx.$queryRaw<Row[]>`SELECT is_on, message_en, message_fr, estimated_end FROM plat_maintenance_current()`)[0];
  }, { maxWait: OUT_FORGET_MS, timeout: READ_TIMEOUT_MS + 1_000 }));

const ODD = /[\p{Cc}\p{Cf}]/u;   // control and invisible format characters (bidi marks, zero-width, BOM)
const message = (lang: string) => z.string({ error: `Write the ${lang} message.` }).trim().min(1, `Write the ${lang} message.`)
  .refine((s) => [...s].length <= MESSAGE_MAX, `At most ${MESSAGE_MAX} characters.`).refine((s) => !ODD.test(s), "Write it as ordinary text.");
const MESSAGES = [["messageEn", "English"], ["messageFr", "French"]] as const;
/** The body (the reason is the guard's: @SystemReason reads it with this schema, so one 422 names every field, the two
 *  messages included when turning on: breaker m2). */
// QA-882 (c): a message's length and characters are checked whether or not `on` is sent or true, so a 20,001-character
// message is named in the same 422 as a missing `on`; that turning on needs both messages stays in the refinement below.
const given = (lang: string) => z.string({ error: `Write the ${lang} message.` })
  .refine((s) => [...s.trim()].length <= MESSAGE_MAX, `At most ${MESSAGE_MAX} characters.`).refine((s) => !ODD.test(s), "Write it as ordinary text.").optional();
export const SetBody = z.strictObject({
  on: z.boolean({ error: "On or off." }),
  messageEn: given("English"),
  messageFr: given("French"),
  // QA-883 (a): nullable, not a union with null, so a wrong type gets the date's own words, never the union's "Invalid input".
  estimatedEnd: z.iso.datetime({ offset: true, error: "A date and time with its zone, such as 2026-12-03T02:00:00Z." }).nullable().optional(),
  reason: z.string().optional(),
}).superRefine((b, ctx) => {
  if (b.on) for (const [k, lang] of MESSAGES) { const r = message(lang).safeParse(b[k] ?? ""); if (!r.success) ctx.addIssue({ code: "custom", path: [k], message: r.error.issues[0]?.message ?? `Write the ${lang} message.` }); }
});

export type MaintenanceState = MaintenanceView & { reason: string | null; changedBy: string | null; changedAt: string | null };
export type MaintenanceHistory = { seq: string; on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: string | null; reason: string; actor: string; actorName: string | null; at: string }[];
/** PF-113 part 2 (concept BR-1, challenge M3): the console's band, for any signed-in staff member; no message, reason or who. */
export type MaintenanceIndicator = { on: boolean; estimatedEnd: string | null; known: boolean };
const iso = (d: unknown) => finiteDate(d)?.toISOString() ?? null;
/** One spelling for every time on an audit line (review Nit 2, breaker m3): the database's "+00:00" becomes "…Z". */
const isoText = (v: string | null | undefined) => (v ? iso(v) : null);
const plain = (v: MaintenanceView) => ({ on: v.on, messageEn: v.messageEn, messageFr: v.messageFr, estimatedEnd: iso(v.estimatedEnd) });
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
type Caller = Pick<SystemStaffContext, "staffId" | "name" | "keys">;

@Injectable()
export class PlatMaintenance {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">,
    @Inject(MAINTENANCE_PORT) private readonly messages: Pick<MessagePort<Tx>, "send" | "dispatch">, @Inject(MAINTENANCE_CACHE) private readonly cache: MaintenanceCache,
    @Inject(PlatformClock) private readonly clock: PlatformClock) {}
  private allowed(c: Caller | null | undefined) {
    if (!c || !c.keys.includes(TOGGLE_KEY)) forbidden("Only ExpatReady staff who may turn maintenance mode on or off can do this.", "MISSING_PERMISSION");
  }

  /** GET /api/system/maintenance: the whole state and the latest changes, newest first. PF-113 part 2 (challenge M1): who
   *  changed it by name (`changedByName`, each line's `actorName`), joined to our staff in the same read, so no
   *  "staff:<id>" reaches the screen; null for a seed or system actor, or a staff row that is gone. */
  async read(c: Caller): Promise<{ state: { on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: string | null; reason: string | null; changedBy: string | null; changedByName: string | null; changedAt: string | null }; history: MaintenanceHistory }> {
    this.allowed(c);
    const [s] = await this.db.$queryRaw<(Row & { reason: string | null; changed_by: string | null; changed_at: Date | null; by_name: string | null })[]>`SELECT m.*, st.display_name AS by_name
      FROM plat_maintenance_state() m LEFT JOIN plat_system_staff st ON m.changed_by = 'staff:' || st.id::text`;
    const h = await this.db.$queryRaw<(Row & { seq: bigint; reason: string; actor: string; at: Date; actor_name: string | null })[]>`SELECT e.*, st.display_name AS actor_name
      FROM plat_maintenance_history(50) e LEFT JOIN plat_system_staff st ON e.actor = 'staff:' || st.id::text ORDER BY e.seq DESC`;
    return {
      state: { ...plain(viewOf(s)), reason: s?.reason ?? null, changedBy: s?.changed_by ?? null, changedByName: s?.by_name ?? null, changedAt: iso(s?.changed_at ?? null) },
      history: h.map((e) => ({ seq: String(e.seq), on: e.is_on, messageEn: e.message_en, messageFr: e.message_fr, estimatedEnd: iso(e.estimated_end), reason: e.reason, actor: e.actor, actorName: e.actor_name ?? null, at: iso(e.at) ?? "" })),
    };
  }

  /** GET /api/system/maintenance/indicator (PF-113 part 2, BR-1; SA-12-22): on or off and the end, from this process's
   *  cache (no database read of its own); `known: false` until the cache has read the state once (UNKNOWN), never "on". */
  async indicator(): Promise<MaintenanceIndicator> {
    const v = await this.cache.get();
    return v.unknown ? { on: false, estimatedEnd: null, known: false } : { on: v.on, estimatedEnd: iso(v.estimatedEnd), known: true };
  }

  /** POST /api/system/maintenance { on, messageEn, messageFr, estimatedEnd?, reason }: 200 with the state as this call left
   *  it; 422 naming the field; 409 when nothing would change. */
  async set(c: Caller, line: CallLine | null, body: unknown): Promise<MaintenanceView & { estimatedEnd: Date | null }> {
    let queued: string[] = [];
    try {
      this.allowed(c);
      const p = SetBody.safeParse(body ?? {}), fields: Record<string, string> = p.success ? {} : fieldsOf(p.error);
      // The end's own checks join the same 422, so one answer names every field.
      const raw = body !== null && typeof body === "object" ? (body as { on?: unknown; estimatedEnd?: unknown }) : {};
      const end = raw.on === true && typeof raw.estimatedEnd === "string" && !fields.estimatedEnd ? new Date(raw.estimatedEnd) : null;
      if (end && end.getTime() <= this.clock.now()) fields.estimatedEnd = "The estimated end must be in the future.";
      else if (end && end.getTime() > this.clock.now() + END_MAX_DAYS * 86_400_000) fields.estimatedEnd = `The estimated end is at most ${END_MAX_DAYS} days from now.`;
      if (!p.success || Object.keys(fields).length) problem(FIELD_ERROR_STATUS, "Check the highlighted fields", "Some fields need a change. Nothing was changed.", { code: "MAINTENANCE_FIELDS", fields });
      const after: MaintenanceView = p.data.on ? { on: true, messageEn: message("English").parse(p.data.messageEn), messageFr: message("French").parse(p.data.messageFr), estimatedEnd: end } : { ...OFF };
      const reason = line?.reason ?? (typeof p.data.reason === "string" ? p.data.reason.trim() : "");
      if (!reason) problem(FIELD_ERROR_STATUS, "Check the highlighted fields", "Give the reason. Nothing was changed.", { code: "REASON_REQUIRED", fields: { reason: "This needs a written reason." } });
      const change = randomUUID();
      const done = await asBypass(MAINTENANCE_CHANGE, () => this.db.$transaction(async (tx) => {
        await touchPlatform(tx);
        const [r] = await tx.$queryRaw<{ result: string; prior: { on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: string | null } }[]>`
          SELECT result, prior FROM plat_maintenance_set(${after.on}, ${after.messageEn}, ${after.messageFr}, ${after.estimatedEnd}::timestamptz, ${reason}, ${`staff:${c.staffId}`})`;
        if (r.result === "SAME") problem(409, "Already so", `Maintenance mode is already ${after.on ? "on with these messages and this end" : "off"}; nothing was changed.`, { code: "SAME_STATE" });
        const [now] = await tx.$queryRaw<Row[]>`SELECT is_on, message_en, message_fr, estimated_end FROM plat_maintenance_current()`;
        const left = viewOf(now);
        if (line) await this.identity.audit({ ...line, target: { ...line.target, maintenance: { before: { ...r.prior, estimatedEnd: isoText(r.prior.estimatedEnd) }, after: plain(left) } }, outcome: "ALLOWED", code: null }, tx);
        return { left, owners: await this.owners(tx) };
      }));
      this.cache.put(done.left);
      queued = await this.notify(done.owners, change, done.left, c.name, reason);
      return done.left;
    } catch (e) {
      if (line) await this.identity.audit({ ...line, outcome: "REFUSED", code: codeOf(e) });
      throw e;
    } finally {
      // After the commit: the worker sends; a dispatch that fails is left to the outbox sweep (never sent twice).
      if (queued.length) await this.messages.dispatch(null, queued).catch(() => logPort.warn("maintenance_mail_dispatch_failed", { count: queued.length }));
    }
  }

  /** The Platform Owners' notices (SA-12-22), after the change has committed (review f-ba551dab): each in its own
   *  transaction, tried twice; one that still fails (a refused address, the file store down) is logged, never undoes the
   *  change, its event or its ALLOWED line, so the switch works during the very incident it is for. */
  private async notify(owners: { id: string; email: string }[], change: string, left: MaintenanceView, by: string, reason: string): Promise<string[]> {
    const ids: string[] = [];
    await asBypass(MAINTENANCE_CHANGE, async () => {
      for (const o of owners) {
        for (let tries = 1; tries <= 2; tries++) {
          try {
            const sent = await this.db.$transaction(async (tx) => { await touchPlatform(tx); return this.messages.send(tx, { platformAccount: true, channel: "EMAIL", class: "TRANSACTIONAL", address: o.email, idempotencyKey: `maintenance:${change}:${o.id}`, content: this.words(left, by, reason) }); });
            if (sent.state === "QUEUED") ids.push(sent.outboxId);
            break;
          } catch (e) {
            if (tries === 2) logPort.warn("maintenance_notice_failed", { staffId: o.id, change, error: e instanceof Error ? e.name : "error" });
          }
        }
      }
    });
    return ids;
  }

  /** Every active Platform Owner: an ACTIVE staff member with an open platform-owner grant. */
  private owners(tx: Tx) {
    return tx.$queryRaw<{ id: string; email: string }[]>`SELECT s.id::text AS id, s.email FROM plat_system_staff s
      WHERE s.status = 'ACTIVE' AND EXISTS (SELECT 1 FROM plat_system_role_grant g WHERE g.staff_id = s.id AND g.role_code = 'platform-owner' AND g.ended_at IS NULL) ORDER BY s.id`;
  }

  /** The Platform Owner's notice (SA-12-22). Sample wording. */
  private words(v: MaintenanceView, by: string, reason: string) {
    const lines = v.on
      ? ["Maintenance mode is ON: every firm and client page answers with the maintenance message until it is turned off.",
        `Estimated end: ${v.estimatedEnd ? v.estimatedEnd.toISOString() : "not given"}.`, `English message: ${v.messageEn}`, `French message: ${v.messageFr}`]
      : ["Maintenance mode is OFF: firms and clients can use ExpatReady again."];
    return { subject: v.on ? "ExpatReady maintenance mode is ON" : "ExpatReady maintenance mode is OFF", text: [...lines, `Changed by: ${by}.`, `Reason: ${reason}`, "You get this email because you are a Platform Owner."].join("\n") };
  }
}
