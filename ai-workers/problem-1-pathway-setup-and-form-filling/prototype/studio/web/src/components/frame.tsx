// BK-3 (P-447 (2), Bake plan row 3, PR 1 of 4): one frame around every screen. The set-up screens (Content), the
// case screens (Cases), the client's own pages and the demo inbox share one header, one crumb row and one toast
// stack. The place comes from the address (the words are in where.ts); a page that knows more (a case's
// reference, a combination's levels) names it with useWhere. Every screen but an area's first page carries Back, one
// level up; staff also get the other area on the row at every width. UI-1b: the row sits above the page's title
// (PageScaffold), not in a band of its own (qa baseline 11 Nov, dead ends 2 and 3: the Studio
// reached the cases only through the Demo menu, and the case area's way back to the Studio was hidden below 768 px).
import * as React from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { RouteBoundary } from "@/components/ui/route-boundary";   // ADOPT-03
import { getActor, onActorChange, setActor, useActorId, useToast } from "@/lib/api";
import { CASE_OFFICER, GROUP_WORDS, homeOf, isFirmStaff, isStudioPerson, PEOPLE, personOf, staffPagesOf, STUDIO_AUTHOR, worksCases, type Group } from "@/lib/simulated-people";
import { signInSimulatedStaff, endPickerSession } from "@/modules/platform/session";   // SE-2
import { cn } from "@/lib/utils";
import { isRecording, useDemoChrome, useRecording } from "@/lib/demo-chrome";   // IR-1: recording mode
import { backOf, parentsOf, whereFromAddress, type Area, type Crumb, type Where } from "./where";
import { useTabActive, useTabTitle, WorkspaceStrip } from "./workspace";

export type { Area, Crumb, Where } from "./where";

/** BK-384 (P-926, EXPERIENCE §1, PRODUCT §4): the one name people see, with the area's name beside it ("ExpatReady ·
 *  Content", "ExpatReady · Cases", "ExpatReady · Console"). The proof-of-concept's own names are internal only. */
export const APP_NAME = "ExpatReady";
export const appName = (area: string) => `${APP_NAME} · ${area}`;
/** The browser tab: "<page> · ExpatReady · <area>", or the app's name alone on the area's own first page ("ExpatReady · Cases"). */
export const tabName = (page: string, area: string) => (page === area ? appName(area) : `${page} · ${appName(area)}`);

/** BK-3 PR 2: leaving the case area as the Studio person ("Content →", a case's release pill). The case area acts
 *  as the case officer whenever its person is not one of the case people, so without this it switched straight back
 *  before the page changed and the Studio opened as the case officer ("This page is for the configuration people"). */
let leavingCases = false;
export function leaveCasesAsStudio(e?: React.MouseEvent) {
  if (e && !plainClick(e)) return; // a new tab or window: this page stays
  leavingCases = true;
  // Break M1 (BR-1): a Studio person stays who they are; only a case person (from the case's release pill, which names
  // it) becomes the Configuration author. QA-1303: the frame's "Content" link shows only to a Studio person.
  if (!isStudioPerson(getActor())) setActor(STUDIO_AUTHOR);
}
/** BK-4a: "Cases (as Case officer) →" from the Studio acts as the case officer (it names the person, so it is the
 *  picker's, P-484 (4)); firm staff stay who they are. A new tab or window changes nobody. */
