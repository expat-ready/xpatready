import * as React from "react";
import { RunChip } from "@/components/run-card";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Activity, BookOpen, Boxes, CheckSquare, ChevronDown, DoorOpen, Scale, Database, FileStack, FileText, Inbox, Layers, ListTree, Moon, RotateCcw, Sparkles, Sun, Upload, Video } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MenuRoot } from "@/components/ui/menu-root";   // PF-31: open only while its workspace tab is shown
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, getActor, isSessionPerson, personChosen, useAction, useActorId, useApi, useDemoOn, useToast } from "@/lib/api";
import { setRecording, useDemoChrome, useRecording } from "@/lib/demo-chrome";   // IR-1
import { Button, Dialog, Input, Notice, Pill, Table } from "@/components/ui/controls";
import { PageNoAccess } from "@/components/page-states";   // CL-B
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { ReturnStrip } from "@/components/return-strip";
import { draftBarWords } from "../../contracts/status-words";
import { FINISHED_STORY_TIP, FinishedStoryDialog } from "@/components/demo-finished-story";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FoldOut } from "@/components/fold-out";
import { APP_NAME, appName, Frame, PersonNotice, PersonPicker, tabName } from "@/components/frame";
import { personOf } from "@/lib/simulated-people";
import { lazyPage, moduleRoutes, PageLoading } from "@/modules";   // ADOPT-04: pages load on first use
import { useTabActive, WorkspaceRouter } from "@/components/workspace";   // PF-31: one router per workspace tab
import { pickerMade, useStaffToken } from "@/modules/platform/session";   // NAV-HOME-FIX: already loaded by the frame
import { RootRoute } from "@/modules/front-door/root-route";   // IR-12 BR-1: the front door
import { NotFoundBody, NotFoundPage } from "@/components/not-found-page";   // IR-12 BR-6
import { SignInGate } from "@/components/sign-in-gate";   // STRAY-SIGNIN-GATE: off a local copy, cases and Content need a firm sign-in
import { shellView } from "@/lib/shell-route-guard";   // CL-A (QA-1345): the case person's notice only on a Content page that exists


// ADOPT-04 (CR-869): the Studio's, the case area's and the staff frame's code load on first use, so the portal's and the public
// pages' first load never carries them (tests/check_adopt04_chunks.ts).
const ProgramsPage = lazyPage(() => import("@/pages/programs").then((m) => m.ProgramsPage));
const StartPage = lazyPage(() => import("@/pages/start").then((m) => m.StartPage));
const ReleasePage = lazyPage(() => import("@/pages/release").then((m) => m.ReleasePage));
const FormsPage = lazyPage(() => import("@/pages/library-forms").then((m) => m.FormsPage));
const ChecksPage = lazyPage(() => import("@/pages/library-rules").then((m) => m.ChecksPage));
const RulesPage = lazyPage(() => import("@/pages/library-rules").then((m) => m.RulesPage));
const CombinationPage = lazyPage(() => import("@/pages/combination").then((m) => m.CombinationPage));
const JobPage = lazyPage(() => import("@/pages/job").then((m) => m.JobPage));
const FieldsPage = lazyPage(() => import("@/pages/library").then((m) => m.FieldsPage));
const FieldPage = lazyPage(() => import("@/pages/library").then((m) => m.FieldPage));
const SectionsPage = lazyPage(() => import("@/pages/library").then((m) => m.SectionsPage));
const DocumentTypesPage = lazyPage(() => import("@/pages/library").then((m) => m.DocumentTypesPage));
const ActivityPage = lazyPage(() => import("@/pages/history").then((m) => m.ActivityPage));
const ReleasesPage = lazyPage(() => import("@/pages/history").then((m) => m.ReleasesPage));
const AiBatchPage = lazyPage(() => import("@/pages/ai").then((m) => m.AiBatchPage));
const AiWorkPage = lazyPage(() => import("@/pages/ai").then((m) => m.AiWorkPage));
const ToReviewPage = lazyPage(() => import("@/pages/to-review").then((m) => m.ToReviewPage));
const StructurePage = lazyPage(() => import("@/pages/structure").then((m) => m.StructurePage));
const EditionImpactPage = lazyPage(() => import("@/pages/review-items").then((m) => m.EditionImpactPage));
const HeldFilePage = lazyPage(() => import("@/pages/review-items").then((m) => m.HeldFilePage));
const LibraryChangePage = lazyPage(() => import("@/pages/review-items").then((m) => m.LibraryChangePage));
const MergeReviewPage = lazyPage(() => import("@/pages/review-items").then((m) => m.MergeReviewPage));
const FormFieldsPage = lazyPage(() => import("@/pages/review-items").then((m) => m.FormFieldsPage));
const ChangeBatchPage = lazyPage(() => import("@/pages/proposals").then((m) => m.ChangeBatchPage));
const ProposalsPage = lazyPage(() => import("@/pages/proposals").then((m) => m.ProposalsPage));
const RuntimeApp = lazyPage(() => import("@/runtime/cases").then((m) => m.RuntimeApp));
const ClientsApp = lazyPage(() => import("@/runtime/clients").then((m) => m.ClientsApp));
const DemoInbox = lazyPage(() => import("@/runtime/link-page").then((m) => m.DemoInbox));
const LinkApp = lazyPage(() => import("@/runtime/link-page").then((m) => m.LinkApp));
const SignInPage = lazyPage(() => import("@/pages/sign-in").then((m) => m.SignInPage));
const PlatformFrame = lazyPage(() => import("@/modules/platform/frame").then((m) => m.PlatformFrame));

