// Case area (runtime lane, R1c): the firm's case officer and the client, outside the configuration studio. Routes under
// /cases: the officer's case list, one case (people + agent view), and the client's questionnaire (SQR, phone first).
// The people are simulated (demo chrome: the "Acting as" switch is not for porting); the server decides what each may do.
import * as React from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Plus, TriangleAlert, UserPlus } from "lucide-react";
import { api, ApiError, getActor, isSessionPerson, personChosen, setActor, useAction, useActorId, useApi, useLocalCopy, useToast } from "@/lib/api";
import { OPEN_FROM_CLIENT, openCaseDoorOf } from "./open-case-door";   // R1.72
import { Button, Dialog, Field, Input, Notice, Panel, Pill, Select, Table } from "@/components/ui/controls";
import { sureOr } from "@/components/ui/confirm-dialog";   // UI-8: closing with typed values asks first
import { Skeleton } from "@/components/ui/skeleton";
import { casesLeaving, enterCasesAsStaff, Frame, leaveCasesAsStudio, PersonPicker, useWhere } from "@/components/frame"; // BK-3, BK-4a
import { PlatformBanner } from "@/modules/platform/platform-banner";   // PF-114 part 2 (question 0): firm staff only, never the client view
import { PlatformFrame } from "@/modules/platform/frame";   // QA-1302: the firm's one frame, the case area's too once signed in
import { CASE_OFFICER, isCasePerson, isClientPerson, isFirmStaff, PEOPLE as ALL_PEOPLE, personOf, STUDIO_AUTHOR } from "@/lib/simulated-people"; // BK-4a
import { byPerson, caseWords, noRetryOnRefusal, Questionnaire, tabHash, toConfirmByTab, useCaseView, useCaseWhere, type CanAdd, type CaseInfo, type CasePerson } from "./questionnaire";
import { FormsPanel } from "./forms";
import { addPersonBiometricsLine } from "./cluster-s"; // CL-S QA-248
import { ItemChannels } from "./item-channels"; // C11.6
import { FindingsPanel } from "./findings";
import { ReviewPage } from "./review";
import { AnswerSheetPage } from "./answer-sheet"; // C7.3 (QA-317)
import { SubmissionPanel } from "./submission"; // C8.2
import { CaseDecisionPanel, CaseEndLine, CaseStatusPill } from "./case-decision"; // CS-C1s
import { TasksPanel } from "@/modules/platform/tasks/tasks-panel";
import { CasePortalSwitch } from "@/modules/platform/client-access/portal-switch";   // CP1-PORTAL-SWITCH-UI (QA-1265)
import { CaseNotesPanel } from "./case-notes"; // CS-NT1 part 4
import { DocumentsPanel } from "./checklist"; // C6.4 (a)
import { CaseTeamChip, OpeningTeam, useFirm } from "./team";
import { ROLE_WORDS } from "@/modules/front-office/sales/contract"; // FO-98c: contact roles in the front office's words
import { EmployerLinkFor, EmployerLinkLine } from "./employer";
import { KindFilter, kindOf, kindWord, useListKind, type ListKind } from "./kind-filter";   // CORP-FILTERS (P-1040)
import { EarlierFactsCard } from "./earlier-facts";
import { clientOf, PeopleAndFilings } from "./filing-changes"; // C6.13, A24-3
import { ReleaseNotice } from "./release-update"; // C9.5
import { EarlierStages, earlierOf, StageStrip } from "./stages"; // C6.17
import { AtRiskMark, dayText, GovernmentSteps, markShown, useCaseAtRisk } from "./milestones"; // CS-DL3 part 2; PF-121 part 2 (the At risk mark)
import { useQuery } from "@tanstack/react-query";
import { StillNeededList } from "./still-needed"; // CP1-STILLNEEDED part 2
import { FoldOut } from "@/components/fold-out";
import { STILL_NEEDED_WORDS as NEEDED, type StillNeeded, type StillNeededItem } from "../../../contracts/still-needed";
import { SessionRestored, useFirmFrame } from "./session-restored";   // QA-1075; QA-1302
import { staffApi, StaffApiError, useMe, useStaffToken } from "@/modules/platform/session";
import { OfficerPeoplePanel } from "./privacy"; // C6.16
import { RepresentativeReviewLatest, RepresentativeReviewPage } from "./representative-review"; // C8.3
import { HandOff, handedFrom } from "./hand-off"; // BK-4c
import { clientCardState } from "./client-card"; // QA-427
import { CaseDetails, CaseOverview, NotesLine, PeopleCards } from "./case-overview"; // IR-6, PL-22-K5
import { useJumpOnLoad } from "./case-index"; // IR-6 (the jump on load; UI-9 replaced its index with the tabs)
import { CaseTabRow, NextTab, useCaseTabCounts } from "./case-tabs"; // UI-9
import { CaseTab } from "./case-tab-sections"; // UI-9
import { useOldAnchors, useTabScroll } from "./case-old-anchors"; // UI-9
import { tabFromSegment, type CaseTabKey } from "./case-tabs-rules"; // UI-9
import { LazySection, useOpenSections } from "./case-lazy"; // PL-1
import { caseTitle, nearestDue, nextStepOf, urgentStep } from "./case-overview-rules"; // IR-6
import { useStages } from "./stages"; // IR-6: the program name and the dates of the Overview
import { useCaseDecisions } from "./case-decision"; // IR-6: a closed case's next step
import { CaseLinksLine, useNewCaseFromThisCase } from "./case-links"; // RQ-07 part 2
import { CaseHeaderActions, useFillFirstScreen } from "./case-header"; // UI-6
import type { MilestoneDeadline } from "../../../contracts/milestones";
import { CaseAreaNav } from "./clients"; // CS-K1s
import { unSimulated, useRecording } from "@/lib/demo-chrome";   // IR-1: recording mode
import type { CaseListRow, OpenableRelease } from "../../../contracts/runtime";
import { NotFoundBody } from "@/components/not-found-page";   // IR-12 BR-6
import { KnownCase, NoSuchCase } from "./case-address";   // STRAY-CASE-NOTFOUND (QA-1343)

/** Simulated case people (the firm and the clients of lib/simulated-people.ts, BK-4a); the picker is demo chrome. */
const PEOPLE = ALL_PEOPLE.filter((p) => isCasePerson(p.id));
/** QA-1302 (breaker B1): firm staff are the simulated firm people and the signed-in staff member (an invited one too). */
const isOfficer = (id: string) => isFirmStaff(id) || isSessionPerson(id);
const isClient = isClientPerson;
/** BK-3 PR 2: a link from the Studio into the case area acts as firm staff (the case officer unless already staff), as
 *  the case area's own "Content →" acts as the Studio person. BK-4a: the frame's own "Cases (as Case officer) →". */
export const actAsCaseStaff = enterCasesAsStaff;
/** "Sponsor" → "sponsor"; an abbreviation in capitals ("IMM", "PR") keeps its case. */
const lower = (w: string) => w.replace(/\b([A-Z])([a-z])/g, (_, a: string, b: string) => a.toLowerCase() + b);
const ROLE: Record<string, string> = { case: "Application", principal: "Principal applicant", spouse_or_partner: "Spouse or partner", child: "Child" };
/** B115: a role the words above do not name (the sponsor) is shown in the release's own words. */
const roleOf = (p: CasePerson) => ROLE[p.role] ?? p.role_label ?? p.role.replace(/_/g, " ");

/** ELIG-OFF-CASE: /cases/:id/eligibility (the old case check page) → /cases/:id, keeping any query and section address. */
function ToCase() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={{ pathname: pathname.replace(/\/eligibility\/?$/, ""), search, hash }} replace />;
}

/** QA-1302: the case area's routes, the same in both frames. */
function CaseRoutes() {
  return (
    <Routes>
      <Route index element={<CaseList />} />
      <Route path="clients" element={<Navigate to="/cases" replace />} />
      <Route path="clients/:clientKey" element={<ClientCasesPage />} />
      {/* UI-9 (§11.3): one route for the case page and its tabs (/cases/:id, /cases/:id/documents …), so moving between tabs
          keeps the page and each visited tab mounted (its scroll and what was opened). Named pages below outrank it. */}
      <Route path=":id/:tab?" element={<KnownCase><CasePage /></KnownCase>} />
      <Route path=":id/questionnaire" element={<KnownCase><ClientPage /></KnownCase>} />
      {/* ELIG-OFF-CASE (P-1095 (3), CR-283; AG07-D49 "No eligibility or score on a case"): the case check is switched off on
          the case; its old address moves to the case's own address, /cases/:id, whose KnownCase answers as for any case address
          (an unknown id: Page not found there; a malformed id: KnownCase here, before the move). */}
      <Route path=":id/eligibility" element={<KnownCase><ToCase /></KnownCase>} />
      <Route path=":id/review" element={<KnownCase><ReviewPage /></KnownCase>} />
      <Route path=":id/representative-review" element={<KnownCase><RepresentativeReviewLatest /></KnownCase>} />
      <Route path=":id/representative-review/:round" element={<KnownCase><RepresentativeReviewPage /></KnownCase>} />
      <Route path=":id/sheet/:itemId" element={<KnownCase><AnswerSheetPage /></KnownCase>} />
      <Route path="*" element={<NotFoundBody back={{ to: "/cases", label: "Back to cases" }} />} />   {/* IR-12 BR-6: the one not-found body */}
    </Routes>
  );
}

export function RuntimeApp() {
  const actor = useActorId();
  const firm = useFirmFrame();
  // QA-1302 (one frame, the person from the session): a browser signed in to its firm works cases in the firm's own frame
  // (the firm's name, the signed-in person, Sign out, the Work and Settings menu: PlatformFrame) and AS the signed-in
  // person (PlatformFrame's actAsSession), never as a simulated default or a simulated person picked before signing in.
  if (firm) return <PlatformFrame keepsPage><SessionRestored>{/* QA-1075 */}<CaseRoutes /></SessionRestored></PlatformFrame>;
  return <SimulatedCaseArea actor={actor} />;
}

