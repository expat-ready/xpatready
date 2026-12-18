// PF-6 part 1: the staff menu's own entries, one per line (ADOPT-05: each names its group; nav-config.ts draws them). A later row adds its own entry here (FO-3st2's Availability,
// PF-6 part 2's Team, Licences and Security, FO-3s5) and never edits PlatformFrame. No imports, so a test reads it in Node.
/** ADOPT-05 (CR-870): the staff menu's four groups, in this order; nav-config.ts draws them. */
export type NavGroupId = "work" | "clients" | "corporate" /* CORP-NAV (P-1040) */ | "firm" | "account";
export type AccountSection = { label: string; path: string; /** ADOPT-05: the menu group the entry sits in. */ group: NavGroupId; /** The permission key a person needs to see the entry; null: everyone; a list (PF-11s): any one of them. */ key: string | readonly string[] | null;
  /** PF-29f p4 (BR-12): a count PlatformFrame draws beside the entry; "tasks-badge" is the unassigned work this person can reassign. */ count?: "tasks-badge" };

export const ACCOUNT_SECTIONS: AccountSection[] = [
  { label: "Home", path: "/home", key: null, group: "work" },   // PF-18h: the staff Home, everyone's own
  { label: "Tasks", path: "/tasks", key: "agent/task:view.own", count: "tasks-badge", group: "work" },   // PF-29f p4 (UXL-08: Home first, Tasks second): all six starter roles
  { label: "Profile", path: "/account", key: null, group: "account" },
  { label: "My licence", path: "/account/licence", key: null, group: "account" },   // PF-6 part 2b: everyone's own
  { label: "Availability", path: "/account/availability", key: null, group: "account" },   // FO-3st2: own hours need no key (AG-4-62 §8)
  { label: "Video", path: "/account/video", key: null, group: "account" },   // FO-3v part 1b: own My meeting link, no key (AG-4-58 rule 5, AG-4-59)
  { label: "Calendar", path: "/account/calendar", key: null, group: "account" },   // FO-3s5: own calendar connection, no key, every plan (AG-4-59, AG-4-40)
  { label: "Email", path: "/account/email", key: null, group: "account" },   // PF-19ms (R1.52): own mailbox, no key (AG-10-68 rule 7)
  { label: "Unmatched emails", path: "/platform/unmatched", key: null, group: "clients" },   // PF-19ms (challenge m6): everyone may own personal entries; the server filters
  { label: "Settings", path: "/platform/settings", key: null, group: "firm" },   // ADOPT-13 (R1.92): the settings hub; in the side menu in place of the firm entries below (they sit in the hub, settings/hub-sections.ts); every role sees Advanced and Trust (no key), so no key here
  { label: "Connections", path: "/platform/connections", key: "agent/integration-mail-receive:manage", group: "firm" },   // PF-19ms (R1.52): firm mailboxes, Owner and Admin (AG-10-62 §8)
  { label: "Notifications", path: "/account/notifications", key: "agent/notification:manage-preferences", group: "account" },   // PF-18s part 3: everyone's own (all six roles hold the key)
  { label: "Team", path: "/platform/team", key: "agent/staff:manage", group: "firm" },   // PF-6 part 2a
  { label: "Licences", path: "/platform/licences", key: "agent/firm-credential:manage", group: "firm" },   // PF-6 part 2b
  { label: "Security", path: "/platform/security", key: "agent/security-policy:manage", group: "firm" },   // PF-6 part 2b
  { label: "Terms", path: "/platform/terms", key: "agent/settings:list", group: "firm" },   // PF-5t part 2
  { label: "Firm profile", path: "/platform/firm-profile", key: "agent/settings:list", group: "firm" },   // PF-5s S5 (R1.92): everyone with the settings read; Owner and Admin edit
  { label: "Offices", path: "/platform/offices", key: "agent/settings:edit", group: "firm" },   // PF-18s part 1: Owner and Admin (challenge M1)
  { label: "Advanced", path: "/platform/advanced", key: null, group: "firm" },   // PF-121 part 2 (R1.121): every staff member reads the two switches; Owner and Admin change them
  { label: "Branding", path: "/platform/branding", key: "agent/settings:edit", group: "firm" },   // PF-13 part 2: Owner and Admin (AG-16-2)
  { label: "Templates", path: "/platform/templates", key: "agent/template:list", group: "firm" },   // PF-19s (R1.46): every role but Billing / Finance (AG-12 §10)
  { label: "Import", path: "/platform/import", key: "agent/import:view-report", group: "firm" },   // PF-10s (R1.35): Owner and Admin (Lead 5 on #3644: under My account until a Contacts list exists)
  { label: "Automatic messages", path: "/platform/automatic-messages", key: "agent/template:configure", group: "firm" },   // PF-20s (R1.36): Owner and Admin (AG-16-50); after Import so PF-10s keeps Import right after Templates
  { label: "Custom fields", path: "/platform/custom-fields", key: "agent/custom-field:manage", group: "firm" },   // PF-22s part 4 (R1.95): Owner and Admin (P-570)
  { label: "Plan and billing", path: "/settings/billing", key: "agent/subscription-invoice:view", group: "firm" },   // PF-5s part 2: Owner, Admin, Billing / Finance
  { label: "Your data", path: "/platform/your-data", key: ["agent/firm-data-export:list", "agent/firm-data-export:request", "agent/audit:read"], group: "firm" },   // PF-11s: Export and AUD-4s's Activity log (moved here, AUD-4s C5); Owner and Admin
  { label: "Trust", path: "/platform/trust", key: null, group: "firm" },   // IR-8: how the firm's data is protected, every staff member (BR-9)
  { label: "Help and support", path: "/platform/support", key: "agent/support-ticket:list", group: "account" },   // PF-18s part 2: everyone's own tickets (AG-16-63)
];

/** The entries this person sees: those with no key, or whose key (any one of a list) they hold. */
export const visibleSections = (sections: readonly AccountSection[], keys: readonly string[]) => sections.filter((s) => s.key === null || (typeof s.key === "string" ? keys.includes(s.key) : s.key.some((k) => keys.includes(k))));
