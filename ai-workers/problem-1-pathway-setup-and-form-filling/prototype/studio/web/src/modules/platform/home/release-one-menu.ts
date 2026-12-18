// DEMO-LINK (the founder could not reach the Release 1 screens from http://localhost:4400/), BK-384 (P-926: no "Release 1
// screens" box): the staff left menu's "Work" group, the Release 1 screens that My account's own entries do not already
// list (Team, Licences, Security, Terms, Profile and Availability are there), and a marked "Demo" group for the public pages. Shown to every signed-in staff member, as the
// box was, except an entry that names a key (BASICS-SWEEP-ROLES R-1): only a person holding it sees it; each page still checks its own keys. Only addresses that exist (modules/*/routes.tsx and App.tsx's own routes;
// tests/check_demo_link.ts checks each against them). The public booking page names the Sample firm's key
// (samples/firms.json, Sample).

import type { NavGroupId } from "../account-sections.ts";

export type MenuLink = { label: string; to: string; hint?: string };
/** ADOPT-05: a Work-list entry names its menu group (nav-config.ts). BASICS-SWEEP-ROLES R-1: `key`, the permission key its
 *  page asks (never shown to a person without it, so the menu never offers a page that answers "Owners and Admins only");
 *  no key: every signed-in staff member, as before. */
export type WorkLink = MenuLink & { group: NavGroupId; key?: string };
export const WORK_MENU: WorkLink[] = [
  { label: "Leads", to: "/front-office/leads", group: "work" },
  { label: "Prospects", to: "/front-office/pipeline", group: "work" },
  { label: "Bookings", to: "/front-office/bookings", group: "work" },
  { label: "Clients", to: "/clients", group: "clients" },
  { label: "Cases", to: "/cases", group: "clients" },
  { label: "Reports", to: "/platform/reports", group: "work" },
  { label: "Complaints", to: "/platform/complaints", group: "work" },
  { label: "Web form", to: "/front-office/settings/web-form", group: "firm", key: "agent/prospect:configure-form" },   // R-1: the page's own key (web-form-settings-page.tsx), Owner and Admin
];
/** CORP-NAV (R1.80; founder P-1040): the Corporate section, the optional module in the same workspace. Drawn only when the
 *  firm's plan allows corporate cases (the plan's corporate-cases limit is not 0; the server answers, GET
 *  /api/runtime/corporate), absent otherwise; its pages answer Page not found then (runtime/employer-page.tsx). One entry:
 *  an employer's own page holds its workers' cases and its filings. */
export const CORPORATE_MENU: WorkLink[] = [
  { label: "Employers", to: "/corporate/employers", group: "corporate" },
];
/** The Work list a firm sees: with the Corporate section only when its plan includes the module. */
export const workMenu = (corporate: boolean): WorkLink[] => (corporate ? [...WORK_MENU, ...CORPORATE_MENU] : WORK_MENU);
/** Review I2 (EXPERIENCE §1 [M] "Demo chrome visually separate"): the two public pages the box listed, which a visitor sees
 *  (the Sample firm's booking page, ExpatReady's pricing), in their own marked Demo group, apart from the staff's work. The
 *  box's link to Content (the configuration area) is not here: firm staff are refused there ("This page is for the configuration people"). */
export const DEMO_MENU: MenuLink[] = [
  { label: "Public booking page", to: "/book/sample-firm", hint: "What a visitor sees, for the Sample firm" },
  { label: "Pricing", to: "/pricing", hint: "What a visitor sees before signing up" },
];

/** Every address the menu links to (the route check reads it). */
export const menuPaths = () => [...WORK_MENU, ...CORPORATE_MENU, ...DEMO_MENU].map((l) => l.to);
