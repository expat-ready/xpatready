// CP9-2b (GJ7, R1.80; AG-15-11, -47, AG-17-21): the staff routes behind a company's seats panel: the panel's read, the
// roster toggle per LMIA file, the file header's read and its employer-items switch (api/src/platform/client-identity/
// staff/company-roster.ts; the route block in staff/routes.ts).
import type { Feature } from "../features.ts";
import { CompanyRoster } from "../platform/client-identity/staff/company-roster.ts";
import { CompanyRosterController } from "../platform/client-identity/staff/routes.ts";

export default {
  controllers: [CompanyRosterController],
  providers: [CompanyRoster],
} satisfies Feature;
