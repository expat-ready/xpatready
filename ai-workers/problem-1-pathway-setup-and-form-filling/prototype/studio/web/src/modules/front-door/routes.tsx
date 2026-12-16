// IR-14: the coverage page (public, and firm staff read the same address): programs, categories and forms the product
// covers today, from the published releases (GET /api/public/coverage). In the public front door's folder (IR-12), whose
// merge scope is the platform's (check-mergify-scopes.sh FOLDERS), so no new area is needed.
import { lazyPage, type ModuleRoute } from "@/modules";

const CoveragePage = lazyPage(() => import("./coverage-page").then((m) => m.CoveragePage));

export const routes: ModuleRoute[] = [
  { path: "/coverage", element: <CoveragePage /> },   // IR-14 (public)
];
