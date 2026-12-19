// FO-4 part 1 (concept r2 §4 screen 2, pattern Catalogue; BR-4, BR-5, BR-10; AG-2-13c, AG-2-86): Leads. Chips
// Unassigned leads · Mine · All open (Closed comes with Close and Reopen, part 2), a search over the rows shown, and a
// table; Take it on a lead nobody active owns. The chip is kept in the address (?view=), so Back returns to it.
// FO-4 part 2a (R1.30; AG-2-23 rule 1): filters by owner (under All open, for people who see colleagues' names) and by
// the day the lead arrived (the firm's zone, both days included), kept in the address like the sources.
import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ListFilter, MessageSquare, Plus, Search } from "lucide-react";
import { Button, Field, Input, Pill, Select, Table } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { FoldArrow } from "@/components/fold-out";
import { PageScaffold } from "@/components/frame";   // UI-1a: the page header (title, purpose line, actions)
import { cn } from "@/lib/utils";
import { can, KEY, LeadRows, READ_ONLY_REASON, seesUnassigned, words, type LeadRow } from "./contract";
import { AddLeadPanel } from "./add-lead-panel";
import { Loading } from "./loading";
import { useOwners } from "./prospect-actions";
import { DayInput, dayParam, rangeError, SourceFilter, useAddressSources } from "./source-filter";
import { SalesFrame, useStaff } from "./sales-frame";
import { staffApi, StaffApiError } from "./session";
import { useTakeIt } from "./take-it";
import { arrivedLabel, waitedLabel } from "./time";
import { useFirmZone } from "@/lib/firm-zone";
import { keepViewWords, useSavedList, ViewsMenu } from "@/modules/platform/saved-views";
import { MessageManyDialog } from "../automation/message-many-dialog";
import { KEYS as AUTOMATION_KEYS } from "../automation/contract";
const LEAD_WORDS = ["view", "source", "owner", "from", "to"] as const;   // PF-22s part 5: what a saved view of Leads keeps
type View = "unassigned" | "mine" | "all";
const CHIPS: { view: View; label: string }[] = [{ view: "unassigned", label: "Unassigned leads" }, { view: "mine", label: "Mine" }, { view: "all", label: "All open" }];
/** Review r2 N5: the list Message many sends to, said for each chip. */
const MM_CHIP: Record<View, string> = { unassigned: "unassigned leads", mine: "your open leads", all: "all open leads" };
const EMPTY: Record<View, string> = {
  unassigned: "No unassigned leads. New enquiries from your web form land here until someone takes them.",
  mine: "You have no open leads. Take one from Unassigned leads, or ask to be assigned one.",
  all: "No open leads.",
};
/** UI-5 (concept §2.3 Leads, §13 G12, G18): the list's one empty state, inside the table's own surface: a 40 px icon in a
 *  blue tint, what will appear, when or how (the words stay EMPTY's: copy is the copy batches'), and one secondary action,
 *  "Set up your web form", for a person who may set it up ("Add a lead" stays the header's one primary; Polaris [P3]). */
