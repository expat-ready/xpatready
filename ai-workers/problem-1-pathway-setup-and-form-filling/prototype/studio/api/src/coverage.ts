// IR-14 (second track, design/second-track-IR-rows-2026-12-07.md): the coverage page's one reader. Which programs,
// categories and forms the product covers today, built only from each live combination's newest published release
// (config_release.snapshot), never typed by hand and never read from the draft. A combination with no release, or a
// retired one, is not shown. Every immigration value on the page (form number, title, edition) is the release's own;
// P-170: a value is "Cited" only when the release carries its official address, quote and date, otherwise it is
// labelled Sample (a form line's release keeps its quote, not its page or date, so today every form is Sample).
// Open read (no person): GET /api/public/coverage, for the public page and for firm staff alike. US$0, no AI.
import { Controller, Get, Inject, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Db, OpenRead, Workspace } from "./core.ts";
import { coverageOf, type Coverage } from "./coverage-rows.ts";
export type { Coverage, CoverageForm, CoverageRow } from "./coverage-rows.ts";

@Injectable()
export class CoverageService {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace) {}
  async coverage(): Promise<Coverage> {
    const workspaceId = await this.ws.id();
    // The one live release of each combination (a newer release marks the older SUPERSEDED), of combinations that are
    // not retired (P-116: no new case opens on a retired one). A combination with no release is not here at all.
    // Breaker F3 (open read): only the parts the page shows leave the database, never whole snapshots (a release is
    // hundreds of kB of fields and maps). `snapshot` here is the small object coverageOf and isDemoSnapshot read.
    const rows = await this.db.$queryRaw<{ combination_id: string; version: number; released_at: Date; pack: number | null; snapshot: unknown }[]>(Prisma.sql`
      SELECT r.combination_id::text AS combination_id, r.version, r.released_at, p.version AS pack,
        jsonb_build_object(
          'combination', r.snapshot->'combination',
          'forms', COALESCE((SELECT jsonb_agg(jsonb_build_object('form_number', f->'form_number', 'title', f->'title', 'form_kind', f->'form_kind', 'status', f->'status') ORDER BY o) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.snapshot->'forms') = 'array' THEN r.snapshot->'forms' ELSE '[]'::jsonb END) WITH ORDINALITY AS x(f, o)), '[]'::jsonb),
          'field_maps', COALESCE((SELECT jsonb_agg(jsonb_build_object('form_number', m->'form_number', 'form_edition', m->'form_edition') ORDER BY o) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.snapshot->'field_maps') = 'array' THEN r.snapshot->'field_maps' ELSE '[]'::jsonb END) WITH ORDINALITY AS x(m, o)), '[]'::jsonb),
          'checks', COALESCE((SELECT jsonb_agg(jsonb_build_object('illustrative', c->'illustrative')) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.snapshot->'checks') = 'array' THEN r.snapshot->'checks' ELSE '[]'::jsonb END) AS y(c) WHERE (c->>'illustrative') = 'true'), '[]'::jsonb),
          'sources', COALESCE((SELECT jsonb_agg(jsonb_build_object('sample', z.s->'sample')) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.snapshot->'sources') = 'array' THEN r.snapshot->'sources' ELSE '[]'::jsonb END) AS z(s) WHERE (z.s->>'sample') = 'true'), '[]'::jsonb)
        ) AS snapshot
      FROM config_release r JOIN combination c ON c.id = r.combination_id LEFT JOIN pack_version p ON p.id = r.pack_version_id
      WHERE r.workspace_id = ${workspaceId}::uuid AND r.status = 'RELEASED' AND c.retired_at IS NULL`);
    return coverageOf(rows.map((r) => ({ combinationId: r.combination_id, version: r.version, releasedAt: r.released_at, snapshot: r.snapshot, packVersion: r.pack === null ? null : { version: r.pack } })));
  }
}

@Controller("api/public")
export class CoverageController {
  constructor(@Inject(CoverageService) private readonly s: CoverageService) {}
  @OpenRead("the public coverage page (IR-14): programs and forms from the published releases, no firm or case data") @Get("coverage") coverage() { return this.s.coverage(); }
}
