// SA1-COUNTRY (R1.84, R1.19): the countries ExpatReady serves (api/src/platform/countries/), Draft to Active, activated
// only with a published pack release. SystemIdentity is PF-4s's provider (features/platform-system-identity.ts).
import type { Feature } from "../features.ts";
import { CountriesController } from "../platform/countries/routes.ts";
import { CountryService } from "../platform/countries/service.ts";

export default {
  controllers: [CountriesController],
  providers: [CountryService],
} satisfies Feature;
