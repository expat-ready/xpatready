// AG18-CLOSEDa (R1.35; challenge M3): the ImportPrograms port (ports/import-target.ts) over two reads: the configuration's
// newest releases (each with what keeps it from being startable; features/import-programs.ts passes
// Programs.newestReleases) and the firm's active services (fo_service). Kept apart from the Nest class so a check can pass
// its own releases without loading the studio.
import type { PrismaClient } from "@prisma/client";
import type { ImportPrograms, ImportProgramOption, ImportServiceOption } from "../../../../ports/import-target.ts";
import { firmScope } from "../firm-scope.ts";

export type Release = { release: { version: number; combinationId: string; combination: { label: string; combinationKey: string } }; missing: unknown[] };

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
    async offeredCheck(firmId: string) {
      const firm = firmScope(firmId).firmId;
      const startable = new Map((await newestReleases()).filter((x) => !x.missing.length).map((x) => [x.release.combination.combinationKey, x.release.combinationId]));
      return async (tx: unknown, pick: string) => {
        const at = pick.indexOf(":"), kind = pick.slice(0, at), ref = pick.slice(at + 1), t = tx as PrismaClient;
        if (kind === "SERVICE") return (await t.$queryRaw<unknown[]>`select 1 from fo_service where firm_id = ${firm}::uuid and id = ${ref}::uuid and active for share`).length === 1;
        const combinationId = kind === "PROGRAM" ? startable.get(ref) : undefined;
        if (!combinationId) return false;
        return (await t.$queryRaw<unknown[]>`select 1 from combination where id = ${combinationId}::uuid and retired_at is null for share`).length === 1;
      };
    },
  };
}
