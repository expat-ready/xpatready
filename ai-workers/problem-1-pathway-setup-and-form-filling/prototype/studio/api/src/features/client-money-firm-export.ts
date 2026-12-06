// PF-11 part 2b: client money's sections of the firm's full data download, registered on the platform's PgFirmExport
// (features/platform-firm-export.ts) from client money's own feature file; no edit to client money's services.
import type { Feature } from "../features.ts";
import { CLIENT_MONEY_MODULE, clientMoneySections } from "../client-money/export/sections.ts";
import { PgFirmExport } from "../platform/firm-export/registry.ts";

export const MONEY_EXPORT_REGISTERED = "MONEY_EXPORT_REGISTERED";
export default {
  providers: [{ provide: MONEY_EXPORT_REGISTERED, useFactory: (port: PgFirmExport) => { port.register(CLIENT_MONEY_MODULE, clientMoneySections); return true; }, inject: [PgFirmExport] }],
} satisfies Feature;