/** The local copy's case area with no one signed in: the simulated people and their picker (demo chrome, BK-4a). */
function SimulatedCaseArea({ actor }: { actor: string }) {
  // A browser with no person chosen that opens the case area acts as the case officer, as before (qa QA-35: the switch
  // re-renders this page itself; the person hook subscribes only after this effect). It is that browser's first person.
  // BK-4a BR-8 (P-456 (3), P-484): a person chosen on purpose who does not work on cases is never switched silently: the
  // page says so and offers one named button (it counts as a hand-off). BK-3 PR 2: not while a link is leaving for the
  // Studio as the Studio person (casesLeaving); arriving clears that.
  const [, switched] = React.useState(0);
  // Arriving clears the leaving mark and draws again, so Back into the case area shows BR-8's notice, never a blank page.
  React.useLayoutEffect(() => { if (casesLeaving()) { casesLeaving(true); switched((n) => n + 1); } }, []);
  React.useLayoutEffect(() => { if (!casesLeaving() && !personChosen() && !isCasePerson(getActor())) { setActor(CASE_OFFICER); switched((n) => n + 1); } }, [actor]);
  if (!isCasePerson(getActor())) return casesLeaving() || !personChosen() ? null : <NotACasePerson />;
  const client = isClient(actor);
  return (
    <Frame area={client ? "client" : "cases"} workspace={!client} title={client ? "Your application" : "Cases"} home={client ? undefined : "/cases"} staff={!client}
      controls={<>{client ? null : <CaseAreaNav />}<PersonPicker /></>}>
      <SessionRestored>{/* QA-1075 */}
      {client ? null : <PlatformBanner />}
      <CaseRoutes />
      </SessionRestored>
    </Frame>
  );
}

/** BK-4a BR-8: a Studio person chosen on purpose who opens a case address (the Demo menu, a typed address, Back after
 *  leaving for the Studio). Cases are the firm's: one named button continues as the case officer, so the change of person
 *  is seen, never silent. */
function NotACasePerson() {
  const me = personOf(getActor());
  const officer = personOf(CASE_OFFICER)!;
  return (
    <Frame area="cases" workspace title="Cases" home="/cases" staff controls={<PersonPicker />}>
      <div className="mx-auto max-w-5xl space-y-4" data-not-case-person>
        <h1 className="text-2xl font-semibold">Cases</h1>
        <Notice title="Cases are worked by the firm" action={<Button size="sm" variant="secondary" onClick={() => setActor(CASE_OFFICER)} data-continue-as-officer>Continue as {officer.name} <ArrowRight /></Button>}>
          {me ? `${me.name} (simulated) works in Content. ` : ""}A firm person opens and works cases.
        </Notice>
      </div>
    </Frame>
  );
}

// ------------------------------------------------------------------ officer: cases

type CaseRow = Omit<CaseListRow, "created_at"> & { created_at: string };

/** A24-2 (P-492, design §6): a case in a list: its case number, bold, with the firm's own reference under it when it gave
 *  one; the whole cell opens the case. The space between them keeps the link's name readable ("C-2026-00042 ABC-1"). */
function CaseCell({ c }: { c: Pick<CaseRow, "id" | "case_number" | "reference"> }) {
  // SALES-ROLE (P-1049): a signed-in person who sees the list but may not open a case (no agent/case:show: Sales / Intake)
  // gets the number as plain text, never a link the server would refuse (SA-6-56 rule 7: hidden, not greyed).
  const token = useStaffToken(), me = useMe();
  const opens = !token || !me.data || me.data.keys.includes("agent/case:show");
  const inner = <><span className="font-semibold tabular-nums whitespace-nowrap">{c.case_number}</span>{c.reference ? <>{" "}<span className="text-sm text-text-muted [overflow-wrap:anywhere]" data-case-own-reference>{c.reference}</span></> : null}</>;
  return opens
    ? <Link className="inline-flex min-h-6 flex-col justify-center text-text-link hover:underline" to={`/cases/${c.id}`} data-case-number={c.case_number}>{inner}</Link>
    : <span className="inline-flex min-h-6 flex-col justify-center" data-case-number={c.case_number} data-case-list-only>{inner}</span>;
}
/** A24-2: the applications (filings) of the case's current stage; none before the case is prepared. */
const applicationsOf = (n: number) => n > 0 ? <span className="tabular-nums" data-case-filings={n}>{n}</span> : <span className="text-text-muted" data-case-filings={0}>None yet</span>;
const SEARCH_HELP = "Case number, your own reference, a person's name or an IRCC application number";
/** SALES-ROLE (breaker m3): a list-only person's search reads the case number and own reference only (runtime.ts searchWhere). */
const LIST_SEARCH_HELP = "Case number or your own reference";

