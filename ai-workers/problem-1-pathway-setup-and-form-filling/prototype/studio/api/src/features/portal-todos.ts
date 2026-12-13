// CP1-PORTAL-TODO (R1.62): the signed-in client's open to-dos across their own cases (api/src/portal-todos.ts).
import type { Feature } from "../features.ts";
import { PortalTodos, PortalTodosController } from "../portal-todos.ts";
export default { controllers: [PortalTodosController], providers: [PortalTodos] } satisfies Feature;
