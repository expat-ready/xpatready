// PF-6 part 1: the platform's staff pages through PF-1's seam: the sign-in link's page (no session, but the staff sign-in's own door: ADOPT-04 counts it as staff) and My account; PF-21s: Complaints.
import { lazyPage, type ModuleRoute } from "@/modules";
import { complaintRoutes } from "./complaints/routes";
import { Navigate } from "react-router-dom";

const AccountPage = lazyPage(() => import("./account-page").then((m) => m.AccountPage));
const HomePage = lazyPage(() => import("./home/home-page").then((m) => m.HomePage));
const TasksPage = lazyPage(() => import("./tasks/tasks-page").then((m) => m.TasksPage));
// CORP-NAV (R1.80; founder P-1040): the corporate module's two pages, in this menu's Corporate section. Both ask the
// server; a firm whose plan does not include the module gets Page not found (runtime/employer-page.tsx).
const EmployersPage = lazyPage(() => import("@/runtime/employer-page").then((m) => m.EmployersPage));
const EmployerPage = lazyPage(() => import("@/runtime/employer-page").then((m) => m.EmployerPage));
const CallbackPage = lazyPage(() => import("./callback-page").then((m) => m.CallbackPage));
const ForgotPage = lazyPage(() => import("./recover-pages").then((m) => m.ForgotPage));   // AG1-RECOVER
const ResetPage = lazyPage(() => import("./recover-pages").then((m) => m.ResetPage));   // AG1-RECOVER
const TeamPage = lazyPage(() => import("./staff/team-page").then((m) => m.TeamPage));
const LicencePage = lazyPage(() => import("./account/licence-page").then((m) => m.LicencePage));
const SecurityPage = lazyPage(() => import("./account/security-page").then((m) => m.SecurityPage));
const AcceptPage = lazyPage(() => import("./staff/accept-page").then((m) => m.AcceptPage));
const LicencesPage = lazyPage(() => import("./staff/licences-page").then((m) => m.LicencesPage));
const TermsAcceptancesPage = lazyPage(() => import("./terms/acceptances-page").then((m) => m.TermsAcceptancesPage));
const PricingPage = lazyPage(() => import("./signup/pricing-page").then((m) => m.PricingPage));
const DataProcessingPage = lazyPage(() => import("./legal/legal-page").then((m) => m.DataProcessingPage));
const PrivacyPage = lazyPage(() => import("./legal/legal-page").then((m) => m.PrivacyPage));
const TermsPage = lazyPage(() => import("./legal/legal-page").then((m) => m.TermsPage));
const SignUpPage = lazyPage(() => import("./signup/signup-page").then((m) => m.SignUpPage));
const VerifyPage = lazyPage(() => import("./signup/verify-page").then((m) => m.VerifyPage));
const InvitedSignUpPage = lazyPage(() => import("./signup/invited-page").then((m) => m.InvitedSignUpPage));
const BillingPage = lazyPage(() => import("./saas/billing-page").then((m) => m.BillingPage));
const OfficesPage = lazyPage(() => import("./settings/offices-page").then((m) => m.OfficesPage));
const AdvancedPage = lazyPage(() => import("./settings/advanced-page").then((m) => m.AdvancedPage));
const BrandingPage = lazyPage(() => import("./branding/branding-page").then((m) => m.BrandingPage));
const FirmProfilePage = lazyPage(() => import("./settings/firm-profile-page").then((m) => m.FirmProfilePage));
const SupportPage = lazyPage(() => import("./settings/support-page").then((m) => m.SupportPage));
const SupportTicketPage = lazyPage(() => import("./settings/support-page").then((m) => m.SupportTicketPage));
const NotificationsPage = lazyPage(() => import("./settings/notifications-page").then((m) => m.NotificationsPage));
const AllNotificationsPage = lazyPage(() => import("./notifications/all-page").then((m) => m.AllNotificationsPage));
const ActivityLogPage = lazyPage(() => import("./audit/activity-log-page").then((m) => m.ActivityLogPage));
const PublicTrustPage = lazyPage(() => import("./trust/public-trust-page").then((m) => m.PublicTrustPage));
const AccessibilityPage = lazyPage(() => import("./accessibility/statement-page").then((m) => m.AccessibilityPage));
const PublicStatusPage = lazyPage(() => import("./status/public-status-page").then((m) => m.PublicStatusPage));
const SecurityOverviewPage = lazyPage(() => import("./trust/security-overview-page").then((m) => m.SecurityOverviewPage));
const TrustPage = lazyPage(() => import("./trust/trust-page").then((m) => m.TrustPage));
const ExportPage = lazyPage(() => import("./saas/export/export-page").then((m) => m.ExportPage));
const YourDataPage = lazyPage(() => import("./saas/export/export-page").then((m) => m.YourDataPage));
const ReportsPage = lazyPage(() => import("./reports/reports-page").then((m) => m.ReportsPage));
const TemplatePage = lazyPage(() => import("./messages/templates/templates-page").then((m) => m.TemplatePage));
const TemplatesPage = lazyPage(() => import("./messages/templates/templates-page").then((m) => m.TemplatesPage));
const ImportsPage = lazyPage(() => import("./import/imports-page").then((m) => m.ImportsPage));
const ImportPage = lazyPage(() => import("./import/import-flow").then((m) => m.ImportPage));
const NewImportPage = lazyPage(() => import("./import/import-flow").then((m) => m.NewImportPage));
const CustomFieldsPage = lazyPage(() => import("./custom-fields/settings-page").then((m) => m.CustomFieldsPage));
const AutomaticMessagesPage = lazyPage(() => import("./automation/automatic-messages-page").then((m) => m.AutomaticMessagesPage));
const AutomationTimingsPage = lazyPage(() => import("./automation/timings-page").then((m) => m.AutomationTimingsPage));
const ConnectionsPage = lazyPage(() => import("./mailbox/mailboxes-page").then((m) => m.ConnectionsPage));
const EmailPage = lazyPage(() => import("./mailbox/mailboxes-page").then((m) => m.EmailPage));
const UnmatchedPage = lazyPage(() => import("./mailbox/unmatched-page").then((m) => m.UnmatchedPage));
const HelpPage = lazyPage(() => import("./help/help-page").then((m) => m.HelpPage));
const SettingsHubPage = lazyPage(() => import("./settings/hub-page").then((m) => m.SettingsHubPage));   // ADOPT-13 (R1.92)