function CaseList() {
  const actor = useActorId();
  // BK-3 PR 2: "Open a case on Release N" on a released combination lands here as /cases?open=<combinationId>: the
  // dialog opens with that combination chosen; closing it drops the address's choice, so a reload does not reopen it.
  const [sp, setSp] = useSearchParams();
  const asked = sp.get("open");
  const [open, setOpen] = React.useState(!!asked);
  const close = () => { setOpen(false); if (sp.has("open")) setSp((p) => { const n = new URLSearchParams(p); n.delete("open"); return n; }, { replace: true }); };
  // A24-2 (P-492, design §6): search, kept in the address (?q=) so Back and a reload keep it; sent a moment after typing stops.
  const q = (sp.get("q") ?? "").trim();
  const [typed, setTyped] = React.useState(q);
  // The address changed from outside (the frame's "Cases", Back): the box follows it, so it never shows other words.
  // Review M1: only then; the search this box itself wrote never resets it, or a key typed meanwhile would be lost.
  const wrote = React.useRef(q);
  React.useEffect(() => { if (q !== wrote.current) { wrote.current = q; setTyped(q); } }, [q]);
  React.useEffect(() => {
    const t = setTimeout(() => { const w = typed.trim(); wrote.current = w; setSp((p) => { const n = new URLSearchParams(p); if (w) n.set("q", w); else n.delete("q"); return n; }, { replace: true }); }, 300);
    return () => clearTimeout(t);
  }, [typed, setSp]);
  // CORP-FILTERS (P-1040): All, Individuals or Corporate (an employer's file or a case linked to one), kept in the
  // address (?kind=); the server filters, so the search, the pages and the count line all follow it.
  const kindAsked = kindOf(sp), showId = React.useId();
  const query = `${q ? `q=${encodeURIComponent(q)}&` : ""}${kindAsked ? `kind=${kindAsked}&` : ""}`;
  const cases = useApi<{ cases: CaseRow[]; next: string | null; corporate_offered?: boolean }>(["runtime", "cases", actor, q, kindAsked], `/runtime/cases${query ? `?${query.slice(0, -1)}` : ""}`, { retry: noRetryOnRefusal });
  const { kind, set: setKind, shown: kindShown } = useListKind(sp, setSp, cases.data?.corporate_offered);
  // Later pages through the API's cursor, appended below the first (PR 10 review): page 1 stays live, later ones are kept.
  // BK-3 PR 3 (break M1, same on this list): later pages belong to the person they were loaded for (another firm after a
  // switch of "Acting as"); they are dropped, never shown beside the new person's page 1. A24-2: and to the search.
  const owner = `${actor}|${kindAsked ?? ""}|${q}`;
  const [kept, setMore] = React.useState<{ owner: string; rows: CaseRow[]; next: string | null } | null>(null);
  const more = kept?.owner === owner ? kept : null;
  const [loading, setLoading] = React.useState(false);
  const next = more ? more.next : cases.data?.next ?? null;
  async function loadMore() {
    if (!next || loading) return;
    setLoading(true);
    try {
      const page = await api<{ cases: CaseRow[]; next: string | null; corporate_offered?: boolean }>(`/runtime/cases?${query}after=${encodeURIComponent(next)}`);
      // Breaker m3 (round 2): the plan stopped offering the filter since page 1, so this page is every kind's: the list starts again.
      if (kindAsked && page.corporate_offered === false) { setMore(null); await cases.refetch(); return; }
      setMore((m) => ({ owner, rows: [...(m?.owner === owner ? m.rows : []), ...page.cases], next: page.next }));
    } finally { setLoading(false); }
  }
  const rows = [...(cases.data?.cases ?? []), ...(more?.rows ?? [])].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  // PF-121 part 2 (R1.121; AG-16-32): the at-risk cases the person may see (the firm staff sign-in). The API refuses the
  // list while the firm's At-risk marks switch is off (409 FEATURE_OFF): then no filter is offered and no row is marked.
  const token = useStaffToken();
  // SALES-ROLE: a signed-in person who sees the list but may not open a case (no agent/case:show) is offered no opening.
  const meNow = useMe(), listOnly = !!token && !!meNow.data && !meNow.data.keys.includes("agent/case:show");
  // R1.72: off a local copy the panel's door always refuses, so the button goes to Clients (open-case-door.ts).
  const door = openCaseDoorOf(useLocalCopy());
  // The at-risk list needs agent/case:show, so a list-only person is not asked it (no 403 on each load; reviewer nit 5).
  const risk = useQuery({ queryKey: ["pf", "at-risk", token], enabled: !!token && !!meNow.data && !listOnly, retry: false, queryFn: () => staffApi<AtRiskList>("/runtime/at-risk") });
  const atRisk = new Map((risk.data?.cases ?? []).map((c) => [c.caseId, c]));
  const filterOffered = !!risk.data;
  const onlyAtRisk = filterOffered && sp.get("filter") === "at-risk";
  const setOnly = (on: boolean) => setSp((p) => { const n = new URLSearchParams(p); if (on) n.set("filter", "at-risk"); else n.delete("filter"); return n; }, { replace: true });
  // Review r1 I1: a search under the filter uses the server's own search rule (case number, own reference, a person's
  // name, an IRCC number): every page of the search's answer, kept to the at-risk cases. Never a second rule here.
  // CORP-FILTERS (breaker M2): the at-risk cases are asked for by id (`ids`, 100 a request), so the answer is whole
  // however many cases the firm has; before, the search walked the firm's first 5,000 matching cases.
  const riskIds = (risk.data?.cases ?? []).map((c) => c.caseId);
  const keptOf = async (filters: string) => {
    const ids = new Set<string>();
    for (let i = 0; i < riskIds.length; i += 100) {
      const page: { cases: CaseRow[] } = await api(`/runtime/cases?${filters}take=100&ids=${riskIds.slice(i, i + 100).join(",")}`);
      page.cases.forEach((c) => ids.add(c.id));
    }
    return ids;
  };
  const searched = useQuery({ queryKey: ["runtime", "cases", "at-risk-search", actor, q, kind, riskIds.join()], enabled: onlyAtRisk && !!q, retry: false, queryFn: () => keptOf(query) });
  // Breaker m1: under a kind the At-risk button counts that kind's at-risk cases (the list it opens), not every kind's.
  const ofKind = useQuery({ queryKey: ["runtime", "cases", "at-risk-kind", actor, kind, riskIds.join()], enabled: filterOffered && !!kind, retry: false, queryFn: () => keptOf(`kind=${kind}&`) });
  const riskCount = kind ? ofKind.data?.size : risk.data?.cases.length;
  // Breaker m5 (round 2): a kind alone is read once (the button's own read); only a search asks again.
  const matched = q ? searched : ofKind;
  // Break m5: an address asking for the filter while it is off says so, and offers the whole list.
  const filterOff = sp.get("filter") === "at-risk" && risk.isError && risk.error instanceof StaffApiError && risk.error.problem.code === "FEATURE_OFF";
  const riskRows = (risk.data?.cases ?? []).filter((c) => !(q || kind) || !!matched.data?.has(c.caseId));
  // QA-896 (breaker m3): signed in at another firm than the simulated person's, the server's own words say what to do.
  if (cases.isError && (cases.error as ApiError).status === 403 && ((cases.error as ApiError).problem as { code?: string }).code === "SIMULATED_PERSON_OTHER_FIRM") return <Notice title="Not your firm">{(cases.error as ApiError).message}</Notice>;
  if (cases.isError && (cases.error as ApiError).status === 403) return <Notice title="Cases are for the case officer">Clients open their questionnaire from the link their officer sends; the case list is the firm's.</Notice>;
  const clear = () => { setTyped(""); setSp((p) => { const n = new URLSearchParams(p); n.delete("q"); return n; }, { replace: true }); };
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Cases</h1><p className="text-sm text-text-muted">Each case works from one released configuration, frozen when the case opens.</p></div>
        {listOnly || !door ? null : door === "panel" ? <Button onClick={() => setOpen(true)}><Plus aria-hidden />Open a case</Button>
          : <div className="flex flex-col items-end gap-1" data-open-case-door="clients"><Button asChild><Link to="/clients"><Plus aria-hidden />Open a case</Link></Button><p className="text-sm text-text-muted">{OPEN_FROM_CLIENT}</p></div>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <form role="search" className="w-full max-w-md" onSubmit={(e) => e.preventDefault()}>
          <Field label="Search cases" hint={listOnly ? LIST_SEARCH_HELP : SEARCH_HELP}><Input type="search" value={typed} maxLength={80} onChange={(e) => setTyped(e.target.value)} placeholder="C-2026-00042" data-case-search /></Field>
        </form>
        {/* CORP-FILTERS: the two filters sit as two groups on one line, and wrap together on a narrow screen. */}
        {filterOffered || kindShown ? <div className="mb-6 flex flex-wrap gap-x-5 gap-y-1">{filterOffered ? <div role="group" aria-labelledby={showId} className="flex flex-wrap items-center gap-1" data-case-filter><span id={showId} className="mr-1 text-sm text-text-muted">Show</span>
          <Button size="sm" variant={onlyAtRisk ? "ghost" : "secondary"} aria-pressed={!onlyAtRisk} onClick={() => setOnly(false)} data-case-filter-all>All cases</Button>
          <Button size="sm" variant={onlyAtRisk ? "secondary" : "ghost"} aria-pressed={onlyAtRisk} onClick={() => setOnly(true)} data-case-filter-at-risk><TriangleAlert aria-hidden />At risk{" "}{/* breaker m4 (round 2): the count's room is kept while it loads, so the next group never moves */}<span className="inline-block text-left tabular-nums" style={{ minWidth: `${String(riskIds.length).length + 2}ch` }}>{riskCount === undefined ? "" : `(${riskCount})`}</span></Button>
        </div> : null}
        {kindShown ? <KindFilter kind={kind} set={setKind} label="Case type" /> : null}</div> : null}
      </div>
      {filterOff ? <div data-at-risk-filter-off><Notice title="The At-risk filter is switched off" action={<Button size="sm" variant="secondary" onClick={() => setOnly(false)}>Show all cases</Button>}>At-risk marks are switched off for your firm. An Owner or Admin can turn them on in My account › Advanced. All cases are shown.</Notice></div> : null}
      {onlyAtRisk ? ((q || kind) && matched.isLoading ? <Skeleton className="h-40 w-full" /> : (q || kind) && matched.isError ? <Notice tone="danger" title="The search could not be run">{matched.error instanceof ApiError ? matched.error.field("q") ?? matched.error.message : (matched.error as Error).message}</Notice>
        : <AtRiskCases rows={riskRows} q={q} kind={kind} known={new Map(rows.map((c) => [c.id, c]))} />) : cases.isLoading ? <Skeleton className="h-40 w-full" /> : cases.isError ? <Notice tone="danger" title={q ? "The search could not be run" : "Cases could not be loaded"}>{cases.error instanceof ApiError ? cases.error.field("q") ?? cases.error.message : (cases.error as Error).message}</Notice>
        : !rows.length ? (q ? <Notice title={`No ${kindWord(kind)}case matches "${q}"`} action={<Button size="sm" variant="secondary" onClick={clear}>Clear search</Button>}>Search looks at the {(listOnly ? LIST_SEARCH_HELP : SEARCH_HELP)[0].toLowerCase()}{(listOnly ? LIST_SEARCH_HELP : SEARCH_HELP).slice(1)}.</Notice>
          : kind ? <div data-kind-empty><Notice title={`No ${kindWord(kind)}cases yet`} action={<Button size="sm" variant="secondary" onClick={() => setKind(null)}>Show all cases</Button>}>{kind === "corporate" ? "A corporate case is an employer's file or a worker's case linked to one." : "An individual case is any case that is not an employer's file or linked to one."}</Notice></div>
          : <Notice title="No cases yet">{listOnly ? "A case your firm opens lists here." : "Open a case for a released combination; then add the family and send the client their questionnaire."}</Notice>)
        : <Table head={["Case", "Client", "Applications", "Combination", "Status", "Opened"]} headClass={[undefined, undefined, undefined, "hidden md:table-cell", undefined, "hidden md:table-cell"]}>{rows.map((c) => (
          <tr key={c.id} data-case-row={c.case_number}>
            <td><CaseCell c={c} /></td>
            <td data-case-client-name>{c.client_name ?? <span className="text-text-muted">Not named yet</span>}</td>
            <td>{applicationsOf(c.filings)}</td>
            <td className="hidden md:table-cell">{c.combination}</td>
            <td><span className="flex flex-wrap gap-1"><Pill>{c.status === "OPEN" ? "Open" : c.status}</Pill>{atRisk.has(c.id) ? <AtRiskMark since={atRisk.get(c.id)!.marks[0]?.markedAt} /> : null}</span></td>
            <td className="hidden whitespace-nowrap md:table-cell">{opened(c.created_at)}</td>
          </tr>))}</Table>}
      {rows.length && !onlyAtRisk ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted"><span role="status" data-case-count>{rows.length} {kindWord(kind)}case{rows.length === 1 ? "" : "s"} shown{q ? ` for "${q}"` : ""}</span>{rows.some((c) => !c.filings) ? <span data-none-yet-note>"None yet": a case's applications appear once it is prepared.</span> : null}{next ? <Button size="sm" variant="secondary" busy={loading} onClick={() => void loadMore()}>Load more</Button> : null}</div> : null}
      {open && door === "panel" ? <NewCaseDialog close={close} initial={asked} /> : null}
    </div>
  );
}

/** PF-121 part 2: GET /api/runtime/at-risk, the open cases with a mark on a step still standing, newest mark first. */
type AtRiskList = { cases: { caseId: string; caseNumber: string | null; marks: { milestoneId: string; dueOn: string; markedAt: string }[] }[] };
/** The At-risk filter's list: each case with its mark and the due dates that passed; the client's name when the case is
 *  among the rows already loaded (the at-risk list carries the case number only). */
function AtRiskCases({ rows, q, kind, known }: { rows: AtRiskList["cases"]; q: string; kind: ListKind | null; known: Map<string, CaseRow> }) {
  // RETRY-FIX (R1.3): data-at-risk-for names the search this answer is for (the address's ?q= changes a moment before
  // the list redraws, and a search's skeleton shows while it runs), so a check waits on the answer itself.
  if (!rows.length) return <div data-at-risk-for={q}><Notice title={q ? `No at-risk ${kindWord(kind)}case matches "${q}"` : `No ${kindWord(kind)}case is at risk`}>A case is marked at risk when one of its government due dates passes.</Notice></div>;
  return (
    <div className="space-y-4" data-at-risk-for={q}>
      <Table label="At-risk cases" head={["Case", "Client", "Mark", "Due dates passed"]} headClass={[undefined, "hidden md:table-cell", undefined, undefined]}>{rows.map((c) => (
        <tr key={c.caseId} data-at-risk-row={c.caseNumber ?? c.caseId}>
          <td><Link className="inline-flex min-h-6 items-center font-semibold tabular-nums text-text-link hover:underline" to={`/cases/${c.caseId}`}>{c.caseNumber ?? "Case"}</Link></td>
          <td className="hidden md:table-cell">{known.get(c.caseId)?.client_name ?? <span className="text-text-muted">Open the case to see</span>}</td>
          <td><AtRiskMark since={c.marks[0]?.markedAt} /></td>
          <td className="text-sm">{c.marks.map((m) => dayText(m.dueOn)).join(", ")}</td>
        </tr>))}</Table>
      <p role="status" className="text-sm text-text-muted" data-at-risk-count>{rows.length} at-risk {kindWord(kind)}case{rows.length === 1 ? "" : "s"} shown</p>
    </div>
  );
}

function NewCaseDialog({ close, initial, client }: { close: () => void; initial?: string | null; /** BK-3 PR 3 (challenge M1): the client page's client, chosen. */ client?: string }) {
  // QA-38: a case opens on the combination's newest release, so the list names that one (the server's rule).
  // V3 B1 (P-297 (3)): the server says which of them a case can open on (the same startable check as opening one);
  // the others are named apart, with the reason, and never offered.
  const releases = useApi<OpenableRelease[]>(["runtime", "openable"], "/runtime/openable");
  const nav = useNavigate();
  // BK-3 PR 2 (review m2): opened from /cases?open=<id>, the list's address loses that choice before the case opens, so
  // browser Back from the new case returns to the list, not to the dialog again.
  const [sp] = useSearchParams();
  const key = React.useMemo(() => crypto.randomUUID(), []);
  // Break m2: a body that is not a list (a proxy's HTML page) reads as "could not load", never a blank app.
  const rows = Array.isArray(releases.data) ? releases.data : [];
  const loadFailed = releases.isError || (releases.isSuccess && !Array.isArray(releases.data));
  const combos = rows.filter((r) => r.startable);
  const notReady = rows.filter((r) => !r.startable);
  const [f, setF] = React.useState({ combinationId: initial ?? "", reference: "", principal: "", clientActor: client ?? "user-P" });
  // A24-2 (P-492, design §6): the case number the firm gives next, read without taking it; the opening takes the real one.
  const actor = useActorId();
  const nextNumber = useApi<{ case_number: string }>(["runtime", "next-case-number", actor], "/runtime/next-case-number", { retry: false });
  const firm = useFirm();
  const [team, setTeam] = React.useState<{ representative: string; officer: string }>({ representative: "", officer: "" });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  // Review M1 (d7b9b80f): the choice is read against the list now offered, so what the select shows is what is sent
  // (after a reload drops the chosen release, the first offered one is both shown and sent).
  const chosen = combos.some((c) => c.combination_id === f.combinationId) ? f.combinationId : combos[0]?.combination_id;
  // C6.17 (BR-3): a later stage of a route records its earlier stages ("Done before we started").
  const chosenRelease = combos.find((c) => c.combination_id === chosen);
  // BK-3 PR 2: the combination asked for from the Studio, when no case can open on it now, is said, never swapped silently.
  const askedOff = initial && f.combinationId === initial && releases.isSuccess && !loadFailed && !combos.some((c) => c.combination_id === initial) ? notReady.find((r) => r.combination_id === initial) ?? null : undefined;
  const [earlier, setEarlier] = React.useState<Parameters<typeof EarlierStages>[0]["value"]>({});
  const earlierBody = earlierOf(chosenRelease, earlier);
  const create = useAction(() => api<CaseInfo>("/runtime/cases", { method: "POST", json: { combinationId: chosen, ...(earlierBody ? { earlier: earlierBody } : {}), ...(f.reference.trim() ? { reference: f.reference } : {}), clientActor: f.clientActor, principal: { displayName: f.principal }, ...(team.representative ? { representative: team.representative } : {}), ...(team.officer ? { caseOfficers: [team.officer] } : {}), idempotencyKey: key } }), { success: (c) => `Case ${c.case_number} opened`, invalidate: [["runtime"]], onDone: (c) => { if (sp.has("open")) nav("/cases", { replace: true }); nav(`/cases/${c.id}`); }, errorsInPlace: true });   // UI-8: the panel's summary says a refusal, never a toast over the fields
  // UI-8 (UI-SHELL-POLISH §11.1, gap G21; GOV.UK error summary): a refused opening lists its problems at the top under
  // "There is a problem", each linked to its field, with the same words on the field (BIC-13); focus moves to the summary.
  const [problems, setProblems] = React.useState<{ field: string; message: string }[]>([]);
  const summary = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (problems.length) summary.current?.focus(); }, [problems]);
  // Break m1: a 409 (the release stopped being ready while the panel was open) reloads the list, so it is not offered again.
  const submit = () => create.mutate(undefined, { onError: (e) => {
    if (e instanceof ApiError && e.status === 409) void releases.refetch();
    const p = e instanceof ApiError ? e.problem.errors ?? [] : [];
    setErrors(Object.fromEntries(p.flatMap((x) => [[x.field.split(".")[0], x.message], [x.field, x.message]])));
    setProblems(p.length ? p : [{ field: "", message: e instanceof Error ? e.message : "The case could not be opened." }]);
  } });
  // IR-1, P-1019: with recording on, the prototype's own words leave the screen ("(simulated)", "Demo release"); with it
  // off they stay, because the data is Sample (AGENTS rule 4).
  const recording = useRecording();
  const ids = { combinationId: "open-case-program", principal: "open-case-principal", reference: "open-case-reference", clientActor: "open-case-client" } as Record<string, string>;
  const touched = React.useRef(false);
  const NONE = !combos.length && !releases.isLoading && !loadFailed ? (notReady.length ? "No released combination is ready for new cases yet" : "Nothing is released yet") : undefined;
  return (
    // UI-8 (UI-SHELL-POLISH §11.1, P-1078 look-OK): the team's right panel (TEAM-PATTERNS: a pane that collects values is a
    // right panel, never a centred modal), 560 px, full width on a phone; pinned header with one line of purpose, the
    // fields in bordered groups (Program · Client · Case team), pinned footer: Cancel left, the one primary right, named
    // for the act. Closing with typed values asks first (as the centred dialog's guard did).
    <Panel open onOpenChange={(o) => { if (!o) close(); }} title="Open a case" description="Choose the program and the client. You can add family members and send the questionnaire next."
      confirmClose={() => sureOr(!touched.current, "Discard your unsaved changes?")}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button busy={create.isPending} disabled={!combos.length} title={NONE} onClick={submit} data-open-case-submit>Open the case</Button></>}>
      <form className="space-y-4" data-open-case-panel onSubmit={(e) => { e.preventDefault(); if (combos.length) submit(); }} onChangeCapture={() => { touched.current = true; }} onInputCapture={() => { touched.current = true; }}>
        {problems.length ? (
          <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="open-case-problem-h" className="rounded-lg border-l-[3px] border-danger bg-danger/10 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-error-summary>
            <h3 id="open-case-problem-h" className="text-sm font-semibold text-text-danger">There is a problem</h3>
            <ul className="mt-1 space-y-1 text-sm">{problems.filter((x, i, all) => all.findIndex((y) => y.message === x.message) === i).map((x) => {
              const target = ids[x.field.split(".")[0]];
              return <li key={`${x.field}:${x.message}`}>{target
                ? <a href={`#${target}`} className="font-medium text-text-danger underline" data-error-summary-link={x.field.split(".")[0]} onClick={(e) => { e.preventDefault(); const el = document.getElementById(target); el?.focus(); el?.scrollIntoView({ block: "center" }); }}>{x.message}</a>
                : <span className="text-text-danger">{x.message}</span>}</li>;
            })}</ul>
          </div>
        ) : null}
        {askedOff !== undefined ? <div data-asked-off><Notice tone="warn" title={askedOff ? `"${askedOff.combination}" is not ready for new cases` : "That combination has no release a case can open on"}>{combos.length ? "Choose another program below, or ask the people who set it up." : "Ask the people who set it up."}</Notice></div> : null}
        <fieldset className="space-y-3 rounded-lg border border-border p-4" data-open-case-group="program">
          <legend className="float-left mb-0! w-full text-base font-semibold">Program</legend>
          <p className="clear-left mt-1! text-xs text-text-muted">What the client is applying for.</p>
          {releases.isLoading ? <Skeleton className="h-9 w-full" /> : loadFailed ? <Notice tone="warn" title="Could not load the programs">{releases.error instanceof Error ? releases.error.message : "Close this and try again."}</Notice> : !combos.length ? (notReady.length ? null : (
            // §11.1: the empty state sits inside the select, so the field is still where the eye expects it.
            <Field id={ids.combinationId} label="Program" hint="Nothing is released yet: a case opens only on a released program." error={errors.combinationId}>
              <Select disabled value="" data-open-case-empty><option value="">No program is set up yet. Ask your firm's Owner to set one up.</option></Select>
            </Field>)) : (
            <>
            <Field id={ids.combinationId} label="Program" hint="Only programs your firm has set up appear here. A case keeps the version it opens on." error={errors.combinationId}>
              <Select value={chosen} onChange={(e) => setF({ ...f, combinationId: e.target.value })}>{combos.map((c) => <option key={c.combination_id} value={c.combination_id}>{c.combination} · {c.label}{c.demo && !recording ? " · Demo release" : ""}</option>)}</Select>
            </Field>
            {/* QA-158 (C5.5): a Demo release is marked wherever a release is shown, here as on Releases (not while recording, P-1019). */}
            {chosenRelease?.demo && !recording ? <p className="flex flex-wrap items-center gap-2 text-xs text-text-muted" data-open-case-demo><Pill tone="warn">Demo release</Pill>Sample content: never counted as a real publish.</p> : null}
            </>
          )}
          <EarlierStages release={chosenRelease} value={earlier} onChange={setEarlier} errors={errors} />
          {notReady.length ? (
            <Notice tone="warn" title={combos.length ? "Released, not ready for new cases" : "No released combination is ready for new cases yet"}>
              <ul className="space-y-1 [overflow-wrap:anywhere]" data-testid="not-ready-for-cases">{notReady.map((r) => <li key={r.combination_id}><span className="font-medium">{r.combination} · {r.label}{r.demo && !recording ? " · Demo release" : ""}</span>: {r.why}</li>)}</ul>
            </Notice>
          ) : null}
        </fieldset>
        <fieldset className="space-y-3 rounded-lg border border-border p-4" data-open-case-group="client">
          <legend className="float-left mb-0! w-full text-base font-semibold">Client</legend>
          <p className="clear-left mt-1! text-xs text-text-muted">The person this case is for. Their family comes next.</p>
          <Field id={ids.principal} label="Principal applicant's name" hint="As on their passport. The client sees it as written." error={errors.principal}><Input value={f.principal} onChange={(e) => setF({ ...f, principal: e.target.value })} /></Field>
          {/* A24-2 (P-492, CS-7): every case gets a case number when it opens; the firm's own reference is optional. */}
          <Field id={ids.reference} label={<>Your reference <span className="font-normal text-text-muted">(optional)</span></>}
            hint={<>Your firm's own file number, if you use one: 3 to 80 characters, not shaped like a case number. <span data-next-case-number={nextNumber.data?.case_number ?? ""}>We give the case its number when it opens{nextNumber.data?.case_number ? ` (${nextNumber.data.case_number} next)` : ""}.</span></>}
            error={errors.reference}><Input value={f.reference} onChange={(e) => { setF({ ...f, reference: e.target.value }); if (errors.reference) setErrors(({ reference: _r, ...rest }) => rest); }} /></Field>
          <Field id={ids.clientActor} label="Client login that answers" error={errors.clientActor}><Select value={f.clientActor} onChange={(e) => setF({ ...f, clientActor: e.target.value })}><option value="user-P">{unSimulated("Client A (simulated)", recording)}</option><option value="user-Q">{unSimulated("Client B (simulated)", recording)}</option></Select></Field>
        </fieldset>
        <OpeningTeam firm={firm} value={team} onChange={setTeam} errors={errors} />
        {combos.length ? <EmployerLinkFor combinationId={chosen} /> : null}
        <button type="submit" hidden />
      </form>
    </Panel>
  );
}

