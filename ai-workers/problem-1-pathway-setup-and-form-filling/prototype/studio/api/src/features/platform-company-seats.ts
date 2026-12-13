// CP9-2 (GJ7, R1.98; AG-15-10, -12, -13): a company's contacts as portal users (api/src/platform/client-identity/staff/
// company-seats.ts). Invitations go through PF-4pw's ClientPortalAccess (platform-client-portal-access.ts registers it).
import type { Feature } from "../features.ts";
import { CompanySeats, CompanySeatsController } from "../platform/client-identity/staff/company-seats.ts";

export default {
  controllers: [CompanySeatsController],
  providers: [CompanySeats],
} satisfies Feature;
