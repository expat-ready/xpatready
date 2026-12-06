Entry points: the Portal access panel (PF-4ps (c), R1.62: `modules/platform/client-access/panel.tsx` `ClientPortalAccessPanel`) on a client's record, for holders of agent/portal:list; actions by state and key (agent/portal:invite, agent/portal:manage), calls PF-4pw's `/api/platform/clients/:personId/portal` through `staffApi`
Tests: tests/check_pf4ps_access_panel_browser.ts