export default function App() {
  // BK-3: every route renders through the one Frame (components/frame.tsx): the Studio below, the case area (runtime
  // lane, R1c) in RuntimeApp, and an adult's own link and the demo inbox (C6.16, stand-in SI-20), which stay outside the
  // simulated people.
  // BK-4a: the sign-in page (P-484 (3): a page, not a gate), one notice for every change of person, and a stored person
  // this workspace does not know goes to the sign-in page (BR-6) instead of a refusal on every screen.
  // PF-31: the notice sits outside the workspace router, so it is mounted once, not once per open tab.
  return <><PersonNotice /><WorkspaceRouter><React.Suspense fallback={<RouteLoading />}><Routes><Route path="/sign-in" element={<SignInPage />} /><Route path="/cases/*" element={<SignInGate goal="Cases"><KnownPerson><RuntimeApp /></KnownPerson></SignInGate>} /><Route path="/clients/*" element={<KnownPerson><ClientsApp /></KnownPerson>} /><Route path="/link" element={<LinkApp />} /><Route path="/inbox" element={<DemoInbox />} /><Route path="/" element={<RootRoute />} /><Route path="/_throw" element={<ThrowRoute />} />{moduleRoutes}<Route path="*" element={<ContentOrNotFound />} /></Routes></React.Suspense></WorkspaceRouter></>;
}

/** BK-4a BR-6: a person chosen in this browser who is not one of the simulated people opens the sign-in page. A browser
 *  with no stored person is the Configuration author, as before (P-484 (3)): on a local copy only (STRAY-SIGNIN-GATE). */
function KnownPerson({ children }: { children: React.ReactElement }) {
  const id = useActorId();
  // QA-1302 (breaker B1): the signed-in staff member the firm's frame acts as is known, simulated or not (an invited person).
  return personChosen() && !personOf(id) && !isSessionPerson(id) ? <Navigate to="/sign-in?unknown=1" replace /> : children;
}

/** IR-12 BR-4: Content's addresses. Only its home moved (`/` → `/content`); the others keep their addresses for bookmarks,
 *  kept tabs and tests. Who may open them is unchanged (KnownPerson). */
export const CONTENT_ADDRESS = /^\/(content|start|review|structure|c|library|release|releases|ai|activity)(\/|$)/;

/** IR-12 BR-6: the top table's last route: a Content address opens Content; any other address is the not-found page. */
function ContentOrNotFound() {
  const loc = useLocation();
  return CONTENT_ADDRESS.test(loc.pathname) ? <SignInGate goal="Content"><KnownPerson><Shell /></KnownPerson></SignInGate>
    : STAFF_ADDRESS.test(loc.pathname) && !PUBLIC_UNDER_STAFF.test(loc.pathname) ? <PlatformFrame crumbs={[{ label: "Page not found" }]}><NotFoundBody back={{ to: "/home", label: "Go to Home" }} /></PlatformFrame>
      : <NotFoundPage />;
}

/** ADOPT-03: an unknown address under a firm staff area is the not-found body inside the staff frame (its menus usable;
 *  signed out, the frame's own sign-in card). The client's own pages under them (a payment link, a web form) are public:
 *  an unknown address there stays the public not-found page. */
export const STAFF_ADDRESS = /^\/(home|tasks|platform|front-office|money|account|settings)(\/|$)/i;   // break m3: the router ignores case
const PUBLIC_UNDER_STAFF = /^\/(money\/pay|front-office\/web-form)(\/|$)/i;

/** ADOPT-04 (review r1 I2): what a tab shows while its page's chunk loads. On a staff address, once the staff frame's code is
 *  here (fetched on the first staff wait), the skeleton sits inside the staff frame, so its header and menus stay (a menu link
 *  opens a new workspace tab, a new Suspense, which a transition cannot hold); anywhere else, or before that, the bare skeleton. */
let staffFrameNow: typeof import("@/modules/platform/frame").PlatformFrame | null = null;
function RouteLoading() {
  const { pathname } = useLocation();
  const staff = STAFF_ADDRESS.test(pathname) && !PUBLIC_UNDER_STAFF.test(pathname);
  React.useEffect(() => { if (staff && !staffFrameNow) void import("@/modules/platform/frame").then((m) => { staffFrameNow = m.PlatformFrame; }); }, [staff]);
  const StaffFrame = staff ? staffFrameNow : null;
  return StaffFrame ? <StaffFrame><PageLoading /></StaffFrame> : <PageLoading />;
}

/** IR-12 BR-7 scaffolding (Lead 52, Q2): a Local-only page that fails on purpose, to prove the error page. Off a local copy
 *  (where /api/demo is not served) it is the not-found page. */
function ThrowRoute() {
  // Break m3, m5: only a demo status that answers OK is a local copy (a failing API is not); nothing is drawn until it answers.
  const q = useQuery({ queryKey: ["ir12-throw-local"], queryFn: async () => (await fetch("/api/demo/status", { headers: { "x-actor": getActor() } })).ok, staleTime: Infinity, retry: 0 });
  if (q.isPending) return null;
  if (q.data === true) throw new Error("IR-12: the Local-only /_throw page fails on purpose");
  return <NotFoundPage />;
}

