Entry points: CP1-PORTAL-PAY: `portal-todos.ts` "To pay" to-dos (kind "payment", door "pay", amount due; client money's `CardPay.clientDue`) and `POST /api/portal/todos/:id/pay` (`PortalTodos.payLink`: the same no-login pay page's path through `CardPay.clientLink`; any other id the portal's one 404).
Tests: tests/check_cp1_portal_pay.ts
