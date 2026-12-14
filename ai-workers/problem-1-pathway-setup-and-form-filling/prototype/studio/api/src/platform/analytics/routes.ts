// PF-118 part 3 (R1.118; SA-9-17, SA-9-24, SA-9-26, SA-9-8): our console's Business and Usage numbers, read only from the
// nightly snapshot (part 2's plat_system_analytics_snapshot), and their plain CSV.
//   GET /api/system/analytics          system/analytics:view: the newest good night's numbers ("this month", month to date
//                                      up to its "numbers as of" time), the last night of the month before ("last month",
//                                      the whole month), and the Usage rows of the newest night, ranked. Fixed in code, no
//                                      filters (SA-9-24): no query is read.
//   GET /api/system/analytics/export   the same numbers and the Usage table as one CSV, counts only (SA-9-17, BR-9). Each
//                                      download is audited (who, when, which file): one cross_tenant.access line on the
//                                      platform's own trail, written by the access interceptor before the file is sent
//                                      (@ReadsAcrossFirms: the counts span every firm but demo ones; AUD-3c's firm-less kind
//                                      for our staff), naming the staff member, the route, the scope and the file
//                                      (`detail.file`, noted by noteFileSent). No line, no file.
// Who holds system/analytics:view is SA9-X4 (Pending): the Platform Owner only, Sample (Lead 16's ruling on #4500; migration
// 20261206050000_shared__pf118_analytics_view). No money figure anywhere (SA-9-25).
import { Controller, Get, Header, Inject, Injectable, Req, StreamableFile } from "@nestjs/common";
import { Db } from "../../core.ts";
import { csvRow } from "../audit/csv.ts";
import { NoFirmData, ReadsAcrossFirms } from "../audit/access/declare.ts";
import { noteFileSent } from "../audit/access/tracker.ts";
import { problem } from "../identity/keys.ts";
import { SystemKeys } from "../system-identity/keys.ts";
import { METRICS, NIGHTLY_CRON, BUSINESS_ZONE } from "./nightly.ts";
import { featureName } from "./feature-names.ts";

/** SA-9-17: "anyone holding system/analytics:view" (SA9-X4 Pending; Sample: the Platform Owner). */
export const ANALYTICS_VIEW = "system/analytics:view";
export const USAGE_PREFIX = "usage.";
/** The file's name says which night it holds (the audit line names it). */
export const csvName = (day: string) => `business-numbers-${day}.csv`;

export type BizNumber = { metric: string; thisMonth: number; lastMonth: number | null };
export type Analytics = {
  /** null before the first good night. */
  asOf: string | null; day: string | null;
  /** The month the newest night counts (YYYY-MM), and the month before's last night, if any. */
  month: string | null; lastMonth: { month: string; day: string; asOf: string } | null;
  numbers: BizNumber[];
  usage: { feature: string; firms: number }[];
  /** When the job runs, in words for the empty page (a code constant). */
  runsAt: { cron: string; zone: string };
};

/** The CSV's plain names, the page's words (business-page.tsx GROUPS; review N1). */
export const LABELS: Record<string, string> = {
  "firms.trial": "Firms on Trial", "firms.active": "Active firms", "firms.payment_hold": "Firms on Payment hold", "firms.security_lock": "Firms in Security lock",
  "firms.new": "New firms", "firms.cancelled": "Cancelled firms", "trials.ended": "Trials that ended", "trials.converted": "Trials converted to paid",
  "users.monthly_active": "Monthly active users", "module.assessments_run": "Assessments run", "module.prospects_created": "Prospects created (engaged only)",
  "module.cases_opened": "Cases opened", "module.documents_uploaded": "Documents uploaded", "module.automatic_messages_sent": "Automatic messages sent",
};
/** Converted ÷ ended as a whole per cent, as the page shows it; never stored (SA-9-5a). */
export const shareText = (converted: number | null | undefined, ended: number | null | undefined) =>
  ended == null || converted == null ? "" : ended === 0 ? "No trials ended" : `${Math.round((converted / ended) * 100)} %`;
type Row = { day: Date; metric: string; value: number; asOf: Date };
const dayText = (d: Date) => d.toISOString().slice(0, 10);   // utc-day: a @db.Date arrives as UTC midnight; its ISO date is the stored day

