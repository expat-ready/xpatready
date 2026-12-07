// FO-15s BR-1..BR-3: the Assess side panel. Programs from FO-15b's `assessable` (BR-1); the facts form is the union of
// the chosen programs' required facts, one field per role and key, Principal then Spouse, prefilled from the stored
// answers (BR-2); Run saves the answers (PUT facts: an emptied answer is cleared) and runs the chosen programs in one
// call (BR-3). A program already run needs a reason: the server decides and names `reason`, shown at its field.
import * as React from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Pill, Select, Textarea } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { useLock } from "../sales/prospect-actions";
import { base, choiceWords, Fact, factFieldId, Facts, isSample, numberWords, Releases, ROLE_WORDS, storedReadable, unreadableWords, type Role } from "./contract";

export const NO_PROGRAM = "Choose at least one program.";
const keyOf = (f: { role: string; key: string }) => `${f.role}|${f.key}`;
/** A stored answer as the field shows it: Yes/No for yes_no, the number or the words as typed. */
const shown = (f: Fact) => (f.value === null || f.value === undefined ? "" : f.value === true ? "yes" : f.value === false ? "no" : String(f.value));
/** A field's text as the value the server keeps (null clears it). */
function valueOf(f: Fact, text: string): unknown {
  const t = text.trim();
  if (!t) return null;
  if (f.value_type === "yes_no") return t === "yes";
  if (f.value_type === "number") { const n = Number(t); return Number.isFinite(n) ? n : t; }
  return t;
}

export type Opening = { programs?: string[]; focus?: { role: string; key: string } };

