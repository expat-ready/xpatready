// FO-12c (R1.36; AG-2-91 rules 1-8): who a Message many send goes to, and who is skipped and why.
//   * The list (rules 1, 2): the leads list as the sender sees it, by the same filter words (`view`, `source`, `owner`,
//     `from`, `to`, the saved views' language, routes.ts LEADS_QUERY_SHAPE) and the same visibility as Leads.list
//     (common.ts visibilityOf, source-filter.ts leadsSeenWhere): nobody outside the sender's scope is listed or counted.
//     One row per person (a person with two leads is one recipient, through their newest lead); a merged-away person is
//     not on it, the survivor is (rule 8). No upload, no prospect list or board (AG-2-90 rule 1). Clients' lists: not
//     known yet (the case side's client list registers no filter for Message many).
//   * Eligibility (rule 5), the first that applies in this order: no consent for that channel's marketing purpose
//     (`SKIPPED_NO_CONSENT`; a WhatsApp opt-in alone is not consent: the gate asks MARKETING on WHATSAPP); withdrawn or
//     opted out (`SKIPPED_OPTED_OUT`); quiet (`SKIPPED_QUIET`); no usable address, a hard bounce included
//     (`SKIPPED_NO_CHANNEL`); over the frequency limit (`SKIPPED_FREQUENCY_LIMIT`). The consent answer is ConsentPort's
//     own (the gate the send itself passes); a suppressed address reads "no consent" when the person has none (§11).
//   * The frequency limit (rule 6): the person's MARKETING messages in the firm's window (front_office.marketing_frequency,
//     Sample 1 per 7 days), every one counted, Message many's and follow-up steps' alike (msg_outbox: queued or sent).
import type { Prisma, PrismaClient } from "@prisma/client";
import type { ConsentPort } from "../../../../../ports/consent.ts";
import { normaliseAddress } from "../../../../../ports/consent.ts";
import { firmScope } from "../../../platform/firm-scope.ts";
import type { StaffContext } from "../../../platform/identity/keys.ts";
import { readSetting } from "../../../platform/settings.ts";
import { visibilityOf } from "../../sales/common.ts";
import { VIEWS } from "../../sales/leads.ts";
import { dayRange, ownerAsked } from "../../sales/prospects.ts";
import { leadsSeenWhere, sourcesChecked } from "../../sales/source-filter.ts";
import { MARKETING_FREQUENCY } from "../recipes/library.ts";
import { quietAmong } from "../recipes/quiet.ts";

export type Eligibility = "ELIGIBLE" | "SKIPPED_NO_CONSENT" | "SKIPPED_OPTED_OUT" | "SKIPPED_QUIET" | "SKIPPED_NO_CHANNEL" | "SKIPPED_FREQUENCY_LIMIT";
export const SKIP_WORDS: Record<Exclude<Eligibility, "ELIGIBLE">, string> = {
  SKIPPED_NO_CONSENT: "no consent", SKIPPED_OPTED_OUT: "opted out", SKIPPED_QUIET: "not started (quiet)", SKIPPED_NO_CHANNEL: "no usable address", SKIPPED_FREQUENCY_LIMIT: "over the frequency limit",
};
/** Sample (AG-2-90 "a list of any size"): the most people one send may hold; a bigger list is refused with the number. */
export const MAX_AUDIENCE = 5_000;
export type LeadFilter = { view?: string; source?: string | string[]; owner?: string; from?: string; to?: string };
export type Person = { partyId: string; leadId: string; leadNumber: string; name: string; givenNames: string | null; familyName: string | null; email: string | null; phoneE164: string | null };

const nameOf = (p: { givenNames: string | null; familyName: string | null }) => [p.givenNames, p.familyName].filter(Boolean).join(" ") || "(no name)";

/** The people on the sender's filtered lead list (see the file's head); `tooMany` when over MAX_AUDIENCE. */
export async function audience(db: PrismaClient, ctx: StaffContext, f: LeadFilter): Promise<{ people: Person[]; tooMany: boolean }> {
  const v = (VIEWS as readonly string[]).includes(f.view ?? "all") ? (f.view ?? "all") : "all";
  const vis = await visibilityOf(db, ctx);
  const staff = await db.platformStaff.findMany({ where: firmScope(ctx.firmId), select: { id: true, status: true } });
  const inactive = staff.filter((s) => s.status !== "ACTIVE").map((s) => s.id);
  const asked = await sourcesChecked(db, ctx, vis, f.source, inactive);
  const owner = await ownerAsked(db, ctx.firmId, f.owner), arrived = await dayRange(db, ctx.firmId, f.from, f.to);
  const state = v === "closed" ? "CLOSED" as const : "OPEN" as const;
  // Every view stays inside what the sender may see (unassigned and mine included): Message many never widens a list.
  const viewPart = v === "unassigned" ? { OR: [{ ownerStaffId: null }, { ownerStaffId: { in: inactive } }] } : v === "mine" ? { ownerStaffId: ctx.staffId } : {};
  const where = { state, AND: [leadsSeenWhere(ctx, vis, inactive), viewPart] };
  const rows = await db.foLead.findMany({
    where: firmScope(ctx.firmId, { AND: [where, asked.length ? { source: { in: asked } } : {}, owner ? { ownerStaffId: owner } : {}, arrived ? { arrivedAt: arrived } : {}] }),
    orderBy: [{ arrivedAt: "desc" }, { id: "asc" }], take: MAX_AUDIENCE * 2 + 1,
    select: { id: true, number: true, person: { select: { id: true, givenNames: true, familyName: true, email: true, phoneE164: true, mergedIntoId: true } } },
  });
  const seen = new Map<string, Person>();
  for (const l of rows) {
    if (l.person.mergedIntoId || seen.has(l.person.id)) continue;
    seen.set(l.person.id, { partyId: l.person.id, leadId: l.id, leadNumber: l.number, name: nameOf(l.person), givenNames: l.person.givenNames, familyName: l.person.familyName, email: l.person.email, phoneE164: l.person.phoneE164 });
  }
  const people = [...seen.values()];
  return { people: people.slice(0, MAX_AUDIENCE), tooMany: people.length > MAX_AUDIENCE || rows.length > MAX_AUDIENCE * 2 };
}

