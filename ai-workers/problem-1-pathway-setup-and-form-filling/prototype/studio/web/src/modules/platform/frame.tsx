// PF-6 part 1 (concept pf-6-staff r2 §1, §4): the firm staff's own frame: the app's one Frame (BK-3) named for the firm,
// the signed-in person's name and Sign out in the header, and the staff menu from nav-config.ts (ADOPT-05). No simulated-
// person control (the Studio's demo menu stays out of it, P-35): every call goes through `staffApi`'s bearer token.
// Until someone is signed in it shows the sign-in card; a session ended by a newer sign-in shows "Signed in elsewhere".
import * as React from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Search, BadgeCheck, Building2, Calendar, CalendarDays, ChartColumn, Clock, FileText, Filter, Flag, Folder, House, Inbox, LifeBuoy, ListChecks, Mail, MessageSquare, Bell, Settings, UserRound, Users, Video, type LucideIcon } from "lucide-react";   // UI-2: the menu's icons
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Frame, useWhere, type Crumb } from "@/components/frame";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import type { Me } from "@/modules/front-office/sales/contract";
import { cn } from "@/lib/utils";
import { DEMO_MENU, workMenu } from "./home/release-one-menu";   // the Demo group (BK-384, review I2)
import { groupOf, navSections, SELECTED_BG, placeCrumb, type NavEntry, type NavIconName, type NavSection } from "./nav-config";   // ADOPT-05: the one nav config
import { hubSectionOf, normPath, SETTINGS_PATH, underSettings } from "./settings/hub-sections";   // ADOPT-13: the settings hub
import { SettingsMenu } from "./settings/settings-menu";
import { actAsSession, useDemoOn } from "@/lib/api";   // DEMO-MENU: the Demo group only where /api/demo is served; QA-1302: the session is the person
import { useDemoChrome, useRecording } from "@/lib/demo-chrome";   // IR-1
import { pendingArrival, settleArrival, signOutStaff, staffApi, StaffApiError, useLocalSignIn, useMe, useRestoringSession, useSessionEnd, useStaffToken } from "./session";
import { ACCOUNT_SECTIONS, visibleSections } from "./account-sections";   // SIGNIN-LANDING: which pages a role opens
import { useTabActive } from "@/components/workspace";
import { PasswordSignIn } from "./password-sign-in";
import { SignedInElsewhere } from "./signed-in-elsewhere";
import { signOutHere } from "@/lib/sync/drafts";
import { TermsPage, useTermsPending } from "./terms/terms-gate";
import { FindBox } from "./find/find-box";
import { WORDS as FIND_WORDS } from "./find/find-words";   // UI-4b: the drawer's Search names it as Find does
import { HelpButton } from "./settings/help-button";   // PF-18s part 2: the "?" on every staff page (AG-16-63)
import { NotificationBell } from "./notifications/bell";   // PF-18ns: the bell on every staff page (R1.50)
import { SUPPORT_CREATE_KEY } from "./settings/support-contract";
import { HoldBanner, TrialBanner } from "./trial-banner";   // PF-5s-p3: the hold banner for every staff member
import { PlatformBanner } from "./platform-banner";   // PF-114 part 2
import { TasksCount } from "./tasks/badge";   // PF-29f p4: the Tasks entry's count (BR-12)
import { firmWords, logoPath, personWords } from "./header-identity";   // IR-3: names, never the key or an email prefix
import { roleLabel } from "./staff/contract";
import { UserMenu } from "./user-menu";   // UI-3a: My account and Sign out under the person's name
import { NavGroupToggle, useNavOpen } from "./nav-group-toggle";   // UI-3a: collapsible groups, kept per browser
import { useHeaderFirm } from "./header-firm";   // IR-3: the firm's name and logo read
import { FirmMark } from "./firm-mark";   // UI-4b: the firm's logo or monogram in its colour
import { MenuButton, MenuDrawer, useMenuDrawer } from "./menu-drawer";   // UI-4b: the phone menu drawer
import { RouteBoundary } from "@/components/ui/route-boundary";   // ADOPT-03: the page fails below the small menu, which stays
import { pageCrumb } from "./nav-config";   // BASICS-SWEEP-NAV: the page's own crumb (a line of its own: the nav-config import above is changed by an open PR)

