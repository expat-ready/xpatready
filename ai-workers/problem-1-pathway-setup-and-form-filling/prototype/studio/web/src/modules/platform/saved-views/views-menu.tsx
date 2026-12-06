// PF-22s part 5 (R1.95; concept #3862 frames B-J and M, as Lead 14 approved it 4 Dec; AG-2-23 rules 5, 6, 9, failure
// states and edge cases; BR-11..BR-16): the Views menu on a list's filter bar. "Save current filters as a view…", "Your
// views" and "Shared with the firm", each row with its actions (Rename, Replace with current filters, Share with the
// firm, Delete) for whoever may change it (their own; a shared one with the list's share key, P-896 (5) and Lead 14's
// answer to question 3); the view applied as a chip that says when the filters changed (Replace view, Save as a new view,
// Discard changes); the parts of a view that no longer apply, named (frame G); a shared view's line for a person who sees
// only their own (frame H); a stale change refused with the words to reload (409); on the Board, a view with any part
// but sources opens the List and says so (frame M, challenge M1). The custom-field filter ("More filters", frames K, L)
// is `more-filters.tsx`. A screen embeds it in one line; the server decides who sees what.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Panel, Pill } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { staffApi, StaffApiError, useMe } from "../session";
import { addressOf, CF, cfWords, filterOf, OPENED, requestId, SAVED, sameFilter, type Filter, type SavedView } from "./contract";
import { activeView, cfParts, useCustomFields, useSavedViews, viewsKey } from "./hooks";
import { MoreFilters } from "./more-filters";

const VIEW_ALL = "agent/prospect:view.all";
const LABEL: Record<string, string> = { view: "Leads", stage: "Stage", owner: "Owner", from: "From", to: "To", source: "Source" };
const LEAD_CHIP: Record<string, string> = { unassigned: "Unassigned leads", mine: "Mine", all: "All open" };
export type ViewsMenuProps = {
  /** The list's name on SavedViewPort (fo.sales.leads, fo.pipeline.individual). */
  list: string;
  /** The record kind its custom fields belong to (fo_person, fo_prospect). */
  kind: string;
  /** The list's own address words a view keeps (custom-field words are added). */
  keys: readonly string[];
  /** "leads" or "prospects", for the words. */
  noun: string;
  /** The screen's own address words kept under a view (the Pipeline List's view=list; FO-4c: the Pipeline's type=CORPORATE, on the Board too). */
  base?: Record<string, string>;
  /** The Board: a view with any part but sources opens the List (frame M). */
  board?: boolean;
  /** A part's value in plain words (a stage's label, an owner's name); undefined: the value as stored. */
  describe?: (key: string, value: string) => string | undefined;
};
type Problemish = { code?: string; detail?: string };
const problemOf = (e: unknown): Problemish => (e instanceof StaffApiError ? { code: (e.problem as { code?: string }).code, detail: e.message } : { detail: "Could not reach the server. Try again." });
const valuesOf = (v: unknown) => (Array.isArray(v) ? v.map(String) : [String(v)]);