export function RunSheet({ personId, prospectId, name, opening, onOpenChange, ranBefore, returnFocus }: {
  personId: string; prospectId?: string; name: string; opening: Opening; onOpenChange: (o: boolean) => void;
  /** Programs (combination ids) this person already has a run of: choosing one asks for a reason. */ ranBefore: Set<string>;
  returnFocus: () => HTMLElement | null | undefined;
}) {
  const qc = useQueryClient(), toast = useToast(), lock = useLock();
  const list = useQuery({ queryKey: ["fo", "assessment", personId, "assessable"], retry: false, queryFn: async () => Releases.parse(await staffApi(base(personId) + "/assessable")) });
  // Mounted fresh at each opening (the panel draws it only while open), so every field starts from the server's answers.
  // Until the person ticks a box, the programs are the ones the opener named (a card's "Answer" link).
  const [picked, setPicked] = React.useState<string[] | null>(null);
  const chosen = picked ?? (list.data?.releases.filter((r) => (opening.programs ?? []).includes(r.combination_id)).map((r) => r.release_id) ?? []);
  const setChosen = (f: (c: string[]) => string[]) => setPicked(f(chosen));
  const [text, setText] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<{ programs?: string; reason?: string; general?: string }>({});
  /** Review nit 1: a number field holding text the browser cannot read (e.g. "7e") is refused at that field, never sent as
   *  a cleared answer. QA-906: so is a number out of its fact's range or not whole, and an answer the server refused. */
  const [factErrors, setFactErrors] = React.useState<Record<string, string>>({});
  const sent = React.useRef<Fact[]>([]);
  const [askReason, setAskReason] = React.useState(false);
  const focused = React.useRef(false);
  const facts = useQueries({ queries: chosen.map((id) => ({ queryKey: ["fo", "assessment", personId, "facts", id], retry: false, queryFn: async () => Facts.parse(await staffApi(`${base(personId)}/facts?release=${encodeURIComponent(id)}`)) })) });
  const loading = facts.some((f) => f.isPending), failed = facts.find((f) => f.isError);
  // The union, one field per role and key, in the order the programs ask (BR-2).
  const nameOfRelease = (id: string) => list.data?.releases.find((r) => r.release_id === id)?.name ?? "";
  const { fields, askedBy } = React.useMemo(() => {
    const seen = new Map<string, Fact>(), by = new Map<string, string[]>();
    for (const f of facts) for (const x of f.data?.facts ?? []) {
      if (!seen.has(keyOf(x))) seen.set(keyOf(x), x);
      by.set(keyOf(x), [...(by.get(keyOf(x)) ?? []), nameOfRelease(f.data!.release_id)]);
    }
    return { fields: [...seen.values()], askedBy: by };
  }, [facts, list.data]);   // eslint-disable-line react-hooks/exhaustive-deps -- nameOfRelease reads list.data
  const val = (f: Fact) => text[keyOf(f)] ?? shown(f);
  React.useEffect(() => {
    // The "Answer" link's field gets focus once its form is drawn.
    if (focused.current || !opening.focus || loading) return;
    const el = document.getElementById(factFieldId(opening.focus.role, opening.focus.key));
    if (el) { focused.current = true; el.focus(); }
  }, [loading, fields, opening.focus]);
  const programOf = (releaseId: string) => list.data?.releases.find((r) => r.release_id === releaseId)?.combination_id ?? "";
  const needsReason = askReason || chosen.some((id) => ranBefore.has(programOf(id)));

  const run = useMutation({
    mutationFn: async () => {
      // Breaker M3: only what the person changed here is sent (a stored answer the form cannot show is never rewritten);
      // an answer emptied here is sent as null, which clears it (never kept as "no").
      const put = fields.filter((f) => keyOf(f) in text && (val(f).trim() || f.answered));
      sent.current = put;
      if (put.length) await staffApi(base(personId) + "/facts", { method: "PUT", json: { facts: put.map((f) => ({ role: f.role, key: f.key, value: valueOf(f, val(f)) })) } });
      return staffApi<{ assessments: unknown[] }>(base(personId) + "/run", { method: "POST", json: { release_ids: chosen, ...(reason.trim() ? { reason } : {}), ...(prospectId ? { prospect_id: prospectId } : {}) } });
    },
    onSuccess: (r) => {
      toast.push({ tone: "ok", text: `Assessment run for ${r.assessments.length} program${r.assessments.length === 1 ? "" : "s"}.` });
      void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId] }); void qc.invalidateQueries({ queryKey: ["fo", "prospects"] });
      onOpenChange(false);
    },
    onError: (e) => {
      void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "facts"] });   // the answers were saved even if the run was refused
      if (e instanceof StaffApiError && e.field("reason")) { setAskReason(true); setErrors({ reason: e.field("reason")! }); setTimeout(() => document.querySelector<HTMLElement>("[data-assess-reason]")?.focus(), 0); return; }
      if (e instanceof StaffApiError && e.field("release_ids")) { setErrors({ programs: e.field("release_ids")! }); return; }
      // QA-906: an answer refused at input is named at its field (nothing was stored, nothing run).
      const refused = e instanceof StaffApiError ? sent.current.flatMap((f, i) => (e.field(`facts.${i}.value`) ? [[keyOf(f), e.field(`facts.${i}.value`)!] as const] : [])) : [];
      if (refused.length) {
        setFactErrors(Object.fromEntries(refused));
        const first = sent.current.find((f) => keyOf(f) === refused[0][0]);
        if (first) setTimeout(() => document.getElementById(factFieldId(first.role, first.key))?.focus(), 0);
        return;
      }
      setErrors({ general: e instanceof StaffApiError ? e.message : "Could not run the assessment. Please try again." });
    },
    onSettled: () => lock.free(),
  });
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chosen.length) { setErrors({ programs: NO_PROGRAM }); return; }
    // Review r2 I1: the boxes are read at Run (validity.badInput), never only the flag onChange set: "7e" has the value
    // "" already, so emptying it fires no change and a flag alone would refuse an empty box for ever.
    // QA-906: and out of the fact's range, or not whole when it asks for a whole number.
    const unread = (f: Fact) => { const v = (document.getElementById(factFieldId(f.role, f.key)) as HTMLInputElement | null)?.validity; return !!v && (v.badInput || v.rangeUnderflow || v.rangeOverflow || v.stepMismatch); };
    const now = Object.fromEntries(fields.filter((f) => f.value_type === "number" && unread(f)).map((f) => [keyOf(f), numberWords(f)]));
    setFactErrors(now);
    const bad = fields.find((f) => keyOf(f) in now);
    if (bad) { document.getElementById(factFieldId(bad.role, bad.key))?.focus(); return; }
    if (lock.take()) run.mutate();
  };
  const group = (role: Role) => fields.filter((f) => f.role === role);
  return (
    <Panel open onOpenChange={onOpenChange} title="Assess" description={`${name}. Answers are saved on this person and used by every program.`} returnFocus={returnFocus}
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button busy={run.isPending} onClick={() => submit()} data-assess-run>Run</Button></>}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5" data-assess-form>
        {errors.general ? <Notice tone="danger" title={errors.general} /> : null}
        <fieldset className="flex flex-col gap-2" aria-describedby={errors.programs ? "fo15s-programs-error" : undefined}>
          <legend className="mb-1 text-sm font-semibold">Programs</legend>
          {list.isPending ? <p className="text-sm text-text-muted">Loading the programs…</p>
            : list.isError ? <Notice tone="danger" title="Assessment is not available right now." action={<Button variant="link" size="sm" onClick={() => list.refetch()}>Try again</Button>} />
              : !list.data.releases.length ? <p data-no-programs className="text-sm text-text-muted">No program is released for assessment yet.</p>
                : list.data.releases.map((r) => (
                  <label key={r.release_id} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5 size-4" checked={chosen.includes(r.release_id)} data-program={r.name}
                      onChange={(e) => { setErrors({}); setChosen((c) => (e.target.checked ? [...c, r.release_id] : c.filter((x) => x !== r.release_id))); }} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{r.name} <span className="text-text-muted">· release {r.version}</span>{r.assessment_only ? <> <Pill>Assessment only</Pill></> : null}</span>
                  </label>
                ))}
          {errors.programs ? <p id="fo15s-programs-error" role="alert" className="text-xs text-text-danger">{errors.programs}</p> : null}
        </fieldset>
        {failed ? <Notice tone="danger" title="Could not load the questions." action={<Button variant="link" size="sm" onClick={() => failed.refetch()}>Try again</Button>} /> : null}
        {chosen.length && loading ? <p className="text-sm text-text-muted">Loading the questions…</p> : null}
        {(["principal", "spouse"] as const).map((role) => group(role).length ? (
          <fieldset key={role} className="flex flex-col gap-3" data-facts-role={role}>
            <legend className="mb-1 text-sm font-semibold">{ROLE_WORDS[role]}</legend>
            {role === "spouse" ? <p className="text-xs text-text-muted">Leave these empty when there is no spouse or partner on the application.</p> : null}
            {group(role).map((f) => <FactField key={keyOf(f)} f={f} askedBy={askedBy.get(keyOf(f)) ?? []} value={val(f)} typed={keyOf(f) in text} error={factErrors[keyOf(f)] ?? null}
              onChange={(v, unreadable) => { setText((t) => ({ ...t, [keyOf(f)]: v })); setErrors({}); setFactErrors((b) => { const n = { ...b }; if (unreadable) n[keyOf(f)] = numberWords(f); else delete n[keyOf(f)]; return n; }); }} />)}
          </fieldset>
        ) : null)}
        {needsReason ? (
          <Field label="Why run it again?" error={errors.reason ?? null} hint={errors.reason ? undefined : "A program this person was already assessed for keeps its earlier run; say why it is run again."}>
            <Textarea rows={3} maxLength={2000} value={reason} onChange={(e) => { setReason(e.target.value); setErrors({}); }} data-assess-reason />
          </Field>
        ) : null}
      </form>
    </Panel>
  );
}

