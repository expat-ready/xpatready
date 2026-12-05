// FO-7s1 part 1 (concept screens/fo-7s-money): the Money area's pages through PF-1's seam, under /money/*. Later money rows add one
// line each here (FO-7s1 part 2 the builder, part 3 Getting paid; FO-7s2 to FO-7s5; FO-7m part 3); merge main on a conflict.
import type { ModuleRoute } from "@/modules";
import { InvoiceDetailPage } from "./invoices/detail";
import { InvoiceListPage } from "./invoices/list";
import { PaymentDetailPage } from "./payments/detail";
import { PaymentListPage } from "./payments/list";
import { GettingPaidPage } from "./settings/getting-paid";
import { TrustHomePage } from "./trust/home";
import { PartyMoneyPage } from "./trust/party";
import { TrustRequestPage } from "./trust/requests/detail";
import { ExportsPage } from "./exports/page";
import { ToMovePage } from "./to-move/page";
import { MonthlyCheckPage } from "./monthly-check/page";
import { PayDonePage, PayPage } from "./pay/pay-page";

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
