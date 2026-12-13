Entry points: the portal Home's "To do" (CP1-PORTAL-TODO, R1.62: `modules/portal/home-page.tsx` `usePortalTodos`, `TodoList`, `TodoRow`) over `GET /api/portal/todos` through `portalApi`; each to-do links to its own case's page; ten shown, the rest behind "Show all n".
Tests: tests/check_cp1_portal_todo_browser.ts, tests/check_pf4ps_portal_home_browser.ts (unchanged)
