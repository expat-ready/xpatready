// PF-4ps (b2) (R1.62; concept §4 "Routes"; P-584 (4): each module builds its own page): the client portal's pages, all under
// /portal/:firmKey (the firm key is the invitation email's link). No staff shell and no simulated person: these routes
// mount bare (PF-1's seam, modules.tsx). (b3) puts Home in place of the landing and adds cases/:id.
import type { ModuleRoute } from "@/modules";
import { ActivatePage } from "./activate-page";
import { ForgotPasswordPage, SignInPage } from "./sign-in-page";
import { PortalGate, SignedInLanding } from "./states";

export const routes: ModuleRoute[] = [
  { path: "/portal/:firmKey/activate/:token", element: <ActivatePage /> },
  { path: "/portal/:firmKey/sign-in", element: <SignInPage /> },
  { path: "/portal/:firmKey/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/portal/:firmKey", element: <PortalGate title="Your portal">{(s) => <SignedInLanding {...s} />}</PortalGate> },
];
