// CP1-PORTAL-Q (R1.62): the signed-in client's door to their case's family-link questionnaire (api/src/portal-questionnaire.ts).
import type { Feature } from "../features.ts";
import { PortalQuestionnaire, PortalQuestionnaireController } from "../portal-questionnaire.ts";
export default { controllers: [PortalQuestionnaireController], providers: [PortalQuestionnaire] } satisfies Feature;