function Shell() {
  const actorId = useActorId();
  const session = useApi(["session", actorId], "/session");
  const loc = useLocation();
  // QA-54: a case person who opens a Studio address is told the page is not theirs, with the way to their cases.
  const me = session.data?.actor, casePerson = !!me && me.area !== "studio";
  const view = shellView(loc.pathname, casePerson);   // CL-A (QA-1345): elsewhere, Page not found with "Go to your home"
  // To review (P-79) shows what waits for the person acting.
  const queue = useApi<{ counts: { needs: number } }>(["review-queue", actorId, "count"], "/review-queue?filter=needs", { refetchInterval: 15_000 });
  const nav = [
    // P-125 (founder, 27 Oct): the menu in setup order: names first (the one place they enter), then the combinations,
    // then what waits for a second person.
    { to: "/structure", label: "Program structure", icon: ListTree },
    { to: "/content", label: "Content", icon: Layers, match: (p: string) => p.replace(/\/+$/, "") === "/content" || p.startsWith("/c/") },
    { to: "/review", label: "To review", icon: Inbox, badge: queue.data?.counts.needs || undefined },
    { to: "/library/fields", label: "Fields", icon: Database },
    { to: "/library/sections", label: "Sections", icon: Boxes },
    { to: "/library/documents", label: "Document types", icon: FileStack },
    { to: "/library/forms", label: "Forms", icon: FileText },
    { to: "/library/checks", label: "Checks", icon: CheckSquare },
    { to: "/library/rules", label: "Rules", icon: Scale },
    { to: "/ai", label: "AI work", icon: Sparkles },
    { to: "/releases", label: "Releases", icon: BookOpen },
    { to: "/activity", label: "Activity", icon: Activity },
  ];
  // QA-80: the browser tab names the page, from the menu item the address belongs to; BK-384 (P-926): then the app's
  // name with the area's ("<page> · ExpatReady · Content"). A page reached from the draft bar, not the menu, names itself too.
  const here = nav.find((n) => n.match ? n.match(loc.pathname) : loc.pathname.startsWith(n.to)) ?? (loc.pathname === "/release" ? { label: "Review and release" } : loc.pathname === "/start" ? { label: "Starting points" } : undefined); // BK-5: Demo › Starting points
  // NAV-HOME-FIX (R1.80; break M1, M2 on #7525): a person signed in to their firm gets the logo to the staff Home (/home),
  // whichever simulated Studio person is picked; with no firm sign-in (the picker's own session is not one: useFirmFrame)
  // the logo keeps the Studio's own first page, never a sign-in card with no way back.
  const staffToken = useStaffToken(), firmSignedIn = !!staffToken && !pickerMade(staffToken);
  const demoOn = useDemoOn();   // DEMO-MENU
  const recording = useRecording(), demoChrome = useDemoChrome();   // IR-1: recording mode; the pill and the box only on a local copy
  const shownTab = useTabActive();   // PF-31: only the shown workspace tab names the browser tab (breaker m3 on 2fd5352aa)
  // BK-384 review I1: leaving Content gives the tab back the app's name (a page outside it never keeps "· Content").
  React.useEffect(() => {
    if (!shownTab || view === "not-found") return;   // CL-A: Page not found names the tab itself (not-found-page.tsx)
    document.title = here ? tabName(here.label, "Content") : appName("Content");
    return () => { document.title = APP_NAME; };
  }, [here?.label, shownTab, view]);
  return (
    <Frame area="studio" workspace title="Content" home={firmSignedIn ? "/home" : "/content"} staff={!casePerson}
      badge={demoChrome ? <Pill tone="warn" className="ml-1 hidden lg:inline-flex" title="Working prototype on a local demo database: simulated people signed in by role, no passwords, not production">Prototype · demo workspace</Pill> : undefined}
      controls={<>
        <RunChip />
        {/* DEMO-MENU: the Demo menu only where /api/demo is served (a local copy); off it every demo route is a 404. */}
        {demoOn && !recording ? <DemoControls loaded={!!session.data?.sampleLoaded} programsExist={(session.data?.counts?.programs ?? 0) > 0} /> : null}
        {/* BK-4a: the one person picker (all nine people, three groups); QA-54's case person is in it too. */}
        <PersonPicker />
        <ThemeToggle />
      </>}
      band={!casePerson ? <DraftBar /> : null}
      menu={<>
        {/* The menu column's white background and border run the full page height (S1-finish); the menu itself stays in view. */}
        <div className={cn("hidden w-56 shrink-0 border-r border-border bg-surface-raised", !casePerson && "md:block")} data-menu-column>
        <nav aria-label="Studio" className="sticky top-14 flex h-[calc(100vh-3.5rem)] flex-col gap-0.5 p-3">
          <p className="px-2 pb-1 pt-2 text-xs font-medium text-text-muted">Configure</p>
          {nav.slice(0, 3).map((n) => <NavItem key={n.to} {...n} active={n.match ? n.match(loc.pathname) : undefined} />)}
          <p className="px-2 pb-1 pt-4 text-xs font-medium text-text-muted">Shared library</p>
          {nav.slice(3, 9).map((n) => <NavItem key={n.to} {...n} />)}
          <p className="px-2 pb-1 pt-4 text-xs font-medium text-text-muted">History</p>
          {nav.slice(9).map((n) => <NavItem key={n.to} {...n} />)}
          <p className="px-2 pb-1 pt-4 text-xs font-medium text-text-muted">Elsewhere</p><NavItem to="/home" label="Home" icon={DoorOpen} />{/* DEMO-LINK, BK-384: the staff Home's left menu reaches every Release 1 screen */}
          {demoChrome ? <div className="mt-auto rounded-lg border border-border bg-surface p-3 text-xs leading-relaxed text-text-muted" data-demo-footer>
            Simulated people; local PostgreSQL demo database. AI drafting uses the guarded prototype route (synthetic or public official inputs only). Not production.
          </div> : null}
        </nav>
        </div>
      </>}>
      {session.isError ? ((session.error as ApiError).status ?? 500) < 500
        ? <Notice tone="danger" title="The studio did not accept the simulated person">Pick a person under Simulated person, then reload this page. ({(session.error as Error).message})</Notice>
        : <Notice tone="danger" title="The studio server is not answering">Start it with studio/start.sh, then reload this page. ({(session.error as Error).message})</Notice>
        : !session.isPending && !session.data?.actor ? <Notice tone="danger" title="The studio answered without a person">Something between this page and the studio changed its answer. Reload this page; if it stays, restart the studio.</Notice> : null}
      {/* C2.12: a page opened from a form's guided path keeps the way back (?form=&c=). */}
      {!casePerson ? <ReturnStrip /> : null}
      {/* CL-B (QA-393 b): the refusal is the page, so it has the page's heading (components/page-states.tsx). CL-A (QA-1345): only on a
          Content page that exists (lib/shell-route-guard.ts); any other address is Page not found. */}
      {view === "not-found" ? <NotFoundBody /> : casePerson ? <PageNoAccess title="This page is for the configuration people" data-studio-refused way={{ to: "/cases", label: "Open your cases" }} words={<>{me.name} (simulated) works on cases. Programs, forms and rules are set up here by the configuration people; your work is in Cases.</>} /> : <React.Suspense fallback={<PageLoading />}><Routes>
        <Route path="/content" element={<ProgramsPage />} />
        <Route path="/start" element={<StartPage />} />
        <Route path="/review" element={<ToReviewPage />} />
        <Route path="/structure" element={<StructurePage />} />
        <Route path="/review/change/:id" element={<LibraryChangePage />} />
        <Route path="/review/proposals" element={<ProposalsPage />} />
        <Route path="/review/batch/:id" element={<ChangeBatchPage />} />
        <Route path="/review/merge/:id" element={<MergeReviewPage />} />
        <Route path="/review/held/:id" element={<HeldFilePage />} />
        <Route path="/review/edition/:id" element={<EditionImpactPage />} />
        <Route path="/review/form-fields/:id" element={<FormFieldsPage />} />
        <Route path="/c/:id" element={<CombinationPage />} />
        <Route path="/c/:id/:tab" element={<CombinationPage />} />
        <Route path="/c/:id/jobs/:jobId" element={<JobPage />} />
        <Route path="/library/fields" element={<FieldsPage />} />
        <Route path="/library/fields/:key" element={<FieldPage />} />
        <Route path="/library/sections" element={<SectionsPage />} />
        <Route path="/library/documents" element={<DocumentTypesPage />} />
        <Route path="/library/forms" element={<FormsPage />} />
        <Route path="/library/checks" element={<ChecksPage />} />
        <Route path="/library/rules" element={<RulesPage />} />
        <Route path="/release" element={<ReleasePage />} />
        <Route path="/ai" element={<AiWorkPage />} />
        <Route path="/ai/:batchId" element={<AiBatchPage />} />
        <Route path="/releases" element={<ReleasesPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="*" element={<NotFoundBody back={{ to: "/content", label: "Back to Content" }} />} />
      </Routes></React.Suspense>}
    </Frame>
  );
}

/** The shared draft (P-23): one line on every page with everyone's unreleased changes and the one way to release. */
function DraftBar() {
  const d = useApi<any>(["draft", "summary"], "/draft?summary=1", { refetchInterval: 15_000 }); // counts only (break m7)
  if (!d.data) return null;
  const x = d.data, rows = x.rows.length;
  // Short on purpose (early look item 6): what it is, how many, and the one way to release.
  return (
    <div className={cn("flex flex-wrap items-center gap-3 border-b px-4 py-1.5 text-sm md:px-6", x.changes ? "border-warn/30 bg-warn/10 text-text" : "border-border bg-surface text-text-muted")} role="status">
      {x.changes ? <span title={`One shared workspace draft across ${rows} combination${rows === 1 ? "" : "s"}. The release review lists each combination and its change count. Released content stays as approved until a new release.`}><b className="font-semibold">Draft</b> · <span data-draft-bar-words>{draftBarWords(x.changes, rows, x.library?.length ?? 0)}</span></span>
        : <span>No unreleased changes.{x.last ? ` Firms use Release ${x.last.version}.` : ""}</span>}
      <span className="flex-1" />
      {x.changes ? <Link to="/release" className="font-semibold text-text-link underline-offset-2 hover:underline">Review and release ({x.changes})</Link> : null}
    </div>
  );
}

function NavItem({ to, label, icon: Icon, active, badge }: { to: string; label: string; icon: any; active?: boolean; badge?: number }) {
  return (
    <NavLink to={to} end={to === "/content"} className={({ isActive }) => cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-text-muted outline-none hover:bg-text/5 hover:text-text focus-visible:ring-[3px] focus-visible:ring-ring/50",(active ?? isActive) && "bg-primary/10 font-medium text-text-link")}>
      <Icon className="size-4" />{label}
      {badge ? <span className="ml-auto rounded-lg bg-ai/12 px-1.5 text-xs font-semibold tabular-nums text-text-ai" aria-label={`${badge} waiting for you`}>{badge}</span> : null}
    </NavLink>
  );
}

function ThemeToggle() {
  const [t, setT] = React.useState(() => document.documentElement.dataset.theme ?? "light");
  return <Button variant="ghost" size="icon" aria-label={t === "dark" ? "Use the light theme" : "Use the dark theme"} onClick={() => { const n = t === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; try { localStorage.setItem("xr-theme", n); } catch { /* ignore */ } setT(n); }}>{t === "dark" ? <Sun /> : <Moon />}</Button>;
}

/** What POST /demo/load {"sample":"six"} answers (api/src/demo.ts loadSix). */
type SixLoad = { reset?: { removed_rows: number; removed_files: number; preserved_unchanged: boolean; seconds: number }; timings?: Record<string, number>; seconds: number; combinations: { id: string; label: string; files: number }[]; drafts: { replayed: number; proposals_waiting: number; waiting_for_draft_with_ai: string[]; status: string }; missing: { combination: string; code: string; why: string }[]; log: string[] };

/** C10.1: what POST /demo/load {"sample":"configured"} answers: the six load, then one row per DEMO.md mechanism. */
type CheckpointRow = { row: string; title: string; status: "done" | "partial" | "waiting" | "not built yet" | "out"; shows: string; why: string | null };
type ConfiguredLoad = SixLoad & { checkpoint: CheckpointRow[]; released: string[] };
const ROW_TONE: Record<CheckpointRow["status"], string> = { done: "ok", partial: "warn", waiting: "warn", "not built yet": "neutral", out: "neutral" };
const ROW_WORD: Record<CheckpointRow["status"], string> = { done: "Done", partial: "Partly", waiting: "Waiting", "not built yet": "Not built yet", out: "Parked" };

function DemoControls({ loaded, programsExist }: { loaded: boolean; programsExist: boolean }) {
  const [resetOpen, setResetOpen] = React.useState(false);
  const [sixOpen, setSixOpen] = React.useState(false);
  const navTo = useNavigate();
  const [loadOpen, setLoadOpen] = React.useState(false);
  const [loaded6, setLoaded6] = React.useState<SixLoad | null>(null);
  // S7 (P-148): the menu loads the six agreed combinations; the older sample is the suites' fixture only, never offered here.
  const load = useAction(() => api<SixLoad>("/demo/load", { method: "POST", json: { sample: "six" } }), { success: (r) => `Sample starting point loaded in ${r.seconds.toFixed(1)} s`, invalidate: [[]], onDone: (r) => { setLoadOpen(false); setLoaded6(r); navTo("/content"); } , errorsInPlace: true });
  // C10.1: the configured checkpoint (the M2 gate): the six, then each DEMO.md row through the screens' services.
  const [confOpen, setConfOpen] = React.useState(false);
  const [configured, setConfigured] = React.useState<ConfiguredLoad | null>(null);
  const loadConf = useAction(() => api<ConfiguredLoad>("/demo/load", { method: "POST", json: { sample: "configured" } }), { success: (r) => `Configured checkpoint loaded in ${r.seconds.toFixed(1)} s`, invalidate: [[]], onDone: (r) => { setConfOpen(false); setConfigured(r); navTo("/content"); } , errorsInPlace: true });
  // C5.4 on the six (F6): With an LMIA – inside Canada gets the reviewed work-permit release's setup as its draft, so its
  // Review and release tab shows the published numbers that need a source (G1, P-279). Opens that tab when done. Nothing
  // is released (P-322): Release 1 comes from its sources, then submit, sign-off and approve. Sample (QA-214): c1-v3 is
  // an outside-Canada release.
  // C10.2: the finished story (DEMO.md checkpoint 3), a job followed in its own dialog.
  const [storyOpen, setStoryOpen] = React.useState(false);
  const [relOpen, setRelOpen] = React.useState(false);
  const relSources = useAction(() => api<{ combinationId: string; label: string; held: number }>("/demo/release-with-sources", { method: "POST", json: {} }), { success: (r) => `"${r.label}" has the reviewed setup as its draft: answer its ${r.held} number${r.held === 1 ? "" : "s"} without a source to release it (Sample, from the outside-Canada release c1-v3)`, invalidate: [[]], onDone: (r) => { setRelOpen(false); navTo(`/c/${r.combinationId}/review`); } , errorsInPlace: true });
  // Demo-only controls in one menu (P-35): scaffolding, never part of the product.
  // QA-286: a load the API refuses (a person without the author duty: 403) says why inside its dialog, not only in a
  // toast behind it (errorsInPlace); closing the dialog clears it.
  const item = "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 outline-none data-[highlighted]:bg-text/5 data-[disabled]:cursor-default data-[disabled]:opacity-50";
  return (
    <div className="flex items-center gap-1.5">
      <MenuRoot>
        <DropdownMenu.Trigger asChild><Button size="sm" variant="secondary" busy={load.isPending || loadConf.isPending}>Demo <ChevronDown /></Button></DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-[260px] rounded-lg border border-border bg-surface-raised p-1 text-sm shadow-lg">
            {/* BK-5 (P-484): the start page, first; its name avoids Reset, Load and "configured checkpoint" (tests match those). */}
            <DropdownMenu.Item className={item} onSelect={() => navTo("/start")} data-demo-starting-points><DoorOpen className="size-4" />Starting points…</DropdownMenu.Item>
            {/* IR-1: recording mode hides the demo chrome in this browser; ?recording=off in the address brings it back. */}
            <DropdownMenu.Item className={item} onSelect={() => setRecording(true)} data-demo-recording><Video className="size-4" />Recording mode (add ?recording=off to the address to leave it)</DropdownMenu.Item>
            <DropdownMenu.Item className={item} disabled={loaded || programsExist} onSelect={() => setLoadOpen(true)}><Upload className="size-4" />{loaded ? "Sample loaded (reset to load again)" : programsExist ? "Load sample (the Structure has names: reset first)" : "Load sample…"}</DropdownMenu.Item>
            <DropdownMenu.Item className={item} disabled={loaded || programsExist} onSelect={() => setConfOpen(true)}><Upload className="size-4" />{loaded || programsExist ? "Load the configured checkpoint (reset first)" : "Load the configured checkpoint…"}</DropdownMenu.Item>
            <TooltipProvider delayDuration={300}><Tooltip><TooltipTrigger asChild><DropdownMenu.Item className={item} onSelect={() => setStoryOpen(true)} data-demo-finished-story><Upload className="size-4" />Load the finished story…</DropdownMenu.Item></TooltipTrigger><TooltipContent side="left">{FINISHED_STORY_TIP}</TooltipContent></Tooltip></TooltipProvider>
            <DropdownMenu.Item className={item} onSelect={() => setResetOpen(true)}><RotateCcw className="size-4" />Reset demo…</DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => setSixOpen(true)}><RotateCcw className="size-4" />Reset to the six…</DropdownMenu.Item>
            <DropdownMenu.Item className={item} disabled={!loaded} onSelect={() => setRelOpen(true)} data-demo-release-sources><FileText className="size-4" />{loaded ? "Start With an LMIA from its reviewed release…" : "Start With an LMIA from its reviewed release (load the six first)"}</DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => navTo("/cases")}><FileText className="size-4" />Open the case area (runtime preview)</DropdownMenu.Item>
            <LastResetLine />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </MenuRoot>
      <ResetDialog open={resetOpen} onOpenChange={setResetOpen} />
      <FinishedStoryDialog open={storyOpen} onOpenChange={setStoryOpen} />
      <ResetToSixDialog open={sixOpen} onOpenChange={setSixOpen} onDone={(r) => { setLoaded6(r); navTo("/content"); }} />
      <Dialog open={loadOpen} onOpenChange={(o) => { if (!load.isPending) { setLoadOpen(o); if (!o) load.reset(); } }} title="Load the sample starting point?" description="Everything after this goes through the real screens and rules. US$0: no live AI call."
        footer={<><Button variant="ghost" disabled={load.isPending} onClick={() => { setLoadOpen(false); load.reset(); }}>Cancel</Button><Button busy={load.isPending} onClick={() => load.mutate(undefined)}><Upload /> Load sample</Button></>}>
        {load.error ? <div className="mb-3" data-load-refused><Notice tone="danger" title="Not loaded">{load.error.message}</Notice></div> : null}
        <ul className="list-disc space-y-1 pl-5 text-sm" data-load-brings>
          <li>Structure: 5 Retail combinations + 1 Corporate <Pill tone="warn">Sample</Pill> (P-112)</li>
          <li>Their official PDFs, guides and checklists in the Form library (from saved copies)</li>
          <li>Form finder replayed for each combination: forms picked, waiting for your Confirm <Pill tone="warn">Sample</Pill></li>
          <li>Saved AI answers for the forms' fields replayed into the review queue, waiting for people to accept; a form without one waits for Draft with AI</li>
        </ul>
        <p className="mt-3 text-sm text-text-muted">A file that is still missing shows as "Not found · Upload PDF" on that combination, never hidden. Nothing is released: a second person approves every library item.</p>
      </Dialog>
      <Dialog open={relOpen} onOpenChange={(o) => { if (!relSources.isPending) { setRelOpen(o); if (!o) relSources.reset(); } }} title="Start With an LMIA from its reviewed release?" description="Loads the outside-Canada release c1-v3 as a Sample draft; answer its sources to release it. US$0: no live AI call."
        footer={<><Button variant="ghost" disabled={relSources.isPending} onClick={() => { setRelOpen(false); relSources.reset(); }}>Cancel</Button><Button busy={relSources.isPending} onClick={() => relSources.mutate(undefined)}><Upload /> Load as a draft</Button></>}>
        {relSources.error ? <div className="mb-3" data-load-refused><Notice tone="danger" title="Not loaded">{relSources.error.message}</Notice></div> : null}
        <ul className="list-disc space-y-1 pl-5 text-sm" data-release-sources-brings>
          <li>"With an LMIA – inside Canada" gets the forms, documents, rules and checks of c1-v3, a reviewed release for a work permit applied for from <strong>outside</strong> Canada, as its draft, not as a release. It stays <Pill tone="warn">Sample</Pill>: this is not the inside-Canada combination's own source-backed setup</li>
          <li>Its Review and release tab lists every published number (fees, ages, dates) and whether it has a source; each one without a source has Add source</li>
          <li>Submit waits until every number has its official source or "None published – set by ExpatReady"; then the SME signs and a different person approves Release 1, a Demo release (its field maps have no answer-key test the immigration expert signed)</li>
        </ul>
        <p className="mt-3 text-sm text-text-muted">Once only after Reset to the six. One shortcut: its shared library items (fields, sections, document types, field maps) come in as the reviewed release's, already in the library, so no paid AI drafting runs again. The combination itself is approved and released only through those steps.</p>
      </Dialog>
      <Dialog open={confOpen} onOpenChange={(o) => { if (!loadConf.isPending) { setConfOpen(o); if (!o) loadConf.reset(); } }} title="Load the configured checkpoint?" description="The sample starting point, then each demo row done through the same screens' rules by the people who hold each duty. US$0: no live AI call."
        footer={<><Button variant="ghost" disabled={loadConf.isPending} onClick={() => { setConfOpen(false); loadConf.reset(); }}>Cancel</Button><Button busy={loadConf.isPending} onClick={() => loadConf.mutate(undefined)}><Upload /> Load the configured checkpoint</Button></>}>
        {loadConf.error ? <div className="mb-3" data-load-refused><Notice tone="danger" title="Not loaded">{loadConf.error.message}</Notice></div> : null}
        <ul className="list-disc space-y-1 pl-5 text-sm" data-conf-brings>
          <li>Everything Load sample brings (the six combinations <Pill tone="warn">Sample</Pill>)</li>
          <li>The saved AI answers reviewed by the Configuration author and applied; a second person approves the new library items</li>
          <li>Each combination submitted, signed by the Content reviewer and released by the Approver, when its rules allow it</li>
        </ul>
        <p className="mt-3 text-sm text-text-muted">A step a rule refuses is left undone and says why; nothing is approved or released past the rules. This takes a few minutes.</p>
      </Dialog>
      <Dialog open={!!configured} onOpenChange={() => setConfigured(null)} wide title="Configured checkpoint loaded" description="Each demo row, as far as today's saved AI answers and merged features allow. No live AI call was made (US$0)." footer={<Button onClick={() => setConfigured(null)}>Continue</Button>}>
        {configured ? (
          <div className="space-y-3 text-sm" data-conf-result>
            <table className="w-full table-fixed border-collapse text-left">
              <thead><tr className="border-b border-border text-text-muted"><th className="w-10 py-1 pr-2 font-medium">Row</th><th className="py-1 pr-2 font-medium">What it shows</th><th className="w-28 py-1 font-medium">Status</th></tr></thead>
              <tbody>{configured.checkpoint.map((r) => (
                <tr key={r.row} className="border-b border-border align-top" data-conf-row={r.row} data-status={r.status}>
                  <td className="py-1.5 pr-2 tabular-nums text-text-muted">{r.row}</td>
                  <td className="break-words py-1.5 pr-3"><div className="font-medium">{r.title}</div><div className="text-text-muted">{r.shows}</div>{r.why ? <div className="mt-0.5 text-text-muted" data-conf-why>{r.why}</div> : null}</td>
                  <td className="py-1.5"><Pill tone={ROW_TONE[r.status]}>{ROW_WORD[r.status]}</Pill></td>
                </tr>))}</tbody>
            </table>
            <FoldOut summaryClassName="text-text-muted" summary="What the loader did, step by step">
              <ul className="mt-2 space-y-1">{configured.log.map((l, i) => <li key={i} className={l.startsWith("  ") ? "pl-4 text-text-muted" : "font-medium"}>{l.trim()}</li>)}</ul>
            </FoldOut>
          </div>
        ) : null}
      </Dialog>
      <Dialog open={!!loaded6} onOpenChange={() => setLoaded6(null)} wide title={loaded6?.reset ? "Reset to the six: done" : "Sample starting point loaded"} description="The same services as the screens. Nothing was approved, released or filled; no live AI call was made (US$0)." footer={<Button onClick={() => setLoaded6(null)}>Continue</Button>}>
        {loaded6 ? (
          <div className="space-y-3 text-sm" data-load-result>
            {loaded6.reset ? <Notice tone={loaded6.reset.preserved_unchanged ? "ok" : "danger"} title={`Emptied: ${loaded6.reset.removed_rows} rows and ${loaded6.reset.removed_files} working files removed`}><span data-six-kept>{loaded6.reset.preserved_unchanged ? "Saved AI results, official PDF copies and the spend record are byte-identical before and after." : "Saved AI results or other kept evidence CHANGED: investigate before continuing."} Then the six were loaded in {loaded6.seconds.toFixed(1)} s.</span></Notice> : null}
            <div className="grid grid-cols-2 gap-x-6 gap-y-1">
              {[["Combinations", loaded6.combinations.length], ["Official files on them", loaded6.combinations.reduce((a, c) => a + c.files, 0)], ["AI proposals waiting for review", loaded6.drafts.proposals_waiting], ["Forms waiting for Draft with AI", loaded6.drafts.waiting_for_draft_with_ai.length]].map(([k, v]) => <div key={k} className="flex justify-between border-b border-border py-1"><span className="text-text-muted">{k}</span><span className="font-medium" data-count={k}>{v}</span></div>)}
            </div>
            {loaded6.missing.length ? <Notice tone="warn" title={`Not found · Upload PDF: ${loaded6.missing.length}`}><ul className="space-y-1" data-load-missing>{loaded6.missing.map((m) => <li key={`${m.combination}${m.code}`}><b>{m.code}</b> on {m.combination}: {m.why}</li>)}</ul></Notice> : null}
            <FoldOut summaryClassName="text-text-muted" summary="What the loader did, step by step">
              <ul className="mt-2 space-y-1">{loaded6.log.map((l, i) => <li key={i} className={l.startsWith("  ") ? "pl-4 text-text-muted" : "font-medium"}>{l.trim()}</li>)}</ul>
            </FoldOut>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

function ResetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const status = useApi(["demo-status", open], open ? "/demo/status" : null);
  const [confirm, setConfirm] = React.useState("");
  const [result, setResult] = React.useState<any>(null);
  const nav = useNavigate();
  const reset = useAction(() => api("/demo/reset", { method: "POST", json: { confirm } }), { success: "Demo reset", invalidate: [[]], onDone: (r) => { setResult(r); setConfirm(""); nav("/content"); } });
  const s = status.data?.scope;
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setResult(null); }} wide title={result ? "Demo reset" : "Reset to blank?"} description="Empties all configuration: structure, combinations, the Form library, fields, sections, document types, conditions, checks, releases and cases. Kept: the official PDF copies (for Load sample), saved AI answers (for replay at US$0), the spend record."
      footer={result ? <Button onClick={() => onOpenChange(false)}>Close</Button> : <><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="destructive" disabled={confirm !== "RESET"} busy={reset.isPending} onClick={() => reset.mutate(undefined)}><RotateCcw /> Reset everything</Button></>}>
      {result ? (
        <div className="space-y-3">
          <Notice tone={result.preserved_unchanged ? "ok" : "danger"} title={`${result.removed_rows} rows and ${result.removed_files} working files removed in ${result.seconds.toFixed(1)} s`}>{result.remaining_rows === 0 ? `The new workspace keeps only its ${result.remaining_built_in} built-in person roles.` : `${result.remaining_rows} rows remain in the new workspace, besides its ${result.remaining_built_in} built-in person roles.`} Preserved evidence {result.preserved_unchanged ? "is byte-identical before and after (fingerprints below)" : "CHANGED: investigate before continuing"}.</Notice>
          <Preserved list={result.preserved} />
        </div>
      ) : status.isLoading ? <Spinner label="Counting" /> : s ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">{Object.entries<number>(s.rows).filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="flex justify-between border-b border-border py-1"><span className="text-text-muted">{k}</span><span className="font-medium">{v}</span></div>)}</div>
          {s.total_rows === 0 ? <Notice title="The workspace is already empty">Nothing to remove. Its {s.built_in_rows} built-in person roles stay.</Notice> : null}
          <p className="text-sm">Working files: <b>{s.files}</b> ({Math.round(s.bytes / 1024)} KB) in <span className="mono">{s.folder}</span>. Generated scripts: {s.generated_scripts}.</p>
          <div><p className="mb-1 text-xs font-medium">Kept, and checked unchanged after the reset</p><Preserved list={status.data.preserved} /></div>
          <label className="block text-sm">Type <b>RESET</b> to confirm<Input className="mt-1 w-48" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type RESET to confirm" /></label>
        </div>
      ) : null}
    </Dialog>
  );
}