// ------------------------------------------------------------------ officer: one client (BK-3 PR 3)

type ClientCaseRow = CaseRow;
const opened = (at: string) => new Date(at).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" });
/** Break m4: the case page's role words (ROLE); another role in words, capitalised as there ("Sponsor"). */
const personLine = (p: { label: string; role: string }) => { const r = ROLE[p.role] ?? p.role.replace(/_/g, " "); return `${p.label} · ${r.charAt(0).toUpperCase()}${r.slice(1)}`; };

/** BK-3 PR 3 (P-447 (2), concept screens/BK-3-client-page): the client's cases at the viewer's firm, linked both ways with
 *  each case. A client is the simulated login that answers a case (no client record yet: M4). One read per page view
 *  (`?client=`, challenge B1); links here never change the simulated person; the one next step opens a case for them. */
function ClientCasesPage() {
  const recording = useRecording();   // IR-1
  const { clientKey = "" } = useParams();
  const actor = useActorId();
  const who = PEOPLE.find((p) => p.id === clientKey && isClient(p.id));
  const staff = isOfficer(actor);
  // SALES-ROLE (review round 1, finding 2): a list-only person (no agent/case:show) is offered no opening and no People
  // column (the server sends them no people: runtime.ts list), never "No one added yet" on a case that has people.
  const token = useStaffToken(), meNow = useMe(), listOnly = !!token && !!meNow.data && !meNow.data.keys.includes("agent/case:show");
  // Break m3: the firm's name is read only for a page that shows it (same cache key as useFirm), never for a refusal.
  const firm = useApi<{ name: string }>(["runtime", "firm", actor], who && staff ? "/runtime/firm" : null, { retry: false });
  const q = `/runtime/cases?client=${encodeURIComponent(clientKey)}&take=100`;
  const cases = useApi<{ cases: ClientCaseRow[]; next: string | null }>(["runtime", "cases", "client", clientKey, actor], who && staff ? q : null, { retry: noRetryOnRefusal });
  // Break M1: later pages belong to the person and client they were loaded for; after a switch of "Acting as" (another
  // firm) or of client they are dropped, never shown beside the new page 1.
  const owner = `${actor}|${clientKey}`;
  const [kept, setMore] = React.useState<{ owner: string; rows: ClientCaseRow[]; next: string | null } | null>(null);
  const more = kept?.owner === owner ? kept : null;
  const [loading, setLoading] = React.useState(false);
  const [moreError, setMoreError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);
  useWhere(who && staff ? [{ label: "Cases", to: "/cases" }, { label: who.name }] : null);
  if (!staff) return <Notice title="This page is for the firm's staff">Clients open their questionnaire from the link their officer sends. Choose a firm person under Acting as to see this client's cases.</Notice>; {/* BK-4a (P-484, BR-1): points at the one picker */}
  // QA-1343 (the last 2 of its 16 addresses): a client key that names no client is the area's one Page not found
  // (IR-12 BR-6), as every other unknown address under /cases, never a "No such client" notice in the case frame.
  if (!who) return <NoSuchCase />;
  const next = more ? more.next : cases.data?.next ?? null;
  async function loadMore() {
    if (!next || loading) return;
    setLoading(true);
    setMoreError(null);
    // Break m1: a failed page says so, never an uncaught error.
    try { const page = await api<{ cases: ClientCaseRow[]; next: string | null }>(`${q}&after=${encodeURIComponent(next)}`); if (!Array.isArray(page?.cases)) throw new Error("The answer was not a list of cases."); setMore((m) => ({ owner, rows: [...(m?.owner === owner ? m.rows : []), ...page.cases], next: page.next })); }
    catch (e) { setMoreError(e instanceof Error ? e.message : "Try again."); } finally { setLoading(false); }
  }
  // Break m2: an answer that is not a list (a proxy's page) reads as "could not load", never "no cases".
  const badBody = cases.isSuccess && !Array.isArray(cases.data?.cases);
  const rows = [...(badBody ? [] : cases.data?.cases ?? []), ...(more?.rows ?? [])].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  const firmName = firm.data?.name ?? "your firm";
  return (
    <div className="mx-auto max-w-5xl space-y-4" data-client-page={clientKey}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h1 className="text-2xl font-semibold">{who.name}</h1>
          <p className="text-sm text-text-muted" data-client-line>{recording ? "Client login" : "Simulated client login: the prototype has no client records yet"}{cases.data && !badBody ? ` · ${rows.length} case${rows.length === 1 ? "" : "s"} shown at ${firmName}` : ""}</p></div>
        {listOnly ? null : <Button onClick={() => setOpen(true)} data-client-open-case><Plus aria-hidden />Open a case for {who.name}</Button>}
      </div>
      {cases.isLoading ? <Skeleton className="h-40 w-full" /> : cases.isError || badBody ? <Notice tone="danger" title="This client's cases could not be loaded" action={<Button size="sm" variant="secondary" busy={cases.isFetching} onClick={() => void cases.refetch()}>Try again</Button>}>{badBody ? "The answer was not a list of cases. Reload to try again." : (cases.error as Error).message}</Notice>
        : !rows.length ? <Notice title={`${who.name} has no cases at ${firmName} yet`}>{listOnly ? "A case opened for them lists here." : "Open a case for them; it lists here."}</Notice>
        : <>
          {/* At phone width one card per case (the table would break the names letter by letter); the table from 640 px. */}
          <ul className="space-y-3 sm:hidden" aria-label={`${who.name}'s cases`}>{rows.map((c) => (
            <li key={c.id} data-client-case={caseWords(c)} className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm">
              <div className="flex items-start justify-between gap-3"><CaseCell c={c} /><Pill>{c.status === "OPEN" ? "Open" : c.status}</Pill></div>
              <p className="text-text-muted">{c.combination} · opened {opened(c.created_at)}</p>
              {listOnly ? null : c.people?.length ? <ul className="mt-1.5 space-y-0.5">{c.people.map((p, i) => <li key={i}>{personLine(p)}</li>)}</ul> : <p className="mt-1.5 text-text-muted">No one added yet</p>}
            </li>))}</ul>
          <Table className="hidden sm:block" label={`${who.name}'s cases`} head={listOnly ? ["Case", "Combination", "Status", "Opened"] : ["Case", "Combination", "People", "Status", "Opened"]}>{rows.map((c) => (
          <tr key={c.id} data-client-case={caseWords(c)}>
            <td><CaseCell c={c} /></td>
            <td>{c.combination}</td>
            {listOnly ? null : <td>{c.people?.length ? <ul className="space-y-0.5">{c.people.map((p, i) => <li key={i}>{personLine(p)}</li>)}</ul> : <span className="text-text-muted">No one added yet</span>}</td>}
            <td><Pill>{c.status === "OPEN" ? "Open" : c.status}</Pill></td>
            <td className="whitespace-nowrap">{opened(c.created_at)}</td>
          </tr>))}</Table>
        </>}
      {moreError ? <Notice tone="danger" title="More cases could not be loaded">{moreError}</Notice> : null}
      {next && !badBody ? <div className="flex items-center gap-3 text-sm text-text-muted"><span>More of {who.name}'s cases</span><Button size="sm" variant="secondary" busy={loading} onClick={() => void loadMore()}>Load more</Button></div> : null}
      {open ? <NewCaseDialog close={() => setOpen(false)} client={who.id} /> : null}
    </div>
  );
}

// ------------------------------------------------------------------ officer: one case

function CasePage() {
  const { id, tab: segment } = useParams();
  // UI-9: the tab the address names (none: Overview); an unknown one is the not-found page (below, after the hooks).
  const tab = tabFromSegment(segment);
  // UI-9: each tab is drawn once first opened and then kept (hidden while another tab shows), so it keeps what was opened.
  // The tabs drawn so far, for this case only (review nit: another case opened in the same page starts with its own tab).
  const [seen, setSeen] = React.useState<{ of: string; tabs: ReadonlySet<CaseTabKey> }>(() => ({ of: id!, tabs: new Set(tab ? [tab] : []) }));
  if (seen.of !== id) setSeen({ of: id!, tabs: new Set(tab ? [tab] : []) }); // adjusted while rendering (React: no effect, no extra paint)
  else if (tab && !seen.tabs.has(tab)) setSeen({ of: id!, tabs: new Set([...seen.tabs, tab]) });
  const actor = useActorId();
  const view = useCaseView(id!, "agent");
  const firm = useFirm();
  // C6.4 (a), challenge r2 m5: a person's name, never their id (the firm's people, then the simulated clients).
  const nameOf = React.useCallback((who: string) => firm.data?.users.find((u) => u.id === who)?.name ?? PEOPLE.find((p) => p.id === who)?.name ?? "someone at the firm", [firm.data]);
  const [adding, setAdding] = React.useState<CanAdd | null>(null);
  // BK-4c (break M1, BR-2): a review round waiting means the representative is next, not the client (same query as Ready to file).
  const rounds = useApi<{ rounds: { number: number; filings: { filing: string; status: string }[] }[] }>(["runtime", "reviews", id], isOfficer(actor) ? `/runtime/cases/${id}/reviews` : null, { retry: noRetryOnRefusal });
  const inReview = (rounds.data?.rounds ?? []).filter((x) => x.filings.some((f) => f.status === "sent" || f.status === "under_review")).sort((a, b) => b.number - a.number)[0];
  // QA-427 (P-498): the client card reads the case. What the client still owes comes from the client's own questionnaire
  // (the household line also counts what staff enter, so it never reached 0 for the client); the submission from the
  // same read as Submission to IRCC (one request, shared).
  const clientView = useCaseView(id!, "sqr");
  const prep = useApi<{ filings: { id: string; status: string }[] }>(["runtime", "view", id, "prepare"], isOfficer(actor) ? `/runtime/cases/${id}/prepare` : null, { retry: noRetryOnRefusal });
  // K13 (break m7): "Answer in the Agent view" (eligibility) lands on the Agent view, not the top of the case page. IR-6
  // (BR-6): any section's address (#forms, #agent-view …) lands there once the panels above it have drawn.
  const { hash } = useLocation(), loaded = !!view.data;
  // BK-3: the frame's line names the case; F-10 (QA-1305): by its number. UI-9: an unknown tab names nothing here, so the frame
  // says what the address is ("Cases › Case › No such page") over the not-found body below.
  useWhere(view.data && tab ? [{ label: "Cases", to: "/cases" }, { label: view.data.case.case_number }] : null);
  useJumpOnLoad(loaded, hash);
  useOldAnchors(id!, tab ?? "overview"); // UI-9: IR-6's #documents-style addresses land on their tab
  useTabScroll(id!, tab ?? "overview", loaded); // UI-9: each tab keeps its scroll
  // IR-6: the Overview's reads (each already read by a panel lower down: one request each).
  const stages = useStages(id!), decisions = useCaseDecisions(id!);
  // PL-1 (G1): the Overview's reads first; the sections below load once these answered, or when opened (case-lazy.tsx).
  const open = useOpenSections(!!view.data && !clientView.isLoading && !prep.isLoading && !rounds.isLoading && !stages.isLoading, hash);
  const counts = useCaseTabCounts(id!, actor, open); // UI-9: the count badge, after the Overview's reads
  // UI-6: "New case from this case" is a More actions entry of the header (null: this person is not offered it).
  const vd = view.data?.case;
  const newCaseFrom = useNewCaseFromThisCase(id!, vd?.client_record?.id ?? null);
  const homeArea = React.useRef<HTMLDivElement>(null);
  useFillFirstScreen(homeArea, !!vd);
  // UI-9: an address under the case that names no tab and no page of its own is the one not-found body (IR-12 BR-6).
  if (!tab) return <NotFoundBody back={{ to: `/cases/${id}`, label: "Back to the case" }} />;
  // Review m4: a client who pressed Back after a hand-off returns to their questionnaire with its hand back.
  if (!isOfficer(actor)) { const from = handedFrom(id!); return <Notice title="This page is for the case officer">As a client, open <Link className="text-text-link underline" to={`/cases/${id}/questionnaire${from ? `?from=${encodeURIComponent(from)}` : ""}`}>your Client questionnaire</Link>.</Notice>; }
  if (view.isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-24 w-full" /></div>;
  if (view.isError) return <Notice tone="danger" title="This case could not be opened">{(view.error as Error).message}</Notice>;
  const v = view.data!, c = v.case, people = c.people.filter((p) => p.role !== "case");
  const client = PEOPLE.find((p) => p.id === c.client);
  // QA-427: where the case stands for the client card (client-card.ts, one pure rule; the reads are above).
  const toConfirm = v.summary.answered - v.summary.confirmed;
  const cardState = clientCardState({ loading: clientView.isLoading || prep.isLoading || rounds.isLoading, failed: clientView.isError || prep.isError || rounds.isError,
    owes: (clientView.data?.sections ?? []).reduce((n, s) => n + s.missing.length, 0), toConfirm, filings: prep.data?.filings ?? [], rounds: rounds.data?.rounds ?? [] });
  const handToClient = { to: c.client, go: `/cases/${c.id}/questionnaire?from=${encodeURIComponent(actor)}`, handsCase: { caseId: c.id, from: actor }, data: "client" };
  // QA-417 (P-497; P-72 and P-78 kept): the household's "to confirm" names the people's tabs it sits in, each a link.
  // Re-review m3: each "·" stays with its link (nowrap), and the line breaks at the space between them.
  const confirmTabs = toConfirmByTab(v).filter((t) => t.n > 0);
  // IR-6 (BR-1, BR-3, BR-4, BR-8): the title in words, the one next step and the nearest date, from the reads above.
  const clientName = c.client_record?.display_kind === "COMPANY" ? c.client_record.display_name : clientOf(c.people)?.label ?? client?.name ?? null;
  const stageNow = stages.data?.stages.find((s) => s.id === stages.data?.current);
  const title = caseTitle({ client: clientName, people: c.people, personClient: c.client_record?.display_kind !== "COMPANY", program: stageNow?.combination ?? null });
  const govSteps = (stages.data as { milestones?: MilestoneDeadline[] } | undefined)?.milestones ?? [];
  const due = nearestDue(stageNow?.deadline, govSteps);
  const closeOutcome = decisions.data?.case.closeOutcome;
  // Review round 1, nit: the closed case's sentence in words (the outcome itself is in the header's end line).
  const step = nextStepOf({ closed: c.status === "OPEN" ? null : closeOutcome === "WITHDRAWN" ? "The case is withdrawn." : "The case is closed.", stepDue: urgentStep(govSteps), card: cardState, client: client?.name ?? clientName, toConfirm, round: inReview?.number ?? null });
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* UI-6 (UI-SHELL-POLISH §2.3, §8; P-1078): the header — title with its status, one line naming the case, then the
          actions on the right: the case's next step is the page's one filled button (nextStepOf, BR-3), the rest under
          More actions. The record tabs follow directly under it, above the fold at 1440 × 900. PL-22-K5 (A631) kept: the
          IDs, the release, the client line, the case team, the employer link and the household's question counts fold
          into Details (closed by default, kept per case): moved, never removed. */}
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between" data-case-header>
      <div className="min-w-0 space-y-1" data-case-home>
        <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-2xl font-semibold [overflow-wrap:anywhere]"><span data-case-title>{title}</span><CaseStatusPill caseId={c.id} status={c.status} /><CaseAtRiskPill caseId={c.id} open={c.status === "OPEN"} /></h1>
        <p className="text-sm text-text-muted" data-case-meta>Case <span className="tabular-nums">{c.case_number}</span>{c.reference ? <> <span aria-hidden>·</span> Reference {c.reference}</> : null}</p>
        <CaseEndLine caseId={c.id} />
        {/* RQ-07 part 2 (AG-7-53 r2): the case's links, both ways; "New case from this case" (AG-7-1 r9(b), P-492 (2)) is in More actions. */}
        <CaseLinksLine caseId={c.id} />
        {/* Review r1 I1: keyed by case, so moving to another case inside the app reads that case's own state. */}
        <CaseDetails key={c.id} caseId={c.id}>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">Case number <span data-case-number-h className="font-medium tabular-nums text-text">{c.case_number}</span>{c.reference ? <><span aria-hidden>·</span>Reference <span className="font-medium text-text" data-case-own-reference>{c.reference}</span></> : null}<span aria-hidden>·</span><ReleasePill c={c} /></p>
          {/* BK-3 PR 3 (P-447 (2)): the case names its client and opens their page; the person acting stays the same.
              A24-3 (P-492, CS-8): by the client person's name (one client per case), then a link to the simulated login's cases
              (review m2: it says where it goes; the person acting stays the same). */}
          {/* FO-98c (S3, challenge M4): a company's case names the company as its client, marked employer, with its live
              contacts; the principal applicant stays in People and filings, so the header never gives the client two names. */}
          {c.client_record?.display_kind === "COMPANY" ? <p className="text-sm text-text-muted" data-case-client-line data-case-employer>Client: <Link to={`/clients/${c.client_record.id}`} className="inline-flex min-h-6 items-center font-medium text-text-link [overflow-wrap:anywhere] hover:underline" data-case-client-name>{c.client_record.display_name}</Link> (employer){c.client_record.contacts?.length ? <>{" "}<span aria-hidden>·</span>{" "}Contacts: <span className="text-text [overflow-wrap:anywhere]" data-case-employer-contacts>{c.client_record.contacts.slice(0, 3).map((k) => `${k.name.trim() || "(no name)"} (${k.roles.map((r) => ROLE_WORDS[r] ?? r).join(", ")})`).join(", ")}</span>{c.client_record.contacts.length > 3 ? <>{", "}<Link to={`/clients/${c.client_record.id}`} className="inline-flex min-h-6 items-center font-medium text-text-link hover:underline" data-case-employer-more>and {c.client_record.contacts.length - 3} more</Link></> : null}</> : <>{" "}<span aria-hidden>·</span>{" "}No contact on file</>}</p>
          : <p className="text-sm text-text-muted" data-case-client-line>Client: <span className="font-medium text-text [overflow-wrap:anywhere]" data-case-client-name>{clientOf(c.people)?.label ?? client?.name ?? "not named yet"}</span>{" "}
            <span aria-hidden>·</span>{" "}<Link to={`/cases/clients/${encodeURIComponent(c.client)}`} data-case-client className="inline-flex min-h-6 items-center font-medium text-text-link hover:underline">{client ? `${client.name}'s cases` : "The client's cases"}</Link></p>}
          {c.team ? <CaseTeamChip caseId={c.id} line={c.team} /> : null}
          {c.employer_link ? <div><EmployerLinkLine link={c.employer_link} caseId={c.id} /></div> : null}
          <p className="text-sm text-text-muted" data-case-household-line>{v.summary.questions} questions for this household · {v.summary.answered} answered · <span data-household-to-confirm={v.summary.answered - v.summary.confirmed}>{v.summary.answered - v.summary.confirmed} to confirm</span> · {v.summary.missing} required not answered · {v.summary.not_asked} questions of the release not asked here (no form of this case reads them)</p>
          {confirmTabs.length ? <p className="text-sm text-text-muted" data-household-tabs>To confirm, in the Agent view: {confirmTabs.map((t, i) => <React.Fragment key={t.id}>{i ? " " : ""}<span className="whitespace-nowrap">{i ? "· " : ""}<a href={tabHash(t.id)} data-household-tab={t.id} className="inline-flex min-h-6 items-center whitespace-normal font-medium text-text-link hover:underline">{t.label} ({t.n})</a></span></React.Fragment>)}</p> : null}
          <p className="text-sm text-text-muted">Notes: <NotesLine caseId={c.id} /></p>
          {/* CP1-PORTAL-SWITCH-UI (QA-1265): the case's Client portal switch, for staff holding agent/portal:configure-visibility. */}
          <CasePortalSwitch caseId={c.id} />
        </CaseDetails>
      </div>
      <CaseHeaderActions step={step} more={newCaseFrom ? [{ key: "new-case-from", label: "New case from this case", onSelect: newCaseFrom.go, busy: newCaseFrom.busy }] : []} />
      </header>
      {/* UI-6: the record tabs directly under the header. UI-9 (§11.3, P-1060): one row of real tabs, each its own address;
          the row never follows the scroll. Each tab's panels are drawn once first opened and kept (hidden while another tab
          shows); IR-6's ids and hooks stay on the same panels (BR-5). */}
      <CaseTabRow caseId={c.id} current={tab} counts={counts} />
      <CaseTab tab="overview" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div ref={homeArea} className="flex flex-col gap-5" data-case-home-area>
      <CaseOverview caseId={c.id} step={step} onRetry={() => { void clientView.refetch(); void prep.refetch(); void rounds.refetch(); }}
        due={due} dueLoading={stages.isLoading} dueFailed={stages.isError} onDueRetry={() => void stages.refetch()} />
      <PeopleCards people={c.people} roleOf={roleOf} aside={
          <div className="h-full rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm">
            <p className="font-medium">Client questionnaire</p>
            {/* BK-4c (BR-2, BR-4, BR-7): the questionnaire is the case's own client's; the hand-off carries who hands back (?from=). */}
            {/* Break M1 (BR-2): "Next: <client>" only while the client owes required answers and no review round waits; a
                round waiting: no button here (Ready to file hands to the representative). QA-427 (P-498): the card reads the
                case: submitted, nothing more is asked of the client; the client done, it names the case's next step (confirm
                the answers, prepare the forms, or Ready to file after approval), and the client may still check. */}
            {!client ? <p className="text-xs text-text-muted">The client answers on their phone, for everyone travelling.</p>
              : cardState === "loading" ? <Skeleton className="mt-1.5 h-8 w-56" />
              : cardState === "failed" ? <div className="mt-1.5 text-sm" data-client-card="failed"><p className="text-text-muted">Where the case stands for {client.name} could not be read.</p><Button size="sm" variant="secondary" className="mt-1.5" onClick={() => { void clientView.refetch(); void prep.refetch(); void rounds.refetch(); }}>Try again</Button></div>
              : cardState === "submitted" ? <p className="mt-1.5 text-sm text-text-muted" data-client-card="submitted">Submitted to IRCC. Nothing more is asked of {client.name} on this case.</p>
              : cardState === "in-review" && inReview ? <p className="mt-1.5 text-sm text-text-muted" data-client-card="in-review">{client.name} answers on their phone, for everyone travelling. Round {inReview.number} is with the representative of record now.</p>
              : cardState === "client-answers" ? <div data-client-card="client-answers"><HandOff className="mt-1.5" {...handToClient} line={<>{client.name} answers on their phone, for everyone travelling.</>} /></div>
              : <div data-client-card={cardState}>
                  <HandOff className="mt-1.5" {...handToClient} line={<>{client.name} has answered every part and can still check the answers.</>} />
                </div>}
          </div>
      } />
      </div>
      {/* Where main had it: under the Overview's home area (K5: the first screen stays within its words). */}
      {open ? <ReleaseNotice caseId={c.id} /> : null}
      {/* C6.17 stages; CS-DL3 part 2 (R1.74, QA-591): IRCC's steps with the due date on its letter, under the stage deadline. */}
      <div id="steps" tabIndex={-1} className="space-y-5 outline-none" data-case-section="steps">
        <LazySection open={open} label="Steps"><StageStrip caseId={c.id} />
        <GovernmentSteps caseId={c.id} /></LazySection>
      </div>
      </CaseTab>
      {/* C6.13 (B135): people with their filings, Make principal, Remove filing and Add filing back. C6.19: a returning
          client's confirmed facts from an earlier case, re-confirmed before use. */}
      <CaseTab tab="people" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div className="space-y-5" data-case-section="people">
        <LazySection open={open} label="People and filings"><PeopleAndFilings caseId={c.id} people={c.people} canAdd={c.can_add ?? []} onAdd={setAdding} roleOf={roleOf} nameOf={nameOf} />
        <EarlierFactsCard caseId={c.id} /></LazySection>
      </div>
      {/* C6.16: who answers for each person and their own links, next to the Agent view where their answers are (placed
          below the case panels so its late load never moves them: check_c69_page_browser's focus check). */}
      {open ? <OfficerPeoplePanel caseId={c.id} /> : null}
      {/* UI-9 (Lead 21's read): the Agent view's section list sticks at --case-jump; with the old index gone, set here: below the frame's bar and the open-items row (--ws-top). */}
      <div id="agent-view" className="scroll-mt-4 space-y-3" style={{ "--case-jump": "calc(var(--ws-top, var(--header-h, 3.5rem)) + 1rem)" } as React.CSSProperties}><h2 id="agent-view-h" className="text-base font-semibold" data-agent-view-h>Agent view</h2>
      <LazySection open={open} label="Agent view" height="h-96"><Questionnaire caseId={c.id} mode="agent" /></LazySection></div>
        <NextTab caseId={c.id} from="people" />
      </CaseTab>
      <CaseTab tab="documents" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div id="documents" tabIndex={-1} className="space-y-5 outline-none" data-case-section="documents">
        <LazySection open={open} label="Documents"><DocumentsPanel caseId={c.id} caseSubject={c.people.find((p) => p.role === "case")?.subject_id ?? ""} nameOf={nameOf} />
        <ItemChannels caseId={c.id} /></LazySection>
      </div>
        <NextTab caseId={c.id} from="documents" />
      </CaseTab>
      <CaseTab tab="forms" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div id="forms" tabIndex={-1} className="space-y-5 outline-none" data-case-section="forms"><LazySection open={open} label="Forms"><FormsPanel caseId={c.id} /></LazySection></div>
        <NextTab caseId={c.id} from="forms" />
      </CaseTab>
      <CaseTab tab="review" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div id="review" tabIndex={-1} className="space-y-5 outline-none" data-case-section="review"><LazySection open={open} label="Review"><FindingsPanel caseId={c.id} people={c.people} openLink={`/cases/${c.id}/review`} /></LazySection></div>
        <NextTab caseId={c.id} from="review" />
      </CaseTab>
      <CaseTab tab="submission" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      <div id="submission" tabIndex={-1} className="space-y-5 outline-none" data-case-section="submission">
        <LazySection open={open} label="Submission"><SubmissionPanel caseId={c.id} />
        <TasksPanel record={{ type: "case", id: c.id }} />{/* PF-29f part p5 (BR-9) */}
        <CaseDecisionPanel caseId={c.id} /></LazySection>
      </div>
      </CaseTab>
      <CaseTab tab="notes" current={tab} seen={seen.of === id ? seen.tabs : new Set(tab ? [tab] : [])}>
      {/* CS-NT1 part 4 (R1.76): notes and the case timeline; IR-6 (BR-7): behind the index's Notes, summarised in Overview. */}
      <div data-case-section="notes"><LazySection open={open} label="Notes" height="h-24"><CaseNotesPanel caseId={c.id} /></LazySection></div>
      </CaseTab>
      {adding ? <AddPersonDialog caseId={c.id} line={adding} close={() => setAdding(null)} /> : null}
    </div>
  );
}

