// PF-10s (R1.35; concept §4 steps 1-3, running and result; BR-1..BR-6; challenge B1, M1, M2, m1): New import in three
// steps. (1) File: People, where it comes from, the CSV. (2) Columns: each column, its first three values, "Import as"
// (one column per field), the saved-mapping banner, the consent declaration, the Owner's attestation. (3) Preview: the
// totals as filter chips, each row's outcome and its reason in words, "Import N people" bound to that preview. Import
// queues the run (a background job); the page reads the batch every 2 s, offers Continue import after 60 s without a new
// row (each row is written once), then the result. Every rule is the server's; a refusal is shown with its words.
// AG18-CLOSEDa (concept-addendum-ag18-closeda.md §4): for a target with a program field the steps are File · Columns ·
// Programs · Preview; Programs lists the file's program names in groups, each with its suggestion chip, "Import as" and
// Confirm, "Map all selected to …", "Not this group", "Add a service" (with agent/prospect:edit), the footer's count, the
// saved-map banner and pages of 50. More than one target to import into: File offers a choice (one: a fixed line).
import * as React from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Pill, Select, Table } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { FoldOut } from "@/components/fold-out";
import { Loading } from "@/modules/front-office/sales/loading";
import { cn } from "@/lib/utils";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError } from "../session";
import { useTargets } from "./imports-page";
import { Attestation, Batch, consentMapped, COPY, doneWords, importWords, KEY, mapSelected, OUTCOME_WORDS, PROGRAM_COPY, programsPayload, ProgramsView, Rows, runBlocked, savedProgramsWords, splitName, stateWords, stepOf, TIPS, uiGroups, unconfirmedWords, undoneWords, undoUntilWords, usedElsewhere, type Columns, type Outcome, type UiGroup } from "./contract";

