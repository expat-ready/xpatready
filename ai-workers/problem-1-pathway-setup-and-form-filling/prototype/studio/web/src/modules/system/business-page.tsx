// PF-118 part 3 (R1.118; SA-9-24, SA-9-26, SA-9-8, SA-9-17; BACKLOG row PF-118 "Part 3"): our console's Analytics page,
// /system/analytics, for holders of system/analytics:view (SA9-X4 Pending; Sample: the Platform Owner only, Lead 16 on
// #4500). Two tabs (SA-9-26): Business, the numbers of SA-9-1, -4, -5a, -7 and -9, each for this month and last month,
// with a "numbers as of" time, fixed in code, no filters (SA-9-24); Usage, a plain ranked table of firms per plan-gated
// feature in the last 30 days (SA-9-8). Both read only part 2's nightly snapshot through GET /api/system/analytics.
// "Download CSV" gets the same numbers and the Usage table (counts only); each download is a line in the audit trail
// (SA-9-17). Demo firms are in no number (SA-9-23); no money figure (SA-9-25). Without the key: the no-key words.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Download } from "lucide-react";
import { Button, Notice, Table } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { endSystemSession, systemApi, SystemApiError, systemToken, useSystemToken } from "./session";
import { momentWords } from "./contract";
import { NOT_YOURS } from "./placeholders/sections";
import { featureName } from "../../../../api/src/platform/analytics/feature-names.ts";

export const ANALYTICS_KEY = "system/analytics:view";
export const Analytics = z.object({
  asOf: z.string().nullable(), day: z.string().nullable(), month: z.string().nullable(),
  lastMonth: z.object({ month: z.string(), day: z.string(), asOf: z.string() }).nullable(),
  numbers: z.array(z.object({ metric: z.string(), thisMonth: z.number(), lastMonth: z.number().nullable() })),
  usage: z.array(z.object({ feature: z.string(), firms: z.number() })),
  runsAt: z.object({ cron: z.string(), zone: z.string() }),
});
export type Analytics = z.infer<typeof Analytics>;

/** One plain name per number, grouped as SA-9-1, -4, -5a, -7 and -9 name them (fixed in code, SA-9-24). */
const GROUPS: { title: string; note: string; rows: { metric: string; label: string }[] }[] = [
  { title: "Firms by status", note: "How many firms were in each status at the time of the numbers (demo firms left out).", rows: [
    { metric: "firms.trial", label: "Trial" }, { metric: "firms.active", label: "Active" },
    { metric: "firms.payment_hold", label: "Payment hold" }, { metric: "firms.security_lock", label: "Security lock" }] },
  { title: "New and cancelled firms", note: "Firms that reached Trial or Active, and firms whose subscription was cancelled, in the month.", rows: [
    { metric: "firms.new", label: "New firms" }, { metric: "firms.cancelled", label: "Cancelled firms" }] },
  { title: "Trial conversion", note: "Trials that ended in the month, how many became a paid subscription, and the share.", rows: [
    { metric: "trials.ended", label: "Trials that ended" }, { metric: "trials.converted", label: "Converted to paid" }, { metric: "trials.share", label: "Share converted" }] },
  { title: "Monthly active users", note: "Firm staff who signed in during the last 30 days, across all firms. A count only.", rows: [
    { metric: "users.monthly_active", label: "Monthly active users" }] },
  { title: "Module counts", note: "Counted in the month, from each module's own records.", rows: [
    { metric: "module.assessments_run", label: "Assessments run" }, { metric: "module.prospects_created", label: "Prospects created (engaged only; a lead is not counted)" },
    { metric: "module.cases_opened", label: "Cases opened" }, { metric: "module.documents_uploaded", label: "Documents uploaded" },
    { metric: "module.automatic_messages_sent", label: "Automatic messages sent" }] },
];
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const monthWords = (ym: string | null | undefined) => (ym ? MONTH.format(new Date(`${ym}-01T00:00:00Z`)) : "");
const count = (n: number | null | undefined) => (n === null || n === undefined ? "No number" : n.toLocaleString("en-CA"));
const share = (converted: number | null | undefined, ended: number | null | undefined) =>
  ended === null || ended === undefined || converted === null || converted === undefined ? "No number" : ended === 0 ? "No trials ended" : `${Math.round((converted / ended) * 100)} %`;
