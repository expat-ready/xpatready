// PF-19mi part 3 (R1.52; AG-10-11): the front office's labeller for `prospect` notification items (an email filed by rule
// to a prospect tells its owner, new-inbound-message), so the person's list names the prospect and opens its page.
import type { Feature } from "../features.ts";
import { ProspectNotificationLabels } from "../front-office/mail-match/prospect-labels.ts";

export default { controllers: [], providers: [ProspectNotificationLabels] } satisfies Feature;
