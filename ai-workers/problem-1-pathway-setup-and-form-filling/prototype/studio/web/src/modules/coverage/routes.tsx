// IR-14: the coverage page (public, and firm staff read the same address): programs, categories and forms the product
// covers today, from the published releases (GET /api/public/coverage).
import type { ModuleRoute } from "@/modules";
import { CoveragePage } from "./coverage-page";

export const routes: ModuleRoute[] = [
  { path: "/coverage", element: <CoveragePage /> },   // IR-14 (public)
];
