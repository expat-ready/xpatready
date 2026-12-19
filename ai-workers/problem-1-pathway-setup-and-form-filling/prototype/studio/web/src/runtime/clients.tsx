// CS-K1s (R1.72, QA-593, P-560; brief design/build-lead-c-briefs/CS-K1s.md): the firm's clients on screen, so a won
// prospect's case opens on a person's click, never only through the API. /clients lists the firm's clients (search by
// name or client code, "Show more"); /clients/:id is one client: its header, the "Open a case?" card while FO-8's offer
// is open (program, principal applicant and representative of record, read-only, and one button), and its cases.
// These are staff routes (PF-4's bearer session and keys, as the case page's Decision and closing panel): every call goes
// through `staffApi`, never the Studio's simulated person. The server decides: agent/case:show to see, agent/case:create
// to open; another firm's client is 404. The menu entry is the case area's "Clients", beside "Cases".
// FO-13s part 2 (QA-610, R1.110): a person client's identity checks, read-only (they are recorded on the lead or prospect
// page, before the retainer is sent; FO-13s concept).
import * as React from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { useToast } from "@/lib/api";
import { personOf } from "@/lib/simulated-people";
import { cn } from "@/lib/utils";
import { Button, Field, Input, Notice, Pill, Select, Table } from "@/components/ui/controls";
import { TasksPanel } from "@/modules/platform/tasks/tasks-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Frame, PersonPicker, useWhere } from "@/components/frame";
import { staffApi, StaffApiError, useMe, useSessionEnd, useStaffToken } from "@/modules/platform/session";
import { SessionRestored, useFirmFrame } from "./session-restored";   // QA-1075; QA-1302
import { KindFilter, kindOf, kindWord, useListKind } from "./kind-filter";   // CORP-FILTERS (P-1040)
import { PlatformBanner } from "@/modules/platform/platform-banner";   // PF-114 part 2 (question 0)
import { PlatformFrame, SignInCard } from "@/modules/platform/frame";
import { SignedInElsewhere } from "@/modules/platform/signed-in-elsewhere";
import { ROLE_WORDS, type Me } from "@/modules/front-office/sales/contract";
import { CaseDecisionsView, ClientOfferView, CompanyContact, INVISIBLE, LONE, NewCaseOptionsView } from "../../../contracts/runtime";
import { IdentityCheckPanel } from "@/modules/front-office/compliance/identity/identity-panel";
import { ClientPortalAccessPanel } from "@/modules/platform/client-access/panel";   // PF-4ps (c), R1.62
import { ExportLine, ExportMoreMenu, PersonExportScope } from "@/modules/front-office/person-export/export-menu";
import { ClientNotesPanel, Timeline } from "./case-notes"; // CS-NT1t, CS-NT1n
import { FoldOut } from "@/components/fold-out";
import { NotFoundBody } from "@/components/not-found-page";   // IR-12 BR-6
import { LINK_FROM_WORDS, type LinkFromKind } from "./case-links";   // RQ-07 part 2
import { OpenLmiaFile } from "./lmia/open-file";   // CS-98s1a
const LmiaFilePage = React.lazy(() => import("./lmia/file-page").then((m) => ({ default: m.LmiaFilePage })));   // CS-98s1a: its own chunk

const SHOW = "agent/case:show", CREATE = "agent/case:create", EDIT = "agent/case:edit";
/** SALES-ROLE (P-1049): the client list's own key (the server's, features/clients.ts). Sales / Intake holds it without
 *  agent/case:show: the list only, its names as plain text (no page to open). */
const LIST = "agent/client:view.own";
const seesList = (keys: readonly string[]) => keys.includes(SHOW) || keys.includes(LIST);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** RQ-07 part 2: the link "New case from this case" asks for (the case page writes it in the address); null when none. */
type LinkPreset = { caseId: string; kind: LinkFromKind };
const presetOf = (p: URLSearchParams): LinkPreset | null => {
  const caseId = p.get("newCaseFrom") ?? "", kind = p.get("kind");
  return UUID.test(caseId) ? { caseId, kind: kind === "REAPPLICATION_OF" ? "REAPPLICATION_OF" : "RELATED" } : null;
};
/** The simulated client login that answers the questionnaire (the opening asks for one; the case dialog's default). */
const QUESTIONNAIRE_LOGIN = "user-P";
const KIND: Record<string, string> = { PERSON: "Person", COMPANY: "Company" };
const WON_VIA: Record<string, string> = { CONVERTED: "Convert to client", SIGNED_OFFLINE: "Retainer signed offline", E_SIGNED: "Retainer signed online" };
const SEARCH_HELP = "A name, or a client code such as CL-00012";
/** The search as the API takes it: no control or invisible characters (breaker m4), at most 200 characters (m3). */
const searchOf = (v: string) => v.replace(/[\p{Cc}\p{Cf}]/gu, "").trim().slice(0, 200);

const Line = z.object({ id: z.string(), number: z.string(), display_name: z.string(), display_kind: z.string() });
const ClientList = z.object({ clients: z.array(Line.extend({ cases: z.number() })), page: z.number(), page_size: z.number(), total: z.number(), corporate_offered: z.boolean().optional() });
type ClientRow = z.infer<typeof ClientList>["clients"][number];
const ClientView = Line.extend({ fo_person_id: z.string().nullable().optional(), contacts: z.array(CompanyContact).nullable().optional(), prospect_id: z.string().nullable().optional(), file_owner: z.object({ staff_id: z.string(), name: z.string() }).nullable(), viewer_actor_id: z.string().nullable(), cases: z.array(z.object({ id: z.string(), case_number: z.string() })) });

/** The case area's own menu: "Cases" and, for a person who may see cases, "Clients". Hidden from a signed-in staff member
 *  without agent/case:show (the server refuses them anyway); before sign-in it shows, and the page asks to sign in. */
