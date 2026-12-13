// CP1-PORTAL-SIGN (R1.62): the signed-in client's door to sign from their portal (api/src/front-office/signing/portal.ts).
import type { Feature } from "../features.ts";
import { PortalSigning, PortalSigningController } from "../front-office/signing/portal.ts";
export default { controllers: [PortalSigningController], providers: [PortalSigning] } satisfies Feature;
