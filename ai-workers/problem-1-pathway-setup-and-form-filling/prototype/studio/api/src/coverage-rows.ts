// IR-14: the coverage page's rows, built from releases only (pure, no Nest: the browser check calls it too). The read
// and its route are coverage.ts.
import { isDemoSnapshot } from "../../engine/validate.ts";
import { releaseLabel } from "../../contracts/runtime.ts";
import { PATHWAY_TYPE_LABEL } from "../../contracts/structure.ts";
import { FEE_TABLE, type FeeTable } from "../../engine/runtime/filings.ts";
import type { FeeSource } from "../../contracts/runtime.ts";

export type CoverageForm = {
  form_number: string; title: string; kind: string; status: "always" | "conditional";
  editions: string[];
  /** P-170: the official source the release carries for this form; null when it carries none (then sample is true). */
  cited: { url: string; page: string | null; quote: string; date: string } | null;
  sample: boolean;
};
export type CoverageRow = {
  /** P-104: the client type comes first in every trail ("Retail", "Corporate and employers"), so two pathways of the
   *  same name under different types are never read as one. Null when the release names none. */
  key: string; client_type: string | null; pathway: string | null; program: string; category: string[]; label: string;
  /** "Release N" in the app's one wording (contracts/runtime.ts releaseLabel, G13): N is the content pack release. */
  release: { label: string; released_at: string };
  /** The whole release is Sample content (an illustrative combination, an illustrative check or a Sample source). */
  sample: boolean;
  forms: CoverageForm[];
};
export type Coverage = { rows: CoverageRow[]; releases: number; programs: number; forms: number; sample_rows: number;
  /** PL-14 ("by the numbers", CR-831): distinct form editions (number and edition) the published releases fill. */
  editions: number;
  /** PL-14 (P-170, fresh reviewer FR-1): how many programs have a release whose content is Sample (the safe side). */
  sample_programs: number;
  /** PL-14 (P-170): how many of those editions are Sample (their release carries no official source for the form). */
  sample_editions: number;
  /** PL-14: distinct fee lines of the published combinations that carry an official citation (P-170: an official
   *  canada.ca address, its page, IRCC's own words and the date read). Releases hold no fees yet (release-update.ts:
   *  "Fees are not part of a release yet; they come from the fee table"), so the lines are the fee table's rows of the
   *  combinations that have a live release; a combination without one adds nothing. */
  cited_fees: number };

export type ReleaseRow = { combinationId: string; version: number; releasedAt: Date; snapshot: unknown; packVersion?: { version: number } | null };
type Snap = {
  combination?: { key?: string; label?: string; program?: string; pathway?: string | null; path?: string[]; client_type?: string | null; source_basis?: string | null };
  forms?: { form_number?: string; title?: string; form_kind?: string; status?: string; }[];
  field_maps?: { form_number?: string; form_edition?: string }[];
};
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Level by level (client type, pathway, program, categories, name), so one level never blends into the next. */
const trail = (r: CoverageRow) => [r.client_type ?? "", r.pathway ?? "", r.program, ...r.category, r.label];
function byTrail(a: CoverageRow, b: CoverageRow) {
  const x = trail(a), y = trail(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) { const d = x[i].localeCompare(y[i], "en-CA"); if (d) return d; }
  return x.length - y.length || a.key.localeCompare(b.key);
}

/** PL-14 (P-170): a fee line's source is an official citation only with an https address on canada.ca, its page, a quote
 *  in IRCC's own words and a read date; a summary of a research record is not one. */
export function officialCitation(s: { [K in keyof FeeSource]?: unknown } | null | undefined): boolean {   // any value per field: the table is JSON read at run time
  if (!s || typeof s !== "object") return false;
  const host = (() => { try { const u = new URL(text(s.url)); return u.protocol === "https:" ? u.hostname : ""; } catch { return ""; } })();
  return (host === "canada.ca" || host.endsWith(".canada.ca")) && !!text(s.page) && !!text(s.quote) && s.quote_kind === "IRCC's words" && /^\d{4}-\d{2}-\d{2}$/.test(text(s.read));
}