/** PF-121 part 2: the case's "At risk" mark in its header, while a mark stands on an open case and the switch is on (the
 *  case list's rule, break m2); with it off, the step's history line keeps the mark (AG-16-37). The event is on its step. */
function CaseAtRiskPill({ caseId, open }: { caseId: string; open: boolean }) {
  const r = useCaseAtRisk(caseId);
  if (!r.data?.atRisk || !markShown(r.data, open)) return null;
  const last = r.data.marks.filter((m) => m.standing).at(-1);
  return <a href="#gov-steps-h" className="inline-flex min-h-6 items-center rounded-lg text-base font-normal outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40" aria-label="At risk: a government due date passed. Go to Government steps" data-case-at-risk><AtRiskMark since={last?.markedAt} /></a>;
}

/** The case's release; BK-3 PR 2 (qa baseline dead end 2): it opens the combination's set-up in the Studio, acting as
 *  the Studio person as "Content →" does. The case stays on its frozen release whatever the Studio shows. */
function ReleasePill({ c }: { c: CaseInfo }) {
  const when = new Date(c.pin.pinned_at).toLocaleString("en-CA");
  const label = c.release?.label ?? `Release ${c.pin.release_version}`;
  const recording = useRecording();   // IR-1: no "(as …)" while recording
  const frozen = c.pin.revision > 1 ? `Moved to this release on ${when}; a later release never changes this case until someone moves it` : `Frozen when the case opened (${when}); a later release never changes this case until someone moves it`;
  const pill = (
    // BK-4a (review M2, BR-1): the pill says on screen who you become in the Studio, and its name starts with those words.
    <Link to={`/c/${c.combination_id}`} onClick={leaveCasesAsStudio} data-case-release aria-label={recording ? `${label}: open its set-up in Content` : `${label} (as ${personOf(STUDIO_AUTHOR)!.name}): open its set-up in Content`} title={recording ? `${frozen}. Opens its set-up in Content.` : `${frozen}. Opens its set-up in Content as the ${personOf(STUDIO_AUTHOR)!.name} (simulated).`}
      className="inline-flex min-h-6 items-center rounded-lg outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-primary/40"><Pill tone="info">{label}{recording ? null : <span className="font-normal" data-case-release-person> (as {personOf(STUDIO_AUTHOR)!.name})</span>}<ArrowRight className="size-3" aria-hidden /></Pill></Link>
  );
  // QA-158 (C5.5): a case on a Demo release says so beside its release, as Releases and the release page do
  // (not while recording, P-1019, QA-1392: as the Open a case panel).
  return c.release?.demo && !recording ? <span className="inline-flex flex-wrap items-center gap-2">{pill}<span data-case-demo-release><Pill tone="warn" title="Sample content: a demo release, never counted as a real publish.">Demo release</Pill></span></span> : pill;
}

