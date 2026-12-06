// FO-12s (R1.36 row text; concept screens/fo-12s-automation r2 BR-9, BR-10; AG-2-13b, FO-10 parts 1-2): Sales › Settings ›
// Lead assignment. Owner and Admin (agent/prospect:configure-source) say who gets each door's new leads: one person, or
// round robin among chosen active staff; a rule can be switched off (its new leads fall to the next rule, or Unassigned).
// The firm's catch-all ("How new leads are shared", any door and any service) is shown read-only as its own first row and
// the Add rule dialog never offers that combination (no silent overwrite; challenge M4). A lead added by hand belongs to
// the person who added it (AG-2-13b), so no door "by hand" is offered. Choosing a service is not offered yet: no route
// lists the firm's services to staff (a rule saved with one elsewhere is shown with its name). Every refusal is shown in
// the server's words.
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Notice, Pill, Select, Table } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { can } from "../sales/contract";
import { useOwners } from "../sales/prospect-actions";
import { SalesFrame, useStaff } from "../sales/sales-frame";
import { staffApi, StaffApiError } from "../sales/session";
import { ASSIGN_PATH, DOORS, doorWords, KEYS, Rules, type Rule } from "./contract";

const KEY = ["fo", "assignment-rules"];
const words = (e: unknown, fallback: string) => e instanceof StaffApiError && e.status < 500 ? e.message : fallback;
const catchAll = (r: Rule) => r.door === null && r.serviceId === null;

function AddRule({ open, onOpenChange, opener }: { open: boolean; onOpenChange: (o: boolean) => void; opener: () => HTMLElement | null }) {
  const qc = useQueryClient(), owners = useOwners();
  const [door, setDoor] = React.useState(""), [strategy, setStrategy] = React.useState<"OWNER" | "ROUND_ROBIN" | "">(""), [owner, setOwner] = React.useState(""), [among, setAmong] = React.useState<string[]>([]);
  const first = React.useRef<HTMLSelectElement>(null);
  const save = useMutation({
    mutationFn: async () => staffApi(ASSIGN_PATH, { method: "POST", json: strategy === "OWNER" ? { door, strategy, ownerStaffId: owner } : { door, strategy, eligibleStaffIds: among } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: KEY }); onOpenChange(false); },
  });
  const show = onOpenChange;
  const [tried, setTried] = React.useState(false);   // a fresh form each time it opens: the page mounts it anew (key)
  const fields = save.error instanceof StaffApiError ? save.error.problem.fields ?? {} : {};
  const local = !door ? "Choose a door." : !strategy ? "Choose one person or round robin." : strategy === "OWNER" && !owner ? "Choose the person." : strategy === "ROUND_ROBIN" && !among.length ? "Tick at least one person." : null;
  return (
    <Dialog open={open} onOpenChange={show} title="Add a rule" description="New leads from this door go to the person you choose. A rule for the same door replaces the one there."
      initialFocus={() => first.current as unknown as HTMLInputElement | null} returnFocus={opener}
      footer={<><Button variant="secondary" onClick={() => show(false)}>Cancel</Button><Button busy={save.isPending} data-rule-save onClick={() => { setTried(true); if (!local && !save.isPending) save.mutate(); }}>Save rule</Button></>}>
      <div className="flex flex-col gap-4">
        <Field label="Door" error={fields.door ?? (tried && !door ? "Choose a door." : null)}>
          <Select ref={first} value={door} onChange={(e) => setDoor(e.target.value)} data-rule-door>
            <option value="">Choose…</option>{DOORS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </Select>
        </Field>
        <p className="-mt-2 text-xs text-text-muted">A lead added by hand always belongs to the person who added it.</p>
        <fieldset>
          <legend className="text-sm font-medium">Who gets them</legend>
          <div className="mt-2 flex flex-col gap-2">
            {([["OWNER", "One person"], ["ROUND_ROBIN", "Round robin: take turns among the people ticked"]] as const).map(([v, label]) => (
              <label key={v} className="flex items-center gap-2 text-sm"><input type="radio" name="rule-strategy" value={v} checked={strategy === v} onChange={() => setStrategy(v)} className="size-4" data-rule-strategy={v} />{label}</label>
            ))}
          </div>
          {tried && !strategy ? <p role="alert" className="mt-1 text-sm text-text-danger">Choose one person or round robin.</p> : null}
        </fieldset>
        {strategy === "OWNER" ? <Field label="Person" error={fields.ownerStaffId ?? (tried && !owner ? "Choose the person." : null)}>
          <Select value={owner} onChange={(e) => setOwner(e.target.value)} data-rule-owner><option value="">Choose…</option>{owners.choices.map((o) => <option key={o.staffId} value={o.staffId}>{o.displayName}</option>)}</Select>
        </Field> : null}
        {strategy === "ROUND_ROBIN" ? <fieldset>
          <legend className="text-sm font-medium">People who take turns</legend>
          <div className="mt-2 flex flex-col gap-1">
            {owners.choices.map((o) => <label key={o.staffId} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={among.includes(o.staffId)} onChange={(e) => setAmong(e.target.checked ? [...among, o.staffId] : among.filter((x) => x !== o.staffId))} data-rule-among={o.displayName} />{o.displayName}</label>)}
            {!owners.choices.length ? <p className="text-sm text-text-muted">Nobody in your firm can work leads yet.</p> : null}
          </div>
          {fields.eligibleStaffIds || (tried && !among.length) ? <p role="alert" className="mt-1 text-sm text-text-danger">{fields.eligibleStaffIds ?? "Tick at least one person."}</p> : null}
        </fieldset> : null}
        {save.isError && !Object.keys(fields).length ? <Notice tone="danger" title={words(save.error, "Not saved. Please try again.")} /> : null}
      </div>
    </Dialog>
  );
}