export function enterCasesAsStaff(e?: React.MouseEvent) { if ((!e || plainClick(e)) && !isFirmStaff(getActor())) setActor(CASE_OFFICER); }
/** A click that follows the link in this tab (not a new tab or window): only then may a link switch the simulated person. */
export const plainClick = (e: React.MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
/** The case area asks this before acting as the case officer; arriving there again clears it. */
export function casesLeaving(arrived = false) { if (arrived) leavingCases = false; return leavingCases; }

const WhereCtx = React.createContext<React.Dispatch<React.SetStateAction<Where | null>> | null>(null);

/** A page names its place more exactly than its address can. null (still loading) keeps the frame's own line. */
export function useWhere(crumbs: Crumb[] | null, back?: { to: string; label: string } | null) {
  const set = React.useContext(WhereCtx);
  const key = crumbs ? JSON.stringify({ crumbs, back }) : "";
  React.useLayoutEffect(() => {
    if (!set || !key) return;
    set(JSON.parse(key) as Where);
    return () => set(null);
  }, [set, key]);
}

type Place = { area: Area; where: Where; staff: boolean };
const PlaceCtx = React.createContext<Place | null>(null);
/** PageScaffold claims the crumbs (it draws them above its title); until a page's scaffold does, the frame draws them at the
 *  top of the page, where the title starts, so a page not yet on the scaffold keeps Back and its parents. */
const ClaimCtx = React.createContext<React.Dispatch<React.SetStateAction<number>> | null>(null);

/** UI-1b: the crumbs above a page's title, 12 px over it: Back (one level up), the page's parents, and for staff the other
 *  area. The separate "where am I" band and its 37 px are gone (concept §2.3, §3 "Chrome above title", Q3). Nothing is drawn
 *  when there is nothing to show (an area's first page, a top-level page with no Back). */
function PageCrumbs({ title }: { title?: string }) {
  const place = React.useContext(PlaceCtx);
  const loc = useLocation();
  // BK-4a (concept §5): the link names who it acts as when it changes the person (P-484 (4): it counts as the picker).
  const me = useActorId();
  const recording = useRecording();   // IR-1: plain "Cases" while recording (the link still acts as before)
  if (!place) return null;
  const { area, where, staff } = place;
  const back = backOf(where);
  const parents = parentsOf(where.crumbs, loc.pathname, undefined, title);
  const other = !staff ? null : area === "studio" ? { to: "/cases", label: isFirmStaff(me) || recording ? "Cases" : `Cases (as ${personOf(CASE_OFFICER)!.name})`, title: "The firm's cases: open one on a released combination" }
    // QA-1303: the firm's pages never link to Content (our own staff's area); only a Studio person sees the way back.
    : area === "cases" && isStudioPerson(me) ? { to: "/content", label: "Content", title: "Set up and release the combinations firms open cases on" } : null;
  if (!back && !parents.length && !other) return null;
  return (
    <div className="mb-3 flex min-w-0 items-center gap-x-3 text-xs text-text-muted" data-where={area} data-page-crumbs>
      {/* The name says where Back goes ("Back: To review"); the menu is hidden below 768 px, so Back is the way out there. */}
      {back ? <Link to={back.to} aria-label={`Back: ${back.label}`} title={`Back to ${back.label}`} data-where-back className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded-lg pr-1 font-medium text-text-link hover:underline"><ArrowLeft className="size-3.5" aria-hidden />Back</Link> : null}
      {back && parents.length ? <span className="h-4 w-px shrink-0 bg-border" aria-hidden /> : null}
      {parents.length ? (
        <nav aria-label="Path" className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">
          {parents.map((c, i) => (
            // Each link is at least 24 px high, so a trail wrapped at phone width keeps WCAG 2.2's target size (2.5.8).
            <React.Fragment key={`${i}${c.label}`}>
              {i ? <span aria-hidden className="shrink-0">›</span> : null}
              <Link to={c.to!} title={c.title} data-place={c.place} className={cn("inline-flex min-h-6 items-center text-text-link [overflow-wrap:anywhere] hover:underline", c.className)}>{c.label}</Link>
            </React.Fragment>
          ))}
        </nav>
      ) : <span className="flex-1" />}
      {other ? <Link to={other.to} title={other.title} data-where-area onClick={(e) => { if (area === "cases") leaveCasesAsStudio(e); else enterCasesAsStaff(e); }} className="inline-flex min-h-6 max-w-[45%] shrink-0 items-center justify-end gap-1 text-right text-text-link hover:underline sm:max-w-none sm:whitespace-nowrap">{other.label}<ArrowRight className="size-3.5" aria-hidden /></Link> : null}
    </div>
  );
}

/** UI-1b: the crumbs the frame draws for a page not on PageScaffold yet, as close above the title as the frame can put them
 *  (concept §2.3: 12 px over it).
 *  * Many such pages centre their body in a box of their own (the case page, max-w-7xl), so the row takes the title's inset
 *    from its container's edges, as the mockups draw it (case-1440: "Cases" over the title's first letter).
 *  * Below 768 px a staff page draws its menu as rows above the page ([data-staff-menu-small], modules/platform/frame.tsx).
 *    The row then goes just after those rows (a portal into a slot the frame places there), so it stays over the title,
 *    never over the menu (review round 1, I2: Plan and billing at 390 px).
 *  * It reads the title's first line too, so the trail never repeats it (review round 1, I3: a combination's last level).
 *  It follows the page as it loads and resizes; the first place is measured before the first paint. */
function FrameCrumbs() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState<{ left: number; right: number; title: string; slot: HTMLElement | null }>({ left: 0, right: 0, title: "", slot: null });
  const loc = useLocation();
  React.useLayoutEffect(() => {
    const main = ref.current?.closest("main");
    if (!main) return;
    let frame = 0, slot: HTMLDivElement | null = null;
    const place = () => {
      const h1 = main.querySelector("h1");
      const rows = [...main.querySelectorAll<HTMLElement>("[data-staff-menu-small]")].find((e) => e.getClientRects().length > 0 && !!h1 && !!(e.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (rows) {
        if (!slot) { slot = document.createElement("div"); slot.setAttribute("data-crumb-slot", ""); }
        if (rows.nextSibling !== slot) rows.after(slot);
      } else if (slot) { slot.remove(); slot = null; }
      const box = (slot?.parentElement ?? main) as HTMLElement, cs = getComputedStyle(box), r = box.getBoundingClientRect();
      const t = h1?.getBoundingClientRect(), tBox = h1?.parentElement?.getBoundingClientRect();
      const left = t ? Math.round(t.left - r.left - (parseFloat(cs.paddingLeft) || 0)) : 0;
      const right = tBox ? Math.round(r.right - (parseFloat(cs.paddingRight) || 0) - tBox.right) : 0;
      const title = ((h1 as HTMLElement | null)?.innerText ?? "").split("\n")[0].trim();
      const next = { left: left > 1 ? left : 0, right: right > 1 ? right : 0, title, slot };
      setAt((x) => (x.left === next.left && x.right === next.right && x.title === next.title && x.slot === next.slot ? x : next));
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
    place();
    const size = new ResizeObserver(later), tree = new MutationObserver(later);
    size.observe(main); tree.observe(main, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(frame); size.disconnect(); tree.disconnect(); slot?.remove(); };
  }, [loc.pathname]);
  const row = <div style={at.left || at.right ? { marginLeft: at.left, marginRight: at.right } : undefined}><PageCrumbs title={at.title} /></div>;
  return <div ref={ref}>{at.slot ? createPortal(row, at.slot) : row}</div>;
}

/** The frame: header (brand, the area's name, the area's controls), an optional band under it, an optional menu column,
 *  and the main column (UI-1b: the crumbs above the page's title, PageCrumbs). */
export function Frame({ area, title, logo, mark, menuButton, drawer, subtitle, home, badge, controls, band, menu, staff = false, workspace = false, pageBoundary = false, nameOnPhone = false, children }: {
  area: Area; title: string;
  /** QA-1302: the firm's frame keeps the firm's name below 640 px too: the brand mark stands in for the wordmark there and
   *  the name takes the wordmark's room (at least 88 px, cut, whole in its tip); below 375 px the controls keep the room. */
  nameOnPhone?: boolean; /** IR-3: the firm's logo beside its name (a link on this address; hidden if it does not load). */ logo?: string | null; subtitle?: string; home?: string; badge?: React.ReactNode; controls?: React.ReactNode; band?: React.ReactNode; menu?: React.ReactNode; staff?: boolean;
  /** UI-4b (UI-SHELL-POLISH concept §2.2, §8 row UI-4): the firm's mark (its 32 px logo or monogram) in place of `logo`; with it
   *  the header shows the firm's full name, 16 px / 600 in the heading font, never cut from 1280 px and on up to 2 lines
   *  below, the area line (`subtitle`) under it in 12 px. */ mark?: React.ReactNode;
  /** UI-4b: below 768 px, the menu button at the header's start, and the drawer it opens (drawn just after the header, so Tab
   *  goes from the header into it). */ menuButton?: React.ReactNode; drawer?: React.ReactNode;
  /** PF-31 (EXPERIENCE §2.13): a staff area's pages open in workspace tabs; the strip sits under the header and the menu's links open or focus a tab. */
  workspace?: boolean;
  /** ADOPT-03: the page draws its own RouteBoundary inside this frame (PlatformFrame's), so the test switch is that one's. */ pageBoundary?: boolean;
  children: React.ReactNode;
}) {
  const loc = useLocation();
  const [own, setOwn] = React.useState<Where | null>(null);
  const where = own ?? whereFromAddress(area, loc.pathname);
  const place = React.useMemo(() => ({ area, where, staff }), [area, where, staff]);
  const [claims, setClaims] = React.useState(0);   // UI-1b: how many PageScaffolds draw the crumbs themselves
  const page = where.crumbs.length ? where.crumbs[where.crumbs.length - 1].label : title;
  // UI-4b (concept §2.2): under the firm's full name, the page's place in 12 px ("Home", "Settings"), unless given.
  const areaLine = subtitle ?? (page !== title ? page : undefined);
  useTabTitle(page, true);
  // BK-384: the case area names the browser tab as the Studio does ("<page> · ExpatReady · Cases"); only the shown
  // workspace tab names it (PF-31). Other areas name it themselves (App.tsx, the console's frame, the public pages).
  const shown = useTabActive();
  // Review I1: leaving the area gives the tab back the app's name, so the next page never keeps "ExpatReady · Cases".
  // QA-1314 (BASICS-SWEEP-NAV N2): a staff workspace outside the case area (the firm's frame, Sales) names the tab after the
  // page as well, "<page> · ExpatReady" (Trust's own words), where every firm page read only "ExpatReady". Signed out (no
  // workspace) the tab keeps the app's name, as the sign-in card's page does.
  const staffTab = area === "outside" && workspace;
  React.useEffect(() => {
    if ((area !== "cases" && !staffTab) || !shown) return;
    document.title = staffTab ? (page === APP_NAME ? APP_NAME : `${page} · ${APP_NAME}`) : tabName(page, title);
    return () => { document.title = APP_NAME; };
  }, [area, staffTab, shown, page, title]);
  // Below 375 px (Tailwind 4 `max-[375px]`: width < 375) the brand mark stands in for the wordmark (PF-18ns round 5, Lead 16
  // on #3302; the wordmark with Find, the bell, "?" and Sign out needs 365 px): from 320 px the top bar's
  // controls (Find, the bell, "?", Sign out) stay whole and full size; the brand gives way, never a control or its target.
  const brand = nameOnPhone ? <>
    <img src="/brand/expat-ready-notagline-dark.svg" alt={APP_NAME} className="h-6 dark:hidden max-sm:hidden" />
    <img src="/brand/expat-ready-notagline.svg" alt={APP_NAME} className="hidden h-6 dark:block dark:max-sm:hidden" />
    <img src="/brand/favicon-dark.svg" alt={APP_NAME} className="hidden size-6 max-sm:block dark:max-sm:hidden" data-brand-mark />
    <img src="/brand/favicon-white.svg" alt={APP_NAME} className="hidden size-6 dark:max-sm:block" data-brand-mark-dark />
  </> : <>
    <img src="/brand/expat-ready-notagline-dark.svg" alt={APP_NAME} className="h-6 dark:hidden max-[375px]:hidden" />
    <img src="/brand/expat-ready-notagline.svg" alt={APP_NAME} className="hidden h-6 dark:block dark:max-[375px]:hidden" />
    <img src="/brand/favicon-dark.svg" alt={APP_NAME} className="hidden size-6 max-[375px]:block dark:max-[375px]:hidden" data-brand-mark />
    <img src="/brand/favicon-white.svg" alt={APP_NAME} className="hidden size-6 dark:max-[375px]:block" data-brand-mark-dark />
  </>;
  return (
    <div className="flex min-h-full flex-col" data-frame={area} data-workspace={workspace || undefined}>
      <header className="sticky top-0 z-30 flex h-14 min-w-0 items-center gap-3 max-sm:gap-2 border-b border-border bg-surface-raised px-4 max-sm:px-3" data-app-name={appName(title)}>
        {/* Team BrandLogo convention: the "-dark" artwork is brand blue for light surfaces; the plain one is white. */}
        {menuButton}
        {home ? <Link to={home} className="flex shrink-0 items-center gap-3" aria-label={home === "/home" ? "ExpatReady home" : `${title} home`}>{brand}</Link> : <span className="flex shrink-0 items-center">{brand}</span>}
        <span className="hidden h-6 w-px bg-border sm:block" />
        {mark ? <>
          {/* UI-4b (concept §2.2; mockups home-1440, home-390): the firm's mark and its full name; the name takes the room the
              controls leave, wraps to 2 lines rather than cut, and is whole in its tip; a firm's usual name is whole on one line at 1440, and a very
              long one (up to 200 characters) wraps and never widens the page (review I2 on 0202463293). From 640 px it keeps at
              least 144 px (two lines hold a usual name, words whole) and the person's name in the controls gives way first
              (break report B1 on a00252d368: "Sample immigration firm" was cut mid-word at 768-880). */}
          {mark}
          <div className="min-w-0 flex-1 leading-tight sm:min-w-36" data-firm-block>
            <p className="line-clamp-2 font-heading text-base leading-5 font-semibold [overflow-wrap:anywhere] max-sm:text-sm max-sm:leading-[1.125rem]" title={title} data-area-name>{title}</p>
            {areaLine ? <p className="hidden text-xs text-text-muted sm:block" data-area-line>{areaLine}</p> : null}
          </div>
        </> : <>
        {logo ? <FirmLogo key={logo} src={logo} /> : null}
        {/* IR-3: a firm's name can be long; below 1280 px it gives way (cut, whole in its tip) so Find and its placeholder stay whole (PF-30s F12). */}
        <div className="hidden min-w-0 max-w-28 shrink-0 leading-tight sm:block xl:max-w-xs"><p className="truncate text-sm font-semibold" title={title} data-area-name>{title}</p>{subtitle ? <p className="text-xs text-text-muted">{subtitle}</p> : null}</div>
        {nameOnPhone ? <p className="min-w-22 flex-1 basis-0 truncate text-sm font-semibold sm:hidden max-[375px]:hidden" title={title} data-area-name-phone>{title}</p> : null}
        </>}
        {badge}
        <div className="ml-auto flex min-w-0 items-center gap-2">{controls}</div>
      </header>
      {drawer}
      {workspace ? <WorkspaceStrip /> : null}
      {band}
      {/* UI-4b: inert while the phone menu drawer is open (menu-drawer.tsx). */}
      <div className="flex flex-1" data-drawer-inert>
        {menu && workspace ? <div className="contents" data-workspace-open="menu">{menu}</div> : menu}
        {/* UI-1a (concept §3): the page gutter, 16 px on a phone, 24 px from 768 px, 32 px from 1280 px (--gutter in shell.css). */}
        {/* UI-1b: the place's own name (the trail's last crumb, which the title now shows instead) stays readable for the tab and checks. */}
        <main className="min-w-0 flex-1 px-4 py-5 md:px-6 xl:px-8" data-place-name={page}>
          <WhereCtx.Provider value={setOwn}><PlaceCtx.Provider value={place}><ClaimCtx.Provider value={setClaims}>
            {claims ? null : <FrameCrumbs />}
            {/* ADOPT-03: a page that fails shows its error here, inside the frame; the menus stay usable. */}
            <RouteBoundary probe={!pageBoundary} home={home ? { to: home, label: staff || workspace ? "Go to your home" : "Go to the home page" } : null}>{children}</RouteBoundary>
          </ClaimCtx.Provider></PlaceCtx.Provider></WhereCtx.Provider>
        </main>
      </div>
      <Toaster />
    </div>
  );
}

/** ADOPT-05 (CR-870): the page scaffold new pages use: one h1 (the crumb trail, the frame's own line above, ends at the same
 *  words), an optional intro under it and an actions slot on the right. The page's body follows it. `headingRef` lets a
 *  page move focus to its heading (offices, firm profile).
 *  UI-1a (UI-SHELL-POLISH concept §2.3, §3, §13 G1; P-1078): the title is 24 px / 600 in the heading font, line 32 px,
 *  -0.01 em; the intro is the page's one line of purpose (14 px, muted); the actions sit on the right, primary last.
 *  Below 768 px each action takes its own full-width row of at least 44 px, primary first (the row is reversed, so the
 *  last action, the primary, comes first), so nothing runs past the screen at 320 px (WCAG 1.4.10; Polaris Page). */
export function PageScaffold({ title, intro, actions, headingRef, focusable = false }: { title: string; intro?: React.ReactNode; actions?: React.ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>; /** The heading takes focus from script (tabIndex -1). */ focusable?: boolean }) {
  // UI-1b: the scaffold draws the crumbs itself, above its title, and tells the frame not to draw them at the page's top.
  const claim = React.useContext(ClaimCtx);
  React.useLayoutEffect(() => {
    if (!claim) return;
    claim((n) => n + 1);
    return () => claim((n) => n - 1);
  }, [claim]);
  return (
    <header data-page-scaffold>
      <PageCrumbs title={title} />
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <h1 ref={headingRef} tabIndex={focusable || headingRef ? -1 : undefined} className="font-heading text-2xl leading-8 font-semibold tracking-[-0.01em] outline-none [overflow-wrap:anywhere]">{title}</h1>
        {intro ? <div className="text-sm text-text-muted" data-page-purpose>{intro}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-col-reverse gap-2 max-md:[&>*]:min-h-11 max-md:[&>*]:w-full md:flex-row md:flex-wrap md:items-center md:justify-end" data-page-actions>{actions}</div> : null}
      </div>
    </header>
  );
}

/** UI-1a (concept §2.3, §3; P-1059 level 2): a section of a page as a card: white, 1 px border, 12 px corners, 24 px inside
 *  (16 on a phone), with its 18 px / 600 heading, an optional muted line and its own one action at the top right; on a
 *  phone the action wraps under the heading. Sections stand 24 px apart (`PageSections`). */
export function PageSection({ title, description, action, children, className, ...rest }: { title?: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode;
  children?: React.ReactNode; className?: string } & Omit<React.ComponentProps<"section">, "title">) {
  const id = React.useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cn("rounded-xl border border-border bg-surface-raised p-4 md:p-6", className)} data-page-section {...rest}>
      {title || action ? (
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            {title ? <h2 id={id} className="font-heading text-lg font-semibold [overflow-wrap:anywhere]">{title}</h2> : null}
            {description ? <div className="mt-1 text-sm text-text-muted">{description}</div> : null}
          </div>
          {action ? <div className="flex shrink-0 flex-wrap items-center gap-2" data-section-action>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** The sections of a page, 24 px apart (16 on a phone). */
export function PageSections({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-4 md:gap-6", className)}>{children}</div>;
}

/** IR-3: the firm's logo in the header, decorative (the firm's name is written beside it); gone if the image does not load. */
function FirmLogo({ src }: { src: string }) {
  const [failed, setFailed] = React.useState(false);
  return failed ? null : <img src={src} alt="" className="hidden h-7 max-w-24 shrink-0 object-contain sm:block" onError={() => setFailed(true)} data-firm-logo />;
}

/** One toast stack for every screen (was one in each shell). */
function Toaster() {
  const t = useToast();
  return (
    <div data-toaster className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2 sm:left-auto sm:w-96" aria-live="polite">
      {t.list.map((x) => (
        <div key={x.id} className={cn("pointer-events-auto flex items-start gap-3 rounded-lg border border-border border-l-4 bg-surface-raised px-4 py-3 text-sm shadow-lg", x.tone === "ok" ? "border-l-ok" : x.tone === "danger" ? "border-l-danger" : "border-l-primary")}>
          <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">{x.text}</p><button className="shrink-0 text-text-muted" aria-label="Dismiss" onClick={() => t.drop(x.id)}><X className="size-4" /></button>
        </div>
      ))}
    </div>
  );
}

/** Keys that move through a closed select without opening it (Windows, Linux): arrows, Home/End, Page keys, a letter. */
const MOVES = /^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|[^ ])$/; // not Space: it opens the list
/** BK-4a (concept §5, P-484): the one person picker, the same in every area. A native select (keyboard-complete; the
 *  browser checks pick a person with selectOption) in the team's three sign-in groups; its last option opens the sign-in
 *  page. Choosing someone who works in another area goes to their first page. */
export function PersonPicker() {   // ADOPT-04 (4d87a436): the address, not the frame drawn, says which area the person is in
  const id = useActorId();
  const nav = useNavigate();
  const me = personOf(id);
  const groups: Group[] = ["staff", "firm", "client"];
  // Break M2 (WCAG 3.2.2): moving through the list with the keyboard only marks a choice; Enter makes it (a pointer pick or
  // the browser's own list makes it at once). Leaving the picker without Enter keeps the person.
  const [pending, setPending] = React.useState<string | null>(null);
  const keyed = React.useRef(false);
  React.useEffect(() => { setPending(null); }, [id]);
  const demoChrome = useDemoChrome();   // IR-1 (Lead 56): the picker only on a local copy, never while recording
  const pick = (next: string) => {
    setPending(null);
    if (next === "sign-in") { nav("/sign-in"); return; }
    if (next === id) return;
    setActor(next);
    // ADOPT-04: after a move to another area, this frame can still be on screen while that area's code loads; the address,
    // not the frame drawn, says which area the person is in (the case area is /cases and /clients, the Studio the rest).
    const studioNow = !/^\/(cases|clients)(\/|$)/i.test(window.location.pathname);   // the router ignores case (review r10)
    const studioNext = isStudioPerson(next);
    // SE-2 (reviewer I3): a staff-pages person (the front office) is signed in as staff and goes to the staff Home.
    const staff = staffPagesOf(next);
    if (staff && !worksCases(next)) { void signInSimulatedStaff(staff.firmKey, staff.actorId).then(() => { if (getActor() === next) nav(homeOf(next)); }); return; }   // round 3 Nit 2: only while still that person
    // QA-1342: a firm case person is signed in to their firm as well (one pick opens /clients, /home …), and moves as before.
    if (staff) void signInSimulatedStaff(staff.firmKey, staff.actorId);
    else endPickerSession();   // SE-2 round 2 (reviewer I1): the picker's staff session never outlives its person
    if (studioNow !== studioNext) nav(homeOf(next));
  };
  // IR-1: recording mode hides "Acting as" and Simulated; the hand-off buttons still move the film from person to person.
  // Lead 56's addition: off a local copy (no simulated people there) it never shows.
  if (!demoChrome) return null;
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1" title="Simulated people for the prototype: no passwords, not part of the product" data-person-picker>
      <span className="hidden whitespace-nowrap text-xs text-text-muted lg:inline">Acting as</span>
      <select className="min-h-6 min-w-0 max-w-[10rem] truncate bg-transparent text-xs font-medium sm:max-w-[22rem]" value={pending ?? (me ? id : "")} aria-label="Simulated person" aria-description="Choose a person, then press Enter"
        onKeyDown={(e) => { if (e.key === "Enter") { if (pending) { e.preventDefault(); pick(pending); } } else if (MOVES.test(e.key) && !e.altKey) keyed.current = true; }}
        onBlur={() => { keyed.current = false; setPending(null); }}
        onChange={(e) => { const v = e.target.value; if (keyed.current) { keyed.current = false; setPending(v); } else pick(v); }}>
        {me ? null : <option value="" disabled>Choose who you are</option>}
        {groups.map((g) => (
          <optgroup key={g} label={GROUP_WORDS[g]}>
            {/* Name only (the group says the area; the role is in the tip of "Simulated"), so 375 px shows the whole name. */}
            {PEOPLE.filter((p) => p.group === g).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </optgroup>
        ))}
        <option value="sign-in">Sign-in page…</option>
      </select>
      <span className="hidden rounded-lg border border-border px-1.5 text-xs font-medium text-text-muted sm:inline" title={me ? `${me.role}. Duties: ${me.duties.join(", ")}` : undefined}>Simulated</span>
    </label>
  );
}

/** BK-4a BR-1: every change of person, by any route (sign-in, picker, hand-off, a frame link), is said once. Mounted once
 *  in App, outside the routes, so a change that also moves to another area is not lost with the old page. */
export function PersonNotice() {
  const toast = useToast();
  const push = React.useRef(toast.push);
  push.current = toast.push;
  // Break m1: it listens from the first layout pass (before the case area's own first-person switch), so no change is missed.
  React.useLayoutEffect(() => {
    let last = getActor();
    return onActorChange(() => {
      const id = getActor();
      if (id === last) return;
      last = id;
      const p = personOf(id);
      if (p && !isRecording()) push.current({ tone: "info", text: `Now: ${p.name} (simulated). ${p.job}.` });
    });
  }, []);
  return null;
}
