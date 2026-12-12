// IR-14 (second track; design/second-track-IR-rows-2026-12-07.md): what the product covers today, generated from the
// published releases through GET /api/public/coverage, never typed here. Each combination's newest release: its
// Program › Category › Sub-category, its release ("Release N", the app's one wording) and date, and its forms with their IRCC numbers, titles and
// editions as the release holds them. P-170: a value is shown as Cited only when the release carries its official
// address, quote and date; everything else carries "Sample". No person needed; firm staff read the same page.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { Notice, Pill } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { NewTabLink } from "@/components/new-tab-link";

const Form = z.object({ form_number: z.string(), title: z.string(), kind: z.string(), status: z.enum(["always", "conditional"]), editions: z.array(z.string()),
  cited: z.object({ url: z.string(), page: z.string().nullable(), quote: z.string(), date: z.string() }).nullable(), sample: z.boolean() });
const Row = z.object({ key: z.string(), client_type: z.string().nullable(), pathway: z.string().nullable(), program: z.string(), category: z.array(z.string()), label: z.string(),
  release: z.object({ label: z.string(), released_at: z.string() }), sample: z.boolean(), forms: z.array(Form) });
// PL-14 (breaker F3): a count is a whole number of zero or more, else the read is refused (the error line, never "1.5 programs").
const Count = z.number().int().nonnegative();
// PL-14: editions and cited_fees feed the Trust page's "by the numbers" strip (platform/trust/proof-numbers.tsx).
export const Coverage = z.object({ rows: z.array(Row), releases: z.number(), programs: Count, sample_programs: Count, forms: z.number(), sample_rows: z.number(), editions: Count, sample_editions: Count, cited_fees: Count });
type Coverage = z.infer<typeof Coverage>;
type Row = z.infer<typeof Row>;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" });
const KIND: Record<string, string> = { data_form: "Form", document: "Document", guide: "Guide", checklist: "Checklist" };

/** The one read of GET /api/public/coverage (PL-14's strip reuses it under the same query key, never a second read). */
export async function loadCoverage(): Promise<Coverage> {
  let res: Response;
  try { res = await fetch("/api/public/coverage", { headers: { accept: "application/json" }, cache: "no-store" }); }
  catch { throw new Error("Could not reach the server. Check your connection and try again."); }
  if (!res.ok) throw new Error(res.status >= 500 ? "Something went wrong on our side. Please try again." : "The coverage could not be read.");
  return Coverage.parse(await res.json());
}

export const coverageQuery = { queryKey: ["public", "coverage"] as const, retry: false, gcTime: 0, refetchOnWindowFocus: false, queryFn: loadCoverage };

function Place() { useWhere([{ label: "Coverage" }], null); return null; }

function FormSource({ f }: { f: Row["forms"][number] }) {
  if (f.cited) return <NewTabLink href={f.cited.url} reason="outside site: the form's official canada.ca page" data-cited>Official page{f.cited.page ? `, p. ${f.cited.page}` : ""} · read {f.cited.date}</NewTabLink>;
  return <Pill tone="warn" title="The release does not carry this form's official page and date" className="text-[12px]"><span data-sample-form>Sample</span></Pill>;
}