function Body() {
  const me = useStaff(), owners = useOwners(), qc = useQueryClient();
  const q = useQuery({ queryKey: KEY, retry: false, enabled: can(me, KEYS.assign), queryFn: async () => Rules.parse(await staffApi(ASSIGN_PATH)) });
  const [adding, setAdding] = React.useState(false), [round, setRound] = React.useState(0), opener = React.useRef<HTMLButtonElement>(null);
  const [note, setNote] = React.useState<{ id: string; text: string; bad?: boolean } | null>(null);
  const off = useMutation({
    mutationFn: async (r: Rule) => staffApi(`${ASSIGN_PATH}/${encodeURIComponent(r.id)}/off`, { method: "POST", json: {} }),
    onSuccess: (_d, r) => setNote({ id: r.id, text: "Switched off. New leads from this door go to the next rule, or to Unassigned leads." }),
    onError: (e, r) => setNote({ id: r.id, text: words(e, "Not switched off. Please try again."), bad: true }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
  const header = <header className="flex flex-wrap items-start justify-between gap-2"><div><h1 className="text-2xl font-semibold">Lead assignment</h1><p className="mt-1 text-sm text-text-muted">Who gets each door's new leads. A lead no rule places waits in Unassigned leads.</p></div>
    {can(me, KEYS.assign) ? <Button ref={opener} data-rule-add onClick={() => { setRound((n) => n + 1); setAdding(true); }}>Add a rule</Button> : null}</header>;
  const wrap = (b: React.ReactNode) => <div className="mx-auto flex max-w-5xl flex-col gap-4">{header}{b}</div>;
  if (!can(me, KEYS.assign) || (q.error instanceof StaffApiError && q.error.status === 403)) return wrap(<Notice tone="info" title="Lead assignment is set by your firm's Owner or Admin." />);
  if (q.isPending || !owners.settled) return wrap(<div role="status" aria-label="Loading the rules"><Skeleton className="h-32" /></div>);
  if (q.isError) return wrap(<Notice tone="danger" title={words(q.error, "Could not load the rules.")} action={<Button variant="secondary" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />);
  const who = (r: Rule) => r.strategy === "OWNER" ? owners.name(r.ownerStaffId) : `Round robin: ${r.eligibleStaffIds.map((id) => owners.name(id)).join(", ") || "nobody ticked"}`;
  const shared = q.data.find(catchAll), rules = q.data.filter((r) => !catchAll(r));
  const offButton = (r: Rule) => r.active ? <Button size="sm" variant="outline" busy={off.isPending && off.variables?.id === r.id} aria-label={`Switch off the rule for ${doorWords(r.door)}`} onClick={() => { setNote(null); off.mutate(r); }}>Switch off</Button> : null;
  const noteOf = (r: Rule) => note?.id === r.id ? <p role={note.bad ? "alert" : "status"} className={`mt-1 text-xs ${note.bad ? "text-text-danger" : "text-text-ok"}`} data-rule-note>{note.text}</p> : null;
  const serviceOf = (r: Rule) => r.serviceLabel ? <>{r.serviceLabel}{r.serviceActive === false ? <span className="text-text-muted"> (no longer offered)</span> : null}</> : "Any service";
  return wrap(<>
    {/* Below 640 px the table becomes stacked rows (BR-10): one card per rule, the same words and controls. */}
    <ul className="flex flex-col gap-2 sm:hidden" aria-label="Assignment rules">
      <li className="rounded-xl border border-border bg-surface-raised p-3 text-sm" data-rule-sharing-card>
        <p className="font-medium">How new leads are shared</p><p className="text-xs text-text-muted">Any door, any service: used when no rule below fits. Changed in the firm's sharing setting.</p>
        <p className="mt-1">{shared?.active ? who(shared) : "Anyone takes it"}</p>
      </li>
      {rules.map((r) => (
        <li key={r.id} className="rounded-xl border border-border bg-surface-raised p-3 text-sm" data-rule-card={`${r.door ?? "ANY"}:${r.serviceId ?? "ANY"}`}>
          <div className="flex items-center justify-between gap-2"><p className="font-medium">{doorWords(r.door)} · {serviceOf(r)}</p><Pill tone={r.active ? "ok" : "neutral"}>{r.active ? "On" : "Off"}</Pill></div>
          <p className="mt-1 [overflow-wrap:anywhere]">{who(r)}</p>
          <div className="mt-2">{offButton(r)}{noteOf(r)}</div>
        </li>
      ))}
    </ul>
    <div className="hidden sm:block">
    <Table label="Assignment rules" head={["Door", "Service", "Who gets them", "State", ""]}>
      <tr data-rule-sharing>
        <td>How new leads are shared <span className="block text-xs text-text-muted">Any door, any service: used when no rule below fits</span></td>
        <td>Any service</td>
        <td>{shared?.active ? who(shared) : "Anyone takes it"}</td>
        <td><Pill tone="neutral">Firm setting</Pill></td>
        <td className="text-xs text-text-muted">Changed in the firm's sharing setting</td>
      </tr>
      {rules.map((r) => (
        <tr key={r.id} data-rule={`${r.door ?? "ANY"}:${r.serviceId ?? "ANY"}`}>
          <td>{doorWords(r.door)}</td>
          <td>{serviceOf(r)}</td>
          <td className="[overflow-wrap:anywhere]">{who(r)}</td>
          <td><Pill tone={r.active ? "ok" : "neutral"}><span data-rule-state>{r.active ? "On" : "Off"}</span></Pill></td>
          <td className="text-right">{offButton(r)}{noteOf(r)}</td>
        </tr>
      ))}
    </Table>
    </div>
    {!rules.length ? <p className="text-sm text-text-muted" data-rules-empty>No door rules yet. New leads follow How new leads are shared. Use Add a rule to send a door's leads to someone.</p> : null}
    <AddRule key={round} open={adding} onOpenChange={setAdding} opener={() => opener.current} />
  </>);
}

export function AssignmentPage() {
  return <SalesFrame crumbs={[{ label: "Settings" }, { label: "Lead assignment" }]}><Body /></SalesFrame>;
}