const errorOf = (e: unknown, fallback: string) => (e instanceof StaffApiError ? e.message : fallback);
const STEPS = ["File", "Columns", "Preview"] as const, PROGRAM_STEPS = ["File", "Columns", "Programs", "Preview"] as const;
function Steps({ at, programs = false }: { at: number; programs?: boolean }) {
  return (
    <ol aria-label="Steps" className="flex flex-wrap gap-2 text-sm">
      {(programs ? PROGRAM_STEPS : STEPS).map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className={cn("rounded-full border px-3 py-1", i === at ? "border-primary bg-primary/10 font-medium text-text-link" : i < at ? "border-border text-text" : "border-border text-text-muted")}>
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}
function NoAccess() { return <EmptyState data-no-access title={COPY.noAccess} description={COPY.noAccessAsk} titleLevel={1} />; }

/** After a step changes (Preview, Import, Back), focus goes to the page's heading, so a keyboard or screen-reader user
 *  hears where they are (break m4); not on the first view. */
function FocusOnChange({ k }: { k: string }) {
  const first = React.useRef(true);
  React.useEffect(() => { if (first.current) { first.current = false; return; } document.querySelector<HTMLElement>("[data-step-heading]")?.focus(); }, [k]);
  return null;
}

// ------------------------------------------------------------------------------------------------ step 1: the file
function FileStep() {
  const navigate = useNavigate();
  const targets = useTargets(true);
  const [chosen, setChosen] = React.useState("person");
  const list = targets.data?.targets ?? [];
  const people = list.find((t) => t.key === chosen) ?? list.find((t) => t.key === "person") ?? list[0];
  const [source, setSource] = React.useState(""), [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<{ source?: string; file?: string; form?: string }>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof err = {};
    if (!source.trim()) next.source = "Name where the file comes from.";
    if (!file) next.file = "Choose a CSV file.";
    else if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") next.file = "Choose a CSV file (a name ending in .csv).";   // break m2: a type check before sending
    setErr(next);
    if (next.source || next.file) { document.querySelector<HTMLElement>(next.source ? "[data-source]" : "[data-file]")?.focus(); return; }
    if (!people) return;
    setBusy(true);
    try {
      const b = await staffApi<{ id: string; mappingFrom?: string }>(`/platform/imports?target=${encodeURIComponent(people.key)}&source=${encodeURIComponent(source.trim())}`, { method: "POST", csv: file! });
      navigate(`/platform/import/${b.id}${b.mappingFrom === "saved" ? "?mapping=saved" : ""}`);   // in the address: the workspace tabs keep their own history state
    } catch (x) {
      const field = x instanceof StaffApiError ? x.field("source") : null;
      setErr(field ? { source: field } : { file: errorOf(x, "The file could not be uploaded. Try again.") });
    } finally { setBusy(false); }
  };
  if (targets.isPending) return <Loading label="Loading" />;
  if (!people) return <Notice tone="warn" title="Nothing to import into yet">People cannot be imported on this copy.</Notice>;
  return (
    <form onSubmit={(e) => void submit(e)} className="flex max-w-xl flex-col gap-4" data-step="file" noValidate>
      {list.length > 1 ? (
        <Field label="What you are importing"><Select value={people.key} onChange={(e) => setChosen(e.target.value)} data-target-choice>{list.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</Select></Field>
      ) : <div className="flex flex-col gap-1"><span className="text-xs font-medium text-text">What you are importing</span><span className="text-sm text-text" data-target>{people.label}</span></div>}
      <Field label="Where it comes from" hint={err.source ? undefined : "For example \"Old CRM\". The column choices are remembered for this source."} error={err.source}>
        <Input value={source} maxLength={200} onChange={(e) => setSource(e.target.value)} data-source />
      </Field>
      <Field label="CSV file" hint={err.file ? undefined : COPY.limits} error={err.file}>
        <Input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} data-file />
      </Field>
      <div><Button type="submit" busy={busy} data-upload>Next: columns</Button></div>
    </form>
  );
}

// ------------------------------------------------------------------------------------------------ rows table
function RowsTable({ b, phase }: { b: Batch; phase: "DRY_RUN" | "RUN" }) {
  const [outcome, setOutcome] = React.useState<Outcome | null>(null), [page, setPage] = React.useState(1);
  const rows = useQuery({ queryKey: ["pf", "imports", b.id, "rows", phase, b.dryRunHash, b.state, outcome, page],
    queryFn: async () => Rows.parse(await staffApi(`/platform/imports/${b.id}/rows?page=${page}${outcome ? `&outcome=${outcome}` : ""}`)) });
  const pages = rows.data ? Math.max(1, Math.ceil(rows.data.total / rows.data.pageSize)) : 1;
  const words = phase === "RUN" ? "run" : "preview";
  const reason = (r: Rows["rows"][number]) => r.reasons.length ? r.reasons.map((x) => x.words).join("; ")
    : r.outcome === "CREATE" ? (phase === "RUN" ? `Imported from ${b.sourceName}` : "A new person") : r.outcome === "MERGE" ? (phase === "RUN" ? "Filled only empty fields" : "Fills only empty fields") : "Nothing new";
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Which rows" className="flex flex-wrap gap-2">
        {(["CREATE", "MERGE", "SKIP", "ERROR"] as const).map((o) => (
          <button key={o} type="button" aria-pressed={outcome === o} title={TIPS[o]} data-chip={o} onClick={() => { setOutcome(outcome === o ? null : o); setPage(1); }}
            className={cn("min-h-8 rounded-full border px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", outcome === o ? "border-primary bg-primary/10 font-medium text-text-link" : "border-border bg-surface-raised text-text hover:bg-text/5")}>
            {OUTCOME_WORDS[o][words]} <span data-count className="ml-1 font-semibold">{b.totals[o]}</span>
          </button>
        ))}
      </div>
      {rows.isPending ? <Loading label="Loading rows" />
        : rows.isError ? <p role="alert" className="text-sm text-text-danger">{errorOf(rows.error, "Could not load the rows.")}</p>
          : !rows.data.rows.length ? <p className="text-sm text-text-muted" data-no-rows>{COPY.noRows}</p>
            : (
              <Table label={phase === "RUN" ? "Rows imported" : "Rows in the preview"} head={["Row", "Outcome", phase === "RUN" ? "What happened" : "Reason"]} dense>
                {rows.data.rows.map((r) => (
                  <tr key={r.row} data-row={r.row} data-outcome={r.outcome}>
                    <td className="tabular-nums">{r.row}</td>
                    <td><Pill tone={OUTCOME_WORDS[r.outcome].tone} title={TIPS[r.outcome]}>{OUTCOME_WORDS[r.outcome][words]}</Pill></td>
                    <td data-reason>{reason(r)}</td>
                  </tr>
                ))}
              </Table>
            )}
      {pages > 1 ? <div className="flex items-center gap-2 text-xs text-text-muted"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></div> : null}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ step 2: columns
function AttestationBox({ onDone }: { onDone: () => void }) {
  const att = useQuery({ queryKey: ["pf", "imports", "attestation"], queryFn: async () => Attestation.parse(await staffApi("/platform/imports/attestation")) });
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  if (!att.data || att.data.current) return null;
  if (!att.data.canAttest) return <div data-attest-wait><Notice tone="warn">{COPY.adminWait}</Notice></div>;
  // Ticking is the confirmation (review S1, challenge M1): it is recorded at once, before any preview, so a preview
  // made after the tick is bound to it and can run; there is no second button to forget.
  const confirm = async () => {
    setBusy(true); setErr(null);
    try { await staffApi("/platform/imports/attestation", { method: "POST", json: { version: att.data!.wording.version, confirm: true } }); await att.refetch(); onDone(); }
    catch (x) { setErr(errorOf(x, "Could not record your confirmation. Try again.")); } finally { setBusy(false); }
  };
  return (
    <section aria-labelledby="attest-h" className="flex flex-col gap-2 rounded-xl border border-border bg-surface-raised p-4" data-attest>
      <h2 id="attest-h" className="text-sm font-semibold text-text">Confirm once for your firm (Owner)</h2>
      <label className="flex items-start gap-2 text-sm text-text"><input type="checkbox" className="mt-1" checked={busy} disabled={busy} onChange={(e) => { if (e.target.checked) void confirm(); }} aria-invalid={err ? true : undefined} aria-describedby="attest-note" data-attest-tick />{att.data.wording.words}</label>
      <FoldOut className="text-xs text-text-muted" summary="Details">{att.data.wording.unconfirmed}. Wording version {att.data.wording.version}.</FoldOut>
      {err ? <p role="alert" className="text-xs text-text-danger">{err}</p> : null}
      <p id="attest-note" className="text-xs text-text-muted">{busy ? "Recording your confirmation…" : "Ticking records your confirmation for the firm; it is asked again only if the wording changes."}</p>
    </section>
  );
}

function ColumnsStep({ b, columns, setColumns, declared, setDeclared, onPreviewed, savedFrom, onPrograms }: { b: Batch; columns: Columns; setColumns: (c: Columns) => void; declared: boolean; setDeclared: (d: boolean) => void; /** Back to the preview step (after a fresh preview, or to look at the last one: BR-2 then shows why Import waits). */ onPreviewed: () => void; savedFrom: boolean; /** AG18-CLOSEDa: the target has a program field and a column is mapped to it: Next goes to Programs. */ onPrograms?: () => void }) {
  const targets = useTargets(true), qc = useQueryClient();
  const t = targets.data?.targets.find((x) => x.key === b.target);
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null), [declErr, setDeclErr] = React.useState<string | null>(null);
  if (!t) return <Loading label="Loading" />;
  const needsDecl = consentMapped(columns, t.fields);
  const preview = async () => {
    setErr(null); setDeclErr(null);
    if (needsDecl && !declared) { setDeclErr("A consent column is mapped: tick the declaration, or choose \"Don't import\" for that column."); return; }
    if (!Object.values(columns).some(Boolean)) { setErr("Map at least one column."); return; }
    if (onPrograms) { onPrograms(); return; }
    setBusy(true);
    try {
      await staffApi(`/platform/imports/${b.id}/dry-run`, { method: "POST", json: { columns, declared: needsDecl && declared } });
      await qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] }); onPreviewed();
    } catch (x) {
      if (x instanceof StaffApiError && x.problem.code === "DECLARATION_NEEDED") setDeclErr(x.message); else setErr(errorOf(x, "The preview could not be made. Try again."));
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-4" data-step="columns">
      {savedFrom ? <div data-saved-mapping><Notice tone="info">Mapping from your last import from {b.sourceName}.</Notice></div> : null}
      <p className="text-sm text-text-muted">{b.rows} row{b.rows === 1 ? "" : "s"} in the file. Choose what each column is; one column per field.</p>
      <Table label="Columns of the file" head={["Column", "First values", "Import as"]} headClass={[undefined, "max-sm:hidden", undefined]}>
        {b.header.map((h, i) => {
          const used = usedElsewhere(columns, h), id = `col-${i}`;
          return (
            <tr key={h} data-column={h}>
              <td className="max-w-48 font-medium max-sm:max-w-32"><label htmlFor={id} className="block truncate" title={h}>{h}</label><span className="block truncate text-xs font-normal text-text-muted sm:hidden">{b.sample.map((r) => r[i] ?? "").filter((v) => v !== "").slice(0, 3).join(" · ") || "—"}</span></td>
              <td className="max-w-64 text-xs text-text-muted max-sm:hidden"><span className="block truncate">{b.sample.map((r) => r[i] ?? "").filter((v) => v !== "").slice(0, 3).join(" · ") || "—"}</span></td>
              <td className="min-w-40 max-sm:min-w-0">
                <Select id={id} value={columns[h] ?? ""} onChange={(e) => { const next = { ...columns, [h]: e.target.value || null }; setColumns(next); if (!consentMapped(next, t.fields)) setDeclared(false); }} data-import-as={h}>
                  <option value="">Don't import</option>
                  {t.fields.map((f) => <option key={f.key} value={f.key} disabled={used.has(f.key)}>{f.label}{used.has(f.key) ? " (used)" : ""}</option>)}
                </Select>
              </td>
            </tr>
          );
        })}
      </Table>
      {t.fields.some((f) => f.kind === "PROGRAM") && !onPrograms ? <p className="text-xs text-text-muted" data-no-program-column>{PROGRAM_COPY.noColumn}</p> : null}
      {t.fields.filter((f) => f.help && Object.values(columns).includes(f.key)).map((f) => <p key={f.key} className="text-xs text-text-muted">{f.label}: {f.help}</p>)}
      {needsDecl ? (
        <div className="flex flex-col gap-1" data-declaration>
          <label className="flex items-start gap-2 text-sm text-text"><input type="checkbox" className="mt-1" checked={declared} onChange={(e) => setDeclared(e.target.checked)} aria-invalid={declErr ? true : undefined} aria-describedby={declErr ? "decl-err" : undefined} data-declare />{targets.data!.declaration}</label>
          {declErr ? <p id="decl-err" role="alert" className="text-xs text-text-danger">{declErr}</p> : null}
        </div>
      ) : null}
      {t.personalData ? <AttestationBox onDone={() => void qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] })} /> : null}
      {err ? <p role="alert" className="text-sm text-text-danger">{err}</p> : null}
      <div className="flex flex-wrap gap-3">
        {onPrograms ? <Button onClick={() => void preview()} data-to-programs>Next: programs</Button> : <Button busy={busy} onClick={() => void preview()} data-preview>{b.dryRunHash ? "Preview again" : "Preview"}</Button>}
        {b.dryRunHash ? <Button variant="outline" onClick={onPreviewed} data-to-preview>Back to the last preview</Button> : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ AG18-CLOSEDa: programs
const PAGE = 50;
function Chip({ s }: { s: UiGroup["suggestion"] }) {
  if (!s) return <span className="text-xs text-text-muted" data-chip-none>None</span>;
  return <Pill tone={s.kind === "EXACT" ? "ok" : "info"} title={s.kind === "EXACT" ? PROGRAM_COPY.exact : PROGRAM_COPY.near}><span data-suggestion={s.kind}>{s.kind === "EXACT" ? "Exact" : "Near"}</span></Pill>;
}
function ImportAsOptions({ view }: { view: ProgramsView }) {
  const label = new Map(view.programs.map((p) => [p.key, p.label]));
  return (
    <>
      <option value="">{PROGRAM_COPY.choose}</option>
      {view.programs.length ? <optgroup label="Your pack's programs">{view.programs.map((p) => <option key={p.key} value={`P:${p.key}`}>{p.label}</option>)}</optgroup> : null}
      {view.services.length ? <optgroup label="Your services">{view.services.map((x) => <option key={x.id} value={`S:${x.id}`}>{x.label}{x.programKey && label.get(x.programKey) ? ` (linked to ${label.get(x.programKey)})` : ""}</option>)}</optgroup> : null}
      <option value="none">{PROGRAM_COPY.notCaseOption}</option>
    </>
  );
}
function AddService({ onAdded, label }: { onAdded: (s: { id: string; label: string }) => void; label: string }) {
  const [open, setOpen] = React.useState(false), [name, setName] = React.useState(""), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLButtonElement | null>(null);
  const save = async () => {
    setBusy(true); setErr(null);
    try { const s = await staffApi<{ id: string; label: string }>("/front-office/services", { method: "POST", json: { label: name } }); setOpen(false); setName(""); onAdded(s); }
    catch (x) { setErr(x instanceof StaffApiError ? x.field("label") ?? x.message : "The service could not be added. Try again."); } finally { setBusy(false); }
  };
  return (
    <>
      <button ref={opener} type="button" className="mt-1 text-xs text-text-link underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { setErr(null); setOpen(true); }} aria-label={`${PROGRAM_COPY.addService} for ${label}`} data-add-service>{PROGRAM_COPY.addService}</button>
      <Dialog open={open} onOpenChange={setOpen} returnFocus={() => opener.current} title="Add a service" description="A service your firm offers that is not a program of your pack. It is chosen for this group."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button busy={busy} onClick={() => void save()} data-service-save>Add the service</Button></>}>
        <Field label="Service name" hint={err ? undefined : "2 to 80 characters."} error={err}><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void save(); } }} data-service-name /></Field>
      </Dialog>
    </>
  );
}
function ProgramsStep({ b, column, columns, declared, state, setState, back, onPreviewed }: { b: Batch; column: string; columns: Columns; declared: boolean; state: { column: string; groups: UiGroup[] } | null; setState: (s: { column: string; groups: UiGroup[] }) => void; back: () => void; onPreviewed: () => void }) {
  const me = usePlatformStaff(), qc = useQueryClient();
  const view = useQuery({ queryKey: ["pf", "imports", b.id, "programs", column], queryFn: async () => ProgramsView.parse(await staffApi(`/platform/imports/${b.id}/programs?column=${encodeURIComponent(column)}`)), structuralSharing: false });
  const [extra, setExtra] = React.useState<ProgramsView["services"]>([]), [picked, setPicked] = React.useState<Set<string>>(new Set()), [bulk, setBulk] = React.useState("");
  const [page, setPage] = React.useState(1), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  React.useEffect(() => { if (view.data && state?.column !== column) setState({ column, groups: uiGroups(view.data) }); }, [view.data, state, column, setState]);
  if (view.isPending) return <Loading label="Loading the programs" />;
  if (view.isError) return <p role="alert" className="text-sm text-text-danger">{errorOf(view.error, "The programs could not load.")}</p>;
  if (!state || state.column !== column) return <Loading label="Loading the programs" />;
  const options: ProgramsView = { ...view.data, services: [...view.data.services, ...extra.filter((x) => !view.data.services.some((y) => y.id === x.id))] };
  const groups = state.groups, set = (gs: UiGroup[]) => setState({ column, groups: gs });
  const edit = (id: string, f: (g: UiGroup) => UiGroup) => set(groups.map((g) => (g.id === id ? f(g) : g)));
  const pages = Math.max(1, Math.ceil(groups.length / PAGE)), shown = groups.slice((page - 1) * PAGE, page * PAGE);
  const canAdd = me.keys.includes("agent/prospect:edit");
  const preview = async () => {
    setBusy(true); setErr(null);
    try {
      await staffApi(`/platform/imports/${b.id}/dry-run`, { method: "POST", json: { columns, declared, programs: programsPayload(groups) } });
      await qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] }); onPreviewed();
    } catch (x) { setErr(errorOf(x, "The preview could not be made. Try again.")); } finally { setBusy(false); }
  };
  return (
    <section className="flex flex-col gap-4" data-step="programs" aria-labelledby="programs-h">
      <h2 id="programs-h" className="text-lg font-semibold text-text">{PROGRAM_COPY.heading}</h2>
      <p className="text-sm text-text-muted">{PROGRAM_COPY.intro}</p>
      {view.data.fromSaved ? <div data-saved-programs><Notice tone="info">{savedProgramsWords(b.sourceName)}</Notice></div> : null}
      {groups.length ? (
        <div className="flex flex-wrap items-end gap-2" data-map-all>
          <Field label={`${PROGRAM_COPY.mapAll} (${picked.size} selected)`} className="min-w-64"><Select value={bulk} onChange={(e) => setBulk(e.target.value)} data-map-all-select><ImportAsOptions view={options} /></Select></Field>
          <Button variant="outline" disabled={!picked.size || !bulk} onClick={() => { set(mapSelected(groups, picked, bulk)); setPicked(new Set()); setBulk(""); }} data-map-all-apply>{PROGRAM_COPY.apply}</Button>
        </div>
      ) : <p className="text-sm text-text-muted" data-no-names>The program column is empty: every row will be imported without a case.</p>}
      {groups.length ? (
        <Table label="Program names in the file" head={["Select", "Names in the file", "Suggestion", "Import as", "Confirm"]}>
          {shown.map((g) => {
            const first = g.names[0].name, rows = g.names.reduce((n, x) => n + x.rows, 0), sid = `imp-as-${g.id}`;
            return (
              <tr key={g.id} data-group={first} className={cn(g.gone || g.isNew ? "bg-warn/10" : undefined)}>
                <td><input type="checkbox" checked={picked.has(g.id)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(g.id); else n.delete(g.id); setPicked(n); }} aria-label={`Select ${first}`} data-pick /></td>
                <td className="max-w-72">
                  <ul className="flex flex-col gap-1">
                    {g.names.map((n) => (
                      <li key={n.name} className="flex items-center gap-2">
                        <span className="block truncate" title={n.name}>{n.name}</span><span className="shrink-0 text-xs text-text-muted">{n.rows} row{n.rows === 1 ? "" : "s"}</span>
                        {g.names.length > 1 ? <button type="button" className="shrink-0 text-xs text-text-link underline outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => set(splitName(groups, g.id, n.name))} aria-label={`${PROGRAM_COPY.split}: ${n.name}`} data-split={n.name}>{PROGRAM_COPY.split}</button> : null}
                      </li>
                    ))}
                  </ul>
                  {g.gone ? <span className="text-xs text-text-warn" data-gone>{PROGRAM_COPY.gone}</span> : g.isNew ? <span className="text-xs text-text-warn" data-new>{PROGRAM_COPY.isNew}</span> : null}
                </td>
                <td><Chip s={g.suggestion} /></td>
                <td className="min-w-56">
                  <label htmlFor={sid} className="sr-only">Import {first} as</label>
                  <Select id={sid} value={g.value} title={g.value === "none" ? PROGRAM_COPY.notCase : undefined} onChange={(e) => edit(g.id, (x) => ({ ...x, value: e.target.value, confirmed: false }))} data-import-program={first}><ImportAsOptions view={options} /></Select>
                  {canAdd ? <AddService label={first} onAdded={(sv) => { setExtra([...extra, { ...sv, programKey: null }]); edit(g.id, (x) => ({ ...x, value: `S:${sv.id}`, confirmed: false })); }} /> : null}
                </td>
                <td><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={g.confirmed && g.value !== ""} disabled={g.value === ""} onChange={(e) => edit(g.id, (x) => ({ ...x, confirmed: e.target.checked }))} data-confirm={first} />Confirm<span className="sr-only"> {first} ({rows} rows)</span></label></td>
              </tr>
            );
          })}
        </Table>
      ) : null}
      {pages > 1 ? <div className="flex items-center gap-2 text-xs text-text-muted"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)} data-groups-next>Next</Button></div> : null}
      <p role="status" className="text-sm text-text" data-unconfirmed>{unconfirmedWords(groups)}</p>
      {err ? <p role="alert" className="text-sm text-text-danger" data-programs-error>{err}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button busy={busy} onClick={() => void preview()} data-preview>{b.dryRunHash ? "Preview again" : "Preview"}</Button>
        <Button variant="outline" onClick={back} data-back-columns>Back to columns</Button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ step 3: preview
function PreviewStep({ b, columns, declared, back, programs, backToPrograms }: { b: Batch; columns: Columns; declared: boolean; back: () => void; programs: UiGroup[] | null; backToPrograms?: () => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  const blocked = runBlocked(b, columns, declared, programs);
  const run = async () => {
    setBusy(true); setErr(null);
    try { await staffApi(`/platform/imports/${b.id}/run`, { method: "POST", json: { dryRunHash: b.dryRunHash } }); await qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] }); }
    catch (x) { setErr(errorOf(x, "The import could not start. Try again.")); await qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] }); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-4" data-step="preview">
      <p className="text-sm text-text-muted">{COPY.mergeNote}</p>
      {b.programField && b.noProgram ? <p className="text-sm text-text" data-no-program-count>{b.noProgram} row{b.noProgram === 1 ? "" : "s"}: No program or service: not imported as a case (their clients are still imported).</p> : null}
      <RowsTable b={b} phase="DRY_RUN" />
      {err ? <p role="alert" className="text-sm text-text-danger">{err}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void run()} busy={busy} disabled={!!blocked} aria-describedby={blocked ? "run-why" : undefined} data-run>{importWords(b)}</Button>
        {backToPrograms ? <Button variant="outline" onClick={backToPrograms} data-back-programs>Back to programs</Button> : null}
        <Button variant="outline" onClick={back} data-back>Back to columns</Button>
        {blocked ? <span id="run-why" className="text-sm text-text-warn" data-run-why>{blocked}</span> : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ running and result
function Running({ b }: { b: Batch }) {
  const written = b.totals.CREATE + b.totals.MERGE + b.totals.SKIP + b.totals.ERROR;
  const last = React.useRef({ n: written, at: Date.now() }), [stalled, setStalled] = React.useState(false), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  React.useEffect(() => { if (written !== last.current.n) { last.current = { n: written, at: Date.now() }; setStalled(false); } }, [written]);
  React.useEffect(() => { const t = setInterval(() => setStalled(Date.now() - last.current.at >= 60_000), 2_000); return () => clearInterval(t); }, []);
  const again = async () => {
    setBusy(true); setErr(null);
    try { await staffApi(`/platform/imports/${b.id}/run`, { method: "POST", json: { dryRunHash: b.dryRunHash } }); last.current = { n: written, at: Date.now() }; setStalled(false); }
    catch (x) { setErr(errorOf(x, "Could not continue. Try again.")); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3" data-step="running">
      <p role="status" className="text-sm text-text">Importing… <span data-written>{written}</span> of {b.rows} rows written.</p>
      {stalled ? <Notice tone="warn" action={<Button size="sm" busy={busy} onClick={() => void again()} data-continue>{COPY.continue}</Button>}>{COPY.stalled}</Notice> : null}
      {err ? <p role="alert" className="text-sm text-text-danger">{err}</p> : null}
    </div>
  );
}

/** PF-10b part 2 (AG-18-21): the result report, a CSV the server makes formula-safe, saved as a file. */
function ReportButton({ b }: { b: Batch }) {
  const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const text = await staffApi<string>(`/platform/imports/${b.id}/report`);
      const url = URL.createObjectURL(new Blob([`\ufeff${String(text).replace(/^\ufeff/, "")}`], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
      a.href = url; a.download = `import-${b.id.slice(0, 8)}-result.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (x) { setErr(errorOf(x, "Could not make the report. Try again.")); } finally { setBusy(false); }
  };
  return <span className="flex flex-col gap-1"><Button variant="outline" busy={busy} onClick={() => void save()} data-report>Download the result (CSV)</Button>{err ? <span role="alert" className="text-sm text-text-danger">{err}</span> : null}</span>;
}

/** PF-10b part 2 (AG-18-39, -41; P-348d): one Undo control, with a confirmation; the server runs it as a job. */
function UndoControl({ b }: { b: Batch }) {
  const qc = useQueryClient(), [open, setOpen] = React.useState(false), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLButtonElement | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try { await staffApi(`/platform/imports/${b.id}/undo`, { method: "POST", json: { confirm: true } }); setOpen(false); await qc.invalidateQueries({ queryKey: ["pf", "imports", b.id] }); }
    catch (x) { setErr(errorOf(x, "Could not undo. Try again.")); } finally { setBusy(false); }
  };
  return (
    <>
      <Button ref={opener} variant="outline" onClick={() => { setErr(null); setOpen(true); }} data-undo>Undo this import</Button>
      <Dialog open={open} onOpenChange={setOpen} returnFocus={() => opener.current} title="Undo this import?" description="The people this import added are removed and the fields it filled are emptied again. Anyone worked on since the import is kept and listed."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Keep the import</Button><Button busy={busy} onClick={() => void go()} data-undo-confirm>Undo the import</Button></>}>
        {err ? <p role="alert" className="text-sm text-text-danger" data-undo-error>{err}</p> : <p className="text-sm text-text">This cannot be reversed: to bring them back, import the file again.</p>}
      </Dialog>
    </>
  );
}

/** The undo's own rows of one outcome — kept (worked on since) or not undone — each with its reason in words (AG-18-41),
 *  filtered and paged by the server (review I3: every kept record is listed, not only those on the first page). */
function KeptList({ b, outcome }: { b: Batch; outcome: "SKIP" | "ERROR" }) {
  const [page, setPage] = React.useState(1);
  const rows = useQuery({ queryKey: ["pf", "imports", b.id, "undo-rows", b.state, outcome, page], queryFn: async () => Rows.parse(await staffApi(`/platform/imports/${b.id}/rows?phase=UNDO&outcome=${outcome}&page=${page}`)) });
  if (rows.isError) return <p role="alert" className="text-sm text-text-danger">{errorOf(rows.error, "Could not load the records the undo kept.")}</p>;
  if (!rows.data?.rows.length) return null;
  const pages = Math.max(1, Math.ceil(rows.data.total / rows.data.pageSize));
  return (
    <div className="flex flex-col gap-2">
      <Table label={outcome === "SKIP" ? "Kept by the undo" : "Not undone"} head={["Row", outcome === "SKIP" ? "Why it was kept" : "Why it was not undone"]} dense>
        {rows.data.rows.map((r) => <tr key={r.row} data-kept-row={r.row}><td className="tabular-nums">{r.row}</td><td data-kept-reason>{r.reasons.map((x) => x.words).join("; ")}</td></tr>)}
      </Table>
      {pages > 1 ? <div className="flex items-center gap-2 text-xs text-text-muted"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)} data-kept-next>Next</Button></div> : null}
    </div>
  );
}

function Result({ b }: { b: Batch }) {
  const navigate = useNavigate(), me = usePlatformStaff();
  const undoing = b.state === "UNDOING" || b.state === "UNDONE";
  // The run's own outcome stays the first notice's title after an undo (the undo has its own notice below).
  const s = undoing ? stateWords(b.counts.errors ? "PARTIAL" : "COMPLETED", b.counts) : stateWords(b.state, b.counts);
  return (
    <div className="flex flex-col gap-4" data-step="result">
      <Notice tone={s.tone === "ok" ? "ok" : s.tone === "warn" ? "warn" : "info"} title={s.text}><span data-done>{doneWords(b.counts)}</span></Notice>
      {b.state === "UNDOING" ? <p role="status" className="text-sm text-text" data-undoing>Undoing… the page updates when it is done.</p> : null}
      {b.state === "UNDONE" && b.undo ? <Notice tone="info" title="Undone"><span data-undone>{undoneWords(b.undo)}</span></Notice> : null}
      {b.state === "UNDONE" && b.undo?.kept ? <KeptList b={b} outcome="SKIP" /> : null}
      {b.state === "UNDONE" && b.undo?.errors ? <KeptList b={b} outcome="ERROR" /> : null}
      {b.canUndo && b.undoDeadline && me.keys.includes(KEY.undo) ? <p className="text-sm text-text-muted" data-undo-until>{undoUntilWords(b.undoDeadline)}</p> : null}
      <RowsTable b={b} phase="RUN" />
      <div className="flex flex-wrap items-start gap-2">
        <Button variant="outline" onClick={() => navigate("/platform/import")}>Back to imports</Button>
        <ReportButton b={b} />
        {b.canUndo && !undoing && me.keys.includes(KEY.undo) ? <UndoControl b={b} /> : null}
      </div>
    </div>
  );
}

function BatchBody({ id }: { id: string }) {
  const me = usePlatformStaff(), [params] = useSearchParams(), navigate = useNavigate();
  const runs = me.keys.includes(KEY.run);
  const batch = useQuery({ queryKey: ["pf", "imports", id, "view"], queryFn: async () => Batch.parse(await staffApi(`/platform/imports/${id}`)),
    refetchInterval: (q) => (q.state.data?.state === "RUNNING" || q.state.data?.state === "UNDOING" ? 2_000 : false),
    // The answer's keys include the file's own column names (a column named "constructor" or "__proto__"): structural
    // sharing walks them as objects and threw, so the answer is kept as parsed (break M1).
    structuralSharing: false });
  const [columns, setColumns] = React.useState<Columns | null>(null), [declared, setDeclared] = React.useState(false), [onColumns, setOnColumns] = React.useState(false);
  // AG18-CLOSEDa: the Programs step's place and its groups (kept while the person moves between steps).
  const [onPrograms, setOnPrograms] = React.useState(false), [programs, setPrograms] = React.useState<{ column: string; groups: UiGroup[] } | null>(null);
  const b = batch.data;
  React.useEffect(() => { if (b && columns === null) { setColumns(b.mapping?.columns ?? Object.fromEntries(b.header.map((h) => [h, null]))); setDeclared(!!b.mapping?.declared); } }, [b, columns]);
  if (batch.isPending) return <Loading label="Loading the import" />;
  if (batch.isError) return <EmptyState data-load-failed title={batch.error instanceof StaffApiError && batch.error.status === 404 ? "No such import" : "The import could not load"} description={errorOf(batch.error, "Check your connection and try again.")} titleLevel={1} action={<Button variant="outline" onClick={() => navigate("/platform/import")}>Back to imports</Button>} />;
  if (!b || !columns) return <Loading label="Loading the import" />;
  const step = stepOf(b.state), viewOnly = !runs && (step === "columns" || step === "preview");
  const hasPrograms = !!b.programField, programColumn = hasPrograms ? Object.keys(columns).find((c) => columns[c] === b.programField) ?? null : null;
  const editing = step === "columns" || (step === "preview" && (onColumns || onPrograms));
  const at = editing ? (onPrograms && programColumn ? 2 : 1) : step === "preview" ? (programColumn ? 3 : 2) : 9;
  const toColumns = () => { setOnPrograms(false); setOnColumns(true); };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <FocusOnChange k={`${step}-${at}`} />
      <header className="flex flex-col gap-2">
        <h1 tabIndex={-1} data-step-heading className="truncate text-2xl font-semibold text-text outline-none" title={`Import ${b.targetLabel.toLowerCase()} from ${b.sourceName}`}>Import {b.targetLabel.toLowerCase()} from {b.sourceName}</h1>
        {step === "columns" || step === "preview" ? <Steps at={at} programs={!!programColumn} /> : <p className="text-sm text-text-muted"><Pill tone={stateWords(b.state, b.counts).tone}>{stateWords(b.state, b.counts).text}</Pill></p>}
      </header>
      {viewOnly ? <RowsTable b={b} phase="DRY_RUN" />
        : at === 1 ? <ColumnsStep b={b} columns={columns} setColumns={setColumns} declared={declared} setDeclared={setDeclared} onPreviewed={() => { setOnColumns(false); setOnPrograms(false); }} savedFrom={params.get("mapping") === "saved"} onPrograms={programColumn ? () => { setOnColumns(false); setOnPrograms(true); } : undefined} />
          : at === 2 && hasPrograms && programColumn ? <ProgramsStep b={b} column={programColumn} columns={columns} declared={declared} state={programs} setState={setPrograms} back={toColumns} onPreviewed={() => { setOnColumns(false); setOnPrograms(false); }} />
          : (at === 2 && !programColumn) || at === 3 ? <PreviewStep b={b} columns={columns} declared={declared} back={toColumns} programs={programs?.column === programColumn ? programs.groups : null} backToPrograms={programColumn ? () => { setOnColumns(false); setOnPrograms(true); } : undefined} />
            : step === "running" ? <Running b={b} /> : <Result b={b} />}
    </div>
  );
}

export function NewImportPage() {
  return (
    <PlatformFrame crumbs={[{ label: COPY.title, to: "/platform/import" }, { label: COPY.newImport }]}>
      <NewBody />
    </PlatformFrame>
  );
}
function NewBody() {
  const me = usePlatformStaff();
  if (!me.keys.includes(KEY.run)) return <NoAccess />;
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <header className="flex flex-col gap-2"><h1 className="text-2xl font-semibold text-text">{COPY.newImport}</h1><Steps at={0} /></header>
      <FileStep />
    </div>
  );
}

export function ImportPage() {
  const { id = "" } = useParams();
  return (
    <PlatformFrame crumbs={[{ label: COPY.title, to: "/platform/import" }, { label: "This import" }]}>
      <Gate><BatchBody id={id} /></Gate>
    </PlatformFrame>
  );
}
function Gate({ children }: { children: React.ReactNode }) {
  const me = usePlatformStaff();
  return me.keys.includes(KEY.view) ? <>{children}</> : <NoAccess />;
}
