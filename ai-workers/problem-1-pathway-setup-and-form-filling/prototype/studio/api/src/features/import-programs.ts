// AG18-CLOSEDa (R1.35; challenge M3): the import engine's ImportPrograms port (ports/import-target.ts) over the
// configuration and the front office, so the engine needs no studio Actor: the programs are each not retired
// combination's newest release that a case can open on (Programs.newestReleases, the list "Open a case?" offers, kept
// when startable), named by combination key with the release version; the services are the firm's active ones.
import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import type { Feature } from "../features.ts";
import { Db, Workspace } from "../core.ts";
import type { ImportPrograms } from "../../../ports/import-target.ts";
import { importProgramsOver } from "../platform/import/import-programs.ts";
import { Programs } from "../programs.ts";
import { IMPORT_PROGRAMS } from "./platform-import.ts";

@Injectable()
export class StudioImportPrograms implements ImportPrograms {
  private readonly port: ImportPrograms;
  constructor(@Inject(Db) db: PrismaClient, @Inject(Workspace) ws: Workspace, @Inject(Programs) programs: Programs) {
    this.port = importProgramsOver(db, async () => programs.newestReleases(await ws.id()));
  }
  listFor(firmId: string) { return this.port.listFor(firmId); }
  stillOffered(tx: unknown, firmId: string, pick: string) { return this.port.stillOffered(tx, firmId, pick); }
}

export default { providers: [{ provide: IMPORT_PROGRAMS, useClass: StudioImportPrograms }] } satisfies Feature;
