// FO-4 part 1 (concept r2 §2, m10): the sales area's frame. UI-3b (R1.80, UI-SHELL-POLISH F1): since then the staff shell
// itself (PlatformFrame), so Leads, Prospects and their pages keep the firm's name, the staff menu, Home and Cases; Sales'
// own pages sit in a menu beside the page. A page here renders only once a firm staff member is signed in.
import * as React from "react";
import { Link, NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { Crumb } from "@/components/frame";
import { PlatformFrame, usePlatformStaff, type Area } from "@/modules/platform/frame";   // UI-3b: the one staff shell
import { itemClass } from "@/modules/platform/settings/settings-menu";   // UI-3b: the hub menu's entry look (UI-2, G14)
import { cn } from "@/lib/utils";
import { Assignees, can, LeadRows, seesUnassigned, type Me } from "./contract";
import { REVIEW_KEY, reviewQuery } from "../duplicates/review-contract";
import { staffApi } from "./session";
const MeCtx = React.createContext<Me | null>(null);
/** The signed-in staff member (inside SalesFrame only). */
export const useStaff = () => React.useContext(MeCtx)!;
/** Who may own a lead in this firm (`leads/assignees`), one query for the menu, Leads and the lead page. A failure is
 *  final for this view: no retry loop, no refetch on each mount (R1.32 re-review N1: a page waiting for it would hang). */
export const assigneesQuery = { queryKey: ["fo", "assignees"], retry: false, retryOnMount: false, queryFn: async () => Assignees.parse(await staffApi("/front-office/leads/assignees")) } as const;
/** Open unassigned leads, for the menu badge (only for people who see them, and never in a one-user firm: X-4,
 *  AG-2-13c rule 15; R1.32 review M1). The same `leads/assignees` answer as `useOwners`. */
export function useUnassignedCount(me: Me | null) {
  const firm = useQuery({ ...assigneesQuery, enabled: !!me });
  const on = !!me && seesUnassigned(me) && firm.data?.oneUser === false;
  return { on, ...useQuery({ queryKey: ["fo", "leads", "unassigned"], enabled: on, queryFn: async () => LeadRows.parse(await staffApi("/front-office/leads?view=unassigned")) }) };
}

/** UI-3b (R1.80, UI-SHELL-POLISH concept §2 "Leads stays in the one shell", F1): Sales' own pages that the staff menu does
 *  not list (Leads and Prospects are its Work entries, Web form its Firm entry), beside the page from 1280 px as the settings hub's menu
 *  is, a row of links above the page below that (break M1). Until UI-5 makes People to merge and Message many actions on the Leads page and the hub
 *  takes the settings (concept §2), this keeps every Sales page one click away. Nothing is drawn for a person with none of them. */
function SalesMenu({ me }: { me: Me }) {
  const pairs = useQuery({ ...reviewQuery("OPEN"), enabled: can(me, REVIEW_KEY), retry: false }), toReview = pairs.data?.openCount ?? pairs.data?.items.length ?? 0;
  const pages = [
    ...(can(me, REVIEW_KEY) ? [{ to: "/front-office/duplicates", label: "People to merge", count: toReview }] : []),   // FO-9s part 2 (BR-6)
    ...(can(me, "agent/communication:bulk-send") ? [{ to: "/front-office/message-many", label: "Message many", count: 0 }] : []),   // FO-12s (R1.36)
  ];
  const settings = [
    ...(can(me, "agent/retainer:configure-template") ? [{ to: "/front-office/settings/retainer-templates", label: "Retainer templates" }] : []),   // FO-5s part 2
    ...(can(me, "agent/prospect:configure-source") ? [{ to: "/front-office/settings/assignment", label: "Lead assignment" }] : []),   // FO-12s (FO-10)
  ];
  // FO-4 BR-4 (X-4, AG-2-13c rule 15): the open unassigned leads, counted, for the people who see them in a firm of more than
  // one; UI-2 keeps the staff menu's Leads entry free of pills, so the count lives here, a link to Leads' Unassigned view.
  const count = useUnassignedCount(me), unassigned = count.on ? count.data?.length ?? 0 : 0;
  if (!unassigned && !pages.length && !settings.length) return null;
  const item = ({ isActive }: { isActive: boolean }) => cn(itemClass(isActive), "justify-between gap-2");
  const head = (t: string) => <p className="flex h-8 items-center px-3 font-heading text-sm font-semibold text-text">{t}</p>;
  return (
    <nav aria-label="Sales" className="mb-4 flex flex-wrap items-center gap-x-1 gap-y-1 xl:mb-0 xl:block xl:w-52 xl:shrink-0" data-sales-menu>
      {unassigned || pages.length ? <div className="contents xl:block">{head("Sales")}
        {unassigned ? <Link to="/front-office/leads?view=unassigned" className={item({ isActive: false })} data-sales-link="unassigned">
          <span>Unassigned leads</span>{/* Orange is kept for "needs you" (P-473): unassigned leads wait for someone to take them. */}
          <span data-unassigned-badge className="rounded-lg bg-warn/15 px-1.5 py-0.5 text-xs font-medium text-text-warn">{unassigned} unassigned</span></Link> : null}
        {pages.map((l) => <NavLink key={l.to} to={l.to} className={item} data-sales-link={l.to}>
        <span>{l.label}</span>{l.count ? <span data-dup-count className="rounded-lg bg-text/5 px-1.5 py-0.5 text-xs font-medium text-text" aria-label={`${l.count} to review`}>{l.count}</span> : null}</NavLink>)}</div> : null}
      {settings.length ? <div className="contents xl:mt-4 xl:block">{head("Sales settings")}{settings.map((l) => <NavLink key={l.to} to={l.to} className={item} data-sales-link={l.to}>{l.label}</NavLink>)}</div> : null}
    </nav>
  );
}
/** The Sales area: "Sales" first on the place line, its own menu beside the page (UI-3b). */
const SALES_AREA: Area = { label: "Sales", home: "/front-office/leads", menu: (me) => <SalesMenu me={me} /> };
/** Hands PlatformFrame's signed-in person to the Sales pages (useStaff). */
function SalesMe({ children }: { children: React.ReactNode }) {
  return <MeCtx.Provider value={usePlatformStaff()}>{children}</MeCtx.Provider>;
}
/** The sales area's page: since UI-3b the one staff shell (PlatformFrame: the firm's name, the staff menu, Home, Clients and
 *  Cases), with Sales on the place line and its own menu beside the page. The sign-in, the sign-in landing, Sign out, the
 *  find box and the bell are PlatformFrame's. */
export function SalesFrame({ crumbs, back, children }: { crumbs: Crumb[]; back?: { to: string; label: string } | null; children: React.ReactNode }) {
  return <PlatformFrame area={SALES_AREA} crumbs={crumbs} back={back ?? null}><SalesMe>{children}</SalesMe></PlatformFrame>;
}
