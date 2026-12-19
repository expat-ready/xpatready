// CS-98s1a (R1.98; concept screens/CS-98-lmia/concept.md r2 §4 "Open an LMIA file (3)"): an employer's LMIA file opened
// from its company client page, in a right panel: 1 Employer (the work location, or "Add a location" with the
// same-location offer), 2 Job (AG-17-7's fields; the prevailing wage and its source only when the release holds none,
// "Asked because…"), 3 Stream and positions (the proposal pre-chosen, with its source or "Sample"; a reason when another
// is chosen). Every call is CS-98b's (`/api/runtime/clients/:id/corporate/…`) with the staff session; the server decides
// and its own words show on the field they name. The duplicate answers and Change stream are CS-98b part 2's (not here).
import { useRecording } from "@/lib/demo-chrome";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Pill, Select, Textarea } from "@/components/ui/controls";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { filePath, SAMPLE_TIP } from "./words";

type Location = { id: string; label: string; address: string; province: string };
type Choices = { combinations: { id: string; key: string; label: string }[]; regions: { code: string; label: string; sample: boolean }[]; prevailingWageRows: number };
type Source = "Sample" | { none_published: string } | { url: string; page?: string; quote: string; date: string } | null;
type Proposal = { stream: "high_wage" | "low_wage" | null; combinations: { id: string; key: string; label: string }[]; threshold: null | { region: string; hourlyCents: number | null; currency: string; effectiveFrom: string; source: Source; sample: boolean }; why: string };
/** The questionnaire's simulated client login, as every opening on the case side (runtime/clients.tsx). */
const QUESTIONNAIRE_LOGIN = "user-P";
const cents = (s: string) => { const t = s.trim().replace(/,/g, ""); return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN; };
const money = (c: number | null, cur = "CAD") => (c === null ? "not known" : `${(c / 100).toLocaleString("en-CA", { style: "currency", currency: cur })}`);

/** The "LMIA files" line of a company client's page and its "Open an LMIA file" panel. */
export function OpenLmiaFile({ clientId, company }: { clientId: string; company: string }) {
  const [open, setOpen] = React.useState(false);
  const opener = React.useRef<HTMLButtonElement>(null);
  return (
    <section aria-labelledby="client-lmia" className="max-w-2xl space-y-2" data-client-lmia>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="client-lmia" className="text-lg font-semibold">LMIA files</h2>
        <Button ref={opener} size="sm" onClick={() => setOpen(true)} data-open-lmia>Open an LMIA file</Button>
      </div>
      <p className="text-sm text-text-muted">An LMIA file is the employer's own: the work location, the job and its advertising. It shows in the client's cases once opened.</p>
      {open ? <OpenPanel clientId={clientId} company={company} close={() => setOpen(false)} returnFocus={() => opener.current} /> : null}
    </section>
  );
}