/** FO-4's sign-in card (moved here from sales-frame.tsx). PF-4bs part 3a: email and password, then the authenticator code
 *  (PasswordSignIn, part 2a's doors); below it, PF-4's local stand-in (firm key and email), refused by any server not on
 *  PLATFORM_IDENTITY=local. */
export function SignInCard({ failed, focus, embedded, again, goal }: { failed?: string | null;
  /** STRAY-SIGNIN-GATE: where the visitor was going ("Cases"): the card says so, and the page opens there once signed in. */ goal?: string; /** Moves focus to the card when it appears in place of a page (break m6). */ focus?: boolean;
  /** PF-4br part 2: the session ended with 401 SIGN_IN_AGAIN (unused for 28 days, or ended elsewhere): "Please sign in again". */ again?: boolean;
  /** CS-C1s: inside a page's panel (the case page's Decision and closing): an h3 heading and no card frame, the same words. */ embedded?: boolean }) {
  const signIn = useLocalSignIn();
  const demoChrome = useDemoChrome();
  const qc = useQueryClient();
  const [firmKey, setFirmKey] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);   // the stand-in's own refusal only (review I1: the card's `failed` reason is said at card level)
  const heading = React.useRef<HTMLHeadingElement>(null), headingId = React.useId();
  React.useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await signIn(firmKey.trim(), email.trim()); } catch (x) { setError(x instanceof StaffApiError ? x.message : "Could not sign in. Please try again."); } finally { setBusy(false); }
  };
  return (
    <section aria-labelledby={embedded ? `${headingId}-h` : "fo-sign-in"} className={embedded ? "max-w-md" : "mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm"} data-sign-in-card>
      {embedded ? <h3 id={`${headingId}-h`} className="text-sm font-semibold">Sign in to your firm</h3>
        : <h1 id="fo-sign-in" ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">Sign in to your firm</h1>}
      {goal ? <p className="mt-1 text-sm font-medium" data-sign-in-goal>Sign in to open {goal}</p> : null}
      <p className="mt-1 text-sm text-text-muted">These pages are for your firm's staff.</p>
      {again && !failed ? <Notice tone="warn" title="Please sign in again" className="mt-3"><span data-sign-in-again>Your sign-in here has ended. Sign in with your password and code to carry on.</span></Notice> : null}
      {failed ? <Notice tone="danger" title="Not signed in" className="mt-3"><span data-sign-in-card-failed>{failed}</span></Notice> : null}
      <div className="mt-4"><PasswordSignIn headingLevel={embedded ? 4 : 2} onSignedIn={() => qc.invalidateQueries({ queryKey: ["fo"] })} /></div>
      {/* IR-1 widened: the stand-in only on a local copy (its server refuses it anywhere else), never while recording. */}
      {demoChrome ? <div className="mt-6 border-t border-border pt-4" data-stand-in-sign-in>
      {embedded ? <h4 className="text-sm font-semibold">Local stand-in (Sample data only)</h4> : <h2 className="text-sm font-semibold">Local stand-in (Sample data only)</h2>}
      <p className="mt-1 text-xs text-text-muted">For the local demo: signs in by firm key and email, with no password. Servers with real sign-in refuse it.</p>
      <form className="mt-3 flex flex-col gap-3" onSubmit={send}>
        <Field label="Firm key"><Input value={firmKey} onChange={(e) => setFirmKey(e.target.value)} autoComplete="organization" required /></Field>
        <Field label="Work email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
        {error ? <Notice tone="danger" title="Not signed in">{error}</Notice> : null}
        <Button type="submit" variant="secondary" busy={busy} className="self-start">Sign in</Button>
      </form>
      </div> : null}
    </section>
  );
}

/** SIGNIN-LANDING (R1.80, P-1073): may a person with these keys open this staff address? A case's or a client's own page
 *  needs its show key; a page of the menu that needs a key (Team, Branding, Plan and billing, …; the entry the address
 *  sits under) needs that key, as the menu shows it (visibleSections); every other address is the page's own to answer. */
/** A case's or a client's own page (not the lists): opening the record needs its show key (#7540's Sales / Intake sees the
 *  lists only, SA-6-56); every role seeded today holds both. */
