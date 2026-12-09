// B170d-1: "View form" (api/src/form-view.ts), one page of a form copy drawn by our XFA engine, read-only.
import type { Feature } from "../features.ts";
import { FormViewController } from "../form-view.ts";
export default { controllers: [FormViewController] } satisfies Feature;
