// FO-4 (concept screens/fo-4-sales r2): the front office's pages through PF-1's seam. Part 1: the hosted enquiry form
// (public), Leads and one lead. Part 2a: Pipeline (board and list) and one prospect. Settings (part 3) joins here. FO-3w (concept screens/fo-3-booking
// r2): the public booking pages, in their own frame with no Studio shell. /book/:firmKey/manage is declared before
// /book/:firmKey/:slug so "manage" is never read as a type (QA-496, Lead B rev 16.68; "manage" is a reserved slug, BR-19). FO-3st2: My account → Availability. FO-3v part 1b: My account → Video.
// FO-3st1: the staff Bookings area (Calendar; a booking by its link), inside PF-6's PlatformFrame. FO-3st3: its Settings → Booking types; FO-3st3b: Timings.
import { lazyPage, type ModuleRoute } from "@/modules";

const AvailabilityPage = lazyPage(() => import("./booking/availability/availability-page").then((m) => m.AvailabilityPage));
const VideoPage = lazyPage(() => import("./video/video-page").then((m) => m.VideoPage));
const MyCalendarPage = lazyPage(() => import("./booking/my-calendar/my-calendar-page").then((m) => m.MyCalendarPage));
const BookingsPage = lazyPage(() => import("./booking/calendar/calendar-page").then((m) => m.BookingsPage));
const TimingsPage = lazyPage(() => import("./booking/settings/timings-page").then((m) => m.TimingsPage));
const BookingTypesPage = lazyPage(() => import("./booking/settings/types-page").then((m) => m.BookingTypesPage));
const BookingManagePage = lazyPage(() => import("./booking-public/manage-page").then((m) => m.BookingManagePage));
const BookingTypePage = lazyPage(() => import("./booking-public/type-page").then((m) => m.BookingTypePage));
const BookingEntry = lazyPage(() => import("./booking-public/site").then((m) => m.BookingEntry));
const LeadPage = lazyPage(() => import("./sales/lead-page").then((m) => m.LeadPage));
const LeadsPage = lazyPage(() => import("./sales/leads-page").then((m) => m.LeadsPage));
const PipelinePage = lazyPage(() => import("./sales/pipeline-page").then((m) => m.PipelinePage));
const ProspectPage = lazyPage(() => import("./sales/prospect-page").then((m) => m.ProspectPage));
const RetainerPage = lazyPage(() => import("./retainers/retainer-page").then((m) => m.RetainerPage));
const RetainerTemplatesPage = lazyPage(() => import("./retainers/templates-page").then((m) => m.RetainerTemplatesPage));
const ConflictConfirmPage = lazyPage(() => import("./compliance/conflict/confirm-page").then((m) => m.ConflictConfirmPage));
const WebFormSettingsPage = lazyPage(() => import("./sales/web-form-settings-page").then((m) => m.WebFormSettingsPage));
const WebFormPage = lazyPage(() => import("./sales/web-form-page").then((m) => m.WebFormPage));
const PeopleToMergePage = lazyPage(() => import("./duplicates/people-to-merge-page").then((m) => m.PeopleToMergePage));
const SignPage = lazyPage(() => import("./public-sign/sign-page").then((m) => m.SignPage));
const MessageManyListPage = lazyPage(() => import("./automation/message-many-results-page").then((m) => m.MessageManyListPage));
const MessageManyResultsPage = lazyPage(() => import("./automation/message-many-results-page").then((m) => m.MessageManyResultsPage));
const AssignmentPage = lazyPage(() => import("./automation/assignment-page").then((m) => m.AssignmentPage));

export const routes: ModuleRoute[] = [
  { path: "/front-office/web-form/:token", element: <WebFormPage /> },
  { path: "/front-office/leads", element: <LeadsPage /> },
  { path: "/front-office/leads/:id", element: <LeadPage /> },
  { path: "/front-office/pipeline", element: <PipelinePage /> },
  { path: "/front-office/duplicates", element: <PeopleToMergePage /> },   // FO-9s part 2: Sales › People to merge (R1.29)
  { path: "/front-office/prospects/:id", element: <ProspectPage /> },
  { path: "/front-office/retainers/:id", element: <RetainerPage /> },   // FO-5s part 1: one retainer (S3, S4, S5)
  { path: "/front-office/conflict-checks/:id", element: <ConflictConfirmPage /> },   // FO-13s part 2 PR B: a manager confirms a check with hidden matches
  { path: "/front-office/settings/retainer-templates", element: <RetainerTemplatesPage /> },   // FO-5s part 2: Settings › Retainer templates (S1)
  { path: "/front-office/settings/web-form", element: <WebFormSettingsPage /> },   // FO-4w: Settings › Web form (Owner, Admin)
  { path: "/front-office/message-many", element: <MessageManyListPage /> },   // FO-12s (R1.36): Sales › Message many
  { path: "/front-office/message-many/:id", element: <MessageManyResultsPage /> },   // FO-12s: one send's results
  { path: "/front-office/settings/assignment", element: <AssignmentPage /> },   // FO-12s: Settings › Lead assignment (FO-10)
  { path: "/account/availability", element: <AvailabilityPage /> },   // FO-3st2: My account → Availability
  { path: "/account/video", element: <VideoPage /> },   // FO-3v part 1b: My account → Video (My meeting link)
  { path: "/account/calendar", element: <MyCalendarPage /> },   // FO-3s5: My account → Calendar (connect, choose, disconnect)
  { path: "/front-office/bookings", element: <BookingsPage /> },
  { path: "/front-office/bookings/:id", element: <BookingsPage /> },
  { path: "/front-office/settings/booking-types", element: <BookingTypesPage /> },   // FO-3st3 part 3a: Settings → Booking types
  { path: "/front-office/settings/timings", element: <TimingsPage /> },   // FO-3st3b: Settings → Timings
  { path: "/book", element: <BookingEntry /> },   // QA-756: a firm's own address (site.tsx)
  { path: "/book/:firmKey", element: <BookingEntry /> },   // the list here; on a firm's own address a type, or manage
  { path: "/book/:firmKey/manage", element: <BookingManagePage /> },
  { path: "/book/:firmKey/:slug", element: <BookingTypePage /> },
  { path: "/sign/:token", element: <SignPage /> },   // FO-6cs: the client's signing page, public (the emailed link, link-mail.ts)
];
