// SA1-COUNTRY (R1.84, R1.19; CR-571): the countries ExpatReady serves. One record per country (plat_country, migration
// 20261211053000_platform-country__sa1_country): its permanent ISO code, name, currency, one official time zone, its
// languages (English required) and its status, DRAFT then ACTIVE (Suspended: a later row, SA1-D1).
//   * read (system/country:view, every staff role): the countries, and for each whether a pack release is published;
//   * activate (system/country:manage, the Platform Owner): refused with a plain reason unless a pack release is
//     published (a pack_version, released, holding at least one configuration release); an Active country answers 409;
//   * sign-up and our console's private sign-up links ask `openForSignUp`: only an Active country opens (422 otherwise).
// Each change writes one line in our staff's trail (plat_system_audit) with the before and after: ALLOWED inside the
// change's transaction, or REFUSED with its code once the transaction is undone (as PF-115's registry). Never both.
// Today there is one pack (the shared draft's releases): it is Canada's, so a published release opens Canada. A pack per
// country is a later row (Unconfirmed: the PR's Question 2).
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { Db } from "../../core.ts";
import { problem } from "../identity/keys.ts";
import type { SystemStaffContext } from "../system-identity/keys.ts";
import { SystemIdentity } from "../system-identity/service.ts";
import type { CallLine } from "../system-identity/staff.ts";

export const COUNTRY_MANAGE = "system/country:manage";
export const COUNTRY_VIEW = "system/country:view";
/** The sign-up door's words for a country that is not Active (or not ours at all). */
export const NOT_OPEN = "This country is not open for sign-up.";

type Tx = Prisma.TransactionClient;
type Reader = Pick<PrismaClient, "platCountry" | "$queryRaw"> | Tx;
export type CountryStatus = "DRAFT" | "ACTIVE";
export type CountryView = { code: string; name: string; currency: string; timeZone: string; languages: string[]; status: CountryStatus; activatedAt: string | null; activatedBy: string | null; releasePublished: boolean };
type Row = { code: string; name: string; currency: string; timeZone: string; languages: string[]; status: string; activatedAt: Date | null; activatedBy: string | null };

const view = (r: Row, releasePublished: boolean): CountryView => ({ code: r.code, name: r.name, currency: r.currency, timeZone: r.timeZone, languages: r.languages, status: r.status as CountryStatus, activatedAt: r.activatedAt?.toISOString() ?? null, activatedBy: r.activatedBy, releasePublished });
const snapshot = (r: Row) => ({ status: r.status, activatedAt: r.activatedAt?.toISOString() ?? null, activatedBy: r.activatedBy });
const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
/** An ISO 3166-1 alpha-2 code as the routes take it: two letters, any case; anything else is no country. */
const CODE = /^[A-Za-z]{2}$/;

/** A pack release is published: a released pack version (not dated ahead) holding at least one configuration release. */
export async function releasePublished(db: Reader): Promise<boolean> {
  const r = await (db as Tx).$queryRaw<{ ok: boolean }[]>`select exists (select 1 from pack_version p where p.released_at <= now() and exists (select 1 from config_release c where c.pack_version_id = p.id)) as ok`;
  return r[0]?.ok === true;
}

/** Sign-up's and the private links' one question: is this country Active? (A code that is no country is not open.) */
export async function openForSignUp(db: Reader, code: string): Promise<boolean> {
  if (!/^[A-Z]{2}$/.test(code)) return false;
  const c = await (db as Tx).platCountry.findUnique({ where: { code }, select: { status: true } });
  return c?.status === "ACTIVE";
}

/** The Active countries, by name (the sign-up form's list). */
export async function activeCountries(db: Reader) {
  return (db as Tx).platCountry.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" }, select: { code: true, name: true } });
}

/** A country that does not exist yet, created DRAFT (a country added after Canada starts here; sample and test seeds). The
 *  currency and the time zone are checked against the runtime's own lists (picked, never typed). An existing code is left
 *  as it is. */
export async function seedCountry(db: Reader, c: { code: string; name: string; currency: string; timeZone: string; languages: string[] }) {
  if (!/^[A-Z]{2}$/.test(c.code)) throw new Error(`seedCountry: ${c.code} is not an ISO 3166-1 alpha-2 code`);
  if (!Intl.supportedValuesOf("currency").includes(c.currency)) throw new Error(`seedCountry: ${c.currency} is not an ISO 4217 currency`);
  if (!Intl.supportedValuesOf("timeZone").includes(c.timeZone)) throw new Error(`seedCountry: ${c.timeZone} is not an IANA time zone`);
  if (!c.languages.includes("en")) throw new Error("seedCountry: English is one of the languages");
  return (db as Tx).platCountry.upsert({ where: { code: c.code }, update: {}, create: { ...c, status: "DRAFT" } });
}

@Injectable()
export class CountryService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">) {}

  /** GET /api/system/countries: every country by name, whether a pack release is published, and whether the caller may
   *  activate one. */
  async list(c: Pick<SystemStaffContext, "keys">) {
    const [rows, published] = await Promise.all([this.db.platCountry.findMany({ orderBy: { name: "asc" } }), releasePublished(this.db)]);
    return { countries: rows.map((r) => view(r, published)), canActivate: c.keys.includes(COUNTRY_MANAGE) };
  }

  /** GET /api/system/countries/:code */
  async one(code: string) {
    const r = CODE.test(code) ? await this.db.platCountry.findUnique({ where: { code: code.toUpperCase() } }) : null;
    if (!r) problem(404, "Not found", "No such country.", { code: "COUNTRY_NOT_FOUND" });
    return view(r!, await releasePublished(this.db));
  }

  /** POST /api/system/countries/:code/activate: DRAFT → ACTIVE, only with a published pack release. */
  async activate(actor: SystemStaffContext, line: CallLine, code: string) {
    const key = CODE.test(code) ? code.toUpperCase() : code.slice(0, 8);
    try {
      return await this.db.$transaction(async (tx) => {
        const rows = CODE.test(code) ? await tx.$queryRaw<{ code: string }[]>`select code from plat_country where code = ${key} for update` : [];
        if (!rows.length) problem(404, "Not found", "No such country.", { code: "COUNTRY_NOT_FOUND" });
        const before = (await tx.platCountry.findUnique({ where: { code: key } }))!;
        if (before.status === "ACTIVE") problem(409, "Already active", `${before.name} is already active. Nothing changed.`, { code: "ALREADY_ACTIVE" });
        if (!(await releasePublished(tx))) problem(409, "Not ready to activate", `${before.name} cannot be activated yet: no pack release is published. Publish a release in the Pathway Configurator first. Nothing changed.`, { code: "NO_PUBLISHED_RELEASE" });
        const after = await tx.platCountry.update({ where: { code: key }, data: { status: "ACTIVE", activatedAt: new Date(), activatedBy: `staff:${actor.staffId}` } });
        await this.identity.audit({ ...line, target: { ...line.target, country: key, before: snapshot(before), after: snapshot(after) }, outcome: "ALLOWED", code: null }, tx);
        return view(after, true);
      });
    } catch (e) {
      await this.identity.audit({ ...line, target: { ...line.target, country: key }, outcome: "REFUSED", code: codeOf(e) });   // fail-closed: if it cannot be written, that error is the answer
      throw e;
    }
  }
}