function AddPersonDialog({ caseId, line, close }: { caseId: string; line: CanAdd; close: () => void }) {
  const role = line.role;
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const key = React.useMemo(() => crypto.randomUUID(), []); // one person per dialog, however often Add is pressed (QA-28)
  const add = useAction(() => api(`/runtime/cases/${caseId}/people`, { method: "POST", json: { role, displayName: name, idempotencyKey: key } }), { success: `${line.label} added: their questions are now asked`, invalidate: [["runtime"]], onDone: close });
  const submit = () => add.mutate(undefined, { onError: (e) => setError(e instanceof ApiError ? e.field("displayName") ?? e.message : e.message) });
  // QA-248 (CL-S): only a name is asked, so say that their biometrics step waits for the date of birth (the page's own
  // prepare read, cached under the same key; no new request).
  const prep = useApi<{ items?: { kind: string }[] }>(["runtime", "view", caseId, "prepare"], `/runtime/cases/${caseId}/prepare`, { retry: noRetryOnRefusal });
  const bio = addPersonBiometricsLine(role, prep.data?.items);
  const recording = useRecording();   // P-1019, QA-1392: "Sample names only in the prototype" leaves while recording; the biometrics line stays
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }} title={`Add ${/^[aeiou]/i.test(line.label) ? "an" : "a"} ${lower(line.label)}`} description="Within the limits of this case's release. Their questions are added to the Client questionnaire at once."
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button busy={add.isPending} onClick={submit}>Add</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {/* QA-248 review Nit 2: the biometrics line is in the hint, so the Name input's aria-describedby reads it too */}
        <Field label="Name" hint={recording ? (bio ? <span className="block text-sm" data-biometrics-waits>{bio}</span> : undefined) : <><span data-add-person-sample>Sample names only in the prototype</span>{bio ? <>.{" "}<span className="mt-1 block text-sm" data-biometrics-waits>{bio}</span></> : null}</>} error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} autoFocus /></Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