function CombinationCard({ r, id }: { r: Row; id: string }) {
  const path = [r.program, ...r.category, r.label];
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-xl border border-border bg-surface-raised p-4 shadow-sm" data-coverage-row={r.key}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={id} className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]" data-path>{path.join(" › ")}</h3>
        <p className="flex items-center gap-2 text-xs text-text-muted"><span data-release>{r.release.label} · published {day(r.release.released_at)}</span>{r.sample ? <Pill tone="warn"><span data-sample-row>Sample</span></Pill> : null}</p>
      </div>
      {r.forms.length === 0 ? <p className="mt-2 text-sm text-text-muted">This release lists no forms.</p> : (
        <div className="mt-3 overflow-x-auto rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" tabIndex={0} role="region" aria-label={`Forms in ${path.join(" › ")}`} data-forms-scroll>
          <table className="w-full min-w-[40rem] table-fixed text-left text-sm">
            <caption className="sr-only">Forms in {path.join(" › ")}</caption>
            <colgroup><col className="w-36" /><col /><col className="w-52" /><col className="w-32" /><col className="w-24" /></colgroup>
            <thead className="text-xs text-text-muted"><tr><th scope="col" className="py-1 pr-3 font-medium">Form</th><th scope="col" className="py-1 pr-3 font-medium">Title</th><th scope="col" className="py-1 pr-3 font-medium">Edition</th><th scope="col" className="py-1 pr-3 font-medium">Needed</th><th scope="col" className="py-1 font-medium">Source</th></tr></thead>
            <tbody>
              {r.forms.map((f) => (
                <tr key={f.form_number} className="border-t border-border align-top" data-form={f.form_number}>
                  <td className="py-1.5 pr-3 font-medium whitespace-nowrap" data-number>{f.form_number}{f.kind !== "data_form" ? <span className="ml-1 text-xs text-text-muted">({KIND[f.kind] ?? f.kind})</span> : null}</td>
                  <td className="py-1.5 pr-3 [overflow-wrap:anywhere]" data-title>{f.title || <span className="text-text-muted">No title in the release</span>}</td>
                  <td className="py-1.5 pr-3 [overflow-wrap:anywhere]" data-editions>{f.editions.length ? f.editions.join(", ") : <span className="text-text-muted">Not in the release</span>}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap" data-needed>{f.status === "always" ? "Always" : "When it applies"}</td>
                  <td className="py-1.5"><FormSource f={f} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function CoveragePage() {
  const q = useQuery(coverageQuery);
  React.useEffect(() => { document.title = `Coverage · ${APP_NAME}`; }, []);
  const groups = React.useMemo(() => {
    // P-104 (breaker F1): grouped by client type and pathway, so "Retail › Temporary residence" and "Corporate and
    // employers › Temporary residence" stay two groups.
    const out: { title: string; rows: Row[] }[] = [];
    for (const r of q.data?.rows ?? []) { const t = [r.client_type, r.pathway ?? "Other"].filter(Boolean).join(" › "); const g = out.find((x) => x.title === t); if (g) g.rows.push(r); else out.push({ title: t, rows: [r] }); }
    return out;
  }, [q.data]);
  return (
    <Frame area="outside" title="Coverage">
      <Place />
      <section aria-labelledby="coverage-h" className="mx-auto mt-6 min-w-0 max-w-5xl" data-coverage>
        <h1 id="coverage-h" className="text-xl font-semibold">What {APP_NAME} covers today</h1>
        <p className="mt-1 text-sm text-text-muted">Built from the published configuration releases: each program, category and form below is read from its newest release, never typed by hand. A program that is not published yet is not listed.</p>
        {q.isPending ? <div role="status" aria-label="Loading the coverage" className="mt-6 flex flex-col gap-3" data-loading>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>   /* EXPERIENCE §4 (Copilot on #6511) */
          : q.isError ? <Notice tone="danger" title="Coverage could not be loaded" className="mt-6">{(q.error as Error).message}</Notice>
            : q.data.rows.length === 0 ? <Notice title="Nothing is published yet" className="mt-6"><span data-coverage-empty>No program has a published release yet. When one is released it is listed here.</span></Notice>
              : <>
                <p className="mt-4 text-sm" data-coverage-totals><strong>{q.data.programs}</strong> {q.data.programs === 1 ? "program" : "programs"} · <strong>{q.data.releases}</strong> published {q.data.releases === 1 ? "application" : "applications"} · <strong>{q.data.forms}</strong> different {q.data.forms === 1 ? "form" : "forms"}</p>
                {q.data.sample_rows > 0 || q.data.rows.some((r) => r.forms.some((f) => f.sample)) ? <Notice tone="warn" title="Sample" className="mt-4"><span data-coverage-sample>Values marked Sample are not yet backed by an official source in their release (its page, quote and date), so they are shown for illustration only. Check each form on canada.ca before you rely on it.</span></Notice> : null}
                {groups.map((g, gi) => (
                  <section key={g.title} aria-labelledby={`cov-g${gi}`} className="mt-6 min-w-0" data-coverage-pathway={g.title}>
                    <h2 id={`cov-g${gi}`} className="text-lg font-semibold [overflow-wrap:anywhere]">{g.title}</h2>
                    <div className="mt-3 grid min-w-0 grid-cols-1 gap-4">{g.rows.map((r, ri) => <CombinationCard key={r.key} r={r} id={`cov-g${gi}-r${ri}`} />)}</div>
                  </section>
                ))}
              </>}
        <p className="mt-8 text-sm text-text-muted"><Link className="text-text-link underline" to="/pricing">See plans and pricing</Link></p>
      </section>
    </Frame>
  );
}
