// PF-6 part 1: the platform's staff pages through PF-1's seam: the sign-in link's page (public) and My account; PF-21s: Complaints.
import type { ModuleRoute } from "@/modules";
import { AccountPage } from "./account-page";
import { HomePage } from "./home/home-page";
import { TasksPage } from "./tasks/tasks-page";
import { CallbackPage } from "./callback-page";
import { complaintRoutes } from "./complaints/routes";
import { TeamPage } from "./staff/team-page";
import { LicencePage } from "./account/licence-page";
import { SecurityPage } from "./account/security-page";
import { AcceptPage } from "./staff/accept-page";
import { LicencesPage } from "./staff/licences-page";
import { TermsAcceptancesPage } from "./terms/acceptances-page";
import { PricingPage } from "./signup/pricing-page";
import { Navigate } from "react-router-dom";
import { DataProcessingPage, PrivacyPage, TermsPage } from "./legal/legal-page";
import { SignUpPage } from "./signup/signup-page";
import { VerifyPage } from "./signup/verify-page";
import { InvitedSignUpPage } from "./signup/invited-page";
import { BillingPage } from "./saas/billing-page";
import { OfficesPage } from "./settings/offices-page";
import { AdvancedPage } from "./settings/advanced-page";
import { BrandingPage } from "./branding/branding-page";
import { FirmProfilePage } from "./settings/firm-profile-page";
import { SupportPage, SupportTicketPage } from "./settings/support-page";
import { NotificationsPage } from "./settings/notifications-page";
import { AllNotificationsPage } from "./notifications/all-page";
import { ActivityLogPage } from "./audit/activity-log-page";
import { PublicTrustPage } from "./trust/public-trust-page";
import { AccessibilityPage } from "./accessibility/statement-page";
import { PublicStatusPage } from "./status/public-status-page";
import { SecurityOverviewPage } from "./trust/security-overview-page";
import { TrustPage } from "./trust/trust-page";
import { ExportPage, YourDataPage } from "./saas/export/export-page";
import { ReportsPage } from "./reports/reports-page";
import { TemplatePage, TemplatesPage } from "./messages/templates/templates-page";
import { ImportsPage } from "./import/imports-page";
import { ImportPage, NewImportPage } from "./import/import-flow";
import { CustomFieldsPage } from "./custom-fields/settings-page";
import { AutomaticMessagesPage } from "./automation/automatic-messages-page";
import { AutomationTimingsPage } from "./automation/timings-page";
import { ConnectionsPage, EmailPage } from "./mailbox/mailboxes-page";
import { UnmatchedPage } from "./mailbox/unmatched-page";
import { HelpPage } from "./help/help-page";
import { SettingsHubPage } from "./settings/hub-page";

export const routes: ModuleRoute[] = [
  { path: "/sign-in/callback", element: <CallbackPage /> },
  { path: "/home", element: <HomePage /> },   // PF-18h: the staff Home (sign-in lands here)
  { path: "/tasks", element: <TasksPage /> },   // PF-29f p4 (R1.75): My Tasks, Unassigned tasks, Unassigned cases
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
  { path: "/platform/your-data", element: <YourDataPage /> },   // PF-11s: Security & your data (Export, Activity log)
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