const TABS = ["business", "usage"] as const;
type Tab = (typeof TABS)[number];
const TAB_WORDS: Record<Tab, string> = { business: "Business", usage: "Usage" };
export const COPY = {
  title: "Analytics",
  lead: "Platform numbers from the nightly count. Demo firms are left out of every number. Counts only: no money figure, no person.",
  asOf: (at: string) => `Numbers as of ${momentWords(at)}`,
  none: "No numbers yet. The first nightly count runs at 03:17 Toronto time; this page shows its numbers the next time you open it.",
  noLastMonth: "No count for last month",
  usageNote: "Firms that used each plan-gated feature in the last 30 days, most used first.",
  usageEmpty: "No feature use recorded in the last 30 days.",
  download: "Download CSV",
  downloaded: (name: string) => `Downloaded ${name}. The download is recorded in the audit trail (who, when, which file).`,
  downloadFailed: "The file could not be downloaded. Nothing was saved. Try again in a moment.",
  loading: "Loading the numbers…",
  loadFailed: "The numbers could not be read. Try again in a moment.",
};
const fileName = (cd: string | null) => /filename="([^"]+)"/.exec(cd ?? "")?.[1] ?? "business-numbers.csv";

function BusinessTab({ a }: { a: Analytics }) {
  const of = (m: string) => a.numbers.find((n) => n.metric === m);
  const cell = (m: string, which: "thisMonth" | "lastMonth") => which === "lastMonth" && !a.lastMonth ? COPY.noLastMonth   // breaker M2: every row alike
    : m === "trials.share" ? share(of("trials.converted")?.[which], of("trials.ended")?.[which]) : count(of(m)?.[which]);
  const thisHead = `This month (${monthWords(a.month)}, to date)`, lastHead = a.lastMonth ? `Last month (${monthWords(a.lastMonth.month)})` : "Last month";
  return (
    <div className="flex flex-col gap-4">
      {a.lastMonth ? <p className="text-sm text-text-muted" data-biz-last-as-of>Last month's numbers are its last night's count, as of {momentWords(a.lastMonth.asOf)}.</p> : null}
      {GROUPS.map((g) => (
        <section key={g.title} aria-labelledby={`biz-${g.rows[0].metric}`} className="flex flex-col gap-1.5" data-biz-group={g.title}>
          <h2 id={`biz-${g.rows[0].metric}`} className="text-base font-semibold">{g.title}</h2>
          <p className="text-sm text-text-muted">{g.note}</p>
          <Table label={g.title} head={["Number", thisHead, lastHead]} headClass={["w-1/2", "w-1/4 text-right", "w-1/4 text-right"]}>
            {g.rows.map((r, i) => <tr key={r.metric} data-biz-row={r.metric}>
              <th scope="row" className={cn("px-3 py-2 text-left align-top font-normal [overflow-wrap:anywhere]", i < g.rows.length - 1 && "border-b border-border")}>{r.label}</th>
              <td className="whitespace-nowrap text-right tabular-nums" data-biz-this>{cell(r.metric, "thisMonth")}</td>
              <td className="whitespace-nowrap text-right tabular-nums text-text-muted" data-biz-last>{cell(r.metric, "lastMonth")}</td>
            </tr>)}
          </Table>
        </section>
      ))}
    </div>
  );
}

function UsageTab({ a }: { a: Analytics }) {
  return (
    <section aria-labelledby="biz-usage" className="flex flex-col gap-1.5">
      <h2 id="biz-usage" className="text-base font-semibold">Feature use</h2>
      <p className="text-sm text-text-muted">{COPY.usageNote}</p>
      {!a.usage.length ? <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted" data-biz-usage-empty>{COPY.usageEmpty}</p>
        : <Table label="Feature use" head={["Rank", "Feature", "Firms in the last 30 days"]} headClass={["w-20", undefined, "w-1/4 text-right"]}>
          {a.usage.map((u, i) => <tr key={u.feature} data-biz-usage-row={u.feature}>
            <td className="tabular-nums">{i + 1}</td>
            <th scope="row" className={cn("px-3 py-2 text-left align-top font-normal [overflow-wrap:anywhere]", i < a.usage.length - 1 && "border-b border-border")}>{featureName(u.feature)}</th>
            <td className="text-right tabular-nums" data-biz-usage-firms>{count(u.firms)}</td>
          </tr>)}
        </Table>}
    </section>
  );
}