function OpenPanel({ clientId, company, close, returnFocus }: { clientId: string; company: string; close: () => void; returnFocus: () => HTMLElement | null }) {
  const recording = useRecording();   // copy lint: a film hides the Sample words
  const token = useStaffToken();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const base = `/runtime/clients/${encodeURIComponent(clientId)}/corporate`;
  const locations = useQuery({ queryKey: ["pf", "corp-locations", token, clientId], retry: false, queryFn: async () => (await staffApi<{ locations: Location[] }>(`${base}/locations`)).locations });
  const choices = useQuery({ queryKey: ["pf", "corp-choices", token, clientId], retry: false, queryFn: () => staffApi<Choices>(`${base}/choices`) });
  const [f, setF] = React.useState({ locationId: "", occupationRef: "", wage: "", hours: "40", overtimeRule: "", duties: "", expectedStart: "", durationMonths: "12", positions: "1", prevailing: "", prevailingSource: "", combinationId: "", streamReason: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: "" })); };
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const key = React.useRef(`lmia-${crypto.randomUUID()}`);
  // Derived, never copied into state: the first location until the person picks one, and the proposal's own combination
  // (else the only one) until the person picks another stream (AG-17-9).
  const locationId = f.locationId || locations.data?.[0]?.id || "";
  const wageCents = cents(f.wage);
  const proposal = useQuery({ queryKey: ["pf", "corp-proposal", token, clientId, locationId, wageCents], enabled: !!locationId && Number.isFinite(wageCents) && wageCents > 0, retry: false,
    queryFn: () => staffApi<Proposal>(`${base}/stream-proposal`, { method: "POST", json: { locationId, hourlyWageMinor: wageCents } }) });
  const combinationId = f.combinationId || proposal.data?.combinations[0]?.id || (choices.data?.combinations.length === 1 ? choices.data.combinations[0].id : "");
  const differs = !!proposal.data?.stream && !!combinationId && !proposal.data.combinations.some((c) => c.id === combinationId);
  const askWage = choices.data?.prevailingWageRows === 0 || "prevailingWageMinor" in errors || "prevailingWageSource" in errors;
  const map: Record<string, keyof typeof f> = { locationId: "locationId", occupationRef: "occupationRef", hourlyWageMinor: "wage", hoursPerWeek: "hours", overtimeRule: "overtimeRule", duties: "duties", expectedStart: "expectedStart", durationMonths: "durationMonths", positionsRequested: "positions", prevailingWageMinor: "prevailing", prevailingWageSource: "prevailingSource", combinationId: "combinationId", streamReason: "streamReason" };

  async function submit() {
    const local: Record<string, string> = {};
    if (!locationId) local.locationId = "Choose the work location, or add one.";
    if (!f.occupationRef.trim()) local.occupationRef = "Give the occupation.";
    if (!(wageCents > 0)) local.wage = "Give the hourly wage in dollars, for example 42.50.";
    if (!combinationId) local.combinationId = "Choose the stream.";
    if (askWage && f.prevailing.trim() && !(cents(f.prevailing) > 0)) local.prevailing = "Give the prevailing wage in dollars, for example 40.00.";
    if (Object.keys(local).length) { setErrors(local); setProblem("Check the fields marked below."); return; }
    setBusy(true); setProblem(null);
    try {
      const body = { locationId, occupationRef: f.occupationRef.trim(), hourlyWageMinor: wageCents, hoursPerWeek: Number(f.hours), overtimeRule: f.overtimeRule, duties: f.duties, expectedStart: f.expectedStart, durationMonths: Number(f.durationMonths),
        positionsRequested: Number(f.positions), combinationId, clientActor: QUESTIONNAIRE_LOGIN, idempotencyKey: key.current,
        ...(f.prevailing.trim() ? { prevailingWageMinor: cents(f.prevailing) } : {}), ...(f.prevailingSource.trim() ? { prevailingWageSource: f.prevailingSource.trim() } : {}), ...(differs ? { streamReason: f.streamReason } : {}) };
      const made = await staffApi<{ case: { id: string } }>(`${base}/lmia-files`, { method: "POST", json: body });
      void qc.invalidateQueries({ queryKey: ["pf", "client"] });
      // UI-10: the client page stays in its tab behind the file, so the panel closes first: Back never reopens a filled form.
      close();
      navigate(filePath(made.case.id));
    } catch (e) {
      if (e instanceof StaffApiError) {
        const fields = Object.fromEntries(Object.entries(e.problem.fields ?? {}).map(([k, v]) => [map[k] ?? k, String(v)]));
        setErrors(fields);
        setProblem(e.message);
      } else setProblem("The file could not be opened. Check the connection and try again.");
    } finally { setBusy(false); }
  }

  const threshold = proposal.data?.threshold;
  return (
    <Panel open onOpenChange={(o) => { if (!o) close(); }} title="Open an LMIA file" description={`For ${company}. Nothing is opened until you press Open the file.`} returnFocus={returnFocus}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => void submit()} busy={busy} data-open-lmia-submit>Open the file</Button></>}>
      <div className="space-y-5" data-open-lmia-panel>
        {problem ? <Notice tone="danger" title="The file was not opened">{problem}</Notice> : null}
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">1 · Employer</legend>
          {locations.isError ? <Notice tone="danger" title="The work locations could not be loaded" action={<Button size="sm" variant="secondary" onClick={() => void locations.refetch()}>Try again</Button>}>{locations.error.message}</Notice>
            : locations.data?.length ? <Field label="Work location" error={errors.locationId}><Select value={locationId} onChange={set("locationId")} data-lmia-location>{locations.data.map((l) => <option key={l.id} value={l.id}>{l.label} · {l.address} ({l.province})</option>)}</Select></Field>
            : locations.isLoading ? <p className="text-sm text-text-muted" role="status">Loading the work locations…</p>
            : <p className="text-sm text-text-muted" data-no-locations>This employer has no work location yet. Add one.</p>}
          {adding ? <AddLocation base={base} regions={choices.data?.regions ?? []} done={(id) => { setAdding(false); if (id) { setF((x) => ({ ...x, locationId: id })); void locations.refetch(); } }} />
            : <Button size="sm" variant="secondary" onClick={() => setAdding(true)} data-add-location>Add a location</Button>}
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">2 · Job</legend>
          <Field label="Occupation (NOC code)" error={errors.occupationRef} hint="As on the job offer, for example 63200."><Input value={f.occupationRef} onChange={set("occupationRef")} maxLength={60} data-lmia-occupation /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Hourly wage (CAD)" error={errors.wage}><Input inputMode="decimal" value={f.wage} onChange={set("wage")} data-lmia-wage /></Field>
            <Field label="Hours per week" error={errors.hours}><Input inputMode="decimal" value={f.hours} onChange={set("hours")} /></Field>
          </div>
          <Field label="Overtime rule" error={errors.overtimeRule}><Input value={f.overtimeRule} onChange={set("overtimeRule")} maxLength={300} data-lmia-overtime /></Field>
          <Field label="Duties" error={errors.duties}><Textarea value={f.duties} onChange={set("duties")} rows={3} maxLength={4000} data-lmia-duties /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Expected start" error={errors.expectedStart}><Input type="date" value={f.expectedStart} onChange={set("expectedStart")} data-lmia-start /></Field>
            <Field label="Duration (months)" error={errors.durationMonths}><Input inputMode="numeric" value={f.durationMonths} onChange={set("durationMonths")} /></Field>
          </div>
          {askWage ? <div className="space-y-3 rounded-lg border border-border p-3" data-lmia-prevailing>
            <p className="text-xs text-text-muted">Asked because the release holds no prevailing wage for this occupation and region (AG-17-10).</p>
            <Field label="Prevailing wage (CAD an hour)" error={errors.prevailing}><Input inputMode="decimal" value={f.prevailing} onChange={set("prevailing")} data-lmia-prevailing-wage /></Field>
            <Field label="Where the prevailing wage comes from" error={errors.prevailingSource} hint="The page and date you read it on."><Input value={f.prevailingSource} onChange={set("prevailingSource")} maxLength={500} data-lmia-prevailing-source /></Field>
          </div> : null}
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">3 · Stream and positions</legend>
          {proposal.data ? <p className="flex flex-wrap items-center gap-2 text-sm" data-lmia-proposal>
            <span>{proposal.data.stream ? `Proposed: ${proposal.data.stream === "high_wage" ? "high-wage" : "low-wage"}.` : "No proposal."} {proposal.data.why}</span>
            {threshold ? (threshold.sample ? (recording ? null : <Pill tone="warn" title={SAMPLE_TIP}>Sample</Pill>) : <span className="text-xs text-text-muted">Threshold {money(threshold.hourlyCents, threshold.currency)}{threshold.source && typeof threshold.source === "object" && "date" in threshold.source ? `, read ${threshold.source.date}` : ""}</span>) : null}
          </p> : <p className="text-sm text-text-muted">Choose a location and give the wage to see the proposed stream.</p>}
          <Field label="Stream" error={errors.combinationId}>
            <Select value={combinationId} onChange={set("combinationId")} data-lmia-stream>
              <option value="">Choose…</option>{(choices.data?.combinations ?? []).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
          {differs ? <Field label="Why this stream, not the proposal?" error={errors.streamReason}><Textarea value={f.streamReason} onChange={set("streamReason")} rows={2} maxLength={300} /></Field> : null}
          <Field label="Positions" error={errors.positions}><Input inputMode="numeric" value={f.positions} onChange={set("positions")} data-lmia-positions /></Field>
        </fieldset>
      </div>
    </Panel>
  );
}

