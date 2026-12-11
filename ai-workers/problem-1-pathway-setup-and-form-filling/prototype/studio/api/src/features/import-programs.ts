// AG18-CLOSEDa (R1.35; challenge M3): the import engine's ImportPrograms port (ports/import-target.ts) over the
// configuration and the front office, so the engine needs no studio Actor: the programs are each not retired
// combination's newest release that a case can open on (Programs.newestReleases, the list "Open a case?" offers, kept
// when startable), named by combination key with the release version; the services are the firm's active ones.
import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import type { Feature } from "../features.ts";
import { Db, Workspace } from "../core.ts";
import type { ImportPrograms, ImportProgramOption, ImportServiceOption } from "../../../ports/import-target.ts";
import { firmScope } from "../platform/firm-scope.ts";
import { Programs } from "../programs.ts";
import { IMPORT_PROGRAMS } from "./platform-import.ts";

type Release = { release: { version: number; combinationId: string; combination: { label: string; combinationKey: string } }; missing: unknown[] };

/** The port over its two reads (a check passes its own `newestReleases`). */
export function importProgramsOver(db: PrismaClient, newestReleases: () => Promise<Release[]>): ImportPrograms {
  return {
    async listFor(firmId: string) {
      const releases = await newestReleases();
      const programs: ImportProgramOption[] = releases.filter((x) => !x.missing.length)
        .map((x) => ({ key: x.release.combination.combinationKey, label: x.release.combination.label, version: x.release.version }))
        .sort((a, b) => a.label.localeCompare(b.label));
      const rows = await db.foService.findMany({ where: firmScope(firmId, { active: true }), orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, label: true, combinationId: true } });
      const keyOf = new Map(releases.map((x) => [x.release.combinationId, x.release.combination.combinationKey]));
      const services: ImportServiceOption[] = rows.map((r) => ({ id: r.id, label: r.label, programKey: r.combinationId ? keyOf.get(r.combinationId) ?? null : null }));
      return { programs, services };
    },
  };
}

@Injectable()
export class StudioImportPrograms implements ImportPrograms {
  private readonly port: ImportPrograms;
  constructor(@Inject(Db) db: PrismaClient, @Inject(Workspace) ws: Workspace, @Inject(Programs) programs: Programs) {
    this.port = importProgramsOver(db, async () => programs.newestReleases(await ws.id()));
  }
  listFor(firmId: string) { return this.port.listFor(firmId); }
}

export default { providers: [{ provide: IMPORT_PROGRAMS, useClass: StudioImportPrograms }] } satisfies Feature;
