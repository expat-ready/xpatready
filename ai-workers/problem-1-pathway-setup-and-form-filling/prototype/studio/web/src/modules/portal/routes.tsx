// PF-4ps (b2) (R1.62; concept §4 "Routes"; P-584 (4): each module builds its own page): the client portal's pages, all under
// /portal/:firmKey (the firm key is the invitation email's link). No staff shell and no simulated person: these routes
// mount bare (PF-1's seam, modules.tsx). (b3): Home (cases and "Last update") in place of (b2)'s landing, and cases/:id.
import type { ModuleRoute } from "@/modules";
import { AccountPage } from "./account-page";
import { ActivatePage } from "./activate-page";
import { CasePage, NotFound } from "./case-page";
import { HOME, HomePage } from "./home-page";
import { QUESTIONS, QuestionsPage } from "./questions-page";
import { ForgotPasswordPage, ResetPasswordPage, SignInPage } from "./sign-in-page";
import { COPY } from "./copy";
import { PortalGate } from "./states";

export const routes: ModuleRoute[] = [
  { path: "/portal/:firmKey/activate/:token", element: <ActivatePage /> },
  { path: "/portal/:firmKey/sign-in", element: <SignInPage /> },
  { path: "/portal/:firmKey/forgot-password", element: <ForgotPasswordPage /> },
  // CP1-PASSWORD (GJ10): the forgot-password email's link, and the signed-in client's password and devices.
  { path: "/portal/:firmKey/reset/:token", element: <ResetPasswordPage /> },
  { path: "/portal/:firmKey/account", element: <PortalGate title={COPY.accountTitle}>{(s) => <AccountPage {...s} />}</PortalGate> },
  // CP1-PORTAL-Q: a "To answer" to-do's door, the case's family-link questionnaire through the portal's own door.
  { path: "/portal/:firmKey/cases/:id/questions", element: <PortalGate title={QUESTIONS.title}>{(s) => <QuestionsPage {...s} />}</PortalGate> },
  { path: "/portal/:firmKey/cases/:id", element: <PortalGate title={HOME.caseTitle}>{(s) => <CasePage {...s} />}</PortalGate> },
  { path: "/portal/:firmKey", element: <PortalGate title={HOME.title}>{(s) => <HomePage {...s} />}</PortalGate> },
  // Any other address under a firm's portal (/cases, /cases/, /cases/x/y, /nope) is the portal's own Not found, never the
  // Studio's shell (breaker b3 Minor 1; BR-2: the planes never mix).
  { path: "/portal/:firmKey/*", element: <PortalGate title={HOME.pageNotFoundTitle}>{(s) => <NotFound firmKey={s.firmKey} firm={s.me.firm.name} title={HOME.pageNotFoundTitle} />}</PortalGate> },
];
