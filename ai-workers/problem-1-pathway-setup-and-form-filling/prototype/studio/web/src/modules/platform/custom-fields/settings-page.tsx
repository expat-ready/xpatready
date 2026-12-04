// PF-22s part 4 (R1.95; concept screens/PF-22s/concept-draft.md §4 board design/draft-settings-custom-fields.html, approved by
// Lead 14 on #3862, 4 Dec; P-570, P-584 (2)): My account → Custom fields, for holders of agent/custom-field:manage (Owner, Admin;
// BR-1). A Library list per record type (chips Prospects · People · Companies, kept in the address): Order (Move up / Move
// down, keyboard; drag is Not built), Field, Type, Required, Used on, Edit. "Show archived (n)" lists archived fields with
// Un-archive (BR-6). Add is off at the limit with the reason (BR-7). Archive asks first: the route answers 409 FIELD_IN_USE when
// records hold a value, and the confirm names how many, read again from the server (BR-5); with no value it archives at once.
// Everyone else reads a plain refusal. The server decides every rule; this page says its words.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FoldArrow } from "@/components/fold-out";
import { Button, Dialog, Notice, Pill, Table } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { archiveBody, count, emptyLine, FieldDef, FieldList, KINDS, kindOf, limitLine, MANAGE_KEY, REFUSED, TYPE_WORDS, type Kind } from "./contract";
import { FieldPanel } from "./field-panel";

const listPath = (k: Kind) => `/platform/custom-fields?kind=${k.kind}&archived=1`;

