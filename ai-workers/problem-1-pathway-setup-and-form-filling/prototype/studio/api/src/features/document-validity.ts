// SA1B-VALIDITY (CR-580): a filing's target filing date, set by staff and audited; documents are checked against it.
import type { Feature } from "../features.ts";
import { FilingTargets, FilingTargetsController } from "../document-validity.ts";
export default { controllers: [FilingTargetsController], providers: [FilingTargets] } satisfies Feature;
