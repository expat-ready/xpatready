// PF-4ps (b2) (R1.62; concept §4 "Routes"; P-584 (4): each module builds its own page): the client portal's pages, all under
// /portal/:firmKey (the firm key is the invitation email's link). No staff shell and no simulated person: these routes
// mount bare (PF-1's seam, modules.tsx). (b3): Home (cases and "Last update") in place of (b2)'s landing, and cases/:id.
import type { ModuleRoute } from "@/modules";
import { ActivatePage } from "./activate-page";
import { CasePage } from "./case-page";
import { HOME, HomePage } from "./home-page";
import { ForgotPasswordPage, SignInPage } from "./sign-in-page";
import { PortalGate } from "./states";

export const routes: ModuleRoute[] = [
  { path: "/portal/:firmKey/activate/:token", element: <ActivatePage /> },
  { path: "/portal/:firmKey/sign-in", element: <SignInPage /> },
  { path: "/portal/:firmKey/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/portal/:firmKey/cases/:id", element: <PortalGate title={HOME.caseTitle}>{(s) => <CasePage {...s} />}</PortalGate> },
  { path: "/portal/:firmKey", element: <PortalGate title={HOME.title}>{(s) => <HomePage {...s} />}</PortalGate> },
];
