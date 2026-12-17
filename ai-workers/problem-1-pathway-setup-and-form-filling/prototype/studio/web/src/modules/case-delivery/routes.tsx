// CS-98s1a (R1.98): the case side's own module pages (P-559). The LMIA file page (concept CS-98-lmia r2 §4), its
// Recruitment step in this slice; the LMIA board stays with CS-98s1.
import { lazyPage, type ModuleRoute } from "@/modules";
const LmiaFilePage = lazyPage(() => import("./corporate/file-page").then((m) => m.LmiaFilePage));

export const routes: ModuleRoute[] = [
  { path: "/case-delivery/corporate/files/:id", element: <LmiaFilePage /> },
];