/** The channel value a person is reached at (rule 3): the email, or the WhatsApp number in E.164; null when unusable. */
export function channelValue(channel: "EMAIL" | "WHATSAPP", p: Pick<Person, "email" | "phoneE164">): string | null {
  const raw = channel === "EMAIL" ? p.email : p.phoneE164;
  if (!raw) return null;
  try { return normaliseAddress(channel, raw); } catch { return null; }
}

/** Each person's eligibility now (rule 5's order), read through `db` (the send's transaction at send time). */
export async function eligibility(db: Prisma.TransactionClient, consent: ConsentPort<Prisma.TransactionClient>, firmId: string, channel: "EMAIL" | "WHATSAPP", people: Pick<Person, "partyId" | "email" | "phoneE164">[], now: Date): Promise<Map<string, Eligibility>> {
  const out = new Map<string, Eligibility>();
  if (!people.length) return out;
  const ids = people.map((p) => p.partyId);
  const quiet = await quietAmong(db, firmId, ids);
  const limit = await readSetting<{ messages: number; days: number }>(db, firmId, MARKETING_FREQUENCY.key);
  const since = new Date(now.getTime() - limit.days * 24 * 60 * 60_000);
  const counts = new Map((await db.$queryRaw<{ id: string; n: number }[]>`
    SELECT subject_id::text AS id, count(*)::int AS n FROM msg_outbox
     WHERE firm_id = ${firmId}::uuid AND subject_kind = 'FO_PERSON' AND subject_id = ANY(${ids}::uuid[]) AND class = 'MARKETING'
       AND state IN ('QUEUED', 'SENT', 'DELIVERED') AND created_at >= ${since} GROUP BY subject_id`).map((r) => [r.id, r.n] as const));
  // The person's own marketing consent rows on this channel: live, or only withdrawn (for "no consent" before a suppression).
  const rows = await db.$queryRaw<{ id: string; live: boolean }[]>`
    SELECT subject_id::text AS id, bool_or(withdrawn_at IS NULL) AS live FROM msg_consent
     WHERE firm_id = ${firmId}::uuid AND subject_kind = 'FO_PERSON' AND subject_id = ANY(${ids}::uuid[]) AND channel = ${channel}::"MsgChannel" AND purpose = 'MARKETING' GROUP BY subject_id`;
  const consentOf = new Map(rows.map((r) => [r.id, r.live ? "live" as const : "withdrawn" as const]));
  for (const p of people) {
    const address = channelValue(channel, p), had = consentOf.get(p.partyId);
    let e: Eligibility;
    if (!address) e = had === "live" ? (quiet.has(p.partyId) ? "SKIPPED_QUIET" : "SKIPPED_NO_CHANNEL") : had === "withdrawn" ? "SKIPPED_OPTED_OUT" : "SKIPPED_NO_CONSENT";
    else {
      const d = await consent.allows(db, { firmId, subject: { kind: "FO_PERSON", id: p.partyId }, channel, address, class: "MARKETING" });
      if (d.allowed) e = "ELIGIBLE";
      else if (d.reason === "NO_CONSENT") e = "SKIPPED_NO_CONSENT";
      else if (d.reason === "SUPPRESSED" && d.suppression === "HARD_BOUNCE") e = had === "live" ? "SKIPPED_NO_CHANNEL" : had === "withdrawn" ? "SKIPPED_OPTED_OUT" : "SKIPPED_NO_CONSENT";
      else e = "SKIPPED_OPTED_OUT";
      if (e === "ELIGIBLE" || e === "SKIPPED_NO_CHANNEL") {
        if (quiet.has(p.partyId)) e = "SKIPPED_QUIET";
        else if (e === "ELIGIBLE" && (counts.get(p.partyId) ?? 0) >= limit.messages) e = "SKIPPED_FREQUENCY_LIMIT";
      }
    }
    out.set(p.partyId, e);
  }
  return out;
}