/** PL-14: the fee table's lines of the given combinations (their own list and their per-role lists) that carry an official citation. */
export function citedFeeLines(keys: Iterable<string>, table: FeeTable = FEE_TABLE): string[] {
  const combos = table && typeof table.combinations === "object" && table.combinations ? table.combinations : {};
  const lines = Array.isArray(table?.lines) ? table.lines : [];
  const named = new Set<string>();
  for (const k of keys) {
    const c = Object.prototype.hasOwnProperty.call(combos, k) ? combos[k] : undefined;
    if (!c) continue;
    for (const l of Array.isArray(c.lines) ? c.lines : []) named.add(l);
    for (const r of Object.values(c.fees_by_role ?? {})) for (const l of Array.isArray(r?.lines) ? r.lines : []) named.add(l);
  }
  return [...named].filter((k) => officialCitation(lines.find((l) => l?.key === k)?.source)).sort();
}

/** The page's rows from the live release of each combination (pure). `table` is the fee table (the shipped one by default). */
export function coverageOf(latest: ReleaseRow[], table: FeeTable = FEE_TABLE): Coverage {
  const rows: CoverageRow[] = latest.map((r) => {
    const s = (r.snapshot ?? {}) as Snap, c = s.combination ?? {};
    const path = (c.path ?? []).map(text).filter(Boolean);
    const program = text(c.program), pathway = text(c.pathway) || null;
    // The category is the path between the program and the combination's own node, the path's last name
    // (Program › Category › Sub-category); a category named like its sub-category stays. The program is looked for
    // after the pathway, so a program named like its pathway is not repeated as a category (Copilot on #6511).
    const at = path.indexOf(program, pathway && path[0] === pathway ? 1 : 0);
    const below = at >= 0 ? path.slice(at + 1) : path.slice(pathway ? 1 : 0);
    const category = below.length && below[below.length - 1] === text(c.label) ? below.slice(0, -1) : below;
    const type = text(c.client_type);
    const client_type = type ? (PATHWAY_TYPE_LABEL as Record<string, string>)[type] ?? type : null;
    const sample = isDemoSnapshot(r.snapshot);
    const forms = (s.forms ?? []).filter((f) => text(f.form_number)).map((f): CoverageForm => {
      const n = text(f.form_number);
      const editions = [...new Set((s.field_maps ?? []).filter((m) => text(m.form_number) === n).map((m) => text(m.form_edition)).filter(Boolean))];
      return { form_number: n, title: text(f.title), kind: text(f.form_kind) || "data_form", status: f.status === "conditional" ? "conditional" : "always", editions, cited: null, sample: true };
    });
    return { key: text(c.key), client_type, pathway, program, category, label: text(c.label), release: { label: releaseLabel(r), released_at: r.releasedAt.toISOString() }, sample, forms };
  }).sort(byTrail);
  const filed = rows.flatMap((r) => r.forms.filter((f) => f.kind === "data_form"));
  const programOf = (r: CoverageRow) => JSON.stringify([r.client_type, r.pathway, r.program]);
  return { rows, releases: rows.length, programs: new Set(rows.map(programOf)).size, sample_programs: new Set(rows.filter((r) => r.sample).map(programOf)).size, forms: new Set(filed.map((f) => f.form_number)).size, sample_rows: rows.filter((r) => r.sample).length,
    editions: new Set(filed.flatMap((f) => f.editions.map((e) => JSON.stringify([f.form_number, e])))).size,
    sample_editions: new Set(filed.filter((f) => f.sample).flatMap((f) => f.editions.map((e) => JSON.stringify([f.form_number, e])))).size,
    cited_fees: citedFeeLines(rows.map((r) => r.key).filter(Boolean), table).length };
}