function AnalyticsBody() {
  const me = useSystemStaff(), token = useSystemToken();
  const mayView = me.keys.includes(ANALYTICS_KEY);
  const q = useQuery({ queryKey: ["sys", "analytics", token], enabled: !!token && mayView, retry: false, refetchOnWindowFocus: false,
    queryFn: async () => Analytics.parse(await systemApi("/analytics")) });
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "usage" ? "usage" : "business";
  const goTab = (t: Tab) => setParams((old) => { const p = new URLSearchParams(old); if (t === "business") p.delete("tab"); else p.set("tab", t); return p; }, { replace: true });
  const [said, setSaid] = React.useState<{ ok: boolean; words: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (q.data && takeArrival()) heading.current?.focus(); }, [q.data]);
  const refused = q.error instanceof SystemApiError ? q.error : null;

  const download = async () => {
    if (busy) return;
    setBusy(true); setSaid(null);
    const sent = systemToken();
    try {
      const res = await fetch("/api/system/analytics/export", { headers: { accept: "text/csv, application/problem+json", ...(sent ? { authorization: `Bearer ${sent}` } : {}) } });
      if (!res.ok) {
        const p = await res.json().catch(() => ({})) as { code?: string; detail?: string };
        if (res.status === 401) { if (systemToken() === sent) endSystemSession(p.code ?? "NOT_SIGNED_IN", p.detail ?? null); return; }
        setSaid({ ok: false, words: p.detail ?? COPY.downloadFailed });
        return;
      }
      const blob = await res.blob();
      if (systemToken() !== sent) return;   // the session ended while the file came: nothing is saved
      const name = fileName(res.headers.get("content-disposition")), url = URL.createObjectURL(blob), el = document.createElement("a");
      el.href = url; el.download = name; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSaid({ ok: true, words: COPY.downloaded(name) });
    } catch { setSaid({ ok: false, words: COPY.downloadFailed }); }
    finally { setBusy(false); }
  };

  const head = (withDownload: boolean) => (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{COPY.title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-text-muted">{COPY.lead}</p>
        {q.data?.asOf ? <p className="mt-1 text-sm font-medium" data-biz-as-of><time dateTime={q.data.asOf}>{COPY.asOf(q.data.asOf)}</time></p> : null}
      </div>
      {withDownload ? <Button variant="outline" busy={busy} onClick={() => void download()} className="max-sm:min-h-11" data-biz-download>
        <Download aria-hidden="true" className="size-4" />{COPY.download}</Button> : null}
    </header>
  );
  if (!mayView || refused?.status === 403)
    return <div className="mx-auto flex max-w-6xl flex-col gap-4" data-biz-page>{head(false)}<Notice tone="warn" title="Not available"><span data-biz-refused>{refused?.message ?? NOT_YOURS}</span></Notice></div>;
  if (!q.data) return <div className="mx-auto flex max-w-6xl flex-col gap-4" data-biz-page>{head(false)}
    {q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-biz-load-error>{refused?.message || COPY.loadFailed}</span></Notice>
      : <p role="status" className="text-sm text-text-muted" data-loading>{COPY.loading}</p>}</div>;
  const a = q.data;
  if (!a.asOf) return <div className="mx-auto flex max-w-6xl flex-col gap-4" data-biz-page>{head(false)}<Notice tone="info" title="No numbers yet"><span data-biz-none>{COPY.none}</span></Notice></div>;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4" data-biz-page>
      {head(true)}
      <div role="status" aria-live="polite">{said ? <Notice tone={said.ok ? "ok" : "danger"}><span data-biz-said={said.ok ? "ok" : "failed"}>{said.words}</span></Notice> : null}</div>
      <div role="tablist" aria-label="Analytics" className="flex gap-1 border-b border-border">
        {TABS.map((t) => <button key={t} role="tab" type="button" aria-selected={t === tab} aria-controls="biz-tab-panel" id={`biz-tab-${t}`} data-biz-tab={t} tabIndex={t === tab ? 0 : -1}
          className={cn("min-h-11 whitespace-nowrap border-b-2 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", t === tab ? "border-primary font-medium text-text" : "border-transparent text-text-muted hover:text-text")}
          onClick={() => goTab(t)}
          onKeyDown={(e) => { const i = TABS.indexOf(t), n = e.key === "ArrowRight" ? TABS[(i + 1) % TABS.length] : e.key === "ArrowLeft" ? TABS[(i - 1 + TABS.length) % TABS.length] : null; if (n) { e.preventDefault(); goTab(n); document.getElementById(`biz-tab-${n}`)?.focus(); } }}>{TAB_WORDS[t]}</button>)}
      </div>
      <div role="tabpanel" id="biz-tab-panel" aria-labelledby={`biz-tab-${tab}`} data-biz-panel={tab}>
        {tab === "usage" ? <UsageTab a={a} /> : <BusinessTab a={a} />}
      </div>
    </div>
  );
}

export function BusinessPage() {
  return <SystemFrame crumbs={[{ label: COPY.title }]}><AnalyticsBody /></SystemFrame>;
}
