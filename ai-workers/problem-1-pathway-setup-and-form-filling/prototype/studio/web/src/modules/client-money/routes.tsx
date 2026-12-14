// FO-7s1 part 1 (concept screens/fo-7s-money): the Money area's pages through PF-1's seam, under /money/*. Later money rows add one
// line each here (FO-7s1 part 2 the builder, part 3 Getting paid; FO-7s2 to FO-7s5; FO-7m part 3); merge main on a conflict.
import { lazyPage, type ModuleRoute } from "@/modules";

const InvoiceDetailPage = lazyPage(() => import("./invoices/detail").then((m) => m.InvoiceDetailPage));
const InvoiceListPage = lazyPage(() => import("./invoices/list").then((m) => m.InvoiceListPage));
const PaymentDetailPage = lazyPage(() => import("./payments/detail").then((m) => m.PaymentDetailPage));
const PaymentListPage = lazyPage(() => import("./payments/list").then((m) => m.PaymentListPage));
const GettingPaidPage = lazyPage(() => import("./settings/getting-paid").then((m) => m.GettingPaidPage));
const TrustHomePage = lazyPage(() => import("./trust/home").then((m) => m.TrustHomePage));
const PartyMoneyPage = lazyPage(() => import("./trust/party").then((m) => m.PartyMoneyPage));
const TrustRequestPage = lazyPage(() => import("./trust/requests/detail").then((m) => m.TrustRequestPage));
const ExportsPage = lazyPage(() => import("./exports/page").then((m) => m.ExportsPage));
const ToMovePage = lazyPage(() => import("./to-move/page").then((m) => m.ToMovePage));
const MonthlyCheckPage = lazyPage(() => import("./monthly-check/page").then((m) => m.MonthlyCheckPage));
const PayDonePage = lazyPage(() => import("./pay/pay-page").then((m) => m.PayDonePage));
const PayPage = lazyPage(() => import("./pay/pay-page").then((m) => m.PayPage));

export const routes: ModuleRoute[] = [
  { path: "/money/invoices", element: <InvoiceListPage /> },
  { path: "/money/invoices/:id", element: <InvoiceDetailPage /> },
  { path: "/money/payments", element: <PaymentListPage /> },   // FO-7s3a part 1
  { path: "/money/payments/:id", element: <PaymentDetailPage /> },
  { path: "/money/settings/getting-paid", element: <GettingPaidPage /> },   // FO-7s2 part 1
  { path: "/money/trust", element: <TrustHomePage /> },   // FO-7s3b part 1
  { path: "/money/parties/:kind/:id", element: <PartyMoneyPage /> },
  { path: "/money/trust/requests/:id", element: <TrustRequestPage /> },   // FO-7s3a part 3
  { path: "/money/exports", element: <ExportsPage /> },   // FO-7s5
  { path: "/money/to-move", element: <ToMovePage /> },   // FO-7s3b part 2
  { path: "/money/monthly-check", element: <MonthlyCheckPage /> },   // FO-7m
  { path: "/money/pay/:token", element: <PayPage /> },   // FO-7s2 part 2: the client's pay page (public, no login)
  { path: "/money/pay/:token/done", element: <PayDonePage /> },   // FO-7s2 part 2: Stripe's return page
];