@Injectable()
export class BusinessNumbers {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** The page's numbers, read only from the snapshot table (SA-9-24). */
  async read(): Promise<Analytics> {
    const runsAt = { cron: NIGHTLY_CRON, zone: BUSINESS_ZONE };
    const last = await this.db.platformAnalyticsSnapshot.findFirst({ orderBy: { day: "desc" }, select: { day: true } });
    if (!last) return { asOf: null, day: null, month: null, lastMonth: null, numbers: [], usage: [], runsAt };
    const day = dayText(last.day), month = day.slice(0, 7);
    const now: Row[] = await this.db.platformAnalyticsSnapshot.findMany({ where: { day: last.day } });
    // Last month: the newest night before this month's first day (the month's last row covers the whole month).
    // Only a night in the month just before counts as "last month" (breaker M1): an older night is no last month.
    const first = new Date(`${month}-01T00:00:00Z`), prevFirst = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - 1, 1));   // utc-day: @db.Date values compare as UTC midnights
    const before = await this.db.platformAnalyticsSnapshot.findFirst({ where: { day: { lt: first, gte: prevFirst } }, orderBy: { day: "desc" }, select: { day: true } });
    const then: Row[] = before ? await this.db.platformAnalyticsSnapshot.findMany({ where: { day: before.day } }) : [];
    const thenOf = new Map(then.map((r) => [r.metric, r.value]));
    const nowOf = new Map(now.map((r) => [r.metric, r.value]));
    const numbers = METRICS.filter((m) => nowOf.has(m)).map((m) => ({ metric: m, thisMonth: nowOf.get(m)!, lastMonth: before ? thenOf.get(m) ?? null : null }));
    const usage = now.filter((r) => r.metric.startsWith(USAGE_PREFIX)).map((r) => ({ feature: r.metric.slice(USAGE_PREFIX.length), firms: r.value }))
      .sort((a, b) => b.firms - a.firms || a.feature.localeCompare(b.feature));
    return { asOf: now[0].asOf.toISOString(), day, month, numbers, usage, runsAt,
      lastMonth: before ? { month: dayText(before.day).slice(0, 7), day: dayText(before.day), asOf: then[0].asOf.toISOString() } : null };
  }

  /** The CSV: the page's numbers and the Usage table, counts only (SA-9-17). */
  async csv(): Promise<{ name: string; csv: Buffer }> {
    const a = await this.read();
    if (!a.day || !a.asOf) problem(409, "No numbers yet", "There is nothing to download yet: the first nightly count has not run. It runs every night at 03:17 Toronto time.", { code: "NO_NUMBERS_YET" });
    const out = [`\uFEFF${csvRow(["Business numbers as of (UTC)", a.asOf])}`, csvRow(["Section", "Number", `This month (${a.month})`, `Last month (${a.lastMonth?.month ?? "none"})`])];
    for (const n of a.numbers) {
      out.push(csvRow(["Business", LABELS[n.metric] ?? n.metric, n.thisMonth, n.lastMonth]));
      if (n.metric === "trials.converted") {
        const ended = a.numbers.find((x) => x.metric === "trials.ended");
        out.push(csvRow(["Business", "Share of trials converted", shareText(n.thisMonth, ended?.thisMonth), shareText(n.lastMonth, ended?.lastMonth)]));
      }
    }
    out.push(csvRow(["Section", "Feature", "Firms that used it in the last 30 days", ""]));
    for (const u of a.usage) out.push(csvRow(["Usage", featureName(u.feature), u.firms, ""]));
    return { name: csvName(a.day!), csv: Buffer.from(out.join(""), "utf8") };
  }
}

@Controller("api/system/analytics")
export class BusinessNumbersController {
  constructor(@Inject(BusinessNumbers) private readonly numbers: BusinessNumbers) {}

  @Get() @SystemKeys(ANALYTICS_VIEW) @NoFirmData("counts only from the nightly snapshot, no firm's records")
  read() { return this.numbers.read(); }

  @Get("export") @SystemKeys(ANALYTICS_VIEW) @ReadsAcrossFirms("the Business numbers CSV, counts across firms only")
  @Header("Cache-Control", "no-store") @Header("X-Content-Type-Options", "nosniff")
  async export(@Req() req: { method?: string }) {
    if (req.method === "HEAD") problem(405, "Download the file", "The file is made only for a download (GET): a HEAD request would log a download nobody received.", { code: "EXPORT_HEAD_REFUSED" });
    const made = await this.numbers.csv();
    noteFileSent(made.name);   // SA-9-17 "which file": the interceptor's line names it
    return new StreamableFile(made.csv, { type: "text/csv; charset=utf-8", disposition: `attachment; filename="${made.name}"`, length: made.csv.length });
  }
}
