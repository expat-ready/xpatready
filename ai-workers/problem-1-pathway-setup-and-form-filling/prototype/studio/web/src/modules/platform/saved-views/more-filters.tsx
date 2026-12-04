// PF-22s part 5 (concept #3862 frames K and L; BR-16; PF-22v filter.ts): "More filters" adds a custom-field filter to a
// list, kept in the address as `cf.<key>=` (the words a saved view stores), each shown as a removable chip. By type:
// Choose one / Choose several "is any of"; Number "between"; Date "from / to"; Yes / no; the text types "contains".
// Archived fields are not offered. A cf word in the address that names no active field, or a value that does not fit
// it, is never sent: "This filter could not be used", named, with Remove it; the other filters are applied (frame L).
// The Board filters by sources only (challenge M1): a custom-field filter chosen there opens the List with it.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui/controls";
import { CHOICE, cfProblem, cfWords, RANGE, type CustomField } from "./contract";
import { cfParts, useCustomFields } from "./hooks";

const TYPE_WORDS: Record<string, string> = { SELECT: "is any of", MULTI_SELECT: "is any of", NUMBER: "between", DATE: "from / to", CHECKBOX: "yes or no" };

export function MoreFilters({ kind, board = false }: { kind: string; board?: boolean }) {
  const [params, setParams] = useSearchParams();
  const fields = useCustomFields(kind);
  const parts = cfParts(params, fields.data);
  const [open, setOpen] = React.useState(false), [opened, setOpened] = React.useState(0);
  const button = React.useRef<HTMLButtonElement>(null);
  const without = (word: string) => { const p = new URLSearchParams(params); p.delete(word); setParams(p, { replace: true }); };
  const active = fields.data ?? [];
  if (!active.length && !parts.length) return null;   // no custom fields for this list: nothing to offer
  return (
    <>
      {parts.filter((p) => !p.problem).map((p) => (
        <span key={p.word} data-cf-chip={p.key} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-primary bg-primary/10 py-0.5 pl-3 pr-1 text-sm font-medium text-text-link">
          <span className="[overflow-wrap:anywhere]">{p.field?.label ?? p.key}: {cfWords(p.field, p.values)}</span>
          <button type="button" aria-label={`Remove the filter ${p.field?.label ?? p.key}`} onClick={() => without(p.word)} className="rounded-full px-1.5 outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">×</button>
        </span>
      ))}
      {active.length ? <Button ref={button} variant="link" size="sm" data-more-filters onClick={() => { setOpened((n) => n + 1); setOpen(true); }}>+ More filters</Button> : null}
      {parts.filter((p) => p.problem).map((p) => (
        <Notice key={p.word} tone="danger" title="This filter could not be used" className="w-full basis-full" action={<Button variant="outline" size="sm" data-cf-remove={p.key} onClick={() => without(p.word)}>Remove it</Button>}>
          <span data-cf-refused={p.key}>{p.problem} The other filters are applied.</span>
        </Notice>
      ))}
      <AddFilter key={opened} board={board} open={open} onOpenChange={setOpen} fields={active} returnFocus={() => button.current}
        onApply={(f, values) => { const p = board ? new URLSearchParams([["view", "list"], ...params.getAll("source").map((s) => ["source", s])]) : new URLSearchParams(params); p.delete(`cf.${f.key}`); for (const v of values) p.append(`cf.${f.key}`, v); setParams(p, { replace: true }); setOpen(false); }} />
    </>
  );
}

/** Frame K: pick a field, then its value by type. */
function AddFilter({ open, onOpenChange, fields, onApply, returnFocus, board }: { board: boolean; open: boolean; onOpenChange: (o: boolean) => void; fields: CustomField[]; onApply: (f: CustomField, values: string[]) => void; returnFocus: () => HTMLElement | null }) {
  const [key, setKeyRaw] = React.useState(fields[0]?.key ?? ""), [picked, setPicked] = React.useState<string[]>([]), [a, setA] = React.useState(""), [b, setB] = React.useState(""), [tried, setTried] = React.useState(false);
  const setKey = (k: string) => { setKeyRaw(k); setPicked([]); setA(""); setB(""); setTried(false); };   // another field starts empty
  const f = fields.find((x) => x.key === key);
  const values = !f ? [] : CHOICE.has(f.type) ? picked : f.type === "CHECKBOX" ? (a ? [a] : []) : RANGE.has(f.type) ? (a.trim() || b.trim() ? [`${a.trim()}..${b.trim()}`] : []) : a.trim() ? [a.trim()] : [];
  const error = !f ? null : !values.length ? (CHOICE.has(f.type) ? "Choose at least one." : f.type === "CHECKBOX" ? "Choose Yes or No." : RANGE.has(f.type) ? "Fill in from, to, or both." : "Type what to look for.") : cfProblem(f, values, f.key);
  const apply = () => { setTried(true); if (f && !error) onApply(f, values); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Filter by a custom field" description={board ? "The Board shows sources only: the filter opens the List." : undefined} returnFocus={returnFocus}
      footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button data-cf-apply onClick={apply}>Apply filter</Button></>}>
      <div className="flex flex-col gap-4">
        <Field label="Field"><Select data-cf-field value={key} onChange={(e) => setKey(e.target.value)}>{fields.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</Select></Field>
        {f && CHOICE.has(f.type) ? (
          <fieldset className="flex flex-col gap-1"><legend className="text-sm font-semibold">{f.label} is any of</legend>
            {f.options.map((o) => <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={picked.includes(o)} onChange={(e) => setPicked(e.target.checked ? [...picked, o] : picked.filter((x) => x !== o))} /> {o}</label>)}
            {tried && error ? <p className="text-xs font-semibold text-text-danger">{error}</p> : null}
          </fieldset>
        ) : f?.type === "CHECKBOX" ? (
          <fieldset className="flex flex-col gap-1"><legend className="text-sm font-semibold">{f.label}</legend>
            {[["true", "Yes"], ["false", "No"]].map(([v, w]) => <label key={v} className="flex items-center gap-2 text-sm"><input type="radio" name="cf-yes-no" checked={a === v} onChange={() => setA(v)} /> {w}</label>)}
            {tried && error ? <p className="text-xs font-semibold text-text-danger">{error}</p> : null}
          </fieldset>
        ) : f && RANGE.has(f.type) ? (
          <div className="flex flex-wrap gap-3">
            <Field label={`${f.label} from`} error={tried ? error : null}><Input type={f.type === "DATE" ? "date" : "text"} inputMode={f.type === "NUMBER" ? "decimal" : undefined} value={a} onChange={(e) => setA(e.target.value)} /></Field>
            <Field label={`${f.label} to`}><Input type={f.type === "DATE" ? "date" : "text"} inputMode={f.type === "NUMBER" ? "decimal" : undefined} value={b} onChange={(e) => setB(e.target.value)} /></Field>
          </div>
        ) : f ? (
          <Field label={`${f.label} contains`} error={tried ? error : null}><Input data-cf-text value={a} maxLength={200} onChange={(e) => setA(e.target.value)} /></Field>
        ) : null}
        {f ? <p className="text-xs text-text-muted">{f.label}: {TYPE_WORDS[f.type] ?? "contains"}.</p> : null}
      </div>
    </Dialog>
  );
}
