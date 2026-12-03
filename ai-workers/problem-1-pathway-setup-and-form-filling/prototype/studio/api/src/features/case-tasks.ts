// CS-T1 (R1.75 part 2): the case side's task hosts (`case`, `case_client`), which register on the platform's TaskHosts
// (features/platform-tasks.ts) at start-up. Registration only: the task routes are the platform's.
import type { Feature } from "../features.ts";
import { CaseTaskHosts } from "../case-tasks-host.ts";

export default { providers: [CaseTaskHosts] } satisfies Feature;