/** PL-2 (G3): the Demo menu's "Last reset" line: when the demo was last reset (any reset) and, when the golden reset
 *  (studio/tools/demo-golden.sh) ran after it, whether its story check passed. Read when the menu opens. */
type GoldenLast = { lastReset: string | null; golden: { at: string; ok: boolean } | null };
const whenText = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
function LastResetLine() {
  const last = useApi<GoldenLast>(["demo-golden-last"], "/demo/golden");
  const d = last.data;
  if (!d) return null;
  const golden = d.golden && (!d.lastReset || d.golden.at >= d.lastReset) ? d.golden : null;
  return (
    <p className="mt-1 border-t border-border px-2 pb-1 pt-2 text-xs text-text-muted" data-demo-last-reset>
      {d.lastReset ? `Last reset: ${whenText(d.lastReset)}` : "Last reset: not yet on this copy"}
      {golden ? (golden.ok ? " · golden story checked" : " · golden check failed") : ""}
    </p>
  );
}

/** D1 (P-226): Demo › Reset to the six. One confirmation, one request: Reset's emptying, then Load sample's six. */
function ResetToSixDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: (r: SixLoad) => void }) {
  const [confirm, setConfirm] = React.useState("");
  const [failed, setFailed] = React.useState<string | null>(null);
  const qc = useQueryClient();
  const once = React.useRef(false); // a double click sends one request
  const toast = useToast();
  // Its own mutation, not useAction: a failure is told once, inside the dialog (below), not also in a toast over its buttons.
  const run = useMutation<SixLoad, Error>({ mutationFn: () => api<SixLoad>("/demo/reset-to-six", { method: "POST", json: { confirm } }),
    onSuccess: (r) => { void qc.invalidateQueries(); toast.push({ tone: "ok", text: `Reset to the six in ${((r.reset?.seconds ?? 0) + r.seconds).toFixed(1)} s` }); setConfirm(""); onOpenChange(false); onDone(r); } });
  // D1 review 2: a failure midway has still emptied the configuration, so every screen reads again, and the server's
  // words stay in the dialog (open, RESET still typed) ready for a retry, not only in a passing toast.
  const go = () => { if (once.current || confirm !== "RESET") return; once.current = true; setFailed(null); run.mutate(undefined, { onError: (e) => { setFailed(e.message); void qc.invalidateQueries(); }, onSettled: () => { once.current = false; } }); };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!run.isPending) { onOpenChange(o); if (!o) { setConfirm(""); setFailed(null); } } }} wide title="Reset to the six?" description="One step: empties all configuration, then loads the six agreed combinations with their structure and official PDFs. US$0: no live AI call."
      footer={<><Button variant="ghost" disabled={run.isPending} onClick={() => onOpenChange(false)}>Cancel</Button><Button variant="destructive" disabled={confirm !== "RESET"} busy={run.isPending} onClick={go}><RotateCcw /> {failed ? "Try again" : "Reset to the six"}</Button></>}>
      {failed ? <Notice tone="danger" title="Reset to the six stopped"><span data-six-failed>{failed}</span></Notice> : null}
      <div className={cn("grid gap-4 text-sm sm:grid-cols-3", failed && "mt-3")} data-six-dialog>
        <div><p className="mb-1 font-medium">Goes</p><ul className="list-disc space-y-1 pl-5" data-six-goes><li>All configuration: structure, combinations, the shared library (fields, sections, document types), the Form library, checks, rules, questionnaires and releases</li><li>Cases and the activity record</li></ul></div>
        <div><p className="mb-1 font-medium">Comes back</p><ul className="list-disc space-y-1 pl-5" data-six-comes><li>The six combinations: 5 Retail + 1 Corporate <Pill tone="warn">Sample</Pill></li><li>Their official PDFs in the Form library (from saved copies)</li><li>Form finder and saved AI answers replayed, waiting for people to review</li><li>A form without a saved AI answer waits for Draft with AI; a file without a saved copy shows as "Not found · Upload PDF"</li></ul></div>
        <div><p className="mb-1 font-medium">Kept</p><ul className="list-disc space-y-1 pl-5" data-six-kept-list><li>Saved AI results (recorded answers), so they replay at US$0</li><li>The official PDF copies and the spend record, checked unchanged</li></ul></div>
      </div>
      <p className="mt-3 text-sm text-text-muted">Nothing is released: a second person approves every library item. To show building from nothing, use Reset demo instead. This takes about half a minute.</p>
      <label className="mt-3 flex flex-col gap-1.5 text-sm"><span>Type <b>RESET</b> to confirm</span><Input className="w-48" value={confirm} onChange={(e) => setConfirm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} aria-label="Type RESET to confirm" /></label>
    </Dialog>
  );
}

function Preserved({ list }: { list: any[] }) {
  return <Table dense head={["Kept", "Files", "Fingerprint (SHA-256)"]}>{list.map((p) => <tr key={p.label}><td>{p.label}</td><td>{p.files}</td><td className="mono">{p.sha256.slice(0, 16)}…</td></tr>)}</Table>;
}

export { getActor };