// ------------------------------------------------------------------ client: the questionnaire

function ClientPage() {
  const { id } = useParams();
  const actor = useActorId();
  useCaseWhere(id!, "Client questionnaire", !isClient(actor)); // BK-3: staff see the case's reference; the client's line is their own
  // BK-4c: "Act as Client A" was a literal id; the hand-off goes to this case's own client (Client B's case: Client B).
  const view = useApi<{ case: { client: string } }>(["runtime", "view", id, "agent", actor], !isClient(actor) && isOfficer(actor) ? `/runtime/cases/${id}/questionnaire?mode=agent` : null, { retry: noRetryOnRefusal });
  if (!isClient(actor)) return (
    <Notice title="This is the Client questionnaire">
      As the case officer, review and change answers on <Link className="text-text-link underline" to={`/cases/${id}`}>the case page</Link>.
      {view.data ? <HandOff className="mt-2" to={view.data.case.client} go={`/cases/${id}/questionnaire?from=${encodeURIComponent(actor)}`} handsCase={{ caseId: id!, from: actor }} next={<>{personOf(view.data.case.client)?.name ?? "The client"} answers this questionnaire.</>} data="client" /> : null}
    </Notice>
  );
  return <div className="flex flex-col gap-6"><Questionnaire caseId={id!} mode="sqr" /><FamilyStillNeeded caseId={id!} actor={actor} /></div>;
}

