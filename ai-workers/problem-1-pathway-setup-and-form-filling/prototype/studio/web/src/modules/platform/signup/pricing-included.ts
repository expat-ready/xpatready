// PL-3 (G12): a plan's "What's included", read from the plan table (GET /api/public/plans: seats_limit, the plan's
// prepared-application allowance and overage price (PRICING-APPLY) and its platform_plan_limit rows), never typed.
// null = Unlimited, 0 = none (PF-15's catalogue rule); an unknown metric shows
// nothing rather than a guessed word. Plain .ts so the browser check imports the same words.
export type PlanFacts = { seatsLimit: number | null; limits?: readonly { metric: string; limit: number | null }[];
  includedApplications?: number | null; overage?: { amountCents: number; currency: string } | null };
export type Included = { key: string; words: string };

const n = (v: number) => v.toLocaleString("en-CA");
const count = (limit: number | null, one: string, many: string) =>
  limit === null ? `Unlimited ${many}` : limit === 0 ? `No ${many}` : `Up to ${n(limit)} ${limit === 1 ? one : many}`;
const storage = (mb: number | null) =>
  mb === null ? "Unlimited file storage" : mb === 0 ? "No file storage" : mb % 1024 === 0 ? `${n(mb / 1024)} GB of file storage` : `${n(mb)} MB of file storage`;

const METRIC: Record<string, (limit: number | null) => string> = {
  ACTIVE_INDIVIDUAL_CASES: (l) => count(l, "active individual case", "active individual cases"),
  ACTIVE_CORPORATE_CASES: (l) => count(l, "active corporate case", "active corporate cases"),
  STORAGE_MB: storage,
};

/** PRICING-APPLY (P-1044; AIW-D111, AIW-D199): the plan's prepared-application allowance and the price of one above it,
 *  "Up to 40 prepared applications a month, then CAD 29 each". null allowance = not set: no line (never a guessed one). */
export function allowance(p: PlanFacts): string | null {
  const a = p.includedApplications;
  if (a === null || a === undefined) return null;
  const base = a === 0 ? "No prepared applications included" : `Up to ${n(a)} prepared ${a === 1 ? "application" : "applications"} a month`;
  const o = p.overage;
  if (!o) return base;
  const each = (o.amountCents / 100).toLocaleString("en-CA", { minimumFractionDigits: o.amountCents % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return `${base}, then ${o.currency.toUpperCase()} ${each} each`;
}

export function included(p: PlanFacts): Included[] {
  const out: Included[] = [{ key: "seats", words: count(p.seatsLimit, "seat", "seats") }];
  const al = allowance(p); if (al) out.push({ key: "applications", words: al });
  for (const l of p.limits ?? []) { const w = METRIC[l.metric]; if (w) out.push({ key: l.metric, words: w(l.limit) }); }
  return out;
}

/** The Sample catalogue's names end in "(Sample)"; Pricing shows the plain name under the Sample data ribbon (IR-2a). */
export const plainPlanName = (name: string) => name.replace(/\s*\(Sample\)\s*$/, "");

/** Review r1 I2 (AGENTS rule 4): the limits on the cards that P-1044 did not set are Sample: the above-10 band's user
 *  edge (a Proposal in AIW-D142) and the case and storage limits. One note under the plans, never on a price. */
export const limitsSample = (recording: boolean): string | null =>
  recording ? null : "Case and storage limits, and the user limit of the top band, are Sample.";