export function ViewsMenu({ list, kind, keys, noun, base = {}, board = false, describe }: ViewsMenuProps) {
  const [params, setParams] = useSearchParams();
  const me = useMe().data;
  const qc = useQueryClient();
  const views = useSavedViews(list);
  const cfFields = useCustomFields(kind).data;   // a custom-field part said by its label (review r1 Nit)
  // The filters now applied: a cf word the page refused (frame L) is not saved with them (break r1 m2).
  const refused = new Set(cfParts(params, cfFields).filter((p) => p.problem).map((p) => p.word));
  const current: Filter = Object.fromEntries(Object.entries(filterOf(params, board ? ["source"] : keys)).filter(([k]) => !refused.has(k)));
  const active = activeView(views.data, params);
  const changed = !!active && !sameFilter(current, active.applies);
  // A Board address naming a view with any part but sources (typed or bookmarked) opens the List, as Views does (fresh review Nit).
  const listOnly = board && !!active && Object.keys(active.applies).some((k) => k !== "source");
  React.useEffect(() => { if (listOnly && active) setParams(addressOf(active.applies, { view: "list", [OPENED]: "board" }, active.id), { replace: true }); }, [listOnly, active, setParams]);
  const [open, setOpen] = React.useState(false), [find, setFind] = React.useState(""), [rowMenu, setRowMenu] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false), [renaming, setRenaming] = React.useState<SavedView | null>(null), [sharing, setSharing] = React.useState<SavedView | null>(null), [deleting, setDeleting] = React.useState<SavedView | null>(null);
  const [opened, setOpened] = React.useState(0);   // a fresh Save panel and Rename field each time (keys)
  const [said, setSaid] = React.useState(""), [failed, setFailed] = React.useState<Problemish | null>(null);
  const button = React.useRef<HTMLButtonElement>(null), pop = React.useRef<HTMLDivElement>(null);
  const close = React.useCallback((focus = true) => { setOpen(false); setRowMenu(null); setFind(""); if (focus) setTimeout(() => button.current?.focus(), 0); }, []);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close(false); };
    // Escape closes back to Views wherever the focus is (on Views itself after a click, or inside the menu).
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog]")) { e.stopPropagation(); close(); } };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open, close]);
  const words = (f: Record<string, unknown>) => Object.entries(f).filter(([k]) => !CF.test(k)).map(([k, v]) => `${LABEL[k] ?? k} ${k === "from" || k === "to" ? "" : "is "}${valuesOf(v).map((x) => (k === "view" ? LEAD_CHIP[x] ?? x : describe?.(k, x) ?? x)).join(" or ")}`.replace("  ", " "))
    .concat(Object.keys(f).filter((k) => CF.test(k)).map((k) => { const field = cfFields?.find((x) => x.key === k.slice(3)); return `${field?.label ?? k.slice(3).replace(/_/g, " ")} is ${cfWords(field, valuesOf(f[k]))}`; }));
  const done = (text: string) => { setSaid(text); setFailed(null); void qc.invalidateQueries({ queryKey: viewsKey(list) }); };
  const fail = (e: unknown) => { setFailed(problemOf(e)); void qc.invalidateQueries({ queryKey: viewsKey(list) }); };

  /** Applies a view: the Board keeps only a sources-only view; any other part opens the List (frame M). */
  const apply = (v: SavedView) => {
    close();
    setFailed(null); setSaid("");
    const other = Object.keys(v.applies).filter((k) => k !== "source");
    if (board && other.length) { setParams(addressOf(v.applies, { ...base, view: "list", [OPENED]: "board" }, v.id)); return; }
    setParams(addressOf(v.applies, base, v.id));
  };
  /** The words the Board keeps (FO-4c: type=CORPORATE), without the List's own view=list. */
  const boardBase = base ? Object.fromEntries(Object.entries(base).filter(([k]) => k !== "view")) : undefined;
  const clearView = () => { close(); setParams(addressOf({}, base)); };
  const change = useMutation({
    mutationFn: async ({ v, body }: { v: SavedView; body: Record<string, unknown>; say: string }) => staffApi<SavedView>(`/platform/saved-views/${v.id}`, { method: "PATCH", json: { ...body, version: v.version } }),
    onSuccess: (_r, { say }) => done(say), onError: fail,
  });
  const remove = useMutation({
    mutationFn: async (v: SavedView) => staffApi(`/platform/saved-views/${v.id}?version=${encodeURIComponent(v.version)}`, { method: "DELETE" }),
    onSuccess: (_r, v) => { done(`Deleted “${v.name}”.`); if (params.get(SAVED) === v.id) setParams(addressOf(current, base)); setDeleting(null); }, onError: (e) => { setDeleting(null); fail(e); },
  });
  const replace = (v: SavedView) => { close(); change.mutate({ v, body: { filter: current }, say: `“${v.name}” now holds the current filters.` }); };

  const all = [...(views.data?.personal ?? []), ...(views.data?.shared ?? [])];
  const needle = find.trim().toLocaleLowerCase();
  const plain = (x: string) => x.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();   // "istanbul" finds "İstanbul" (break r1 m3)
  const match = (v: SavedView) => !needle || v.name.toLocaleLowerCase().includes(needle) || plain(v.name).includes(plain(needle));
  const sub = (v: SavedView) => (v.shared ? `Shared · made by ${v.createdBy.active ? v.createdBy.name : "a former staff member"}` : "Yours");
  const row = (v: SavedView) => {
    const mayChange = v.canChange, on = v.id === active?.id;
    return (
      <li key={v.id} data-view-row={v.name}>
        <div className={cn("flex items-center gap-1 rounded-lg", on && "bg-primary/5")}>
          <button type="button" data-apply-view aria-current={on ? "true" : undefined} onClick={() => apply(v)} className="min-h-9 flex-1 rounded-lg px-2 py-1 text-left text-sm outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <span className="block font-medium [overflow-wrap:anywhere]">{on ? "✓ " : ""}{v.name}</span>
            <span className="block text-xs text-text-muted">{sub(v)}{v.droppedLine ? ` · ${v.droppedLine}` : ""}</span>
          </button>
          {mayChange ? <Button variant="ghost" size="sm" aria-expanded={rowMenu === v.id} aria-label={`Actions for the view ${v.name}`} data-view-actions onClick={() => setRowMenu(rowMenu === v.id ? null : v.id)}>⋯</Button> : null}
        </div>
        {rowMenu === v.id ? (
          <div role="group" aria-label={`Actions for the view ${v.name}`} className="ml-2 flex flex-col items-start border-l border-border pl-2">
            <Button variant="link" size="sm" onClick={() => { close(false); setRenaming(v); }}>Rename…</Button>
            <Button variant="link" size="sm" disabled={!Object.keys(current).length} onClick={() => replace(v)}>Replace with current filters</Button>
            {!v.shared && views.data?.canShare ? <Button variant="link" size="sm" onClick={() => { close(false); setSharing(v); }}>Share with the firm…</Button> : null}
            <Button variant="link" size="sm" className="text-text-danger" onClick={() => { close(false); setDeleting(v); }}>Delete…</Button>
          </div>
        ) : null}
      </li>
    );
  };
  const section = (title: string, items: SavedView[]) => (items.filter(match).length ? (
    <section aria-label={title}><h3 className="px-2 pb-1 pt-2 text-xs font-semibold text-text-muted">{title}</h3><ul className="flex flex-col gap-0.5">{items.filter(match).map(row)}</ul></section>
  ) : null);
  const otherParts = active ? Object.keys(active.applies).filter((k) => k !== "source") : [];

  return (
    <>
      <div className="relative" data-views-menu={list}>
        <Button ref={button} variant="outline" size="sm" className="h-auto min-h-8 max-w-full whitespace-normal py-1 text-left" aria-expanded={open} aria-controls={`views-${list}`} data-views-open onClick={() => (open ? close() : setOpen(true))}
          onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); setTimeout(() => pop.current?.querySelector<HTMLElement>("button:not([disabled]), input")?.focus(), 0); } }}>
          <span className="[overflow-wrap:anywhere]">{active ? `▾ Views: ${active.name}` : "▾ Views"}</span>
        </Button>
        {open ? (
          <div ref={pop} id={`views-${list}`} role="region" aria-label="Saved views" data-views-pop tabIndex={-1}
            onKeyDown={(e) => {   // ↑/↓ move between the menu's buttons (frame B's keyboard)
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              const items = [...(pop.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input") ?? [])], i = items.indexOf(document.activeElement as HTMLElement);
              if (!items.length) return; e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
            }}
            className="absolute left-0 top-full z-30 mt-1 flex max-h-[70vh] w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-1 overflow-y-auto rounded-xl border border-border bg-surface-raised p-2 shadow-lg">
            <Button variant="ghost" size="sm" className="justify-start" data-save-view-open disabled={!Object.keys(current).length} onClick={() => { close(false); setOpened((n) => n + 1); setSaving(true); }}>Save current filters as a view…</Button>
            {!Object.keys(current).length ? <p className="px-2 text-xs text-text-muted">Choose a filter first.</p> : null}
            {views.isPending ? <p className="px-2 py-2 text-sm text-text-muted">Loading your views…</p>
              : views.isError ? <p role="alert" className="px-2 py-2 text-sm text-text-danger">Could not load your views. <Button variant="link" size="sm" onClick={() => views.refetch()}>Try again</Button> <span className="block text-xs text-text-muted">The filters still work.</span></p>
                : !all.length ? <p data-no-views className="px-2 py-2 text-sm text-text-muted">No saved views yet. Set the filters you use often, then save them here to come back in one click.</p>
                  : (
                    <>
                      {all.length >= 10 ? <label className="px-2"><span className="sr-only">Find a view</span><Input type="search" placeholder="Find a view" value={find} onChange={(e) => setFind(e.target.value)} /></label> : null}
                      {section("Your views", views.data.personal)}
                      {section("Shared with the firm", views.data.shared)}
                      {needle && !all.some(match) ? <p role="status" className="px-2 text-sm text-text-muted">No view is called “{find.trim()}”.</p> : null}
                    </>
                  )}
            {active ? <><hr className="my-1 border-border" /><Button variant="ghost" size="sm" className="justify-start" data-no-view onClick={clearView}>No view: show the default list</Button></> : null}
          </div>
        ) : null}
      </div>
      {active && changed ? (
        <div className="flex flex-wrap items-center gap-2" data-view-changed>
          <Pill tone="warn">● Changed</Pill>
          {active.canChange ? <Button variant="outline" size="sm" busy={change.isPending} disabled={!Object.keys(current).length} onClick={() => replace(active)}>Replace view</Button> : null}
          <Button variant="outline" size="sm" disabled={!Object.keys(current).length} onClick={() => { setOpened((n) => n + 1); setSaving(true); }}>Save as a new view</Button>
          <Button variant="link" size="sm" data-discard onClick={() => apply(active)}>Discard changes</Button>
        </div>
      ) : null}
      <MoreFilters kind={kind} board={board} />
      <div className="flex w-full basis-full flex-col gap-2 empty:hidden" data-view-lines aria-live="polite">
        {said ? <p role="status" data-view-said className="text-sm text-text-ok">{said}</p> : null}
        {failed ? (
          <Notice tone={failed.code === "STALE_VERSION" ? "warn" : "danger"} title={failed.code === "STALE_VERSION" ? "Changed since you opened it" : "The view was not changed"}
            action={failed.code === "STALE_VERSION" ? <Button variant="outline" size="sm" data-reload-views onClick={() => { setFailed(null); void views.refetch(); }}>Reload</Button> : undefined}>
            <span data-view-failed>{failed.detail}</span>
          </Notice>
        ) : null}
        {params.get(SAVED) && views.isError ? <Notice tone="danger" title="Your saved views could not be loaded" action={<Button variant="outline" size="sm" onClick={() => views.refetch()}>Try again</Button>}>The view in the address is not applied, so the list shows nothing until it loads.</Notice> : null}
        {params.get(SAVED) && views.isSuccess && !active ? <Notice tone="warn" title="That saved view is not available">It was deleted, or it is another person's view. The filters in the address still apply.</Notice> : null}
        {active && !changed && active.dropped.length ? (
          <Notice tone="warn" title={active.droppedLine ?? ""} action={active.canChange && !active.empty ? <Button variant="outline" size="sm" onClick={() => replace(active)}>Replace the view to drop it</Button> : undefined}>
            <span data-view-dropped>{active.dropped.map((d) => d.label).join(" ")} {active.empty ? "" : "The other filters are applied."}</span>
          </Notice>
        ) : null}
        {active && active.shared && active.createdBy.id !== me?.staffId ? <p data-view-own className="text-sm text-text-muted">This view shows only the {noun} you may see.{me && !me.keys.includes(VIEW_ALL) ? ` It was shared by ${active.createdBy.active ? active.createdBy.name : "a former staff member"}; your role shows your own ${noun}.` : ""}</p> : null}
        {!board && params.get(OPENED) === "board" && active ? (
          <Notice tone="info" title="Opened in the List" action={<Button variant="outline" size="sm" data-back-to-board onClick={() => setParams(addressOf({ source: active.applies.source ?? [] }, boardBase))}>Back to the Board</Button>}>
            <span data-opened-in-list>This view filters by {otherParts.map((k) => (CF.test(k) ? "a custom field" : (LABEL[k] ?? k).toLowerCase())).filter((x, i, a) => a.indexOf(x) === i).join(" and ")}, which the Board does not show.</span>
          </Notice>
        ) : null}
      </div>
      <SaveViewPanel key={`save-${opened}`} open={saving} onOpenChange={setSaving} list={list} filter={current} parts={words(current)} canShare={!!views.data?.canShare} board={board}
        onSaved={(v) => { done(`Saved “${v.name}”.`); setParams(addressOf(current, base, v.id)); }} returnFocus={() => button.current} />
      <NameDialog key={renaming?.id ?? "none"} view={renaming} onClose={() => setRenaming(null)} returnFocus={() => button.current}
        onSave={(v, name) => { setRenaming(null); change.mutate({ v, body: { name }, say: `Renamed to “${name.trim()}”.` }); }} />
      <Dialog open={!!sharing} onOpenChange={(o) => { if (!o) setSharing(null); }} title={`Share “${sharing?.name ?? ""}” with the firm?`} returnFocus={() => button.current}
        footer={<><Button variant="outline" onClick={() => setSharing(null)}>Keep it personal</Button><Button data-confirm-share onClick={() => { const v = sharing!; setSharing(null); change.mutate({ v, body: { shared: true }, say: `“${v.name}” is shared with the firm.` }); }}>Share view</Button></>}>
        <p className="text-sm">Everyone in the firm will see it under Shared with the firm. A shared view never shows anyone more than they may already see.</p>
      </Dialog>
      <Dialog open={!!deleting} onOpenChange={(o) => { if (!o) setDeleting(null); }} title={`Delete the view “${deleting?.name ?? ""}”?`} returnFocus={() => button.current}
        footer={<><Button variant="outline" onClick={() => setDeleting(null)}>Keep the view</Button><Button variant="destructive" data-confirm-delete busy={remove.isPending} onClick={() => remove.mutate(deleting!)}>Delete view</Button></>}>
        <p className="text-sm">Only the saved filters go. No lead or prospect changes.{deleting?.shared ? " Everyone in the firm loses it." : ""}</p>
      </Dialog>
    </>
  );
}

/** Frame D: the name, the filters saved, and who sees it (BR-11, BR-12). */
function SaveViewPanel({ open, onOpenChange, list, filter, parts, canShare, board, onSaved, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; list: string; filter: Filter; parts: string[]; canShare: boolean; board: boolean; onSaved: (v: SavedView) => void; returnFocus: () => HTMLElement | null }) {
  const [name, setName] = React.useState(""), [shared, setShared] = React.useState(false), [tried, setTried] = React.useState(false);
  const [rid] = React.useState(requestId);   // one request id per opening (the panel is keyed afresh each time)
  const save = useMutation({
    mutationFn: async () => staffApi<SavedView>("/platform/saved-views", { method: "POST", json: { requestId: rid, list, name, filter, shared } }),
    onSuccess: (v) => { onOpenChange(false); onSaved(v); },
  });
  const nameError = !name.trim() ? "Give the view a name, for example My open consults." : [...name.trim()].length > 80 ? "Use at most 80 characters." : null;
  const err = save.error ? problemOf(save.error) : null;
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Save as a view" description={`Saves the filters now on the ${board ? "Board (its sources)" : "list"}.`} returnFocus={returnFocus}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button data-save-view busy={save.isPending} onClick={() => { setTried(true); if (!nameError) save.mutate(); }}>Save view</Button></>}>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!nameError) save.mutate(); }}>
        {err ? <Notice tone="danger" title="The view was not saved"><span data-save-failed>{err.detail}</span></Notice> : null}
        <Field label="Name" error={tried ? nameError : null}><Input data-view-name value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></Field>
        <div><p className="text-sm font-semibold">Filters saved</p><ul className="mt-1 list-disc pl-5 text-sm text-text-muted" data-view-parts>{parts.map((p) => <li key={p}>{p}</li>)}</ul></div>
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-semibold">Who sees it</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="who" checked={!shared} onChange={() => setShared(false)} /> Only me</label>
          <label className={cn("flex items-center gap-2 text-sm", !canShare && "text-text-muted")}><input type="radio" name="who" data-share-firm disabled={!canShare} checked={shared} onChange={() => setShared(true)} aria-describedby={!canShare ? "share-why" : undefined} /> Everyone in the firm</label>
          {!canShare ? <p id="share-why" data-share-why className="text-xs text-text-muted">Sharing with the firm needs an Owner or Admin.</p> : null}
          <p className="text-xs text-text-muted">A shared view never shows anyone more than they may already see.</p>
        </fieldset>
      </form>
    </Panel>
  );
}

function NameDialog({ view, onClose, onSave, returnFocus }: { view: SavedView | null; onClose: () => void; onSave: (v: SavedView, name: string) => void; returnFocus: () => HTMLElement | null }) {
  const [name, setName] = React.useState(view?.name ?? "");   // keyed by the view, so each rename starts from its name
  const error = !name.trim() ? "Give the view a name." : [...name.trim()].length > 80 ? "Use at most 80 characters." : null;
  return (
    <Dialog open={!!view} onOpenChange={(o) => { if (!o) onClose(); }} title="Rename the view" returnFocus={returnFocus}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button data-rename-save disabled={!!error} onClick={() => view && onSave(view, name)}>Rename</Button></>}>
      <Field label="Name" error={error}><Input data-rename-name value={name} maxLength={200} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !error && view) onSave(view, name); }} /></Field>
    </Dialog>
  );
}
