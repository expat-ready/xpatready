// PF-17 part 4 PR B (R1.93; concept r2 §4): our console's pages, under the module's own word /system (PF-1's seam).
// /system opens Firms; PR C adds Support.
import { Navigate } from "react-router-dom";
import { lazyPage, type ModuleRoute } from "@/modules";
const BreachesPage = lazyPage(() => import("./privacy/breaches-page").then((m) => m.BreachesPage));   // PF-21rs A1: the Privacy group's pages
const BreachPage = lazyPage(() => import("./privacy/breach-page").then((m) => m.BreachPage));   // PF-21rs A2
const HoldsPage = lazyPage(() => import("./privacy/holds-page").then((m) => m.HoldsPage));   // PF-21rs B2
const RequestPage = lazyPage(() => import("./privacy/request-page").then((m) => m.RequestPage));   // PF-21rs B1
const RequestsPage = lazyPage(() => import("./privacy/requests-page").then((m) => m.RequestsPage));   // PF-21rs B1
const FirmsPage = lazyPage(() => import("./firms-page").then((m) => m.FirmsPage));
const SupportPage = lazyPage(() => import("./support-page").then((m) => m.SupportPage));
// Console routes (Lead 14, 4 Dec): R1.113 to R1.120's pages at the rows' own file paths, each a placeholder until its
// screen PR replaces that one file.
const BannerPage = lazyPage(() => import("./banner-page").then((m) => m.BannerPage));
const BusinessPage = lazyPage(() => import("./business-page").then((m) => m.BusinessPage));
const IntegrationsPage = lazyPage(() => import("./integrations-page").then((m) => m.IntegrationsPage));
const MaintenancePage = lazyPage(() => import("./maintenance-page").then((m) => m.MaintenancePage));
const SecurityPage = lazyPage(() => import("./security-page").then((m) => m.SecurityPage));
const StaffPage = lazyPage(() => import("./staff-page").then((m) => m.StaffPage));
const AcceptInvitePage = lazyPage(() => import("./accept-invite-page").then((m) => m.AcceptInvitePage));   // PF-117 part 3 (QA-875): the invite link's page
const TemplatesPage = lazyPage(() => import("./templates-page").then((m) => m.TemplatesPage));
const TemplatePage = lazyPage(() => import("./template-page").then((m) => m.TemplatePage));   // PF-120 part 3b: one template's workspace
const CountriesPage = lazyPage(() => import("./countries-page").then((m) => m.CountriesPage));   // SA1-COUNTRY: the country's settings (one country: no list)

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