function Body() {
  const me = usePlatformStaff(), token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const allowed = me.keys.includes(MANAGE_KEY);
  const [params, setParams] = useSearchParams();
  const kind = kindOf(params.get("kind"));
  const list = useQuery({ queryKey: ["pf", "custom-fields", "defs", kind.kind, token], enabled: !!token && allowed, retry: false, queryFn: async () => FieldList.parse(await staffApi(listPath(kind))) });
  const [editing, setEditingNow] = React.useState<FieldDef | "new" | null>(null), [opening, setOpening] = React.useState(0);
  const setEditing = (e: FieldDef | "new" | null) => { if (e) setOpening((n) => n + 1); setEditingNow(e); };
  const [showArchived, setShowArchived] = React.useState(false);
  const [confirm, setConfirm] = React.useState<{ field: FieldDef; n: number } | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null), [busy, setBusy] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLElement | null>(null), heading = React.useRef<HTMLHeadingElement>(null);
  const back = () => (opener.current?.isConnected ? opener.current : heading.current);
  // Review round 1 (Important 1): focus never drops to the page. After a move it returns to the moved field's button (the
  // other arrow when that one is now off), after an archive or un-archive to the heading; buttons stay focusable while a save
  // runs (aria-disabled, the click ignored) rather than disabled.
  const focusNext = React.useRef<string[] | null>(null);
  const [undo, setUndo] = React.useState<FieldDef | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["pf", "custom-fields"] });
  React.useEffect(() => {
    const want = focusNext.current;
    if (!want || !list.data) return;
    focusNext.current = null;
    requestAnimationFrame(() => {
      const el = want.map((label) => (label === "heading" ? heading.current : document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(label)}"]:not([disabled])`))).find((x) => x);
      (el ?? heading.current)?.focus();
    });
  }, [list.data]);
  const header = (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">Custom fields</h1>
        <p className="mt-1 text-sm text-text-muted">Your firm's own fields on prospects, people and companies. Staff fill them on each record and filter by them.</p></div>
      {allowed && list.data ? <Button disabled={list.data.activeCount >= list.data.limit} onClick={(e) => { opener.current = e.currentTarget; setEditing("new"); }} data-cf-add>Add a field</Button> : null}
    </header>
  );
  const wrap = (children: React.ReactNode) => <div className="mx-auto flex max-w-5xl flex-col gap-5">{header}{children}</div>;
  if (!allowed) return wrap(<Notice tone="info" title="Not available"><span data-cf-refused>{REFUSED}</span></Notice>);

  /** One PATCH from the list (order, archive, un-archive); a stale version reads the list again and says so. */
  const patch = async (f: FieldDef, body: Record<string, unknown>, done: string, focus: string[] | null = null): Promise<FieldDef | null> => {
    if (busy) return null;
    setBusy(f.id); setProblem(null);   // Undo stays until a change succeeds, so a failed Undo can be tried again (Copilot on #4876)
    try {
      const after = FieldDef.parse(await staffApi(`/platform/custom-fields/${f.id}`, { method: "PATCH", json: { ...body, version: f.version } }));
      setUndo(null);
      if (done) toast.push({ tone: "ok", text: done });
      focusNext.current = focus;
      await refresh();
      return after;
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409 && x.problem.code === "FIELD_IN_USE") {
        // The count is read again here, so the confirm names what the server counts now (the staff client drops `count`).
        const now = await staffApi(listPath(kind)).then((r) => FieldList.parse(r).fields.find((g) => g.id === f.id) ?? null).catch(() => null);
        const n = now?.valueCount ?? Number(/^(\d+)/.exec(x.message)?.[1] ?? 0);
        setConfirm({ field: now ?? f, n });
      } else {
        // Break round 2 (r2-3): the list is read again (a limit reached or a label taken meanwhile shows), focus to the heading.
        setProblem(x instanceof StaffApiError ? x.message : "Not saved. Please try again.");
        focusNext.current = ["heading"];
        await refresh();
      }
      return null;
    } finally { setBusy(null); }
  };
  // An unused field archives at once, with Undo on the page (concept BR-5; EXPERIENCE §2.8; review round 1, Important 2).
  const archive = async (f: FieldDef) => { setEditing(null); const a = await patch(f, { archived: true }, "", ["heading"]); if (a) setUndo(a); };


  const chips = (
    <nav aria-label="Record type" className="flex flex-wrap gap-2" data-cf-kinds>
      {KINDS.map((k) => <Button key={k.kind} variant={k.kind === kind.kind ? "default" : "outline"} size="sm" aria-current={k.kind === kind.kind ? "page" : undefined}
        onClick={() => { setShowArchived(false); setProblem(null); setUndo(null); setParams(k.kind === KINDS[0].kind ? {} : { kind: k.kind }); }} data-cf-kind={k.kind}>{k.label}</Button>)}
    </nav>
  );
  if (list.isError) return wrap(<>{chips}<Notice tone="danger" title="Could not load the fields" action={<Button variant="link" size="sm" onClick={() => void list.refetch()}>Try again</Button>}><span data-cf-load-error>{list.error instanceof StaffApiError ? list.error.message : "Please reload the page."}</span></Notice></>);
  if (!list.data) return wrap(<>{chips}<p role="status" className="text-sm text-text-muted" data-cf-loading>Loading the fields…</p></>);
  const l = list.data, active = l.fields.filter((f) => !f.archivedAt), archived = l.fields.filter((f) => f.archivedAt);
  const atLimit = l.activeCount >= l.limit;
  return wrap(
    <>
      {chips}
      {atLimit ? <Notice tone="warn" title="Limit reached"><span data-cf-limit>{limitLine(kind, l.limit)}</span></Notice> : null}
      {problem ? <Notice tone="danger" title="Not saved"><span role="alert" data-cf-page-problem>{problem}</span></Notice> : null}
      <div role="status">{undo ? <Notice tone="ok" title={`“${undo.label}” archived`} action={<Button variant="outline" size="sm" aria-busy={!!busy || undefined} onClick={async () => { const u = list.data?.fields.find((g) => g.id === undo.id) ?? undo; if (await patch(u, { archived: false }, `${u.label} is back on ${kind.many}.`, [`Edit ${u.label}`])) setUndo(null); }} data-cf-undo>Undo</Button>}>
        <span data-cf-archived-line>It is hidden from {kind.many} and filters. Find it under Show archived.</span></Notice> : null}</div>
      {!active.length ? <p data-cf-empty className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{emptyLine(kind)}</p> : (
        <Table label={`${kind.label}: custom fields`} head={["Order", "Field", "Type", "Required", "Used on", <span key="e" className="sr-only">Edit</span>]} headClass={[undefined, undefined, "hidden sm:table-cell", "hidden sm:table-cell", "hidden md:table-cell"]}>
          {active.map((f, i) => <tr key={f.id} data-cf-row={f.label}>
            <td className="whitespace-nowrap">
              <Button variant="ghost" size="sm" disabled={i === 0} aria-disabled={!!busy || undefined} title="Move up" aria-label={`Move up: ${f.label}`} onClick={() => void patch(f, { position: i - 1 }, "", [`Move up: ${f.label}`, `Move down: ${f.label}`])} data-cf-up>↑</Button>
              <Button variant="ghost" size="sm" disabled={i === active.length - 1} aria-disabled={!!busy || undefined} title="Move down" aria-label={`Move down: ${f.label}`} onClick={() => void patch(f, { position: i + 1 }, "", [`Move down: ${f.label}`, `Move up: ${f.label}`])} data-cf-down>↓</Button>
            </td>
            <td className="min-w-40 font-medium [overflow-wrap:anywhere]">{f.label}
              {f.helpText ? <span className="block text-xs font-normal text-text-muted">{f.helpText}</span> : null}
              <span className="block text-xs font-normal text-text-muted sm:hidden">{TYPE_WORDS[f.type].name}{f.required ? " · Required" : ""} · Used on {count(kind, f.valueCount ?? 0)}</span></td>
            <td className="hidden sm:table-cell" data-cf-type-cell>{TYPE_WORDS[f.type].name}{f.options.length ? <span className="block text-xs text-text-muted [overflow-wrap:anywhere]">{f.options.join(", ")}</span> : null}</td>
            <td className="hidden sm:table-cell">{f.required ? <Pill tone="info">Required</Pill> : <span className="text-text-muted">No</span>}</td>
            <td className="hidden md:table-cell" data-cf-used>{count(kind, f.valueCount ?? 0)}</td>
            <td className="text-right"><Button variant="outline" size="sm" aria-label={`Edit ${f.label}`} onClick={(e) => { opener.current = e.currentTarget; setEditing(f); }} data-cf-edit-field>Edit</Button></td>
          </tr>)}
        </Table>
      )}
      {archived.length ? (
        <div className="flex flex-col gap-3">
          <Button variant="link" size="sm" className="self-start" aria-expanded={showArchived} onClick={() => setShowArchived((s) => !s)} data-cf-show-archived><FoldArrow open={showArchived} />{showArchived ? "Hide archived" : `Show archived (${archived.length})`}</Button>
          {showArchived ? (
            <Table label={`${kind.label}: archived fields`} head={["Field", "Type", "Kept values", <span key="u" className="sr-only">Un-archive</span>]}>
              {archived.map((f) => <tr key={f.id} data-cf-archived-row={f.label}>
                <td className="font-medium [overflow-wrap:anywhere]">{f.label}</td><td>{TYPE_WORDS[f.type].name}</td><td>{count(kind, f.valueCount ?? 0)}</td>
                <td className="text-right"><Button variant="outline" size="sm" disabled={atLimit} aria-disabled={!!busy || undefined} aria-label={`Un-archive ${f.label}`} onClick={() => void patch(f, { archived: false }, `${f.label} is back on ${kind.many}.`, [`Edit ${f.label}`])} data-cf-unarchive>Un-archive</Button></td>
              </tr>)}
            </Table>
          ) : null}
        </div>
      ) : null}
      <FieldPanel key={opening} open={editing !== null} onClose={() => setEditing(null)} field={editing === "new" ? null : editing} kind={kind} fields={l.fields} returnFocus={back} onArchive={(f) => void archive(f)} />
      <Dialog open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }} returnFocus={back} title={confirm ? `Archive “${confirm.field.label}”?` : "Archive"}
        footer={<><Button variant="outline" autoFocus onClick={() => setConfirm(null)} data-cf-keep>Keep the field</Button>
          <Button variant="destructive" busy={!!busy} onClick={async () => { const c = confirm!; await patch(c.field, { archived: true, confirm: true }, `${c.field.label} archived. ${count(kind, c.n)} keep${c.n === 1 ? "s" : ""} the value, hidden.`, ["heading"]); setConfirm(null); }} data-cf-archive-confirm>Archive field</Button></>}>
        <p className="text-sm" data-cf-archive-count>{confirm ? archiveBody(kind, confirm.n) : null}</p>
      </Dialog>
    </>,
  );
}

export function CustomFieldsPage() {
  return <PlatformFrame crumbs={[{ label: "Custom fields" }]}><Body /></PlatformFrame>;
}
