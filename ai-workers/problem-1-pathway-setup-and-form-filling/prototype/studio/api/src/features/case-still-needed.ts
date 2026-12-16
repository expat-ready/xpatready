// CP1-STILLNEEDED (R1.101): the Still needed read and its two doors, the family link's, the own link's and the portal's (api/src/still-needed.ts).
import type { Feature } from "../features.ts";
import { CaseStillNeededController, LinkStillNeededController, PortalStillNeededController, StillNeededRead } from "../still-needed.ts";
export default { controllers: [CaseStillNeededController, LinkStillNeededController, PortalStillNeededController], providers: [StillNeededRead] } satisfies Feature;
