// PF-115 part 1 (R1.115; SA-12-17, SA-12-19, SA-12-27, SA-12-28, SA-7-10): ExpatReady's platform settings registry.
// The security settings, typed, checked on write, versioned and global only. Each key has a zod schema; a change is a new
// version checked by it; the newest version is the value; versions are never changed or deleted (the database refuses it:
// migration 20261203083300_shared__pf115_registry). Consumers read through PlatformSettingService.get
// (SA-12-19). Only system/platform-config:manage (the Platform Owner) changes or reverts a setting, after a step-up and with
// a reason (the guard checks the key and the step-up: routes.ts); system/platform-config:view reads them. No firm route
// or key reaches the registry.
// Each change writes one line in our staff's trail (plat_system_audit) with the old and new values: ALLOWED inside the
// change's transaction, or REFUSED with its code once the transaction is undone (as PF-4s's staff.ts). Never both.
import { HttpException, Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { FIELD_ERROR_STATUS, fieldsOf, plainIssue } from "../http/input.ts";
import { forbidden, problem, unauthorized } from "../identity/keys.ts";
import { lineText } from "../system-identity/guard.ts";
import { REASON_MAX, type SystemStaffContext } from "../system-identity/keys.ts";
import { SystemIdentity } from "../system-identity/service.ts";
import type { CallLine } from "../system-identity/staff.ts";

export const PLATFORM_CONFIG_MANAGE = "system/platform-config:manage";
export const PLATFORM_CONFIG_VIEW = "system/platform-config:view";

/** A lower-case domain name (labels of letters, digits and hyphens, a letter top level), at most 253 characters. */
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const APPROVED_DOMAINS = z.array(z.string({ error: "Each domain is text." }).regex(DOMAIN, "Each domain is a lower-case domain name, such as expatready.com."), { error: "A list of domain names." })
  .min(1, "Keep at least one approved domain.").max(50, "At most 50 domains.")   // 50: Sample (no requirement gives one)
  .refine((d) => new Set(d).size === d.length, "Each domain once.");
/** QA-890, QA-891: the rule as an instruction, naming the absolute minutes it must stay under. */
export const idleAboveWords = (absolute: number) => `The idle minutes must be fewer than the absolute minutes (${absolute}).`;
const AUTO_LOGOUT = z.strictObject({
  // Limits Sample, as PF-116 states them (the requirements give none).
  idleMinutes: z.number({ error: "Minutes, a whole number." }).int("Minutes, a whole number.").min(5, "At least 5 minutes.").max(240, "At most 240 minutes."),
  absoluteMinutes: z.number({ error: "Minutes, a whole number." }).int("Minutes, a whole number.").min(60, "At least 60 minutes.").max(1440, "At most 1,440 minutes (24 hours)."),
  mode: z.enum(["ENFORCED", "DISABLED"], { error: "ENFORCED or DISABLED." }),
}, { error: "The idle minutes, the absolute minutes and the mode." }).superRefine((v, c) => { if (v.idleMinutes >= v.absoluteMinutes) c.addIssue({ code: "custom", path: ["idleMinutes"], message: idleAboveWords(v.absoluteMinutes) }); });

/** The registry's keys: each one's name a person reads and its schema (SA-12-17: the security settings only). */
export const PLATFORM_SETTINGS = Object.freeze({
  "staff.approved_email_domains": { name: "Approved email domains for our staff", schema: APPROVED_DOMAINS },
  "staff.auto_logout": { name: "Staff auto-logout", schema: AUTO_LOGOUT },
});
export type PlatformSettingKey = keyof typeof PLATFORM_SETTINGS;
export type PlatformSettingValue<K extends PlatformSettingKey> = z.output<(typeof PLATFORM_SETTINGS)[K]["schema"]>;

const REASON = z.string({ error: "A reason is text." }).max(REASON_MAX * 4).optional();
/** STANDARDS §1 [M] optimistic concurrency (Code Review f-7c620fa6): the version the caller saw; a stale one is a 409 with the current. */
const SEEN = z.number({ error: "The version you saw (expectedVersion)." }).int("The version you saw (expectedVersion).").min(1, "The version you saw (expectedVersion).").max(2_147_483_647, "The version you saw (expectedVersion).");
const ChangeBody = z.strictObject({ value: z.unknown(), expectedVersion: SEEN, reason: REASON });
const RevertBody = z.strictObject({ version: z.number({ error: "A version number." }).int("A version number.").min(1, "A version number.").max(2_147_483_647, "No such version."), expectedVersion: SEEN, reason: REASON });   // breaker m2: a database integer

/** A rule of the deployment on a key's value, beyond its schema (PF-116: no DISABLED auto-logout in production, SA-12-29):
 *  the field and its words, or null. Provided by the feature that owns the rule (features/platform-staff-timeout.ts). */
export const PLATFORM_SETTING_RULES = Symbol("PlatformSettingRules");
export type PlatformSettingRule = { key: PlatformSettingKey; check(value: unknown): { field: string; words: string } | null };

export type SettingVersionView = { version: number; value: unknown; changedBy: string; changedByName: string; at: string; reason: string; revertOf: number | null };
type Tx = Prisma.TransactionClient;
type Row = { version: number; value: Prisma.JsonValue; changedBy: string; changedByName: string; at: Date; reason: string; revertOf: number | null };
const view = (r: Row): SettingVersionView => ({ version: r.version, value: r.value, changedBy: r.changedBy, changedByName: r.changedByName, at: r.at.toISOString(), reason: r.reason, revertOf: r.revertOf });
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
const isKey = (k: string): k is PlatformSettingKey => Object.hasOwn(PLATFORM_SETTINGS, k);
/** The same value, whatever order the database gives an object's keys in (breaker m1). */
const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable((v as Record<string, unknown>)[k])])) : v;
const same = (a: unknown, b: unknown) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

