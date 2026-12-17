// FO-4 part 1 (concept r2 §2, m10): the sales area's own frame: the app's one Frame (BK-3) named "Sales", a menu
// (Leads and, from part 2a, Pipeline; Settings in part 3) whose Leads item carries the "n unassigned" badge, and who is
// signed in. A page here renders inside it only once a firm staff member is signed in; until then it shows the sign-in.
import * as React from "react";
import { NavLink } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Frame, useWhere, type Crumb } from "@/components/frame";
import { Button } from "@/components/ui/controls";
import { SignInCard as SignIn, useSignInLanding } from "@/modules/platform/frame";   // SIGNIN-LANDING: a new sign-in's page
import { signOutHere } from "@/lib/sync/drafts";   // PF-31: Sign out forgets the person's drafts and tabs
import { FindBox } from "@/modules/platform/find/find-box";
import { NotificationBell } from "@/modules/platform/notifications/bell";   // PF-18ns (Lead 10 on #3279 Q1): the bell here too
import { cn } from "@/lib/utils";
import { Assignees, can, LeadRows, seesUnassigned, type Me } from "./contract";
import { Loading } from "./loading";
import { REVIEW_KEY, reviewQuery } from "../duplicates/review-contract";
import { signOutStaff, staffApi, StaffApiError, useMe, useStaffToken } from "./session";
import { PlatformBanner } from "@/modules/platform/platform-banner";   // PF-114 part 2 (question 0)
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
/** NAV-HOME-FIX (R1.80): the staff areas outside Sales, in both Sales menus. */
const ELSEWHERE = [{ label: "Home", to: "/home" }, { label: "Clients", to: "/clients" }, { label: "Cases", to: "/cases" }] as const;
function Menu({ me }: { me: Me }) {
  // Only when the badge is on: Leads may have read the same list into the cache (re-review M1).
  const count = useUnassignedCount(me), unassigned = count.on ? count.data?.length ?? 0 : 0;
  const pairs = useQuery({ ...reviewQuery("OPEN"), enabled: can(me, REVIEW_KEY), retry: false }), toReview = pairs.data?.openCount ?? pairs.data?.items.length ?? 0;
  const item = ({ isActive }: { isActive: boolean }) => cn("flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", isActive ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-text/5");
  return (
    <nav aria-label="Sales" className="hidden w-52 shrink-0 border-r border-border bg-surface-raised p-3 md:block">
      <p className="px-3 pb-2 text-xs font-medium text-text-muted">Sales</p>
      <NavLink to="/front-office/leads" end={false} className={item}>
        <span>Leads</span>
        {/* Orange is kept for "needs you" (P-473): unassigned leads wait for someone to take them. */}
        {unassigned ? <span data-unassigned-badge className="rounded-lg bg-warn/15 px-1.5 py-0.5 text-xs font-medium text-text-warn">{unassigned} unassigned</span> : null}
      </NavLink>
      <NavLink to="/front-office/pipeline" className={item}>Pipeline</NavLink>
      {/* FO-9s part 2: People to merge with its open count, for the people who may review pairs (BR-6). */}
      {can(me, REVIEW_KEY) ? <NavLink to="/front-office/duplicates" className={item}>
        <span>People to merge</span>
        {toReview ? <span data-dup-count className="rounded-lg bg-text/5 px-1.5 py-0.5 text-xs font-medium text-text" aria-label={`${toReview} to review`}>{toReview}</span> : null}
      </NavLink> : null}
      {/* FO-12s (R1.36): Message many, for the people who may send it. */}
      {can(me, "agent/communication:bulk-send") ? <NavLink to="/front-office/message-many" className={item}>Message many</NavLink> : null}
      {/* FO-4w: Settings for the people who may change them (Owner, Admin); the page says so to anyone else. */}
      {can(me, "agent/prospect:configure-form") || can(me, "agent/retainer:configure-template") || can(me, "agent/prospect:configure-source") ? <>
        <p className="px-3 pb-2 pt-4 text-xs font-medium text-text-muted">Settings</p>
        {can(me, "agent/prospect:configure-form") ? <NavLink to="/front-office/settings/web-form" className={item}>Web form</NavLink> : null}
        {/* FO-5s part 2: the firm's retainer templates (Owner, Admin). */}
        {can(me, "agent/retainer:configure-template") ? <NavLink to="/front-office/settings/retainer-templates" className={item}>Retainer templates</NavLink> : null}
        {/* FO-12s: who gets each door's new leads (FO-10; Owner, Admin). */}
        {can(me, "agent/prospect:configure-source") ? <NavLink to="/front-office/settings/assignment" className={item}>Lead assignment</NavLink> : null}
      </> : null}
      {/* NAV-HOME-FIX (R1.80, DEMO-READY C1): the way out of Sales to the firm's day, its clients and its cases. */}
      <p className="px-3 pb-2 pt-4 text-xs font-medium text-text-muted">Elsewhere</p>
      {ELSEWHERE.map((l) => <NavLink key={l.to} to={l.to} end className={item} data-elsewhere-link={l.to}>{l.label}</NavLink>)}
    </nav>
  );
}
/** Names the place on the frame's line; it must render inside Frame, whose context it sets. */
function Place({ crumbs, back }: { crumbs: Crumb[]; back: { to: string; label: string } | null }) {
  useWhere([{ label: "Sales", to: "/front-office/leads" }, ...crumbs], back);
  return null;
}
/** The sales area's page: the frame, the place line, and the page once someone is signed in. */
export function SalesFrame({ crumbs, back, children }: { crumbs: Crumb[]; back?: { to: string; label: string } | null; children: React.ReactNode }) {
  const token = useStaffToken();
  const me = useMe();
  const qc = useQueryClient();
  // PF-4br part 2 (review r2 finding 5, break r2 B2 and M3): the same sign-out as My account's: at the server (the refresh
  // cookie cleared; the cookie alone when the token has run out), never only here.
  const signOut = () => { signOutHere(); void signOutStaff().finally(() => qc.removeQueries({ queryKey: ["fo"] })); };
  const who = me.data;
  const landing = useSignInLanding(who);   // SIGNIN-LANDING (R1.80): someone else signing in here lands on /home
  const refused = me.error instanceof StaffApiError ? me.error.message : me.error ? "Could not check who is signed in." : null;
  // NAV-HOME-FIX (R1.80, P-1045): signed in, the logo opens the firm's day (/home), from the first paint (review Nit 4);
  // "Sales" stays the first crumb.
  return (
    <Frame area="outside" workspace={!!who} title="Sales" subtitle={who ? who.displayName : undefined} home={who || (token && !me.isError) ? "/home" : "/front-office/leads"}
      controls={who ? <><FindBox /><NotificationBell /><Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button></> : null}
      menu={who ? <Menu me={who} /> : null}>
      <Place crumbs={crumbs} back={back ?? null} />
      {!token || (me.isError && !who) ? <SignIn failed={token ? refused : null} />
        : !who || landing ? <Loading label="Checking who is signed in" />
          : (
            <MeCtx.Provider value={who}>
              <div className="mx-auto max-w-6xl"><PlatformBanner /></div>
              {/* The menu column is hidden below 768 px: the same two places as links, so a phone reaches Pipeline. */}
              <nav aria-label="Sales pages" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm md:hidden"><NavLink to="/front-office/leads" className="text-text-link hover:underline">Leads</NavLink><NavLink to="/front-office/pipeline" className="text-text-link hover:underline">Pipeline</NavLink>{can(who, REVIEW_KEY) ? <NavLink to="/front-office/duplicates" className="text-text-link hover:underline">People to merge</NavLink> : null}{can(who, "agent/prospect:configure-form") ? <NavLink to="/front-office/settings/web-form" className="text-text-link hover:underline">Web form</NavLink> : null}{can(who, "agent/retainer:configure-template") ? <NavLink to="/front-office/settings/retainer-templates" className="text-text-link hover:underline">Retainer templates</NavLink> : null}{can(who, "agent/communication:bulk-send") ? <NavLink to="/front-office/message-many" className="text-text-link hover:underline">Message many</NavLink> : null}{can(who, "agent/prospect:configure-source") ? <NavLink to="/front-office/settings/assignment" className="text-text-link hover:underline">Lead assignment</NavLink> : null}</nav>
              {/* Break m3: the way out sits in its own named row below 768 px, never read as a Sales page. */}
              <nav aria-label="Elsewhere" className="-mt-1 mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm md:hidden"><span className="text-xs font-medium text-text-muted">Elsewhere</span>{ELSEWHERE.map((l) => <NavLink key={l.to} to={l.to} end className="text-text-link hover:underline" data-elsewhere-link={l.to}>{l.label}</NavLink>)}</nav>
              {children}
            </MeCtx.Provider>
          )}
    </Frame>
  );
}