export function CaseAreaNav() {
  const token = useStaffToken();
  const me = useMe();
  if (token && me.data && !seesList(me.data.keys)) return null;
  const item = ({ isActive }: { isActive: boolean }) => cn("inline-flex min-h-8 items-center rounded-lg px-2.5 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", isActive ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-text/5");
  return (
    <nav aria-label="Case area" className="flex shrink-0 items-center gap-1" data-case-area-nav>
      <NavLink to="/cases" className={item} data-nav="cases">Cases</NavLink>
      <NavLink to="/clients" className={item} data-nav="clients">Clients</NavLink>
    </nav>
  );
}

const MeCtx = React.createContext<Me | null>(null);

/** /clients/*: the case area's frame around the staff pages. */
export function ClientsApp() {
  return (
    <CaseStaffFrame>
      <Routes>
        <Route index element={<ClientListPage />} />
        <Route path="lmia-files/:id" element={<React.Suspense fallback={<Skeleton className="h-40 w-full" />}><LmiaFilePage /></React.Suspense>} />   {/* CS-98s1a: the LMIA file page */}
        <Route path=":id" element={<ClientPage />} />
        <Route path="*" element={<NotFoundBody back={{ to: "/clients", label: "Back to clients" }} />} />   {/* IR-12 BR-6 */}
      </Routes>
    </CaseStaffFrame>
  );
}

/** The case area's staff frame and sign-in (CS-98s1a: around the LMIA file page too, runtime/lmia/). */
export function CaseStaffFrame({ children }: { children: React.ReactNode }) {
  const firm = useFirmFrame();
  // QA-1302: signed in, the firm's own frame (its name, the signed-in person, Sign out, the Work and Settings menu), as
  // every firm page and the case area; it acts as the signed-in person and shows its own banner.
  if (firm) return <PlatformFrame keepsPage><SessionRestored>{/* QA-1075 */}<StaffOnly>{children}</StaffOnly></SessionRestored></PlatformFrame>;
  return (
    <Frame area="cases" title="Cases" home="/cases" staff controls={<><CaseAreaNav /><PersonPicker /></>}>
      <SessionRestored>{/* QA-1075 */}
      <StaffOnly>
        <PlatformBanner />
        {children}
      </StaffOnly>
      </SessionRestored>
    </Frame>
  );
}
/** The signed-in staff member inside CaseStaffFrame. */
export const useCaseMe = () => React.useContext(MeCtx)!;

/** A signed-in staff member who may see cases, else the sign-in card or the no-access page (never a blank one). */
function StaffOnly({ children }: { children: React.ReactNode }) {
  const token = useStaffToken();
  const because = useSessionEnd();
  const me = useMe();
  if (!token) return because === "SIGNED_IN_ELSEWHERE" ? <SignedInElsewhere /> : <SignInCard />;
  if (me.isError && !me.data) return <SignInCard failed={me.error instanceof StaffApiError ? me.error.message : "Could not check who is signed in."} />;
  if (!me.data) return <p role="status" className="text-sm text-text-muted" data-loading>Checking who is signed in…</p>;
  if (!seesList(me.data.keys)) return (
    <div className="mx-auto max-w-5xl space-y-4" data-no-access>
      <h1 className="text-2xl font-semibold">Clients</h1>
      <Notice tone="warn" title="Clients are for staff who can see cases" action={<Link className="whitespace-nowrap text-text-link underline" to="/cases">Back to cases</Link>}>
        Your role at your firm does not include seeing cases. Ask your firm's admin if you need it.
      </Notice>
    </div>
  );
  return <MeCtx.Provider value={me.data}>{children}</MeCtx.Provider>;
}

// ------------------------------------------------------------------ the list

function ClientListPage() {
  const token = useStaffToken();
  const opens = React.useContext(MeCtx)!.keys.includes(SHOW);   // SALES-ROLE: a client's page needs agent/case:show
  const [sp, setSp] = useSearchParams();
  // As the case list (A24-2): the search is kept in the address (?q=), so Back and a reload keep it; sent once typing stops.
  const q = searchOf(sp.get("q") ?? "");
  const [typed, setTyped] = React.useState(q);
  const wrote = React.useRef(q);
  React.useEffect(() => { if (q !== wrote.current) { wrote.current = q; setTyped(q); } }, [q]);
  React.useEffect(() => {
    // Only a changed search is written: a write of the same value, 300 ms after the list draws, would pull a move
    // already under way (a transition keeps this page mounted) back to /clients (REVIEW-SWEEP-NAV on #7592).
    const t = setTimeout(() => { const w = searchOf(typed); if (w === wrote.current) return; wrote.current = w; setSp((p) => { const n = new URLSearchParams(p); if (w) n.set("q", w); else n.delete("q"); return n; }, { replace: true }); }, 300);
    return () => clearTimeout(t);
  }, [typed, setSp]);
  // CORP-FILTERS (P-1040): All, Individuals (a Person) or Corporate (a Company), kept in the address (?kind=).
  const asked = kindOf(sp);
  const path = (page: number) => `/runtime/clients?${q ? `query=${encodeURIComponent(q)}&` : ""}${asked ? `kind=${asked}&` : ""}page=${page}`;
  const first = useQuery({ queryKey: ["pf", "clients", token, q, asked], retry: false, queryFn: async () => ClientList.parse(await staffApi(path(1))) });
  // Later pages belong to the session and the search they were loaded for; a new search or person drops them.
  const owner = `${token}|${asked ?? ""}|${q}`;
  const { kind, set: setKind, shown: kindShown } = useListKind(sp, setSp, first.data?.corporate_offered);
  const [kept, setKept] = React.useState<{ owner: string; rows: ClientRow[]; page: number; total: number } | null>(null);
  const more = kept?.owner === owner ? kept : null;
  const [loading, setLoading] = React.useState(false);
  const [moreError, setMoreError] = React.useState<string | null>(null);
  // Each client once, even when a client made meanwhile moves a row onto the next page.
  const rows = [...(first.data?.clients ?? []), ...(more?.rows ?? [])].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  // The newest page's count (breaker m2): clients made meanwhile count, never a stale "55 of 55".
  const total = Math.max(first.data?.total ?? 0, more?.total ?? 0);
  const lastPage = more?.page ?? 1;
  const hasMore = !!first.data && lastPage * first.data.page_size < total;
  async function showMore() {
    if (!hasMore || loading) return;
    setLoading(true); setMoreError(null);
    try {
      const page = ClientList.parse(await staffApi(path(lastPage + 1)));
      // Breaker m3 (round 2): the plan stopped offering the filter since page 1, so this page is every kind's: the list starts again.
      if (asked && page.corporate_offered === false) { setKept(null); await first.refetch(); return; }
      setKept((m) => ({ owner, rows: [...(m?.owner === owner ? m.rows : []), ...page.clients], page: lastPage + 1, total: page.total }));
    }
    catch (e) { setMoreError(e instanceof Error ? e.message : "Try again."); } finally { setLoading(false); }
  }
  const clear = () => { setTyped(""); setSp((p) => { const n = new URLSearchParams(p); n.delete("q"); return n; }, { replace: true }); };
  return (
    <div className="mx-auto max-w-5xl space-y-4" data-clients-list>
      <div><h1 className="text-2xl font-semibold">Clients</h1><p className="text-sm text-text-muted">{opens ? "Your firm's clients. A client is made when a prospect is won; open its case from the client's page." : "Your firm's clients. A client is made when a prospect is won."}</p></div>
      <div className="flex flex-wrap items-end gap-3">
        <form role="search" className="w-full max-w-md" onSubmit={(e) => e.preventDefault()}>
          <Field label="Search clients" hint={SEARCH_HELP}><Input type="search" value={typed} maxLength={200} onChange={(e) => setTyped(e.target.value)} placeholder="CL-00012" data-client-search /></Field>
        </form>
        {kindShown ? <div className="mb-6"><KindFilter kind={kind} set={setKind} label="Client type" /></div> : null}
      </div>
      {first.isLoading ? <Skeleton className="h-40 w-full" data-loading />
        : first.isError ? <Notice tone="danger" title={q ? "The search could not be run" : "Clients could not be loaded"} action={q ? <Button size="sm" variant="secondary" onClick={clear}>Clear search</Button> : <Button size="sm" variant="secondary" busy={first.isFetching} onClick={() => void first.refetch()}>Try again</Button>}>{first.error instanceof StaffApiError ? first.error.field("query") ?? first.error.message : "Try again in a moment."}</Notice>
        : !rows.length ? (q ? <Notice title={`No ${kindWord(kind)}client matches "${q}"`} action={<Button size="sm" variant="secondary" onClick={clear}>Clear search</Button>}>Search looks at the client's name and client code.</Notice>
          : kind ? <div data-kind-empty><Notice title={`No ${kindWord(kind)}clients yet`} action={<Button size="sm" variant="secondary" onClick={() => setKind(null)}>Show all clients</Button>}>{kind === "corporate" ? "A corporate client is a Company." : "An individual client is a Person."}</Notice></div>
          : <Notice title="No clients yet" action={<Link className="whitespace-nowrap text-text-link underline" to="/front-office/pipeline" data-empty-next>Open Prospects</Link>}>A client appears when a prospect is won.</Notice>)
        : <Table head={["Client code", "Name", "Person or Company", "Cases"]} label="Clients">{rows.map((c) => (
          <tr key={c.id} data-client-row={c.number}>
            <td className="whitespace-nowrap tabular-nums">{c.number}</td>
            <td>{opens ? <Link className="inline-flex min-h-6 items-center font-medium text-text-link [overflow-wrap:anywhere] hover:underline" to={`/clients/${c.id}`}>{c.display_name}</Link>
              : <span className="inline-flex min-h-6 items-center font-medium [overflow-wrap:anywhere]" data-client-name-only>{c.display_name}</span>}</td>
            <td>{KIND[c.display_kind] ?? c.display_kind}</td>
            <td className="tabular-nums" data-client-cases={c.cases}>{c.cases ? c.cases : <span className="whitespace-nowrap text-text-muted">None yet</span>}</td>
          </tr>))}</Table>}
      {moreError ? <Notice tone="danger" title="More clients could not be loaded">{moreError}</Notice> : null}
      {rows.length ? <div className="flex flex-wrap items-center gap-3 text-sm text-text-muted"><span role="status" data-client-count>{rows.length} of {total} {kindWord(kind)}client{total === 1 ? "" : "s"} shown{q ? ` for "${q}"` : ""}</span>{hasMore ? <Button size="sm" variant="secondary" busy={loading} onClick={() => void showMore()} data-show-more>Show more</Button> : null}</div> : null}
    </div>
  );
}

// ------------------------------------------------------------------ one client

function ClientPage() {
  const { id = "" } = useParams();
  const token = useStaffToken();
  const me = React.useContext(MeCtx)!;
  const client = useQuery({ queryKey: ["pf", "client", token, id], retry: false, queryFn: async () => ClientView.parse(await staffApi(`/runtime/clients/${encodeURIComponent(id)}`)) });
  const offer = useQuery({ queryKey: ["pf", "client-offer", token, id], retry: false, queryFn: async () => ClientOfferView.parse(await staffApi(`/runtime/clients/${encodeURIComponent(id)}/offer`)) });
  useWhere(client.data ? [{ label: "Clients", to: "/clients" }, { label: client.data.display_name }] : null);
  // RQ-07 part 2: arriving from "New case from this case", the panel opens with the link preset.
  const [params, setParams] = useSearchParams();
  const [link, setLink] = React.useState(() => presetOf(params));
  const [newCase, setNewCase] = React.useState(() => !!link);
  // Review r1 I-2: the preset leaves the address once read (the panel keeps it), so Back after Open never reopens a
  // ready-to-send panel with a fresh key.
  // UI-10 (Lead 21 on #7779): the client's tab may already be open, so this page stays mounted and "New case from this
  // case" only changes its address: a preset that arrives later opens the panel with its link too (state adjusted while
  // rendering, as React advises for a change of input; the effect below then clears the address).
  const asked = presetOf(params), askedKey = asked ? `${asked.caseId}:${asked.kind}` : "";
  const [seenAsk, setSeenAsk] = React.useState(askedKey);
  if (askedKey !== seenAsk) { setSeenAsk(askedKey); if (asked) { setLink(asked); setNewCase(true); } }
  React.useEffect(() => { if (params.has("newCaseFrom")) setParams({}, { replace: true }); }, [params, setParams]);
  const newCaseRef = React.useRef<HTMLButtonElement>(null);
  const backToButton = React.useRef(false);
  // Review r1 N1: once the panel has closed and New case is back on the page, the focus returns to it.
  React.useEffect(() => { if (!newCase && backToButton.current) { backToButton.current = false; newCaseRef.current?.focus(); } }, [newCase]);
  if (client.isLoading) return <div className="mx-auto max-w-5xl space-y-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-40 w-full" /></div>;
  if (client.error instanceof StaffApiError && client.error.status === 404) return (
    <div className="mx-auto max-w-5xl space-y-4" data-no-client><h1 className="text-2xl font-semibold">No such client</h1>
      <Notice title="This client is not one of your firm's">It may have been typed wrongly, or belong to another firm. <Link className="text-text-link underline" to="/clients">Back to clients</Link></Notice></div>
  );
  // SALES-ROLE (breaker m6): a refusal is not offered "Try again" (it could never work); the server's words say why.
  if (client.isError && client.error instanceof StaffApiError && client.error.status === 403) return <Notice tone="warn" title="You cannot open this client">{client.error.message}</Notice>;
  if (client.isError || !client.data) return <Notice tone="danger" title="This client could not be loaded" action={<Button size="sm" variant="secondary" busy={client.isFetching} onClick={() => void client.refetch()}>Try again</Button>}>{client.error instanceof Error ? client.error.message : "Try again."}</Notice>;
  const c = client.data;
  const o = offer.data;
  const mayOpen = !!o && !o.offer && (o.reason === "NO_OFFER" || o.reason === "USED") && me.keys.includes(CREATE);
  // A link needs agent/case:edit too (the server refuses it otherwise): without it the panel does not open by itself.
  const panel = newCase && mayOpen && (!link || me.keys.includes(EDIT));
  const closePanel = () => { backToButton.current = true; setNewCase(false); if (link) setLink(null); };
  return (
    <div className="mx-auto max-w-5xl space-y-5" data-client-page={c.number}>
      {/* PF-26s part 2 (R1.34): the client's (or past client's) person gets the lead's and prospect's More › Export personal data. */}
      <PersonExportScope personId={c.fo_person_id ?? null} name={c.display_name} number={c.number}>
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">{c.display_name}</h1>
            <p className="text-sm text-text-muted" data-client-line><span className="tabular-nums">{c.number}</span> · {KIND[c.display_kind] ?? c.display_kind} · File owner: {c.file_owner ? c.file_owner.name : "not set"}</p>
          </div>
          <ExportMoreMenu />
        </div>
        <ExportLine />
      </PersonExportScope>
      {c.contacts ? <CompanyContacts company={c.display_name} contacts={c.contacts} prospectId={c.prospect_id ?? null} /> : null}
      {offer.isLoading ? <Skeleton className="h-32 w-full max-w-2xl" />
        : offer.isError ? <Notice tone="danger" title="Whether a case is waiting to be opened could not be checked" action={<Button size="sm" variant="secondary" busy={offer.isFetching} onClick={() => void offer.refetch()}>Try again</Button>}>{offer.error instanceof Error ? offer.error.message : "Try again."}</Notice>
        : o?.offer ? <OfferCard clientId={c.id} clientName={c.display_name} offer={o.offer} canOpen={me.keys.includes(CREATE)} reread={() => { void offer.refetch(); void client.refetch(); }} refreshCases={() => void client.refetch()} />
        : o && (o.reason === "WITHDRAWN" || o.reason === "CHANGED") ? <Notice tone="warn" title="No case to open from this client now" className="max-w-2xl"><span data-offer-gone={o.reason}>{o.detail}</span></Notice>
        : null}
      {c.fo_person_id ? <div className="max-w-2xl"><IdentityCheckPanel personId={c.fo_person_id} name={c.display_name} me={me} readOnly /></div> : null}
      {c.fo_person_id ? <ClientPortalAccessPanel personId={c.fo_person_id} name={c.display_name} me={me} /> : null}
      {/* CS-98s1a (R1.98, concept CS-98-lmia r2 §1): an employer's LMIA file opens from its company client page. */}
      {c.display_kind === "COMPANY" && me.keys.includes(CREATE) ? <OpenLmiaFile clientId={c.id} company={c.display_name} /> : null}
      <section aria-labelledby="client-cases" className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="client-cases" className="text-lg font-semibold">Cases</h2>
          {/* RQ-03 (AG-7-78 r3): New case for a client the firm already has, once no "Open a case?" offer is waiting. */}
          {mayOpen && !panel ? <Button ref={newCaseRef} size="sm" variant="secondary" onClick={() => { if (link) setLink(null); setNewCase(true); }} data-new-case>New case</Button> : null}
        </div>
        {/* Review r1 N1: Cancel puts the focus back on New case, never on <body>. */}
        {panel ? <NewCasePanel key={link ? `${link.caseId}:${link.kind}` : "plain"} clientId={c.id} clientName={c.display_name} link={link} close={closePanel} done={() => { setNewCase(false); setLink(null); }} /> : null}
        {c.cases.length ? <ul className="space-y-1" aria-label={`${c.display_name}'s cases`}>{c.cases.map((k) => (
          <li key={k.id}><Link className="inline-flex min-h-6 items-center font-semibold tabular-nums text-text-link hover:underline" to={`/cases/${k.id}`} data-client-case={k.case_number}>{k.case_number}</Link></li>))}</ul>
          : <p className="text-sm text-text-muted" data-no-cases>{o && !o.offer && o.reason === "NO_OFFER" ? "This client has no cases yet, and no case waiting to be opened from a won prospect." : "No cases yet."}</p>}
      </section>
      {/* CS-NT1n (R1.76, QA-472): a note on the person, written here; it shows on the Timeline just below. */}
      <ClientNotesPanel clientId={c.id} />
      <TasksPanel record={{ type: "case_client", id: c.id }} />{/* PF-29f part p5 (BR-9) */}
      {/* CS-NT1t (R1.76): the person's own timeline: their notes, their cases' lines, their won prospect's. */}
      <section aria-labelledby="client-timeline" className="rounded-xl border border-border bg-surface-raised" data-client-timeline><Timeline path={`/runtime/clients/${c.id}/timeline`} heading={2} /></section>
    </div>
  );
}

type Offer = NonNullable<ClientOfferView["offer"]>;

/** FO-98c (S1; concept addendum-fo-98c.md r2): a company client's live contacts, one line per person with each role in
 *  the front office's words, read only (adding or ending a contact is the prospect page's, FO-4c). */
const rolesOf = (c: CompanyContact) => c.roles.map((r) => ROLE_WORDS[r] ?? r);
/** A contact's name as a person reads it ("(no name)" when none is on file), and whether it can name a principal applicant
 *  (the opening's 2 characters, counted as the card counts them; review r1 I1). */
const contactName = (c: CompanyContact) => c.name.trim() || "(no name)";
const canBePrincipal = (c: CompanyContact) => principalProblem(c.name.trim()) === null;   // break m4: the opening's own rules
function CompanyContacts({ company, contacts, prospectId }: { company: string; contacts: CompanyContact[]; prospectId: string | null }) {
  return (
    <section aria-labelledby="client-contacts" className="max-w-2xl space-y-2" data-client-contacts>
      <h2 id="client-contacts" className="text-lg font-semibold">Contacts</h2>
      {contacts.length ? <ul className="space-y-1.5" aria-label={`${company}'s contacts`}>{contacts.map((k) => (
        <li key={k.personId} className="flex flex-wrap items-center gap-2 text-sm" data-client-contact={k.personId}>
          <span className="font-medium [overflow-wrap:anywhere]">{contactName(k)}</span>{rolesOf(k).map((r) => <Pill key={r}>{r}</Pill>)}
        </li>))}</ul>
        : <p className="text-sm text-text-muted" data-no-contacts>No contact on file. {prospectId ? <Link className="text-text-link underline" to={`/front-office/prospects/${prospectId}`}>Add one on the prospect page.</Link> : "Add one on the prospect page."}</p>}
    </section>
  );
}

/** The opening's limits on a principal applicant's name (contracts/runtime.ts NewCase.principal: trimmed, 2 to 120, no
 *  control or invisible characters). The card counts characters (code points), never fewer than the server's own count,
 *  so a name the card lets through is not refused for its length (break report m2: one emoji or rare character). */
const PRINCIPAL_MIN = 2, PRINCIPAL_MAX = 120;
function principalProblem(name: string): string | null {
  const n = Array.from(name).length;
  if (n < PRINCIPAL_MIN) return `Type the principal applicant's name: at least ${PRINCIPAL_MIN} characters.`;
  if (n > PRINCIPAL_MAX) return `Keep the principal applicant's name to ${PRINCIPAL_MAX} characters.`;
  if (INVISIBLE.test(name) || /[\t\n\r]/.test(name) || LONE.test(name)) return "Remove the control or invisible characters from the name (they can come with a pasted name).";
  return null;
}

/** "Open a case?": what the opening pre-fills, read-only, and one button. The server pre-fills from the same offer (the
 *  body names only the questionnaire login, which the offer cannot know); a second click sends nothing.
 *  FO-8-f3 (Lead 34, #5309 q4): when the client's name is under the principal's 2 characters (the server cuts a longer
 *  one to 120 and pre-fills it, `principalNameOf`), the offer pre-fills no principal,
 *  so the card asks for one (a field with "Why we ask") and Open sends it; the API is unchanged (it takes the body's
 *  principal only when the offer has none, FO-8-f1). */
function OfferCard({ clientId, clientName, offer, canOpen, reread, refreshCases }: { clientId: string; clientName: string; offer: Offer; canOpen: boolean; reread: () => void; refreshCases: () => void }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const sending = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const [refusal, setRefusal] = React.useState<{ code: string | null; text: string } | null>(null);
  const [opened, setOpened] = React.useState(false);
  // A refusal that pressing again cannot change turns the button off (breaker m6: NO_CASE_USER too).
  const done = refusal?.code === "OFFER_USED" || refusal?.code === "OFFER_WITHDRAWN" || refusal?.code === "NO_CASE_USER";
  const alertRef = React.useRef<HTMLParagraphElement>(null);
  // Breaker m1: the refusal takes the focus, so a keyboard user is not left on <body> when the button turns off.
  React.useEffect(() => { if (refusal) alertRef.current?.focus(); }, [refusal]);
  const login = personOf(QUESTIONNAIRE_LOGIN)?.name ?? "the Sample client";
  // FO-98c (S2): a won company chooses its program (when the offer names none) and its principal applicant from its
  // contacts; the card branches on the client's kind (`offer.company`), never on principalName being null.
  const company = offer.company ?? null;
  // R1.72 (QA-1548): a person's offer with no program (a lead added by hand names none) chooses one too, from the same list.
  const choosePrograms = !offer.combination;
  const programs = (company ? company.programs : offer.programs) ?? [];
  const blocked = choosePrograms && !programs.length ? "No program can open a case yet. Ask whoever sets up programs to release one." : null;
  const noContact = !!company && !company.contacts.length;
  const [program, setProgram] = React.useState("");
  const [contact, setContact] = React.useState("");
  const [programError, setProgramError] = React.useState<string | null>(null);
  const [contactError, setContactError] = React.useState<string | null>(null);
  const programRef = React.useRef<HTMLSelectElement>(null), contactRef = React.useRef<HTMLSelectElement>(null);
  const programId = React.useId(), contactId = React.useId();
  // FO-8-f3: the field shows only where the button does (a reader without the create key sees "Not set", as before).
  const askName = !company && !offer.principalName && canOpen && !blocked;
  // Break m3: a chosen contact that is no longer on the list (ended, and the offer read again) is no longer chosen.
  const chosen = company?.contacts.some((k) => k.personId === contact && canBePrincipal(k)) ? contact : "";
  const [principal, setPrincipal] = React.useState("");
  const [nameError, setNameError] = React.useState<string | null>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const nameId = React.useId();
  // The card's refusal of the name takes the focus to the field once it is enabled (it is off while a request runs).
  React.useEffect(() => { if (nameError && !busy) nameRef.current?.focus(); }, [nameError, busy]);
  const trimmedClient = clientName.trim();
  const why = `The client's name, "${trimmedClient}", is shorter than the ${PRINCIPAL_MIN} to ${PRINCIPAL_MAX} characters a principal applicant's name needs. So the case cannot take the client's name as it is: type the principal applicant's name, and the case opens with it. The client's name is not changed.`;
  async function open() {
    if (sending.current || done) return;
    const name = principal.trim();
    // FO-98c: checked here first, in the server's words; the server checks again (BR-1, BR-3; R1.72 for a person).
    const pe = choosePrograms && !program ? "Choose a program." : null, ce = company && !chosen ? "Choose the principal applicant." : null;
    setProgramError(pe); setContactError(ce);
    if (pe || ce) setRefusal(null);
    if (pe) { programRef.current?.focus(); return; }
    if (ce) { contactRef.current?.focus(); return; }
    const problem = askName ? principalProblem(name) : null;
    if (problem) {
      // Checked here first, with the server's own rules, so a click does not end in its 400; the server checks again.
      setRefusal(null); setNameError(problem);
      nameRef.current?.focus();   // also when the same words are shown again
      return;
    }
    sending.current = true; setBusy(true); setRefusal(null);
    try {
      const made = await staffApi<{ id: string; case_number: string }>(`/runtime/clients/${encodeURIComponent(clientId)}/open-case`, { method: "POST", json: { clientActor: QUESTIONNAIRE_LOGIN, ...(askName ? { principal: { displayName: name } } : {}), ...(company ? { principalContactId: chosen } : {}), ...(choosePrograms ? { combinationId: program } : {}) } });
      for (const queryKey of [["runtime"], ["pf", "clients"], ["pf", "client"], ["pf", "client-offer"]]) void qc.invalidateQueries({ queryKey });
      toast.push({ tone: "ok", text: company ? `Case ${made.case_number} opened for ${clientName}.` : `Case ${made.case_number} opened` });
      // UI-10: the case opens in its own tab and this page stays behind it; the card goes away at once (the offer is used,
      // and the offer and client are read again), so Back shows no busy card and nothing is sent twice.
      setOpened(true);
      nav(`/cases/${made.id}`);
      return;
    } catch (e) {
      const code = e instanceof StaffApiError ? e.problem.code ?? null : null;
      // A refusal shows under the button in the server's words: the card applies the contract's rules for the name first
      // (`principalProblem`), so a 400 on the name is not expected (fresh review 1: the route's 400 carries `errors[]`, never
      // the `fields` the staff client reads).
      setRefusal({ code, text: e instanceof Error && e.message ? e.message : "The case could not be opened. Try again." });
      // The client was renamed meanwhile, so the offer now pre-fills a principal: read it again (review n1).
      if (code === "OFFER_CHANGED" || code === "PRINCIPAL_NOT_OFFERED" || code === "PRINCIPAL_NOT_A_CONTACT") reread();
      else if (code === "OFFER_USED") refreshCases();
    }
    sending.current = false; setBusy(false);
  }
  if (opened) return null;
  return (
    <section aria-labelledby="open-a-case" className="max-w-2xl rounded-xl border border-border border-l-4 border-l-primary bg-surface-raised p-4 shadow-sm" data-offer-card>
      <h2 id="open-a-case" className="text-lg font-semibold">Open a case?</h2>
      <p className="text-sm text-text-muted">This client was won{offer.prospectNumber ? <> from prospect <span className="tabular-nums">{offer.prospectNumber}</span></> : null} by {WON_VIA[offer.wonVia] ?? "a win"}. The case opens with these details.</p>
      <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
        {choosePrograms && !blocked && canOpen ? <>
          <dt className="text-text-muted sm:pt-2"><label htmlFor={programId}>Program</label></dt>
          <dd className="min-w-0 space-y-1.5" data-offer-program-ask>
            <Select ref={programRef} id={programId} value={program} disabled={busy || done} className="max-w-sm" aria-invalid={programError ? true : undefined} aria-describedby={`${programId}-hint${programError ? ` ${programId}-error` : ""}`}
              onChange={(e) => { setProgram(e.target.value); setProgramError(null); setRefusal((r) => (done ? r : null)); }} data-offer-program-select>
              <option value="">Choose a program</option>
              {programs.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
            <p id={`${programId}-hint`} className="text-xs text-text-muted">{company ? "The worker's application this case is for. The employer's own LMIA file comes later." : "The application this case is for. The prospect named none."}</p>
            {programError ? <p id={`${programId}-error`} role="alert" className="text-xs text-text-danger" data-offer-program-error>{programError}</p> : null}
          </dd>
        </> : <><dt className="text-text-muted">Program</dt><dd data-offer-program>{offer.combination?.label ?? <span className="text-text-muted">Not chosen on the prospect</span>}</dd></>}
        {company ? <>
          <dt className="text-text-muted sm:pt-2">{noContact || !canOpen ? "Principal applicant" : <label htmlFor={contactId}>Principal applicant</label>}</dt>
          <dd className="min-w-0 space-y-1.5" data-offer-principal-contact>
            {noContact ? <p className="text-sm" data-offer-no-contact>Add a contact on the prospect page first.</p>
              : !canOpen ? <span className="text-text-muted">Chosen from the company's contacts when the case is opened</span>
              : <>
                <Select ref={contactRef} id={contactId} value={chosen} disabled={busy || done} className="max-w-sm" aria-invalid={contactError ? true : undefined} aria-describedby={`${contactId}-hint${contactError ? ` ${contactId}-error` : ""}`}
                  onChange={(e) => { setContact(e.target.value); setContactError(null); setRefusal((r) => (done ? r : null)); }} data-offer-principal-select>
                  <option value="">Choose the principal applicant</option>
                  {company.contacts.map((k) => <option key={k.personId} value={k.personId} disabled={!canBePrincipal(k)} data-offer-contact-short={canBePrincipal(k) ? undefined : true}>{`${contactName(k)} · ${rolesOf(k).join(", ")}${canBePrincipal(k) ? "" : " (name too short to be a principal applicant)"}`}</option>)}
                </Select>
                <p id={`${contactId}-hint`} className="text-xs text-text-muted">A person, never the company: the worker this application is for. Not listed? Add them as a contact on the prospect page.</p>
                {contactError ? <p id={`${contactId}-error`} role="alert" className="text-xs text-text-danger" data-offer-principal-error>{contactError}</p> : null}
              </>}
          </dd>
        </> : askName ? <>
          <dt className="text-text-muted sm:pt-2"><label htmlFor={nameId}>Principal applicant</label></dt>
          <dd className="min-w-0 space-y-1.5" data-offer-principal-ask>
            <Input ref={nameRef} id={nameId} value={principal} autoComplete="off" disabled={busy || done} className="max-w-sm"
              aria-invalid={nameError ? true : undefined} aria-describedby={`${nameId}-hint${nameError ? ` ${nameId}-error` : ""}`}
              onChange={(e) => { setPrincipal(e.target.value); setNameError(null); setRefusal((r) => (done ? r : null)); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void open(); } }} data-offer-principal-input />
            <p id={`${nameId}-hint`} className="text-xs text-text-muted">Type the principal applicant's name, {PRINCIPAL_MIN} to {PRINCIPAL_MAX} characters.</p>
            {nameError ? <p id={`${nameId}-error`} role="alert" className="text-xs text-text-danger" data-offer-principal-error>{nameError}</p> : null}
            <FoldOut summary="Why we ask" className="text-xs text-text-muted" summaryClassName="inline-flex min-h-6 items-center rounded-sm text-text-link outline-none focus-visible:ring-2 focus-visible:ring-primary" data-offer-principal-why>
              <p className="mt-1 [overflow-wrap:anywhere]">{why}</p>
            </FoldOut>
          </dd>
        </> : <><dt className="text-text-muted">Principal applicant</dt><dd className="[overflow-wrap:anywhere]" data-offer-principal>{offer.principalName ?? <span className="text-text-muted">Not set</span>}</dd></>}
        <dt className="text-text-muted">Representative of record</dt><dd data-offer-representative>{offer.representative?.name ?? <span className="text-text-muted">Your firm's representative of record (the retainer names none)</span>}</dd>
        {/* Demo chrome, not for porting (review m2): the prototype's simulated client login the opening asks for. */}
        <dt className="text-text-muted">Client questionnaire login</dt><dd className="text-text-muted" data-demo-chrome>{login} <Pill>Simulated</Pill></dd>
      </dl>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        {!canOpen ? <p className="text-sm" data-offer-ask>Ask someone who can open cases.</p>
          : blocked ? <p className="text-sm text-text-muted" data-offer-blocked>{blocked}</p>
          : <Button onClick={() => void open()} busy={busy} disabled={done || noContact} title={noContact ? "The company has no contact to be the principal applicant: add one on the prospect page first." : undefined} data-open-case>Open the case <ArrowRight aria-hidden /></Button>}
        {refusal ? <p ref={alertRef} tabIndex={-1} role="alert" className="min-w-0 flex-1 text-sm text-text-danger outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-offer-refusal={refusal.code ?? "ERROR"}>{refusal.text}</p> : null}
      </div>
    </section>
  );
}

/** RQ-03 (AG-7-78 r3, AG-7-1 r1(b), r10): "New case" for an existing client. The program is chosen; the principal is the
 *  client's own name (typed only when that name is outside a principal's limits) or, for a company, one of its contacts;
 *  the server opens it through the same opening as every case (plan limit, conflict check, case number). One
 *  create-request key per panel, so a double click opens one case. A refusal shows in the server's words. */
function NewCasePanel({ clientId, clientName, link, close, done }: { clientId: string; clientName: string; link?: LinkPreset | null; close: () => void; done: () => void }) {
  const token = useStaffToken();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const options = useQuery({ queryKey: ["pf", "client-new-case", token, clientId], retry: false, queryFn: async () => NewCaseOptionsView.parse(await staffApi(`/runtime/clients/${encodeURIComponent(clientId)}/new-case`)) });
  const key = React.useRef(crypto.randomUUID());
  const sending = React.useRef(false);
  const [busy, setBusy] = React.useState(false);
  const [program, setProgram] = React.useState("");
  const [contact, setContact] = React.useState("");
  const [principal, setPrincipal] = React.useState("");
  const [kind, setKind] = React.useState<LinkFromKind>(link?.kind ?? "RELATED");   // RQ-07 part 2: preset, staff may change it
  // Break F1: the earlier case's number is read from the server (never from the address), so the panel and the toast
  // name the case the link is made to; one the person may not open names none (the server refuses its link).
  const source = useQuery({ queryKey: ["pf", "case-decisions", link?.caseId, token], enabled: !!token && !!link, retry: false,
    queryFn: async () => CaseDecisionsView.parse(await staffApi(`/runtime/cases/${encodeURIComponent(link!.caseId)}/decisions`)) });
  const fromNumber = link ? source.data?.case.caseNumber ?? null : null;
  const [fieldError, setFieldError] = React.useState<{ field: "program" | "contact" | "principal"; text: string } | null>(null);
  const [refusal, setRefusal] = React.useState<{ code: string | null; text: string } | null>(null);
  const ids = { program: React.useId(), contact: React.useId(), principal: React.useId(), kind: React.useId() };
  const programRef = React.useRef<HTMLSelectElement>(null), contactRef = React.useRef<HTMLSelectElement>(null), principalRef = React.useRef<HTMLInputElement>(null);
  const alertRef = React.useRef<HTMLParagraphElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { headingRef.current?.focus(); }, []);
  React.useEffect(() => { if (refusal) alertRef.current?.focus(); }, [refusal]);
  React.useEffect(() => { if (fieldError && !busy) ({ program: programRef, contact: contactRef, principal: principalRef })[fieldError.field].current?.focus(); }, [fieldError, busy]);
  const o = options.data;
  const contacts = o?.contacts ?? null;
  const askName = !!o && !contacts && !o.principalName;
  async function open() {
    if (sending.current || !o) return;
    const name = principal.trim();
    const problem = !program ? { field: "program" as const, text: "Choose a program." }
      : contacts && !contact ? { field: "contact" as const, text: "Choose the principal applicant." }
      : askName ? (() => { const p = principalProblem(name); return p ? { field: "principal" as const, text: p } : null; })() : null;
    setFieldError(problem); setRefusal(null);
    if (problem) return;
    sending.current = true; setBusy(true);
    try {
      const made = await staffApi<{ id: string; case_number: string }>(`/runtime/clients/${encodeURIComponent(clientId)}/cases`, { method: "POST", json: { combinationId: program, clientActor: QUESTIONNAIRE_LOGIN, idempotencyKey: key.current, ...(contacts ? { principalContactId: contact } : {}), ...(askName ? { principal: { displayName: name } } : {}), ...(link ? { linkFrom: { caseId: link.caseId, kind } } : {}) } });
      for (const queryKey of [["runtime"], ["pf", "clients"], ["pf", "client"], ["pf", "client-offer"]]) void qc.invalidateQueries({ queryKey });
      if (link) void qc.invalidateQueries({ queryKey: ["pf", "case-links"] });
      toast.push({ tone: "ok", text: link ? `Case ${made.case_number} opened for ${clientName}, linked to ${fromNumber ?? "the earlier case"}.` : `Case ${made.case_number} opened for ${clientName}.` });
      // UI-10: the new case opens in its own tab and this page stays behind it, so the panel closes (and its link goes)
      // before the move: Back shows the client page ready to use, with New case. The panel unmounts, so nothing is sent twice.
      done();
      nav(`/cases/${made.id}`);
      return;
    } catch (e) {
      const code = e instanceof StaffApiError ? e.problem.code ?? null : null;
      setRefusal({ code, text: e instanceof Error && e.message ? e.message : "The case could not be opened. Try again." });
    }
    sending.current = false; setBusy(false);
  }
  const describedBy = (f: "program" | "contact" | "principal") => `${ids[f]}-hint${fieldError?.field === f ? ` ${ids[f]}-error` : ""}`;
  const error = (f: "program" | "contact" | "principal") => fieldError?.field === f ? <p id={`${ids[f]}-error`} role="alert" className="text-xs text-text-danger" data-new-case-error={f}>{fieldError.text}</p> : null;
  return (
    <section aria-labelledby="new-case" className="max-w-2xl rounded-xl border border-border bg-surface-raised p-4 shadow-sm" data-new-case-panel>
      <h3 id="new-case" ref={headingRef} tabIndex={-1} className="text-base font-semibold outline-none">New case for {clientName}</h3>
      <p className="text-sm text-text-muted">The case opens on the program's latest release, with your firm's representative of record. It needs a recorded conflict check for this client.</p>
      {options.isLoading ? <Skeleton className="mt-3 h-24 w-full" />
        : options.isError || !o ? <Notice tone="danger" title="What a new case can open on could not be loaded" action={<Button size="sm" variant="secondary" busy={options.isFetching} onClick={() => void options.refetch()}>Try again</Button>}>{options.error instanceof Error ? options.error.message : "Try again."}</Notice>
        : !o.programs.length ? <Notice tone="warn" title="No program can open a case yet">Ask whoever sets up programs to release one.</Notice>
        : <dl className="mt-3 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="text-text-muted sm:pt-2"><label htmlFor={ids.program}>Program</label></dt>
          <dd className="min-w-0 space-y-1.5">
            <Select ref={programRef} id={ids.program} value={program} disabled={busy} className="max-w-sm" aria-invalid={fieldError?.field === "program" ? true : undefined} aria-describedby={describedBy("program")}
              onChange={(e) => { setProgram(e.target.value); setFieldError(null); setRefusal(null); }} data-new-case-program>
              <option value="">Choose a program</option>
              {o.programs.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
            <p id={`${ids.program}-hint`} className="text-xs text-text-muted">The application this case is for.</p>
            {error("program")}
          </dd>
          {contacts ? <>
            <dt className="text-text-muted sm:pt-2">{contacts.length ? <label htmlFor={ids.contact}>Principal applicant</label> : "Principal applicant"}</dt>
            <dd className="min-w-0 space-y-1.5">
              {!contacts.length ? <p data-new-case-no-contact>Add a contact on the prospect page first.</p> : <>
                <Select ref={contactRef} id={ids.contact} value={contact} disabled={busy} className="max-w-sm" aria-invalid={fieldError?.field === "contact" ? true : undefined} aria-describedby={describedBy("contact")}
                  onChange={(e) => { setContact(e.target.value); setFieldError(null); setRefusal(null); }} data-new-case-contact>
                  <option value="">Choose the principal applicant</option>
                  {contacts.map((k) => <option key={k.personId} value={k.personId} disabled={!canBePrincipal(k)}>{`${contactName(k)} · ${rolesOf(k).join(", ")}`}</option>)}
                </Select>
                <p id={`${ids.contact}-hint`} className="text-xs text-text-muted">A person, never the company: the worker this application is for.</p>
                {error("contact")}
              </>}
            </dd>
          </> : askName ? <>
            <dt className="text-text-muted sm:pt-2"><label htmlFor={ids.principal}>Principal applicant</label></dt>
            <dd className="min-w-0 space-y-1.5">
              <Input ref={principalRef} id={ids.principal} value={principal} autoComplete="off" disabled={busy} className="max-w-sm" aria-invalid={fieldError?.field === "principal" ? true : undefined} aria-describedby={describedBy("principal")}
                onChange={(e) => { setPrincipal(e.target.value); setFieldError(null); setRefusal(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void open(); } }} data-new-case-principal-input />
              <p id={`${ids.principal}-hint`} className="text-xs text-text-muted">The client's name cannot be a principal applicant's as it is: type it, {PRINCIPAL_MIN} to {PRINCIPAL_MAX} characters.</p>
              {error("principal")}
            </dd>
          </> : <><dt className="text-text-muted">Principal applicant</dt><dd className="[overflow-wrap:anywhere]" data-new-case-principal>{o.principalName}</dd></>}
          {/* RQ-07 part 2: the link the new case opens with; the kind preset from the earlier case, either may be chosen. */}
          {link ? <>
            <dt className="text-text-muted sm:pt-2"><label htmlFor={ids.kind}>Linked to {fromNumber ?? "the earlier case"}</label></dt>
            <dd className="min-w-0 space-y-1.5">
              <Select id={ids.kind} value={kind} disabled={busy} className="max-w-sm" aria-describedby={`${ids.kind}-hint`} onChange={(e) => { setKind(e.target.value === "REAPPLICATION_OF" ? "REAPPLICATION_OF" : "RELATED"); setRefusal(null); }} data-new-case-link-kind>
                {(["REAPPLICATION_OF", "RELATED"] as const).map((k) => <option key={k} value={k}>{LINK_FROM_WORDS[k]}</option>)}
              </Select>
              <p id={`${ids.kind}-hint`} className="text-xs text-text-muted">The new case is a re-application of the earlier one, or a related new matter. Both cases show the link.</p>
            </dd>
          </> : null}
          {/* Demo chrome, not for porting: the prototype's simulated client login the opening asks for. */}
          <dt className="text-text-muted">Client questionnaire login</dt><dd className="text-text-muted" data-demo-chrome>{personOf(QUESTIONNAIRE_LOGIN)?.name ?? "the Sample client"} <Pill>Simulated</Pill></dd>
        </dl>}
      <div className="mt-4 flex flex-wrap items-start gap-3">
        {o && o.programs.length && !(contacts && !contacts.length) ? <Button onClick={() => void open()} busy={busy} data-new-case-open>Open the case <ArrowRight aria-hidden /></Button> : null}
        <Button variant="secondary" onClick={close} disabled={busy} data-new-case-cancel>Cancel</Button>
        {refusal ? <p ref={alertRef} tabIndex={-1} role="alert" className="min-w-0 flex-1 basis-full text-sm text-text-danger outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-new-case-refusal={refusal.code ?? "ERROR"}>{refusal.text}</p> : null}
      </div>
    </section>
  );
}