/** One 422 naming every field that needs a change (the value's own, the reason), nothing written. */
function refuseFields(fields: Record<string, string>): never {
  const n = Object.keys(fields).length, onlyReason = n === 1 && "reason" in fields;
  return problem(FIELD_ERROR_STATUS, "Check the details", `${n === 1 ? "One field needs" : `${n} fields need`} a change: ${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ").slice(0, 600)} Nothing was saved.`, { code: onlyReason ? "REASON_REQUIRED" : "INVALID", fields });
}

/** Someone changed the setting since the caller read it: 409 with the current version and value, nothing written. */
function stale(current: { version: number; value: unknown }, seen: number) {
  if (seen !== current.version) problem(409, "Changed since you opened it", `This setting is now at version ${current.version} (you saw version ${seen}). Look at the current value and try again. Nothing was saved.`, { code: "STALE_VERSION", current: { version: current.version, value: current.value } });
}

@Injectable()
export class PlatformSettingService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">,
    @Optional() @Inject(PLATFORM_SETTING_RULES) private readonly rules: PlatformSettingRule[] = []) {}

  /** The deployment's rules on this key's value (PF-116), or null. */
  private ruleOf(key: string, value: unknown) {
    for (const r of this.rules ?? []) if (r.key === key) { const out = r.check(value); if (out) return out; }
    return null;
  }

  /** SA-12-19: a setting's current value (its newest version), checked again by its schema. An unknown key, or a key with
   *  no version, is an error, never a silent default. */
  async get<K extends PlatformSettingKey>(key: K): Promise<PlatformSettingValue<K>> {
    if (!isKey(key)) throw new Error(`PlatformSettingService.get: no platform setting ${String(key)}`);
    const r = await this.db.platSettingVersion.findFirst({ where: { key }, orderBy: { version: "desc" }, select: { value: true } });
    if (!r) throw new Error(`PlatformSettingService.get: ${key} has no version`);
    return PLATFORM_SETTINGS[key].schema.parse(r.value) as PlatformSettingValue<K>;
  }

  /** GET /api/system/platform-settings: every setting, its current value and its versions newest first. */
  async list(c: Pick<SystemStaffContext, "keys">) {
    if (!c.keys.includes(PLATFORM_CONFIG_VIEW) && !c.keys.includes(PLATFORM_CONFIG_MANAGE)) forbidden(`Your roles do not include the permission this needs (${PLATFORM_CONFIG_VIEW}).`, "MISSING_PERMISSION");
    const rows = await this.db.platSettingVersion.findMany({ orderBy: [{ key: "asc" }, { version: "desc" }] });
    return { settings: (Object.keys(PLATFORM_SETTINGS) as PlatformSettingKey[]).map((key) => {
      const versions = rows.filter((r) => r.key === key).map(view);
      // Breaker m4: a current value that fails its schema is shown flagged, never passed off as good.
      const valid = versions.length ? PLATFORM_SETTINGS[key].schema.safeParse(versions[0].value).success : false;
      return { key, name: PLATFORM_SETTINGS[key].name, version: versions[0]?.version ?? null, value: versions[0]?.value ?? null, valid, versions, canChange: c.keys.includes(PLATFORM_CONFIG_MANAGE) };
    }) };
  }

  /** PUT /api/system/platform-settings/:key { value, expectedVersion, reason }: a new version checked by the key's schema. */
  change(actor: SystemStaffContext, line: CallLine, key: string, input: unknown) {
    return this.write(actor, line, key, async (tx, current) => {
      const b = ChangeBody.safeParse(input), fields: Record<string, string> = b.success ? {} : fieldsOf(b.error);
      // QA-882 (b): the value is read whether or not the other fields pass, so one 422 names it with them (PF-28).
      const raw = input !== null && typeof input === "object" && !Array.isArray(input) && Object.hasOwn(input, "value") ? (input as { value: unknown }).value : undefined;
      if (raw === undefined) fields.value ??= "Give the new value.";
      else {
        // Parsed under its own name, so each field is named from `value` (value, value.0, value.idleMinutes).
        // Review n1: each field in the schema's own words (plainIssue keeps a message set on the schema; others get the one rule's).
        const v = isKey(key) ? z.object({ value: PLATFORM_SETTINGS[key].schema }).safeParse({ value: raw }, { error: plainIssue }) : null;
        // Review n7: an unknown field inside the value is named on its own (value.foo), as fieldsOf names one.
        const put = (k: string, m: string) => { if (!Object.hasOwn(fields, k) && Object.keys(fields).length < 20) fields[k.slice(0, 64)] = m; };
        if (v && !v.success) for (const i of v.error.issues) {
          if (i.code === "unrecognized_keys") for (const u of i.keys) put([...i.path, u].map(String).join("."), "This field is not allowed here.");
          else put(i.path.map(String).join("."), i.message);
        }
        else if (v?.success) { const r = this.ruleOf(key, raw); if (r) fields[r.field] = r.words; }
      }
      if (!line.reason && !fields.reason) fields.reason = `This needs a written reason (up to ${REASON_MAX} characters).`;
      if (Object.keys(fields).length) refuseFields(fields);
      stale(current, (b.data as { expectedVersion: number }).expectedVersion);
      const value = PLATFORM_SETTINGS[key as PlatformSettingKey].schema.parse((b.data as { value: unknown }).value);
      if (same(value, current.value)) problem(409, "Nothing to change", `This is already the setting's value (version ${current.version}). Nothing was saved.`, { code: "SAME_VALUE" });
      return { value, revertOf: null };
    });
  }

  /** POST /api/system/platform-settings/:key/revert { version, expectedVersion, reason }: "Revert to version N" writes a new version holding
   *  N's value; N and every other version stay as they were. */
  revert(actor: SystemStaffContext, line: CallLine, key: string, input: unknown) {
    return this.write(actor, line, key, async (tx, current) => {
      const b = RevertBody.safeParse(input), fields: Record<string, string> = b.success ? {} : fieldsOf(b.error);
      if (!line.reason && !fields.reason) fields.reason = `This needs a written reason (up to ${REASON_MAX} characters).`;
      if (Object.keys(fields).length) refuseFields(fields);
      stale(current, (b.data as { expectedVersion: number }).expectedVersion);
      const n = (b.data as { version: number }).version;
      const to = await tx.platSettingVersion.findUnique({ where: { key_version: { key, version: n } }, select: { value: true } });
      if (!to) problem(404, "Not found", `This setting has no version ${n}.`, { code: "VERSION_NOT_FOUND" });
      if (n === current.version) problem(409, "Nothing to change", `Version ${n} is already the setting's value. Nothing was saved.`, { code: "SAME_VALUE" });
      // A value written under an older schema is checked again before it becomes the value (breaker m3: in words, not a 500).
      const checked = PLATFORM_SETTINGS[key as PlatformSettingKey].schema.safeParse(to!.value);
      if (!checked.success) problem(409, "Cannot revert to this version", `Version ${n} no longer passes this setting's rules. Nothing was saved.`, { code: "VERSION_NOT_VALID" });
      const value = checked.data;
      const rule = this.ruleOf(key, value);
      if (rule) problem(409, "Cannot revert to this version", `Version ${n} is not allowed here: ${rule.words} Nothing was saved.`, { code: "VERSION_NOT_ALLOWED", field: rule.field });
      if (same(value, current.value)) problem(409, "Nothing to change", `Version ${n}'s value is already the setting's value. Nothing was saved.`, { code: "SAME_VALUE" });
      return { value, revertOf: n };
    });
  }

  /** One change: the key's lock, its newest version, the new version and its ALLOWED line; or one REFUSED line. */
  private async write(actor: SystemStaffContext, line: CallLine, key: string, decide: (tx: Tx, current: { version: number; value: unknown }) => Promise<{ value: unknown; revertOf: number | null }>) {
    try {
      return await this.db.$transaction(async (tx) => {
        if (!isKey(key)) problem(404, "Not found", "No such platform setting.", { code: "SETTING_NOT_FOUND" });
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext(${key}))`;   // one change of a key at a time
        // Breaker m5 (as PF-4s's staff.ts): the actor checked again under the lock: active, sessions not ended, still an Owner.
        const me = await tx.platSystemStaff.findUnique({ where: { id: actor.staffId }, select: { status: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (me?.status !== "ACTIVE" || (me.sessionsEndedAt && actor.authTime * 1000 <= me.sessionsEndedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        const roles = me.grants.map((g) => g.roleCode);
        const held = roles.length ? await tx.platSystemRolePermission.count({ where: { roleCode: { in: roles }, permissionKey: PLATFORM_CONFIG_MANAGE } }) : 0;
        if (!held) forbidden(`Your roles do not include the permission this needs (${PLATFORM_CONFIG_MANAGE}).`, "MISSING_PERMISSION");
        const cur = await tx.platSettingVersion.findFirst({ where: { key }, orderBy: { version: "desc" }, select: { version: true, value: true } });
        if (!cur) throw new Error(`PF-115: ${key} has no version`);
        const next = await decide(tx, cur);
        const row = await tx.platSettingVersion.create({ data: { key, version: cur.version + 1, value: next.value as Prisma.InputJsonValue, changedBy: `staff:${actor.staffId}`, changedByName: actor.name, reason: line.reason!, revertOf: next.revertOf } });
        await this.identity.audit({ ...line, target: { ...line.target, setting: lineText(key, 200), version: row.version, ...(next.revertOf ? { revertOf: next.revertOf } : {}), before: { version: cur.version, value: cur.value }, after: { version: row.version, value: next.value } }, outcome: "ALLOWED", code: null }, tx);
        return { key, name: PLATFORM_SETTINGS[key].name, ...view(row) };
      });
    } catch (e) {
      await this.identity.audit({ ...line, target: { ...line.target, setting: lineText(key, 200) }, outcome: "REFUSED", code: codeOf(e) });   // fail-closed: if it cannot be written, that error is the answer
      throw e;
    }
  }
}