function FactField({ f, askedBy, value, typed, error, onChange }: { f: Fact; askedBy: string[]; value: string; typed: boolean; error: string | null; onChange: (v: string, unreadable?: boolean) => void }) {
  // Review round 1 (Important 1): a stored answer the scoring cannot read is named at its field until it is answered again.
  const unreadable = !typed && f.answered && !storedReadable(f);
  const bad = !!error || unreadable;
  const id = factFieldId(f.role, f.key), note = `${id}-note`;
  const sample = isSample(f.wording);
  const control = f.value_type === "yes_no" ? (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} aria-describedby={note}><option value="">Not answered</option><option value="yes">Yes</option><option value="no">No</option>{value && value !== "yes" && value !== "no" ? <option value={value}>{value} (as stored)</option> : null}</Select>
  ) : f.value_type === "single_choice" && f.allowed_values?.length ? (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} aria-describedby={note}><option value="">Not answered</option>{f.allowed_values.map((v) => <option key={v} value={v}>{choiceWords(v)}</option>)}{value && !f.allowed_values.includes(value) ? <option value={value}>{value} (as stored)</option> : null}</Select>
  ) : (
    <Input id={id} type={f.value_type === "number" ? "number" : "text"} inputMode={f.value_type === "number" ? (f.whole ? "numeric" : "decimal") : undefined} maxLength={500} value={value}
      {...(f.value_type === "number" ? { step: f.whole ? 1 : "any", min: f.min, max: f.max } : {})} onChange={(e) => onChange(e.target.value, e.target.validity.badInput)} onInput={(e) => { if (!e.currentTarget.validity.badInput && bad) onChange(e.currentTarget.value, false); }} aria-invalid={bad || undefined} aria-describedby={note} className="max-w-xs" />
  );
  return (
    <div className="flex flex-col gap-1.5" data-fact={f.key}>
      <label htmlFor={id} className="text-xs font-medium text-text [overflow-wrap:anywhere]">{f.wording}{sample ? <> <Pill>Sample</Pill></> : null}</label>
      {control}
      {error ? <p id={note} role="alert" className="text-xs text-text-danger" data-fact-error>{error}</p>
        : unreadable ? <p id={note} className="text-xs text-text-danger" data-fact-error data-fact-unreadable>{unreadableWords(f.value)}</p>
        : <p id={note} className="text-xs text-text-muted">{typed ? (value.trim() ? "Saved when you run." : f.answered ? "Cleared when you run: shown as missing, never as no." : "Not answered: shown as missing, never as no.")
          : f.answered ? (f.from_merged_record ? "Answered on a record merged into this one." : "Answered.") : "Not answered yet: an empty answer is shown as missing, never as no."}{askedBy.length ? ` Asked for: ${askedBy.join("; ")}.` : ""}</p>}
    </div>
  );
}