function NoLeads({ text, webForm }: { text: string; webForm: boolean }) {
  const [what, ...rest] = text.split(". ");
  return (
    <EmptyState data-empty className="rounded-none border-0 px-4 py-10 [&_[data-slot=empty-state-description]]:max-w-md [&_[data-slot=empty-state-title]]:font-heading [&_[data-slot=empty-state-title]]:text-base"
      icon={<span className="flex size-10 items-center justify-center rounded-full bg-tint-info text-text-link"><MessageSquare className="size-5" aria-hidden /></span>}
      title={what.replace(/\.$/, "")} titleLevel={2} description={rest.length ? rest.join(". ") : undefined}
      action={webForm ? <Button asChild variant="outline"><Link to="/front-office/settings/web-form" data-empty-web-form>Set up your web form</Link></Button> : undefined} />
  );
}
/** The bar's own message where no table stands (a failed source read, dates the wrong way round, a filter with no match). */
const Said = ({ children, ...rest }: React.ComponentProps<"p">) => <p className="px-4 py-8 text-center text-sm text-text-muted" {...rest}>{children}</p>;
export function useLeads(view: View, sources: string[] = [], enabled = true, more = "") {
  const q = sources.map((x) => `&source=${encodeURIComponent(x)}`).join("") + more;
  return useQuery({ enabled, queryKey: ["fo", "leads", view, ...(sources.length || more ? [sources, more] : [])], queryFn: async () => LeadRows.parse(await staffApi(`/front-office/leads?view=${view}${q}`)) });
}
function LeadsBody() {
  const me = useStaff(), zone = useFirmZone();
  const [params, setParams] = useSearchParams();
  // R1.32 (X-4, BR-10): a one-user firm sees no Unassigned leads, owner column, owner filter or Take it.
  const owners = useOwners(), solo = owners.settled && owners.oneUser;
  const chips = CHIPS.filter((c) => c.view !== "unassigned" || (seesUnassigned(me) && !solo));
  const asked = params.get("view") as View | null;
  const view: View = chips.some((c) => c.view === asked) ? asked! : chips[0].view;
  // The chip and the sources live in the address (?view=, ?source= once per source), so a reload or Back keeps both
  // (FO-4sf). Only sources the person has are kept: one typed into the address that they have not is dropped.
  const { known, choices, sources, blocked, ready } = useAddressSources(params);
  const day = (k: string) => dayParam(params, k);
  // The date fields show what is in the address as typed (review round 3: a year typed digit by digit passes through
  // 0002, 0020, 0202 before 2026); only a real day in 1900-2999 is sent or compared.
  const typed = { from: params.get("from") ?? "", to: params.get("to") ?? "" };
  // The owner filter is All open's (Mine and Unassigned leads already say whose); it is dropped with any other chip.
  const narrow = { owner: view === "all" && owners.choices.some((o) => o.staffId === params.get("owner")) ? params.get("owner")! : "", from: day("from"), to: day("to") };
  const go = (next: View, src: string[], n: typeof narrow = narrow) => {
    const p = keepViewWords(params, new URLSearchParams()); if (next !== chips[0].view) p.set("view", next); for (const x of src) p.append("source", x);
    if (n.owner && next === "all") p.set("owner", n.owner); if (n.from) p.set("from", n.from); if (n.to) p.set("to", n.to);
    setParams(p, { replace: true });
  };
  const saved = useSavedList("fo.sales.leads", "fo_person", LEAD_WORDS, params, "leads", ready && owners.settled ? { ...(asked === view ? { view } : {}), source: sources, owner: narrow.owner, from: narrow.from, to: narrow.to } : undefined);   // what the page applies, once its choices are known   // PF-22s part 5: custom-field words; a view that shows nothing
  const narrowQs = (["owner", "from", "to"] as const).filter((k) => narrow[k]).map((k) => `&${k}=${encodeURIComponent(narrow[k])}`).join(""), more = narrowQs + saved.qs;   // review r1: Clear owner and dates reads only its own words
  const toggle = (c: string) => go(view, sources.includes(c) ? sources.filter((x) => x !== c) : choices.filter((x) => x === c || sources.includes(x)));
  const [q, setQ] = React.useState("");
  // QA-572: a from day after the to day is said at the field and never sent; no list stands under it (break M1).
  const badRange = rangeError(narrow.from, narrow.to);
  // UI-5 (concept §2.3: "Source, Arrived from/to collapse into" one Filters button; TEAM-PATTERNS FilterLayout): the
  // filters open from the bar; a list already narrowed (a source, an owner, a date or a saved view in the address) shows
  // them open until the person closes them, so what narrows the list is not hidden on arrival.
  const narrowed = sources.length > 0 || !!narrowQs || !!typed.from || !!typed.to || [...keepViewWords(params, new URLSearchParams()).keys()].length > 0;
  // Once shown they stay until the person closes them: clearing the last filter never pulls the panel from under them.
  const [toggled, setToggled] = React.useState<boolean | null>(null);
  if (narrowed && toggled === null) setToggled(true);   // React's "state from props" pattern: set during render, no effect
  const filtersShown = toggled ?? narrowed;
  // Review r1 I1 (TEAM-PATTERNS FilterLayout: the filters that are on stay named): with Filters shut, a narrowed list says
  // what narrows it, in Message many's own words, so it never looks like the whole list.
  const filtersOn = [sources.length ? `from ${sources.map(words).join(" or ")}` : "", narrow.owner ? `owned by ${owners.name(narrow.owner)}` : "",
    typed.from || typed.to ? `arrived ${typed.from ? `from ${typed.from}` : ""}${typed.from && typed.to ? " " : ""}${typed.to ? `to ${typed.to}` : ""}` : "",
    saved.qs ? "with custom-field filters" : ""].filter(Boolean).join(", ");
  const rows = useLeads(view, sources, ready && !badRange && owners.settled && saved.ready && !saved.nothing, more);   // the chip is known first (re-review M1)
  const empty = view === "mine" && !can(me, KEY.edit) ? "You have no open leads." : EMPTY[view];
  const take = useTakeIt();
  // FO-4 Add a lead (R1.27, QA-606; AG-2-4 rule 10): shown only to people who may create a lead.
  const [adding, setAdding] = React.useState(false), [addKey, setAddKey] = React.useState(0), addButton = React.useRef<HTMLButtonElement>(null);
  const panel = (o: boolean) => { if (o) setAddKey((k) => k + 1); setAdding(o); if (!o) setTimeout(() => addButton.current?.focus(), 60); };
  const canTake = can(me, KEY.edit) && !owners.oneUser;
  // FO-12s (R1.36, BR-5; AG-2-90 rule 1): Message many on the list's own server filter. The search box and custom-field
  // filters are not part of that filter, so while they are in use the button is off and says why (challenge M1).
  // Review r1 I1: Message many sends to the list the person sees, so it is off whenever the page shows no list it can
  // send to (a view it cannot apply, sources that failed to load, the list not ready yet). Review r1 I2: a fresh dialog
  // on each open (key), so a preview never outlives a Cancel.
  const [messaging, setMessaging] = React.useState(false), [mmRound, setMmRound] = React.useState(0), mmButton = React.useRef<HTMLButtonElement>(null);
  const mmBlocked = saved.nothing || blocked || rows.isError ? "Message many sends to the list shown here, and no list is shown: change the view or the sources first."
    : q.trim() || saved.qs ? "Message many uses the view, source, owner and dates. Clear the search and custom-field filters to use it."
      : !ready || !saved.ready || !rows.data ? "Message many is on once the list has loaded." : null;
  const mmListWords = [MM_CHIP[view], sources.length ? `from ${sources.map(words).join(" or ")}` : "", narrow.owner ? `owned by ${owners.name(narrow.owner)}` : "", narrow.from || narrow.to ? `arrived ${narrow.from ? `from ${narrow.from}` : ""}${narrow.from && narrow.to ? " " : ""}${narrow.to ? `to ${narrow.to}` : ""}` : ""].filter(Boolean).join(", ");
  const mmFilter = { view, ...(sources.length ? { source: sources } : {}), ...(narrow.owner ? { owner: narrow.owner } : {}), ...(narrow.from ? { from: narrow.from } : {}), ...(narrow.to ? { to: narrow.to } : {}) };
  const needle = q.trim().toLowerCase();
  const shown = (rows.data ?? []).filter((l) => !needle || l.name.toLowerCase().includes(needle) || l.number.toLowerCase().includes(needle));
  // A lead with no active owner: none, or a deactivated one, shown "(Inactive) Name" (BR-4).
  const unowned = (l: LeadRow) => l.ownerStaffId === null || (l.owner ?? "").startsWith("(Inactive) ");
  if (!owners.settled) return <Loading label="Loading leads" />;
  const webForm = can(me, "agent/prospect:configure-form");
  return (
    <div className="mx-auto flex w-full max-w-[var(--page-max)] flex-col gap-4 md:gap-6">
      {/* UI-5 (concept §2.3 Leads, §8, §13 G12): the page header: purpose line, then "Message many" and the one primary,
          "Add a lead", last (first on a phone). The words stay today's: the copy batches change them (copy-audit rows 62-65). */}
      <PageScaffold title="Leads"
        intro={<>
          <p>People who showed interest. Take one to work it, or Engage it when it is a real opportunity.</p>
          {!can(me, KEY.edit) ? <p data-why-no-take className="mt-1 text-xs">{READ_ONLY_REASON}</p> : null}
          {can(me, AUTOMATION_KEYS.bulk) && mmBlocked ? <p id="mm-blocked" data-mm-blocked className="mt-1 text-xs">{mmBlocked}</p> : null}
        </>}
        actions={(can(me, AUTOMATION_KEYS.bulk) || can(me, KEY.create)) ? <>
          {can(me, AUTOMATION_KEYS.bulk) ? <Button ref={mmButton} variant="outline" data-mm-open disabled={!!mmBlocked || !!badRange} aria-describedby={mmBlocked ? "mm-blocked" : undefined} onClick={() => { setMmRound((n) => n + 1); setMessaging(true); }}>Message many</Button> : null}
          {can(me, KEY.create) ? <Button ref={addButton} data-add-lead-open onClick={() => panel(true)}><Plus aria-hidden />Add a lead</Button> : null}
        </> : undefined} />
      {/* UI-5 (§2.3, §13 G18; Polaris IndexTable in a card with its filters on top [P4]): one white surface holds the view
          switch, search and Filters, then the 44 px rows or the empty state; no section heading or padding around the table.
          The table keeps 640 px and scrolls sideways inside its surface on a phone (its region takes focus), so a name is
          never broken mid-word. */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface-raised" data-leads-surface>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4" data-leads-bar>
          <div role="group" aria-label="Which leads" className="inline-flex max-w-full flex-wrap overflow-hidden rounded-lg border border-border-strong" data-leads-views>
            {chips.map((c) => (
              <button key={c.view} type="button" aria-pressed={c.view === view} data-chip={c.view}
                onClick={() => go(c.view, sources)}
                className={cn("min-h-8 border-l border-border-strong px-3 text-sm outline-none first:border-l-0 focus-visible:relative focus-visible:ring-[3px] focus-visible:ring-ring/50", c.view === view ? "bg-selected font-semibold text-text-link" : "bg-surface-raised text-text hover:bg-text/5")}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <span className="sr-only">Search leads by name or number</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
              <Input type="search" className="pl-9" placeholder="Search by name or number" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <Button variant="outline" aria-expanded={filtersShown} aria-controls={filtersShown ? "lead-filters" : undefined} aria-describedby={!filtersShown && filtersOn ? "lead-filters-on" : undefined} data-lead-filters-toggle onClick={() => setToggled(!filtersShown)}><ListFilter aria-hidden />Filters<FoldArrow open={filtersShown} /></Button>
          </div>
        </div>
        {filtersShown ? (
          <div id="lead-filters" role="group" aria-label="Filters" className="flex flex-wrap items-end gap-3 border-t border-border px-4 py-3" data-lead-filters>
            <SourceFilter choices={choices} chosen={sources} toggle={toggle} clear={() => go(view, [])} failed={known.isError} retry={() => known.refetch()} legend="Show leads from these sources" />
            <ViewsMenu list="fo.sales.leads" kind="fo_person" keys={LEAD_WORDS} noun="leads" describe={(k, v) => (k === "owner" ? owners.name(v) : k === "source" ? words(v) : undefined)} />
            {view === "all" && !owners.oneUser && owners.choices.length ? <Field label="Owner"><Select value={narrow.owner} onChange={(e) => go(view, sources, { ...narrow, owner: e.target.value })}><option value="">Everyone</option>{owners.choices.map((o) => <option key={o.staffId} value={o.staffId}>{o.displayName}</option>)}</Select></Field> : null}
            <Field label="Arrived from" error={badRange} calm><DayInput value={typed.from} max={narrow.to || undefined} onDay={(v) => go(view, sources, { ...narrow, to: typed.to, from: v })} /></Field>
            <Field label="Arrived to"><DayInput value={typed.to} min={narrow.from || undefined} onDay={(v) => go(view, sources, { ...narrow, from: typed.from, to: v })} /></Field>
            {narrowQs ? <Button variant="link" size="sm" data-clear-filters onClick={() => go(view, sources, { owner: "", from: "", to: "" })}>Clear owner and dates</Button> : null}
          </div>
        ) : filtersOn ? (
          <p id="lead-filters-on" className="border-t border-border px-4 py-2 text-sm text-text-muted" data-lead-filters-on>Showing leads {filtersOn}.</p>
        ) : null}
        <div className="border-t border-border" data-leads-body>
          {blocked ? <Said data-source-blocked>The leads from {sources.map(words).join(" or ")} are not shown because the sources could not be loaded. Use Try again beside Source, or choose All sources.</Said>
            : saved.nothing ? <Said data-empty data-view-nothing role="status">{saved.nothing}</Said>
            : badRange ? <Said data-empty role="status">Change the dates to see the leads: the from date must be on or before the to date.</Said>
            : rows.isPending ? <div className="p-4"><Loading label="Loading leads" /></div>
            : rows.isError ? <p role="alert" className="px-4 py-8 text-center text-sm text-text-danger">{rows.error instanceof StaffApiError ? rows.error.message : "Could not load the leads."} <Button variant="link" size="sm" onClick={() => rows.refetch()}>Try again</Button></p>
              : !rows.data.length && sources.length ? <Said data-empty role="status">No leads from {sources.map(words).join(" or ")} here. Choose All sources to see every lead.</Said>
              : !rows.data.length && (narrowQs || saved.qs) ? <Said data-empty role={more ? "status" : undefined}>{narrowQs ? "No leads match the owner and dates chosen." : "No leads match these filters."}</Said>
              : !rows.data.length ? <NoLeads text={empty} webForm={webForm} />
                : !shown.length ? <Said role="status">No lead matches “{q.trim()}”{sources.length ? ` among ${sources.map(words).join(" or ")}` : ""}.</Said>
                  : (
                    <Table className="rounded-none border-0 [&_table]:min-w-[40rem] [&_td]:h-11 [&_td]:align-middle" label={`Leads: ${CHIPS.find((c) => c.view === view)!.label}`} head={["Lead", "Interested in", "Source", ...(owners.oneUser ? [] : ["Owner"]), view === "unassigned" ? "Waited" : "Arrived", ""]}>
                    {shown.map((l) => (
                      <tr key={l.id} data-lead-row={l.number}>
                        <td>
                          <Link to={`/front-office/leads/${l.id}`} state={{ from: view }} className="font-medium text-text-link hover:underline [overflow-wrap:anywhere]">{l.name}</Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-text-muted">
                            <span>{l.number}</span>
                            {!l.ownerStaffId && l.handedFrom ? <span data-handed-from>{`From ${l.handedFrom}`}</span> : null}
                            {l.possibleMatch ? <Pill tone="info" title="Someone with the same email or phone is already on file. Open the lead to see who.">Possible match</Pill> : null}
                            {l.fixNumber ? <Pill tone="warn" title="The phone number could not be read. Open the lead to fix it.">Fix number</Pill> : null}
                          </div>
                        </td>
                        <td>{l.interestedIn ?? <span className="text-text-muted">Not given</span>}</td>
                        <td>{words(l.source)}</td>
                        {owners.oneUser ? null : <td data-owner>{l.owner ?? <span className="text-text-muted">Nobody</span>}</td>}
                        <td title={view === "unassigned" ? "Time since the enquiry arrived." : undefined}>{view === "unassigned" ? waitedLabel(l.arrivedAt) : arrivedLabel(l.arrivedAt, zone)}</td>
                        <td className="text-right">
                          {canTake && unowned(l) ? <Button size="sm" variant="outline" busy={take.isPending && take.variables?.id === l.id} aria-label={`Take it: ${l.name}, ${l.number}`} onClick={() => take.mutate(l)}>Take it</Button> : null}
                        </td>
                      </tr>
                    ))}
                    </Table>
                  )}
        </div>
      </div>
      <AddLeadPanel key={addKey} open={adding} onOpenChange={panel} />
      {can(me, AUTOMATION_KEYS.bulk) ? <MessageManyDialog key={mmRound} open={messaging} onOpenChange={setMessaging} filter={mmFilter} listWords={`${mmListWords}, as this page lists them`} returnFocus={() => mmButton.current} /> : null}
    </div>
  );
}
export function LeadsPage() {
  return <SalesFrame crumbs={[{ label: "Leads" }]}><LeadsBody /></SalesFrame>;
}
