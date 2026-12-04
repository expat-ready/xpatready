// PF-17 part 4 PR B (R1.93; concept r2 §4): our console's pages, under the module's own word /system (PF-1's seam).
// /system opens Firms; PR C adds Support.
import { Navigate } from "react-router-dom";
import type { ModuleRoute } from "@/modules";
import { BreachesPage } from "./privacy/breaches-page";   // PF-21rs A1: the Privacy group's pages
import { BreachPage } from "./privacy/breach-page";   // PF-21rs A2
import { HoldsPage } from "./privacy/holds-page";   // PF-21rs B2
import { RequestPage } from "./privacy/request-page";   // PF-21rs B1
import { RequestsPage } from "./privacy/requests-page";   // PF-21rs B1
import { FirmsPage } from "./firms-page";
import { SupportPage } from "./support-page";
// Console routes (Lead 14, 4 Dec): R1.113 to R1.120's pages, each a placeholder until its screen PR replaces its own file.
import { AnalyticsPage } from "./placeholders/analytics-page";
import { BannerPage } from "./placeholders/banner-page";
import { IntegrationsPage } from "./placeholders/integrations-page";
import { MaintenancePage } from "./placeholders/maintenance-page";
import { SecurityPage } from "./placeholders/security-page";
import { StaffPage } from "./placeholders/staff-page";
import { TemplatesPage } from "./placeholders/templates-page";

export const routes: ModuleRoute[] = [
  { path: "/system", element: <Navigate to="/system/firms" replace /> },
  { path: "/system/privacy/breaches", element: <BreachesPage /> },
  { path: "/system/privacy/breaches/:id", element: <BreachPage /> },
  { path: "/system/privacy/requests", element: <RequestsPage /> },
  { path: "/system/privacy/requests/:id", element: <RequestPage /> },
  { path: "/system/privacy/holds", element: <HoldsPage /> },
  { path: "/system/firms", element: <FirmsPage /> },
  { path: "/system/support", element: <SupportPage /> },
  { path: "/system/staff", element: <StaffPage /> },
  { path: "/system/analytics", element: <AnalyticsPage /> },
  { path: "/system/integrations", element: <IntegrationsPage /> },
  { path: "/system/templates", element: <TemplatesPage /> },
  { path: "/system/banner", element: <BannerPage /> },
  { path: "/system/security", element: <SecurityPage /> },
  { path: "/system/maintenance", element: <MaintenancePage /> },
];
