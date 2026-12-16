// CORP-NAV (R1.80; founder P-1040): the corporate module's pages through PF-1's seam. Both pages ask the server; a firm
// whose plan does not include the module gets Page not found at these addresses (runtime/employer-page.tsx).
import { lazyPage, type ModuleRoute } from "@/modules";

const EmployersPage = lazyPage(() => import("@/runtime/employer-page").then((m) => m.EmployersPage));
const EmployerPage = lazyPage(() => import("@/runtime/employer-page").then((m) => m.EmployerPage));

export const routes: ModuleRoute[] = [
  { path: "/corporate/employers", element: <EmployersPage /> },
  { path: "/corporate/employers/:id", element: <EmployerPage /> },
];
