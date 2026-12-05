// PF-29d (R1.75 part 2): the front office's task host (`fo_person`, with context LEAD or PROSPECT), which registers on the
// platform's TaskHosts (features/platform-tasks.ts) at start-up. Registration only: the task routes are the platform's.
import type { Feature } from "../features.ts";
import { FrontOfficeTaskHost } from "../front-office/tasks-host.ts";

export default { providers: [FrontOfficeTaskHost] } satisfies Feature;