/** "Add a location" with the same-location offer (AG-17-3): a match is offered, never blocked. */
function AddLocation({ base, regions, done }: { base: string; regions: Choices["regions"]; done: (id: string | null) => void }) {
  const recording = useRecording();   // copy lint: a film hides the Sample words
  const [l, setL] = React.useState({ label: "", address: "", province: "" });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [offer, setOffer] = React.useState<{ locationId: string; message: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function add(addAsNew = false) {
    setBusy(true);
    try {
      const r = await staffApi<{ created: boolean; offer: { locationId: string; message: string } | null; location: { id: string } }>(`${base}/locations`, { method: "POST", json: { label: l.label, address: l.address, province: l.province, ...(addAsNew ? { addAsNew: true } : {}) } });
      if (r.offer && !r.created) setOffer(r.offer); else done(r.location.id);
    } catch (e) { setErrors(e instanceof StaffApiError ? { ...(e.problem.fields ?? {}), _: e.message } as Record<string, string> : { _: "The location could not be added. Try again." }); }
    finally { setBusy(false); }
  }
  const sample = regions.some((r) => r.sample);
  return (
    <div className="space-y-3 rounded-lg border border-border p-3" data-add-location-form>
      {errors._ ? <p role="alert" className="text-xs text-text-danger">{errors._}</p> : null}
      <Field label="Location name" error={errors.label}><Input value={l.label} onChange={(e) => setL({ ...l, label: e.target.value })} maxLength={120} data-location-label /></Field>
      <Field label="Street address" error={errors.address}><Input value={l.address} onChange={(e) => setL({ ...l, address: e.target.value })} maxLength={300} data-location-address /></Field>
      <Field label="Province or territory" error={errors.province} hint={sample && !recording ? "Sample list: not read from an official page yet." : undefined}>
        <Select value={l.province} onChange={(e) => setL({ ...l, province: e.target.value })} data-location-province><option value="">Choose…</option>{regions.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}</Select>
      </Field>
      {offer ? <Notice tone="warn" title={offer.message} action={<span className="flex gap-2"><Button size="sm" onClick={() => done(offer.locationId)}>Use it</Button><Button size="sm" variant="secondary" busy={busy} onClick={() => void add(true)}>Add as new</Button></span>} />
        : <div className="flex gap-2"><Button size="sm" busy={busy} onClick={() => void add()} data-location-save>Add the location</Button><Button size="sm" variant="secondary" onClick={() => done(null)}>Cancel</Button></div>}
    </div>
  );
}
