// PF-4ps (b2) (R1.62; concept §4 "Routes"; P-584 (4): each module builds its own page): the client portal's pages, all under
// /portal/:firmKey (the firm key is the invitation email's link). No staff shell and no simulated person: these routes
// mount bare (PF-1's seam, modules.tsx). (b3): Home (cases and "Last update") in place of (b2)'s landing, and cases/:id.
// ADOPT-04 (CR-869): every portal page loads in the portal's own chunks, never with the staff pages (lazyPage, modules.tsx).
import { lazyPage, type ModuleRoute } from "@/modules";
import { COPY } from "./copy";

const ActivatePage = lazyPage(() => import("./activate-page").then((m) => m.ActivatePage));
const SignInPage = lazyPage(() => import("./sign-in-page").then((m) => m.SignInPage));
const ForgotPasswordPage = lazyPage(() => import("./sign-in-page").then((m) => m.ForgotPasswordPage));
const ResetPasswordPage = lazyPage(() => import("./sign-in-page").then((m) => m.ResetPasswordPage));
// A signed-in page: the gate and the page arrive together (one wait, one skeleton).
const PortalAccount = lazyPage(async () => {
  const [{ PortalGate }, { AccountPage }] = await Promise.all([import("./states"), import("./account-page")]);
  return function PortalAccount() { return <PortalGate title={COPY.accountTitle}>{(s) => <AccountPage {...s} />}</PortalGate>; };
});
const PortalCase = lazyPage(async () => {
  const [{ PortalGate }, { CasePage }, { HOME }] = await Promise.all([import("./states"), import("./case-page"), import("./home-page")]);
  return function PortalCase() { return <PortalGate title={HOME.caseTitle}>{(s) => <CasePage {...s} />}</PortalGate>; };
});
const PortalHome = lazyPage(async () => {
  const [{ PortalGate }, { HOME, HomePage }] = await Promise.all([import("./states"), import("./home-page")]);
  return function PortalHome() { return <PortalGate title={HOME.title}>{(s) => <HomePage {...s} />}</PortalGate>; };
});
// CP1-PORTAL-Q (#6805): the questionnaire's page, lazy like the others.
const PortalQuestions = lazyPage(async () => {
  const [{ PortalGate }, { QUESTIONS, QuestionsPage }] = await Promise.all([import("./states"), import("./questions-page")]);
  return function PortalQuestions() { return <PortalGate title={QUESTIONS.title}>{(s) => <QuestionsPage {...s} />}</PortalGate>; };
});
const PortalNotFound = lazyPage(async () => {
  const [{ PortalGate }, { NotFound }, { HOME }] = await Promise.all([import("./states"), import("./case-page"), import("./home-page")]);
  return function PortalNotFound() { return <PortalGate title={HOME.pageNotFoundTitle}>{(s) => <NotFound firmKey={s.firmKey} firm={s.me.firm.name} title={HOME.pageNotFoundTitle} />}</PortalGate>; };
});

export const routes: ModuleRoute[] = [
  { path: "/portal/:firmKey/activate/:token", element: <ActivatePage /> },
  { path: "/portal/:firmKey/sign-in", element: <SignInPage /> },
  { path: "/portal/:firmKey/forgot-password", element: <ForgotPasswordPage /> },
  // CP1-PASSWORD (GJ10): the forgot-password email's link, and the signed-in client's password and devices.
  { path: "/portal/:firmKey/reset/:token", element: <ResetPasswordPage /> },
  { path: "/portal/:firmKey/account", element: <PortalAccount /> },
  // CP1-PORTAL-Q: a "To answer" to-do's door, the case's family-link questionnaire through the portal's own door.
  { path: "/portal/:firmKey/cases/:id/questions", element: <PortalQuestions /> },
  { path: "/portal/:firmKey/cases/:id", element: <PortalCase /> },
  { path: "/portal/:firmKey", element: <PortalHome /> },
  // Any other address under a firm's portal (/cases, /cases/, /cases/x/y, /nope) is the portal's own Not found, never the
  // Studio's shell (breaker b3 Minor 1; BR-2: the planes never mix).
  { path: "/portal/:firmKey/*", element: <PortalNotFound /> },
];