export const routes: ModuleRoute[] = [
  { path: "/sign-in/callback", element: <CallbackPage /> },
  { path: "/sign-in/forgot", element: <ForgotPage /> },   // AG1-RECOVER (public): Forgot your password? The email, the same words for every email
  { path: "/sign-in/reset", element: <ResetPage /> },   // AG1-RECOVER (public): the emailed code and a new password
  { path: "/home", element: <HomePage /> },   // PF-18h: the staff Home (sign-in lands here)
  { path: "/tasks", element: <TasksPage /> },   // PF-29f p4 (R1.75): My Tasks, Unassigned tasks, Unassigned cases
  { path: "/corporate/employers", element: <EmployersPage /> },   // CORP-NAV: Corporate › Employers
  { path: "/corporate/employers/:id", element: <EmployerPage /> },
  { path: "/platform/reports", element: <ReportsPage /> },   // R1.79 part 4 (PF-R3): the firm's Reports page
  { path: "/account", element: <AccountPage /> },
  ...complaintRoutes,
  { path: "/platform/team", element: <TeamPage /> },   // PF-6 part 2a
  { path: "/account/licence", element: <LicencePage /> },   // PF-6 part 2b
  { path: "/platform/licences", element: <LicencesPage /> },   // PF-6 part 2b
  { path: "/platform/security", element: <SecurityPage /> },   // PF-6 part 2b
  { path: "/invitation", element: <AcceptPage /> },   // PF-6 part 2b (public: the invitation email's link)
  { path: "/platform/terms", element: <TermsAcceptancesPage /> },   // PF-5t part 2
  { path: "/pricing", element: <PricingPage /> },   // PF-5s part 1 (public)
  { path: "/platform/trust", element: <TrustPage /> },   // IR-8: My account › Trust (every staff member)
  { path: "/trust", element: <PublicTrustPage /> },   // IR-8 (public, BR-8): no sign-in, no route called
  { path: "/trust/security", element: <SecurityOverviewPage /> },   // PL-5 (public): the printable security overview
  { path: "/status", element: <PublicStatusPage /> },   // PL-8 part 1 (public): service status, no sign-in
  { path: "/accessibility", element: <AccessibilityPage /> },   // PL-11 (public): the accessibility statement, no sign-in
  { path: "/legal/terms", element: <TermsPage /> },   // IR-13 (public): the url sign-up's Terms of Service version records
  { path: "/legal/privacy", element: <PrivacyPage /> },   // IR-13 (public): the Privacy Notice's recorded url
  { path: "/legal/data-processing", element: <DataProcessingPage /> },   // IR-13 (public): the Data Processing Terms' recorded url
  { path: "/terms", element: <Navigate to="/legal/terms" replace /> },   // IR-13: the short address
  { path: "/privacy", element: <Navigate to="/legal/privacy" replace /> },   // IR-13: the short address
  { path: "/sign-up", element: <SignUpPage /> },   // PF-5s part 1 (public): Sign up, then Check your email
  { path: "/sign-up/verify", element: <VerifyPage /> },   // PF-5s part 1 (public): the email's link (PF-5's door writes it)
  { path: "/sign-up/invited", element: <InvitedSignUpPage /> },   // PF-5s S8 (public): a private sign-up link (R1.90; PF-5's GET|POST /api/public/signup/:token)
  { path: "/platform/settings", element: <SettingsHubPage /> },   // ADOPT-13 (R1.92): the settings hub; each section keeps its own address below
  { path: "/settings/billing", element: <BillingPage /> },   // PF-5s part 2: Plan and billing (PF-5 part 2 returns from Stripe here)
  { path: "/platform/offices", element: <OfficesPage /> },   // PF-18s part 1: Offices (Owner and Admin)
  { path: "/platform/offices/:id", element: <OfficesPage /> },   // PF-31: one office's edit at its own address (a workspace tab)
  { path: "/platform/advanced", element: <AdvancedPage /> },   // PF-121 part 2 (R1.121): Settings › Advanced, Escalation and At-risk marks
  { path: "/platform/branding", element: <BrandingPage /> },   // PF-13 part 2: Branding (Owner and Admin; R1.23)
  { path: "/platform/firm-profile", element: <FirmProfilePage /> },   // PF-5s S5: Firm profile (R1.92)
  { path: "/platform/support", element: <SupportPage /> },   // PF-18s part 2: Help & support
  { path: "/platform/support/:id", element: <SupportTicketPage /> },   // PF-18s part 2: one ticket
  { path: "/account/notifications", element: <NotificationsPage /> },   // PF-18s part 3: My account → Notifications (everyone's own)
  { path: "/account/notifications/all", element: <AllNotificationsPage /> },   // PF-18ns: My account → Notifications → All
  { path: "/platform/activity-log", element: <ActivityLogPage /> },   // AUD-4s: the firm's Activity log (agent/audit:read)
  { path: "/platform/your-data", element: <YourDataPage /> },   // PF-11s: Your data (Export, Activity log; QA-1315)
  { path: "/platform/your-data/export", element: <ExportPage /> },   // PF-11s: the firm's data download (AG-16-20 §3.5)
  { path: "/platform/automatic-messages", element: <AutomaticMessagesPage /> },   // PF-20s (R1.36): Automatic messages (agent/template:configure)
  { path: "/platform/advanced/timings", element: <AutomationTimingsPage /> },   // PF-20s: Advanced › Timings (AG-16-51)
  { path: "/platform/templates", element: <TemplatesPage /> },   // PF-19s (R1.46): Templates (agent/template:list)
  { path: "/platform/templates/:key", element: <TemplatePage /> },   // PF-19s: one template's editor and preview
  { path: "/platform/import", element: <ImportsPage /> },   // PF-10s (R1.35): Import (agent/import:view-report)
  { path: "/platform/import/new", element: <NewImportPage /> },   // PF-10s: New import, step 1 (agent/import:run)
  { path: "/platform/import/:id", element: <ImportPage /> },   // PF-10s: one import at its step (columns, preview, running, result)
  { path: "/platform/custom-fields", element: <CustomFieldsPage /> },   // PF-22s part 4 (R1.95): Custom fields (agent/custom-field:manage)
  { path: "/platform/connections", element: <ConnectionsPage /> },   // PF-19ms (R1.52): Settings › Connections, firm mailboxes
  { path: "/account/email", element: <EmailPage /> },   // PF-19ms (R1.52): My account › Email, own mailbox
  { path: "/platform/unmatched", element: <UnmatchedPage /> },   // PF-19ms (R1.52): the Unmatched inbox
  { path: "/help", element: <HelpPage /> },   // PL-9 part 1 (public): the help centre, from help/help-entries.ts
];