/** CP1-STILLNEEDED part 2: the family's open items on the client's questionnaire (GET /api/runtime/cases/:id/still-needed, under the
 *  view key so every save refreshes it; the same read as the portal). Review round 1 (#6434): shown on the overview only, in its
 *  column and after it (the page's title first, BIC-20; an opened part starts at the top of the screen, not below the list).
 *  An answer item opens its part of the questionnaire (`?part=N`: the client's view has parts, not tabs), found in the same
 *  view the questionnaire shows by the item's person and part title (the engine keys items `answer:<person>|<title>`, so a
 *  mother's and a father's parts of one section stay apart); a document is uploaded on the secure link. A long list starts
 *  folded (more than 5 items; the founder's answer on the length is open). */
function FamilyStillNeeded(props: { caseId: string; actor: string }) {
  // #6434 batch fix (P-502): on a part the list is not mounted at all, so its read is not under the view key there. Mounted,
  // every save's invalidation also waits for still-needed, which holds the saving control's `busy` (so its replacement is
  // disabled when it takes the focus: check_runtime_r1c "review M2" lost the focus to the page when still-needed answered last).
  const [sp] = useSearchParams();
  return sp.get("part") === null ? <FamilyStillNeededList {...props} /> : null;
}
function FamilyStillNeededList({ caseId, actor }: { caseId: string; actor: string }) {
  const needed = useApi<StillNeeded>(["runtime", "view", caseId, "still-needed", actor], `/runtime/cases/${caseId}/still-needed`, { retry: noRetryOnRefusal, refetchOnWindowFocus: true }); // a file sent on the secure link in another tab leaves on return
  const view = useCaseView(caseId, "sqr");
  const [sp] = useSearchParams(), from = sp.get("from"); // BK-4c: who handed the questionnaire over stays on the address
  const parts = view.data ? byPerson(view.data).sections : [];
  const partOf = ({ id, opens, person }: StillNeededItem) => {
    if (opens.kind !== "answers") return -1;
    const title = id.slice(id.indexOf("|") + 1);
    // A relative's part (`<person>/parent_1`) is listed under its person (engine/runtime/still-needed.ts answerItems).
    return parts.findIndex((s) => (s.subjectId === person.subject_id || s.subjectId.startsWith(`${person.subject_id}/`)) && (s.title ?? s.section) === title);
  };
  // Review m1: a person added in another session reaches the list on return before the questionnaire reads them; read it again.
  const unplaced = !!view.data && !!needed.data?.items.some((i) => i.kind === "answer" && partOf(i) < 0);
  React.useEffect(() => { if (unplaced) void view.refetch(); }, [unplaced, needed.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!needed.data) return null; // loading or refused: the questionnaire still works
  const list = <StillNeededList data={needed.data} headingId="client-still-needed" action={(i) => {
    if (i.kind !== "answer") return <span className="text-sm text-text-muted" data-still-needed-upload>{NEEDED.uploadOnLink}</span>;
    const n = partOf(i);
    return n < 0 ? <span className="text-sm text-text-muted" data-still-needed-unplaced>{NEEDED.inQuestionnaire}</span>
      : <Link className="min-h-11 content-center text-sm text-text-link underline" to={{ search: `?${new URLSearchParams({ part: String(n + 1), ...(from ? { from } : {}) })}` }} onClick={() => window.scrollTo({ top: 0 })} data-still-needed-open={i.person.subject_id}>{NEEDED.openPart}<span className="sr-only">: {i.person.label}, {i.label}</span></Link>;
  }} />;
  return <div className="mx-auto w-full max-w-xl">{needed.data.items.length > 5
    ? <FoldOut className="rounded-lg border border-border bg-surface px-3 py-2" data-still-needed-fold summaryClassName="min-h-11 content-center font-medium" summary={NEEDED.folded(needed.data.items.length)}>{list}</FoldOut>
    : list}</div>;
}

