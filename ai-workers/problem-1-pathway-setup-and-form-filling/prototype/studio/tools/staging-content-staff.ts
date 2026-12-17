// STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): the rows of IJ-4's three content staff (author, reviewer,
// approver) on staging, linked to their users in staging's OWN-STAFF Cognito pool. Run inside one task of the
// service's own task definition by tools/staging-content-staff.sh (the job makes the pool users and keeps their sign-ins
// in xr/staging/CONTENT_STAFF; this task sees no password, key or token, only each person's pool `sub`):
//   tsx --tsconfig api/tsconfig.json tools/staging-content-staff.ts --in-task --expect-pool <pool id> \
//     --staff <alias>=<sub>[,<alias>=<sub>...] [--dry-run]
// Refused unless this process's own settings say PLATFORM_ENVIRONMENT=test, PLATFORM_SYSTEM_IDENTITY=cognito and
// PLATFORM_SYSTEM_COGNITO_USER_POOL_ID = --expect-pool (the job reads the stack's own-staff pool from the stack, never
// from this task), and unless every --staff address is a plus-alias +author, +reviewer or +approver of one address
// (STAGING-PRODUCTION-READY, founder D1 "My address + role", 17 Dec; the tech lead, Lead 8 on #7522: the job reads that
// address from the staging Owner's secret; an example.com address is refused). For each person: a plat_system_staff row
// (named by its role word, web/src/lib/simulated-people.ts: "Configuration author", "Content reviewer", "Approver";
// ACTIVE, identity_subject = their pool `sub`) and an open grant of their one content role. Idempotent: what is there is kept; what is missing is added. Never changes another role,
// a deactivated person, or a row linked to another pool user (those are refused: the tech lead decides). --dry-run reads
// only (a person not yet in the pool may be given as <email>= with no sub). No sign-in happens here: the guard verifies
// a pool token by `sub` (system-identity/service.ts), so this link is what makes their sign-in theirs.
// STAGING-SAMPLE-DOMAIN (Lead 4, 15 Dec): before the people are made, when PLATFORM_ENVIRONMENT=test and the aliases'
// domain (STAGING-PRODUCTION-READY: it was the Sample expatready.example.com) is missing from staff.approved_email_domains (PF-115; the guard refuses their sessions without
// it, SA-12-28), this task appends a NEW version of that setting (write-once: no version is ever edited): the old list
// plus that domain, under the registry's own key lock (it orders this write after any writer already
// holding it; a version that lands while this run waits makes its insert fail, refused in words, exit 2, nothing
// written, rerun) and checked by the key's own schema, signed
// system:staging-content-staff with the reason 'Sample content staff on staging (STAGING-SAMPLE-DOMAIN)', in the same
// transaction as the people (a refusal writes neither). No line in our staff's trail: it takes only our staff as the actor.
// A dry run only prints 'Would add the aliases' domain to staff.approved_email_domains (version N+1)'; a rerun changes
// nothing; PLATFORM_ENVIRONMENT=production, or anything other than test (also one the settings loader refuses, such as
// Test or none), is refused in words, exit 2, and writes nothing.
// Prints counts, role words and +suffixes only: never an address, a domain or a sub (the job prints this task's log). Exit 0 done (or, dry, nothing refused), 2 refused, 1 an error.
import type { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";
import { Db } from "../api/src/core.ts";
import { ConfigRefused, platformConfig } from "../api/src/platform/config/settings.ts";
import { PLATFORM_SETTINGS } from "../api/src/platform/platform-settings/service.ts";

/** IJ-4's three content staff on staging: their alias suffix, their role word as name (web/src/lib/simulated-people.ts
 *  user-A, user-C, user-B; the tech lead, Lead 8 on #7522), their one content role. */
export const CONTENT_STAFF = Object.freeze([
  { suffix: "author", displayName: "Configuration author", role: "platform-content-author" },
  { suffix: "reviewer", displayName: "Content reviewer", role: "platform-content-reviewer" },
  { suffix: "approver", displayName: "Approver", role: "platform-content-approver" },
] as const);
/** The +<suffix> alias of an address (its own +tag dropped first). */
export const aliasOf = (base: string, suffix: string) => { const [l, d] = base.toLowerCase().split("@"); return `${l.split("+")[0]}+${suffix}@${d}`; };
const ALIAS = /^([a-z0-9._%-]{1,64})\+([a-z]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/;
/** STAGING-SAMPLE-DOMAIN: how the version this task adds is signed. */
export const DOMAINS_KEY = "staff.approved_email_domains";
export const SYSTEM_WHO = { changedBy: "system:staging-content-staff", changedByName: "Staging content-staff task", reason: "Sample content staff on staging (STAGING-SAMPLE-DOMAIN)" } as const;
/** A Cognito `sub` (a UUID). */
const SUB = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type Args = { expectPool: string; domain: string; staff: { email: string; suffix: string; sub: string | null }[]; dryRun: boolean };
/** The arguments, or the usage words. Any argument starting with "-" that is not a known flag is refused (a
 *  "-dry-run" never becomes a real run, as first-owner.ts break B9). */
export function argsOf(argv: string[]): Args | string {
  const usage = "usage: staging-content-staff.ts --in-task --expect-pool <pool id> --staff <alias>=<sub>[,<alias>=<sub>...] [--dry-run]";
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--in-task", "--expect-pool", "--staff", "--dry-run"]);
  if (!argv.includes("--in-task") || argv.some((a) => a.startsWith("-") && !known.has(a))) return usage;
  const expectPool = value("--expect-pool"), list = value("--staff"), dryRun = argv.includes("--dry-run");
  if (!expectPool || !list) return usage;
  const staff: Args["staff"] = [];
  let base = "";
  for (const [n, part] of list.split(",").entries()) {
    const at = part.indexOf("=");
    if (at <= 0) return usage;
    const email = part.slice(0, at).trim().toLowerCase(), sub = part.slice(at + 1).trim().toLowerCase();
    const m = ALIAS.exec(email), who = m ? `+${m[2]}` : `address ${n + 1}`;   // never the address itself
    if (!m || !CONTENT_STAFF.some((p) => p.suffix === m[2])) return `Refused: ${who} is not a +author, +reviewer or +approver alias of one address.`;
    if (base && base !== `${m[1]}@${m[3]}`) return `Refused: ${who} is an alias of another address than the others.`;
    base = `${m[1]}@${m[3]}`;
    if (/(^|\.)example\.com$/.test(m[3])) return `Refused: ${who} is on a Sample example.com address: D1 needs the founder's own address (the tech lead).`;
    if (staff.some((s) => s.suffix === m[2])) return `Refused: ${who} is named twice.`;
    if (sub ? !SUB.test(sub) : !dryRun) return `Refused: ${who} needs its pool user's sub (a UUID)${dryRun ? "" : "; only --dry-run takes <alias>= with none"}.`;
    staff.push({ email, suffix: m[2], sub: sub || null });
  }
  if (new Set(staff.filter((s) => s.sub).map((s) => s.sub)).size !== staff.filter((s) => s.sub).length) return "Refused: two people are given one pool sub.";
  return { expectPool, domain: base.split("@")[1], staff, dryRun };
}

type Settings = { environment: string; systemIdentity: { via: string; userPoolId?: string | null } };
/** Why this process may not link our staff, from its own settings (never from a flag alone), else null. */
export function settingsRefusal(c: Settings, expectPool: string): string | null {
  if (c.environment !== "test") return `Refused: this runs only where PLATFORM_ENVIRONMENT is test (staging); here it is ${c.environment}.`;
  if (c.systemIdentity.via !== "cognito") return "Refused: this task does not sign our own staff in with Cognito (PLATFORM_SYSTEM_IDENTITY is not cognito): deploy the stack first.";
  if (!c.systemIdentity.userPoolId || c.systemIdentity.userPoolId !== expectPool) return "Refused: this task's own-staff pool (PLATFORM_SYSTEM_COGNITO_USER_POOL_ID) is not the staging stack's own-staff pool given as --expect-pool.";
  return null;
}

export type Result = { code: 0 | 1 | 2; lines: string[] };
/** A concurrent write that undid this run's transaction: a unique key taken meanwhile, or a serialization or write conflict. */
export function raced(e: unknown): boolean {
  const code = (e as { code?: unknown })?.code, meta = JSON.stringify((e as { meta?: unknown })?.meta ?? "");
  return code === "P2002" || code === "P2034" || /\b(40001|40P01)\b/.test(meta) || /could not serialize access/.test(e instanceof Error ? e.message : "");
}
type DbLike = Pick<PrismaClient, "platSystemStaff" | "platSystemRoleGrant" | "platSettingVersion" | "$transaction">;

/** The rows made or checked (or, dry, what would be). Read and written in one serializable transaction (break m3: a row
 *  deactivated or granted between the read and the write fails the run instead); any refusal writes nothing. */
export async function linkContentStaff(db: DbLike, c: Settings, a: Args): Promise<Result> {
  const settings = settingsRefusal(c, a.expectPool);
  if (settings) return { code: 2, lines: [settings] };
  const lines: string[] = [];
  let refused: string[] | null;
  try {
  refused = await db.$transaction(async (db) => {   // db: the transaction
    // STAGING-SAMPLE-DOMAIN: the registry's own key lock (PlatformSettingService.write's), a real run only. Under
    // Serializable this first statement also takes the transaction's snapshot, BEFORE it waits for the lock (review I1): a
    // version another writer commits while this waits is not seen below, so this run's insert of the same number fails on
    // the unique index (or a write conflict). That failure is answered below as a refusal in words, exit 2, nothing
    // written; a rerun reads the new version. The lock orders this write after any writer already holding it.
    if (!a.dryRun) await db.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_setting_version'), hashtext(${DOMAINS_KEY}))`;
    const refusals: string[] = [];
    type Plan = { email: string; suffix: string; sub: string | null; name: string; role: string; staffId: string | null; setSubject: boolean; addGrant: boolean };
    const plans: Plan[] = [];
    for (const s of a.staff) {
      const p = CONTENT_STAFF.find((x) => x.suffix === s.suffix)!, who = `+${s.suffix} (${p.displayName})`;
      const row = await db.platSystemStaff.findUnique({ where: { email: s.email }, select: { id: true, status: true, identitySubject: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
      const taken = s.sub ? await db.platSystemStaff.findUnique({ where: { identitySubject: s.sub }, select: { email: true } }) : null;
      if (taken && taken.email !== s.email) { refusals.push(`Refused: ${who}: its pool user is already linked to another staff member; nothing changed (the tech lead decides).`); continue; }
      if (!row) { plans.push({ ...s, name: p.displayName, role: p.role, staffId: null, setSubject: false, addGrant: false }); continue; }
      if (String(row.status) !== "ACTIVE") { refusals.push(`Refused: ${who} is on our staff but not active; nothing changed (a Platform Owner reactivates, or the tech lead decides).`); continue; }
      if (row.identitySubject && s.sub && row.identitySubject !== s.sub) { refusals.push(`Refused: ${who} is linked to another pool user; nothing changed (the tech lead decides).`); continue; }
      // break M1: a row holding any other open role is never adopted (its pool user's password sits in a secret CI reads)
      const others = row.grants.map((g) => g.roleCode).filter((r) => r !== p.role);
      if (others.length) { refusals.push(`Refused: ${who} holds another role (${others.sort().join(", ")}); only its one content role may be linked to the job's pool user; nothing changed (the tech lead decides).`); continue; }
      if (row.identitySubject && !s.sub) { refusals.push(`Refused: ${who} is already linked to a pool user, but the job found none in the pool; nothing changed (the tech lead decides).`); continue; }
      plans.push({ ...s, name: p.displayName, role: p.role, staffId: row.id, setSubject: !row.identitySubject, addGrant: !row.grants.some((g) => g.roleCode === p.role) });
    }
    // STAGING-SAMPLE-DOMAIN: the aliases' domain on the approved staff domains; the newest version checked by the key's schema.
    // A guard for any later caller: settingsRefusal above already refuses every environment but test (review N1).
    if (c.environment !== "test") refusals.push(`Refused: ${DOMAINS_KEY} is changed by this task only where PLATFORM_ENVIRONMENT is test (staging); nothing changed.`);
    const cur = await db.platSettingVersion.findFirst({ where: { key: DOMAINS_KEY }, orderBy: { version: "desc" }, select: { version: true, value: true } });
    const schema = PLATFORM_SETTINGS[DOMAINS_KEY].schema, now = cur ? schema.safeParse(cur.value) : null;
    let addDomain: { version: number; value: string[] } | null = null;
    if (!cur || !now?.success) refusals.push(`Refused: ${DOMAINS_KEY}'s newest version ${cur ? `(${cur.version}) does not pass its rules` : "is missing"}; nothing changed (the tech lead decides).`);
    else if (!now.data.some((d) => d === a.domain)) {   // an exact list entry (CodeQL: no substring test)
      const next = schema.safeParse([...now.data, a.domain]);
      if (!next.success) refusals.push(`Refused: the aliases' domain cannot join ${DOMAINS_KEY} (${next.error.issues[0]?.message ?? "its rules refuse it"}); nothing changed (the tech lead decides).`);
      else addDomain = { version: cur.version + 1, value: next.data };
    }
    if (refusals.length) return refusals;
    if (addDomain) {
      if (!a.dryRun) await db.platSettingVersion.create({ data: { key: DOMAINS_KEY, version: addDomain.version, value: addDomain.value, ...SYSTEM_WHO }, select: { id: true } });
      lines.push(`${a.dryRun ? "Would add" : "Added"} the aliases' domain to ${DOMAINS_KEY} (version ${addDomain.version})${a.dryRun ? "" : `, signed ${SYSTEM_WHO.changedBy}: done`}`);
    } else lines.push(`The aliases' domain is already on ${DOMAINS_KEY} (version ${cur!.version}); nothing changed`);
    if (!a.dryRun) {
        for (const p of plans) {
        if (p.staffId === null) await db.platSystemStaff.create({ data: { email: p.email, displayName: p.name, identitySubject: p.sub, grants: { create: [{ roleCode: p.role }] } }, select: { id: true } });
        else {
          if (p.setSubject) await db.platSystemStaff.update({ where: { id: p.staffId }, data: { identitySubject: p.sub }, select: { id: true } });
          if (p.addGrant) await db.platSystemRoleGrant.create({ data: { staffId: p.staffId, roleCode: p.role }, select: { id: true } });
        }
      }
    }
    for (const p of plans) {
      const todo = p.staffId === null ? `add +${p.suffix} (${p.name}, ${p.role})` : [p.setSubject && `link +${p.suffix} (${p.name}) to its pool user`, p.addGrant && `grant +${p.suffix} (${p.name}) ${p.role}`].filter(Boolean).join(" and ");
      lines.push(todo ? `${a.dryRun ? "Would " : ""}${todo}${a.dryRun ? "" : ": done"}` : `+${p.suffix} (${p.name}): already here, active, linked to its pool user, holding ${p.role}; nothing changed`);
    }
    return null;
  }, { isolationLevel: "Serializable" });
  } catch (e) {
    // review I1, break m1/m2: another run or a Platform Owner's change landed while this ran (the unique index, P2002, or
    // a serialization or write conflict, P2034 / 40001): the whole transaction is undone, so nothing was written
    if (!raced(e)) throw e;
    return { code: 2, lines: [`Refused: ${DOMAINS_KEY} or these people changed while this ran (another run or a Platform Owner's change landed first); nothing changed: run it again.`] };
  }
  if (refused) return { code: 2, lines: refused };
  return { code: 0, lines };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = argsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const db = new Db();
  try {
    let c: ReturnType<typeof platformConfig>;
    // break m3: settings the loader refuses (PLATFORM_ENVIRONMENT=Test, none, ...) are refused in words, exit 2, before any read
    try { c = platformConfig(); } catch (e) {
      if (!(e instanceof ConfigRefused)) throw e;
      console.error(`Refused: this runs only where PLATFORM_ENVIRONMENT is test (staging), and this task's settings do not load as that (PLATFORM_ENVIRONMENT=${JSON.stringify(process.env.PLATFORM_ENVIRONMENT ?? null)}); nothing changed.`);
      process.exitCode = 2; await db.$disconnect(); process.exit(2);
    }
    const r = await linkContentStaff(db, { environment: c.environment, systemIdentity: { via: c.systemIdentity.via, userPoolId: c.systemIdentity.userPoolId ?? null } }, args);
    for (const l of r.lines) (r.code === 0 ? console.log : console.error)(l);
    process.exitCode = r.code;
  } catch (e) {
    console.error(`staging-content-staff failed (${e instanceof Error ? e.name : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}