const RECORD_KEYS: readonly [RegExp, string][] = [[/^\/cases\/clients\/[^/]+/i, "agent/client:show"], [/^\/clients\/[^/]+/i, "agent/client:show"], [/^\/cases\/(?!clients(\/|$))[^/]+/i, "agent/case:show"]];
export function mayOpen(pathname: string, keys: readonly string[]): boolean {
  const p = normPath(pathname);
  const record = RECORD_KEYS.find(([re]) => re.test(p));
  if (record) return keys.includes(record[1]);
  const hit = ACCOUNT_SECTIONS.filter((s) => p === s.path || p.startsWith(`${s.path}/`)).sort((a, b) => b.path.length - a.path.length)[0];
  return !hit || visibleSections([hit], keys).length === 1;
}
/** Home's note after a refused deep link: the address that was asked for (router state; Home reads it). */
export type LandingState = { notOpened?: string };
/** SIGNIN-LANDING: where a sign-in opens, decided once the person is known (session.ts says how they arrived): the same
 *  person again keeps the page; a deep link (the address asked for while nobody was signed in here) opens when this role
 *  may open it; anyone else, and a deep link the role may not open, lands on /home (with a plain note for the refused
 *  link). True while it is decided, so the page is never drawn (or read) for a person who is about to leave it. Only the
 *  shown workspace tab decides. */
export function useSignInLanding(who: Me | undefined): boolean {
  const navigate = useNavigate(), loc = useLocation(), shown = useTabActive();
  const [, decided] = React.useState(0);
  const waiting = !!who && shown && pendingArrival() !== null;
  React.useLayoutEffect(() => {
    if (!who || !shown) return;
    const a = pendingArrival();
    if (!a) return;
    settleArrival();
    const home = normPath(loc.pathname) === "/home";
    if (home || a === "same" || (a === "deep-link" && mayOpen(loc.pathname, who.keys))) { decided((n) => n + 1); return; }
    const state: LandingState | null = a === "deep-link" ? { notOpened: loc.pathname } : null;
    navigate("/home", { replace: true, state });
  }, [who, shown, loc.pathname, navigate]);
  return waiting;
}

const MeCtx = React.createContext<Me | null>(null);
/** The signed-in staff member (inside PlatformFrame only). */
export const usePlatformStaff = () => React.useContext(MeCtx)!;

/** CORP-NAV (R1.80, P-1040): does the firm's plan include the corporate module? The server's answer (the plan's
 *  corporate-cases limit is not 0); false while it is asked, when it cannot be read, and for a person who may not see cases,
 *  so the Corporate section never flashes on a firm without it. */
export function useCorporateOn(): boolean {
  const token = useStaffToken(), me = useMe();
  // SALES-ROLE (review round 1, nit 5): a person who may not open cases (no agent/case:show) is not asked for it (a 403 on
  // every page); the section stays hidden for them, as before.
  const mayAsk = !!token && !!me.data && me.data.keys.includes("agent/case:show");
  const q = useQuery({ queryKey: ["pf", "corporate-module", token], enabled: mayAsk, retry: 2 /* break m5: one failed read does not hide the section */, staleTime: 60_000,
    queryFn: async () => (await staffApi<{ on?: unknown }>("/runtime/corporate")).on === true });
  return q.data === true;
}

/** UI-2: the lucide icon for each name nav-config.ts gives an entry. */
const ICONS: Record<NavIconName, LucideIcon> = { home: House, tasks: ListChecks, leads: MessageSquare, prospects: Filter, bookings: Calendar, reports: ChartColumn,
  complaints: Flag, clients: Users, cases: Folder, unmatched: Inbox, employers: Building2, settings: Settings, "web-form": FileText, profile: UserRound,
  licence: BadgeCheck, availability: Clock, video: Video, calendar: CalendarDays, email: Mail, notifications: Bell, help: LifeBuoy };
/** UI-2 (UI-SHELL-POLISH concept §2.1, §3; W1 VS-6; P-1059 level 4): an entry of the wide menu: 36 px, 12 px between the 16 px
 *  icon and its words; the current entry takes the selected tint, the link colour at 600 and a 3 px primary bar at the
 *  column's left edge, in the selected tint (SELECTED_BG, nav-config.ts). */
