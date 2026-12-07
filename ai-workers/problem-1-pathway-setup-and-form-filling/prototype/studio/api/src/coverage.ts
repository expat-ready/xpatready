// IR-14 (second track, design/second-track-IR-rows-2026-12-07.md): the coverage page's one reader. Which programs,
// categories and forms the product covers today, built only from each live combination's newest published release
// (config_release.snapshot), never typed by hand and never read from the draft. A combination with no release, or a
// retired one, is not shown. Every immigration value on the page (form number, title, edition) is the release's own;
// P-170: a value is "Cited" only when the release carries its official address, quote and date, otherwise it is
// labelled Sample (a form line's release keeps its quote, not its page or date, so today every form is Sample).
// Open read (no person): GET /api/public/coverage, for the public page and for firm staff alike. US$0, no AI.
import { Controller, Get, Inject, Injectable } from "@nestjs/common";
import { isDemoSnapshot } from "../../engine/validate.ts";
import { Db, OpenRead, Workspace } from "./core.ts";

export type CoverageForm = {
  form_number: string; title: string; kind: string; status: "always" | "conditional";
  editions: string[];
  /** The release's quote for this form line (the words that put the form in the application), when it keeps one. */
  quote: string | null;
  /** P-170: the official source the release carries for this form; null when it carries none (then sample is true). */
  cited: { url: string; page: string | null; quote: string; date: string } | null;
  sample: boolean;
};
export type CoverageRow = {
  key: string; pathway: string | null; program: string; category: string[]; label: string;
  release: { version: number; released_at: string };
  /** The whole release is Sample content (an illustrative combination, an illustrative check or a Sample source). */
  sample: boolean;
  forms: CoverageForm[];
};
export type Coverage = { rows: CoverageRow[]; releases: number; programs: number; forms: number; sample_rows: number };

type ReleaseRow = { combinationId: string; version: number; releasedAt: Date; snapshot: unknown };
type Snap = {
  combination?: { key?: string; label?: string; program?: string; pathway?: string | null; path?: string[] };
  forms?: { form_number?: string; title?: string; form_kind?: string; status?: string; source_quote?: string | null }[];
  field_maps?: { form_number?: string; form_edition?: string }[];
};
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The page's rows from the newest release of each combination (pure: the test reads it too). */
export function coverageOf(latest: ReleaseRow[]): Coverage {
  const rows: CoverageRow[] = latest.map((r) => {
    const s = (r.snapshot ?? {}) as Snap, c = s.combination ?? {};
    const path = (c.path ?? []).map(text).filter(Boolean);
    const program = text(c.program), pathway = text(c.pathway) || null;
    // The category is the path between the program and the combination's own name (Program › Category › Sub-category).
    const at = path.indexOf(program);
    const category = (at >= 0 ? path.slice(at + 1) : path.slice(pathway ? 1 : 0)).filter((x) => x !== text(c.label));
    const sample = isDemoSnapshot(r.snapshot);
    const forms = (s.forms ?? []).filter((f) => text(f.form_number)).map((f): CoverageForm => {
      const n = text(f.form_number);
      const editions = [...new Set((s.field_maps ?? []).filter((m) => text(m.form_number) === n).map((m) => text(m.form_edition)).filter(Boolean))];
      return { form_number: n, title: text(f.title), kind: text(f.form_kind) || "data_form", status: f.status === "conditional" ? "conditional" : "always", editions, quote: text(f.source_quote) || null, cited: null, sample: true };
    });
    return { key: text(c.key), pathway, program, category, label: text(c.label), release: { version: r.version, released_at: r.releasedAt.toISOString() }, sample, forms };
  }).sort((a, b) => [a.pathway ?? "", a.program, ...a.category, a.label].join("\u0000").localeCompare([b.pathway ?? "", b.program, ...b.category, b.label].join("\u0000"), "en-CA"));
  return { rows, releases: rows.length, programs: new Set(rows.map((r) => `${r.pathway}\u0000${r.program}`)).size, forms: new Set(rows.flatMap((r) => r.forms.map((f) => f.form_number))).size, sample_rows: rows.filter((r) => r.sample).length };
}

@Injectable()
export class CoverageService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace) {}
  async coverage(): Promise<Coverage> {
    const workspaceId = await this.ws.id();
    // Newest release of each combination that is not retired (P-116: no new case opens on a retired one).
    const all = await this.db.configRelease.findMany({ where: { workspaceId, status: "RELEASED", combination: { retiredAt: null } }, orderBy: [{ combinationId: "asc" }, { version: "desc" }], select: { combinationId: true, version: true, releasedAt: true, snapshot: true } });
    const seen = new Set<string>();
    return coverageOf(all.filter((r) => !seen.has(r.combinationId) && !!seen.add(r.combinationId)));
  }
}

@Controller("api/public")
export class CoverageController {
  constructor(@Inject(CoverageService) private readonly s: CoverageService) {}
  @OpenRead("the public coverage page (IR-14): programs and forms from the published releases, no firm or case data") @Get("coverage") coverage() { return this.s.coverage(); }
}
