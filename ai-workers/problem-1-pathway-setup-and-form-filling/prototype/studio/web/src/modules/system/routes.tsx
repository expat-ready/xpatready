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
// Console routes (Lead 14, 4 Dec): R1.113 to R1.120's pages at the rows' own file paths, each a placeholder until its
// screen PR replaces that one file.
import { BannerPage } from "./banner-page";
import { BusinessPage } from "./business-page";
import { IntegrationsPage } from "./integrations-page";
import { MaintenancePage } from "./maintenance-page";
import { SecurityPage } from "./security-page";
import { StaffPage } from "./staff-page";
import { AcceptInvitePage } from "./accept-invite-page";   // PF-117 part 3 (QA-875): the invite link's page
import { TemplatesPage } from "./templates-page";
import { TemplatePage } from "./template-page";   // PF-120 part 3b: one template's workspace
import { CountriesPage } from "./countries-page";   // SA1-COUNTRY: the country's settings (one country: no list)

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
  { path: "/system/accept-invite", element: <AcceptInvitePage /> },
  { path: "/system/analytics", element: <BusinessPage /> },
  { path: "/system/integrations", element: <IntegrationsPage /> },
  { path: "/system/templates", element: <TemplatesPage /> },
  { path: "/system/templates/:key", element: <TemplatePage /> },
  { path: "/system/banner", element: <BannerPage /> },
  { path: "/system/security", element: <SecurityPage /> },
  { path: "/system/maintenance", element: <MaintenancePage /> },
  { path: "/system/countries", element: <CountriesPage /> },
];