export const menuItemClass = (current: boolean) => cn("relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-4 [&>svg]:shrink-0",
  current ? `${SELECTED_BG} font-semibold text-text-link before:absolute before:inset-y-1.5 before:-left-3 before:w-[3px] before:rounded-r-sm before:bg-primary before:content-[''] [&>svg]:text-primary`
    : "text-text hover:bg-text/5 [&>svg]:text-text-muted");

function AccountMenu({ me, small }: { me: Me; small?: boolean }) {
  const item = ({ isActive }: { isActive: boolean }) => cn("flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", isActive ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-text/5");
  // ADOPT-05 (CR-870): the groups and their entries from the one nav config (nav-config.ts), the same in both menus; an
  // entry keeps the attribute of the list it comes from (data-account-section with its count, or data-work-link).
  // ADOPT-13 (challenge M4): on a page inside the hub the "Settings" entry is marked too, with aria-current="true" (the
  // hub page itself, its own address, keeps NavLink's "page").
  const { pathname } = useLocation();
  const inSettings = normPath(pathname) !== SETTINGS_PATH && underSettings(pathname);
  // UI-2: the wide column draws each entry with its icon (menuItemClass); UI-4b: so does the phone drawer (`small`), the same menu.
  const cls = ({ isActive }: { isActive: boolean }) => menuItemClass(isActive);
  const icon = (e: NavEntry) => { const I = e.icon ? ICONS[e.icon] : null; return I ? <I aria-hidden data-nav-icon={e.icon} /> : null; };
  const link = (e: NavEntry) => e.to === SETTINGS_PATH && inSettings
    ? <Link key={e.to} to={e.to} aria-current="true" className={cls({ isActive: true })} data-account-section={e.to}>{icon(e)}{e.label}</Link>
    : e.source === "account"
    ? <NavLink key={e.to} to={e.to} end className={cls} data-account-section={e.to}>{icon(e)}{e.label}{e.count === "tasks-badge" ? <TasksCount keys={me.keys} /> : null}</NavLink>
    : <NavLink key={e.to} to={e.to} end title={e.hint} className={cls} data-work-link={e.to}>{icon(e)}{e.label}</NavLink>;
  // UI-3a (concept §2.1 "Fewer entries", §2.2): My account's entries are in the user menu only, never in the side menu or the drawer.
  const sections = navSections(me.keys, undefined, workMenu(useCorporateOn())).filter((s) => s.group.id !== "account");   // CORP-NAV (P-1040): Corporate only when the plan includes it
  const demo = DEMO_MENU.map((l) => <NavLink key={l.to} to={l.to} end title={l.hint} className={item} data-work-link={l.to} data-demo-link>{l.label}</NavLink>);
  // UI-2 (concept §2.1, §3 --nav-group): a group's name is a section header, 14 px / 600 in the heading font and the text colour;
  // the group that holds the current page shows it in the link colour (primary-700) with a 6 px primary dot before it.
  const here = groupOf(normPath(pathname))?.id ?? (underSettings(pathname) ? "firm" : null);
  const groupHead = (t: string, current: boolean) => <p className={cn("flex h-8 items-center gap-2 px-2 font-heading text-sm font-semibold", current ? "text-text-link before:size-1.5 before:shrink-0 before:rounded-full before:bg-primary before:content-['']" : "text-text")} data-nav-group-head={current ? "current" : ""}>{t}</p>;
  // NAV-HOME-FIX (R1.80; the tech lead on #7525: the founder, "Work should be header and then it should be highlighted"): the
  // Work group's own home entry (Home, /home, nav-config.ts) is drawn as the group's heading: the word "Work" is the link
  // to /home, highlighted on /home, and keeps its entry's attribute; it is not listed again under the heading.
  const homeOf = (s: NavSection) => s.group.id === "work" ? s.entries.find((e) => e.to === s.group.home) ?? null : null;
  const headLink = (s: NavSection, e: NavEntry) => <NavLink key={`${e.to}-head`} to={e.to} end data-nav-group-home
    {...(e.source === "account" ? { "data-account-section": e.to } : { "data-work-link": e.to })}
    // UI-2: the Work heading (a link to Home, NAV-HOME-FIX) is drawn as a section header: blue with its dot while the current page
    // is in Work, and the selected tint while the page is Home itself (UI-4b: in the phone drawer too).
    className={({ isActive }) => cn("flex h-8 items-center gap-2 rounded-lg px-2 font-heading text-sm font-semibold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50",
        here === s.group.id ? "text-text-link before:size-1.5 before:shrink-0 before:rounded-full before:bg-primary before:content-['']" : "text-text", isActive && SELECTED_BG)}
    data-nav-group-head={here === s.group.id ? "current" : ""}>{s.group.label}</NavLink>;
  const body = (s: NavSection) => { const h = homeOf(s); return h ? s.entries.filter((e) => e !== h) : s.entries; };
  // UI-3a (concept §2.1 "Collapsible groups", §8 row UI-3): each group's header opens and closes it (aria-expanded), the choice
  // kept in this browser; the current page's group stays open. Work's header stays the link to Home (NAV-HOME-FIX) with its
  // own chevron button beside it.
  const nav = useNavOpen(here), idBase = React.useId().replace(/:/g, "");
  const group = (s: NavSection, i: number, label: string) => {
    const open = nav.isOpen(s.group.id), listId = `${idBase}-${small ? "d" : "w"}-${s.group.id}`, current = here === s.group.id, home = homeOf(s);
    // Work's link stays the group's first element (DEMO-READY nav reads the heading there): the link and its chevron are the
    // nav's own children on one grid row, the list spans the row below.
    const head = home
      ? <>{headLink(s, home)}<NavGroupToggle label={s.group.label} open={open} current={current} controls={listId} onToggle={(o) => nav.set(s.group.id, o)} chevronOnly /></>
      : <NavGroupToggle label={s.group.label} open={open} current={current} controls={listId} onToggle={(o) => nav.set(s.group.id, o)} />;
    return <nav aria-label={label} key={s.group.id} className={cn(i && "mt-3", home && "grid grid-cols-[max-content_max-content_1fr] items-center gap-x-1")} data-nav-group={s.group.id} data-nav-group-open={open ? "open" : "closed"}>{head}
      <div id={listId} hidden={!open} className={cn("mt-1 flex flex-col gap-1", home && "col-span-3")}>{body(s).map(link)}</div></nav>;
  };
  const demoBox = "rounded-lg border border-dashed border-border";
  // DEMO-MENU: off a local copy /api/demo is a 404 and the Sample firm's pages are not there: no Demo group.
  const local = useDemoOn(), recording = useRecording();
  const demoOn = local && !recording;   // IR-1: and never while recording
  // UI-4b (concept §2.1 "Phone"; mockup menu-open-390): below 768 px the side column is hidden and the same menu, drawn the
  // same way, is the content of the menu drawer (menu-drawer.tsx), which the header's menu button opens. It replaces the rows
  // above the page (PF-19ms), so the page's heading is the first thing under the header.
  return small
    ? <div className="flex flex-col" data-staff-menu-small>
        {sections.map((s, i) => group(s, i, `${s.group.label} sections`))}
        {demoOn ? <nav aria-label="Demo sections" className={cn("mt-3 p-1", demoBox)}>{groupHead("Demo · public pages", false)}{demo}</nav> : null}</div>
    // UI-2 (concept §2.1, §3; F2): a 248 px white column (--side-w) with a 1 px border, 12 px inside, 12 px between groups;
    // it stays in view while the page scrolls (sticky below the header and the open-items strip, --ws-top) and scrolls itself;
    // as tall as the window less the header, the strip and a Sample ribbon (--sample-ribbon-h, 0 once it scrolls away), so its foot
    // is the window's foot, at the top and scrolled, however short the menu (review Nit 2, round 2 R2-1).
    : <div className="hidden w-[var(--side-w)] shrink-0 self-start border-r border-border bg-surface-raised px-3 pt-4 pb-6 md:sticky md:top-[var(--ws-top,3.5rem)] md:block md:h-[calc(100dvh-var(--ws-top,3.5rem)-var(--sample-ribbon-h,0px))] md:overflow-y-auto" data-staff-menu>
        {sections.map((s, i) => group(s, i, s.group.label))}
        {demoOn ? <nav aria-label="Demo" className={cn("mt-3 p-1", demoBox)}>{groupHead("Demo · public pages", false)}{demo}</nav> : null}</div>;
}

/** UI-3a: the user menu's role line, every role the person holds in plain words, Owner first ("Owner · Representative"). */
const roleWords = (roles: readonly string[]) => [...roles].sort((a, b) => (a === "OWNER" ? -1 : b === "OWNER" ? 1 : 0)).map(roleLabel).join(" · ");

/** ADOPT-13 (concept Q2): a hub section's own page with the hub's menu beside it from 1280 px; the 18 pages are not edited. */
function HubSection({ keys, children }: { keys: readonly string[]; children: React.ReactNode }) {
  return <div className="xl:flex xl:items-start xl:gap-6" data-settings-layout><SettingsMenu keys={keys} /><div className="min-w-0 flex-1">{children}</div></div>;
}

/** The crumb App.tsx gives a staff address no route matches. */
export const NOT_FOUND_CRUMB = "Page not found";

function Place({ crumbs, back, area }: { crumbs: Crumb[]; back: { to: string; label: string } | null; area?: Area }) {
  const loc = useLocation();
  // ADOPT-05 Q2 (the tech lead on #6626): the first crumb names the page's menu group ("Firm settings › Team"), from the nav config.
  // QA-1164: a page not found belongs to no area, so its trail is "Page not found" alone (never "My account" for /platform/x).
  const lost = crumbs.length === 1 && crumbs[0].label === NOT_FOUND_CRUMB && !crumbs[0].to;
  // BASICS-SWEEP-NAV: a menu entry's page that names no crumbs of its own (Clients, Cases) still ends its trail with its name.
  const own = !area && !crumbs.length ? pageCrumb(loc.pathname) : null;
  useWhere([...(lost ? [] : [area ? { label: area.label, to: area.home } : placeCrumb(loc.pathname)]), ...(own ? [own] : []), ...crumbs], back);
  return null;
}
/** FO-3st1: a staff area other than My account (Bookings, Sales) inside this one session holder: its name on the place line
 *  and its own menu (`menu`, given the signed-in person). UI-3b (UI-SHELL-POLISH concept §2 "Leads stays in the one shell",
 *  F1): the side column is always the staff menu; the area's own menu sits beside the page, as the settings hub's does. */
export type Area = { label: string; home: string; menu: (me: Me) => React.ReactNode };

/** A staff page: the frame, the place line, and the page once a firm staff member is signed in. */
export function PlatformFrame({ crumbs = [], back = null, area, keepsPage = false, signInGoal, children }: { crumbs?: Crumb[]; back?: { to: string; label: string } | null; area?: Area; keepsPage?: boolean;
  /** STRAY-SIGNIN-GATE: the sign-in card's "Sign in to open <goal>" line. */ signInGoal?: string; children: React.ReactNode }) {
  const token = useStaffToken();
  const because = useSessionEnd();
  const restoring = useRestoringSession();   // PF-4br part 2: a new tab asks for its session first
  const me = useMe();
  const qc = useQueryClient();
  const loc = useLocation();
  // Every move inside the app checks the session again, so a tab whose session ended elsewhere says so on its next click.
  const first = React.useRef(true);
  React.useEffect(() => { if (first.current) { first.current = false; return; } if (token) void qc.invalidateQueries({ queryKey: ["fo", "me"] }); }, [loc.key]);   // eslint-disable-line react-hooks/exhaustive-deps -- on each navigation only
  const [leaving, setLeaving] = React.useState(false);
  // Once a session has been seen here, a sign-in card that replaces it takes the focus (Sign out, Sign in again here).
  const had = React.useRef(false);
  if (token) had.current = true;
  const signOut = async () => {
    setLeaving(true);
    signOutHere();   // PF-31: the person's drafts and tabs go here and in their other windows, whatever the server answers
    // PF-4br part 2: the bearer sign-out (it clears the refresh cookie), or the cookie alone when the token has run out; a
    // 401 has ended the session already, with its reason; anything else still ends it here.
    // UI-3b (FO-4 break S2): the front office's cached reads (leads, owners, counts: ["fo", ...]) go with the person, as the
    // Sales frame's own Sign out did, so the next person signing in here never sees the last one's rows, even for a moment.
    try { await signOutStaff(); } finally { qc.removeQueries({ queryKey: ["fo"] }); setLeaving(false); }
  };
  const who = token ? me.data : undefined;
  // QA-1302: every firm page, the case area's included, acts as the signed-in person (their case-side id from /platform/me),
  // never a simulated default; the page shows once that is so (a layout pass, before the browser paints).
  const actingId = who && token ? who.actorId ?? who.staffId.toLowerCase() : null;
  const [actingAs, setActingAs] = React.useState<{ token: string; id: string } | null>(null);
  const acting = !!actingId && actingAs?.token === token && actingAs.id === actingId;
  // QA-1302 (tech lead, option 1): `keepsPage` is a contract for the case and client areas only (runtime/cases.tsx,
  // runtime/clients.tsx). Once such a page has been shown, the frame never swaps it for its sign-in card or its
  // "Checking" line: each case section has its own session-lost notice and embedded sign-in, and its dialogs open again
  // with what was typed (kept in the page's memory), as in the old case frame. The page stays the person it was shown to,
  // in every render (lib/api.ts: a keeping holder counts until this frame puts the next one in or unmounts). Only an
  // explicit Sign out leaves the area (runtime/session-restored.tsx useFirmFrame unmounts this frame). Every other firm
  // page keeps the sign-in card in place of the page.
  const [shownAs, setShownAs] = React.useState<Me | null>(null);   // the person the page was last shown to (state set in render)
  if (keepsPage && acting && who && shownAs !== who) setShownAs(who);
  const kept = keepsPage ? shownAs : null;   // set: the page stays drawn (never the "Checking" line or the sign-in card)
  const held = React.useRef<{ token: string; id: string; stop: () => void } | null>(null);
  React.useLayoutEffect(() => {
    if (token && actingId) {
      if (held.current?.token === token && held.current.id === actingId) return;
      const stop = actAsSession(token, actingId, keepsPage), prev = held.current;
      held.current = { token, id: actingId, stop };
      prev?.stop();   // the new holder first, then the old one goes: no render in between acts as anyone else
      setActingAs({ token, id: actingId });
    } else if (!keepsPage && held.current) { held.current.stop(); held.current = null; }
  }, [token, actingId, keepsPage]);
  React.useLayoutEffect(() => () => { held.current?.stop(); held.current = null; }, []);
  const pageWho = who ?? kept;   // the header and menu while the session is renewed
  const pending = useTermsPending(token, !!who);   // PF-5t part 2: terms to accept (428 TERMS_PENDING) replace the page
  // IR-3: the firm's own name and logo (a staff read: a new firm is still setting up, which the open door does not answer).
  const firm = useHeaderFirm(token, who?.firmId);
  const drawer = useMenuDrawer();   // UI-4b: the phone menu drawer (its button in the header)
  const refused = me.error instanceof StaffApiError ? me.error.message : me.error ? "Could not check who is signed in." : null;
  const landing = useSignInLanding(who);   // SIGNIN-LANDING: a new sign-in's page is decided before it is drawn
  const findOn = !!pageWho && pending.checked && !pending.terms, helpOn = findOn && !!pageWho && pageWho.keys.includes(SUPPORT_CREATE_KEY);
  const firmName = firmWords(pageWho ? firm.data?.name : null, pageWho?.firmKey ?? ""), firmLogo = pageWho ? logoPath(firm.data?.logo ?? null, window.location.origin) : null;
  const drawerOn = !!pageWho;   // UI-4b: the phone drawer holds the side menu (UI-3b: an area page has the side menu too)
  return (
    <Frame area="outside" workspace={!!pageWho} pageBoundary nameOnPhone={!!pageWho} title={firmName} logo={firmLogo} home="/home"
      // UI-4b (concept §2.2): the firm's logo, or its monogram in its brand colour (UI-4a's read), beside its full name; below
      // 768 px the menu button and its drawer (the firm on top, then the same menu); a Bookings-like area keeps its own menu.
      mark={pageWho ? <FirmMark name={firmName} logo={firmLogo} colour={firm.data?.colour} /> : null}
      menuButton={drawerOn ? <MenuButton drawer={drawer} /> : null}
      drawer={drawerOn ? <MenuDrawer drawer={drawer} label="Menu"
        top={<><div className="flex items-center gap-3"><FirmMark name={firmName} logo={firmLogo} colour={firm.data?.colour} /><p className="min-w-0 font-heading text-base leading-5 font-semibold [overflow-wrap:anywhere]" data-menu-drawer-firm>{firmName}</p></div>
          {findOn ? <div className="mt-3 flex items-center gap-2">
            {/* Search at the drawer's top (mockup menu-open-390): it closes the drawer and opens Find's box across the header. */}
            <button type="button" onClick={() => { drawer.close(false); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("header [data-find-open]")?.click()); }} data-menu-drawer-find
              className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border-strong bg-surface-raised px-3 text-left text-sm text-text-muted outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <Search aria-hidden className="size-4 shrink-0" /><span className="truncate">{FIND_WORDS.label}</span></button>
            {helpOn ? <HelpButton /> : null}
          </div> : null}</>}>
        <AccountMenu me={pageWho} small /></MenuDrawer> : null}
      // UI-4b (concept §2.2 Phone; the tech lead's question on #7786, recommendation taken): below 768 px Find's button and Help
      // leave the header for the drawer (Find's box still opens across the header); the bell and the user menu stay. Since
      // UI-3b every signed-in page has the side menu, an area's page too (its own menu stays above the page), so every one has the drawer.
      controls={pageWho ? <>{findOn ? <div className={cn("contents", drawerOn && "max-md:[&_[data-find-open]]:hidden max-md:[&>[data-find]]:-mr-2")} data-find-slot><FindBox /></div> : null}{findOn ? <NotificationBell /> : null}{helpOn ? <div className={cn("contents", drawerOn && "max-md:[&>[data-help-button]]:hidden")}><HelpButton /></div> : null}{/* UI-3a: the user menu holds the person's name, My account and Sign out at every width. */}
        <UserMenu name={personWords(pageWho)} role={roleWords(pageWho.roles)} keys={pageWho.keys} onSignOut={() => void signOut()} leaving={leaving} /></> : null}
      menu={pageWho ? <AccountMenu me={pageWho} /> : null}>
      {who && pending.checked && !pending.terms ? <><PlatformBanner /><HoldBanner me={who} /><TrialBanner me={who} /></> : null}
      <Place crumbs={crumbs} back={back} area={area} />
      {!token && !kept ? (restoring ? <p role="status" className="text-sm text-text-muted" data-loading data-restoring>Checking who is signed in…</p>
        : because === "SIGNED_IN_ELSEWHERE" ? <SignedInElsewhere /> : <SignInCard focus={had.current} again={because === "SIGN_IN_AGAIN"} goal={signInGoal} />)
        : me.isError && !who && !kept ? <SignInCard failed={refused} />
          : (!who || !pending.checked || !acting || landing) && !kept ? <p role="status" className="text-sm text-text-muted" data-loading>Checking who is signed in…</p>
            : <><div hidden={!!pending.terms}><MeCtx.Provider value={pageWho!}>{(() => {   // ADOPT-03: the page fails inside its boundary; ADOPT-13: the hub's menu stays beside it
                const page = <RouteBoundary home={{ to: "/home", label: "Go to your home" }}>{children}</RouteBoundary>;
                // UI-3b: an area's own menu beside its page from 1280 px, as the hub's (HubSection); below, above the page, so
                // the page keeps its width at 768-1279 px beside the staff column (break M1). Null when the area draws none.
                const own = area ? area.menu(pageWho!) : null;
                if (area) return own ? <div className="xl:flex xl:items-start xl:gap-6" data-area-menu={area.label}><div className="contents" data-workspace-open="menu">{own}</div><div className="min-w-0 xl:flex-1" data-area-page>{page}</div></div> : page;
                return hubSectionOf(loc.pathname) ? <HubSection keys={pageWho!.keys}>{page}</HubSection> : page;
              })()}</MeCtx.Provider></div>
              {pending.terms && token ? <TermsPage token={token} terms={pending.terms} signOut={() => void signOut()} leaving={leaving} /> : null}</>}
    </Frame>
  );
}
