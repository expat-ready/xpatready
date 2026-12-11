// Console routes (Lead 14, 4 Dec, P-900/P-905): every console page planned for R1.113 to R1.120, registered now so each
// later screen PR changes only its own page file. A page's menu entry shows to the staff members who hold its key (BR-1:
// the menu hides a page the person cannot open); `null` = any signed-in staff member, until the page's row names its key.
// Keys are the rows' own (BACKLOG PF-113 to PF-120); a key not yet seeded on main hides the entry until its part 1 seeds it.
/** The placeholder's words (coming-soon.tsx). */
export const COMING_SOON = "Coming soon. This page is not built yet.";
/** BR-1: one of our staff without the page's key. */
export const NOT_YOURS = "Your roles do not include the permission this page needs.";
export type PlannedSection = { path: string; label: string; key: string | null };

/** The "Platform" group, in menu order; Maintenance last, as the R1.113 lane's branch has it (concept §4, UXL-08). */
export const PLATFORM_SECTIONS: PlannedSection[] = [
  { path: "/system/staff", label: "Staff", key: "system/platform-user:list" },            // R1.117 (PF-117 part 3)
  { path: "/system/analytics", label: "Analytics", key: "system/analytics:view" },        // R1.118 (PF-118 part 3)
  { path: "/system/integrations", label: "Integrations", key: "system/integration:view" },  // R1.119 (PF-119 part 2; SA8-D15)
  { path: "/system/templates", label: "Templates", key: "system/template:list" },         // R1.120 (PF-120 part 3)
  { path: "/system/banner", label: "Banner", key: "system/platform-config:manage" },      // R1.114 (PF-114 part 2)
  { path: "/system/countries", label: "Country settings", key: "system/country:view" },          // SA1-COUNTRY (R1.84, R1.19)
  { path: "/system/security", label: "Security settings", key: "system/platform-config:view" },   // R1.115 and R1.116
  { path: "/system/maintenance", label: "Maintenance", key: "system/maintenance-mode:toggle" },   // R1.113 (PF-113 part 2)
];
