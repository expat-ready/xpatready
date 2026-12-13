// PF-29f part p5b (concept r2.1 BR-13, S6; AG-13-63; PF-29e), widened by AG1-LEAVER (R1.75): Deactivate with the whole
// hand-over in one screen. The dialog reads the person's open work first (GET /platform/staff/:id/open-work: tasks, leads,
// cases, bookings, each counted with its notes; task titles still come from GET …/open-tasks, which names only the tasks
// the reader may open). None → today's Deactivate (a reason). Some → the lists, one picker (active colleagues who may take
// every kind, never the leaver; the server's list, pre-selected with its suggestion and why) and two ways on: "Hand over and
// deactivate" or "Deactivate and leave them unassigned". The choice rides in the deactivate request (and in its "Confirm
// it's you" re-send) as `work`; the server applies it in the deactivation's own transaction; the toast says what moved,
// what still needs a person, or that nothing moved. A refusal is said on its field, with the cursor there.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../session";
import { laterToast, noneWorkToast, OpenTasks, OpenWork, shownKinds, workToast } from "./contract";

type Leaver = { id: string; name: string };
/** Opened again after the request re-sent from "Confirm it's you" was refused (break p5b M2): the reason kept, the refusal shown. */
export type Again = { reason: string; err: { to?: string; all?: string } };
/** Sends the deactivation; `what` is the toast (its MOVED_TOKEN is filled from the answer). Throws the server's refusal. */
export type Send = (json: { reason?: string; work?: { to: string } | "skip" }, what: string) => Promise<void>;

const words = (name: string) => `${name}'s sessions end at once and they cannot sign in. Their work stays, shown as "(Inactive) ${name}". Their seat is freed. They are not emailed.`;

/** Drawn only while open, and fresh for each person (its state starts empty each time it opens). */
/** `later` (break F2): the person is already deactivated and some of their work is still with them: the same dialog
 *  hands it over (POST …/hand-over), with no reason and no lock-out words. */
export function DeactivateDialog({ leaver, onClose, send, again, later = false }: { leaver: Leaver | null; onClose: () => void; send: Send; again?: Again | null; later?: boolean }) {
  return leaver ? <Open key={leaver.id} leaver={leaver} onClose={onClose} send={send} again={again ?? null} later={later} /> : null;
}

const openWorkOf = async (id: string) => {
  const enc = encodeURIComponent(id), w = OpenWork.parse(await staffApi(`/platform/staff/${enc}/open-work`));
  const tasks = w.kinds.some((k) => k.kind === "tasks" && k.count > 0) ? OpenTasks.parse(await staffApi(`/platform/staff/${enc}/open-tasks`)) : null;
  return { ...w, tasks };
};

/** Break F2: on a deactivated person's panel, what is still with them (a booking no one was free for, a type they hosted
 *  alone, a lead representative slot, a rotation, or all of it after a failed hand-over), and the way to hand it over. */
export function LeftWork({ leaver, onHandOver }: { leaver: Leaver; onHandOver: () => void }) {
  const q = useQuery({ queryKey: ["pf", "staff", "open-work", leaver.id, "left"], retry: false, queryFn: () => openWorkOf(leaver.id) });
  const shown = q.data ? shownKinds(q.data.kinds) : [];
  if (!shown.length) return null;
  return (
    <Notice tone="warn" title={`Still with ${leaver.name}`} action={<Button variant="outline" size="sm" onClick={onHandOver} data-left-handover>Hand over their work</Button>}>
      <ul className="list-disc pl-5 text-sm [overflow-wrap:anywhere]" data-left-work>
        {shown.map((k) => <li key={k.kind} data-left-kind={k.kind}>{k.count ? `${k.label}: ${k.count}` : k.label}{k.notes.length ? ` (${k.notes.join("; ")})` : ""}</li>)}
      </ul>
      {/* Fresh-review nit 4: a type they hosted alone is not cleared by a hand-over: its new host is chosen in its settings. */}
      {shown.some((k) => k.notes.some((x) => x.includes("Only host"))) ? <p className="mt-1 text-sm" data-left-only-host>A booking type they hosted alone gets its new host in <Link to="/front-office/settings/booking-types" className="text-text-link underline">Settings → Booking types</Link>.</p> : null}
    </Notice>);
}

function Open({ leaver, onClose, send, again, later }: { leaver: Leaver; onClose: () => void; send: Send; again: Again | null; later: boolean }) {
  const q = useQuery({ queryKey: ["pf", "staff", "open-work", leaver.id], retry: false, staleTime: 0, gcTime: 0, queryFn: () => openWorkOf(leaver.id) });
  const [reason, setReason] = React.useState(again?.reason ?? ""), [picked, setTo] = React.useState<string | null>(again?.err.to ? "" : null), [busy, setBusy] = React.useState<"go" | "unassign" | null>(null);
  const [err, setErr] = React.useState<{ to?: string; all?: string }>(again?.err ?? {});
  const reasonRef = React.useRef<HTMLInputElement>(null), toRef = React.useRef<HTMLSelectElement>(null);
  const name = leaver.name, d = q.data, shown = d ? shownKinds(d.kinds) : [], some = shown.length > 0;
  const to = picked ?? d?.suggested?.id ?? "";   // the server's suggestion until a person chooses
  // The cursor goes to the field in error once the busy button is enabled again (a disabled button drops the focus, and
  // the dialog's focus trap would take it back).
  const want = React.useRef<React.RefObject<HTMLElement | null> | null>(again ? (again.err.to ? toRef : reasonRef) : null);
  React.useEffect(() => { if (busy || !want.current?.current) return;   // waits for the field to be drawn (opened again: the list is read first)
   const r = want.current; want.current = null; requestAnimationFrame(() => r.current?.focus()); });
  const focus = (r: React.RefObject<HTMLElement | null>) => { want.current = r; setErr((x) => ({ ...x })); };
  const go = async (how: "go" | "unassign") => {
    const e: typeof err = {};
    if (some && how === "go" && !to) e.to = `Choose who gets ${name}'s open work, or leave it unassigned.`;
    setErr(e);
    if (e.to) { focus(toRef); return; }
    const owner = d?.receivers.find((r) => r.id === to)?.name ?? null;
    setBusy(how);
    try {
      const work = some && how === "go" ? { to } : "skip" as const;
      if (later) await send({ work }, laterToast(name, how === "go" ? owner : null));
      else await send({ reason, work }, some ? workToast(name, how === "go" ? owner : null) : noneWorkToast(name));
    } catch (x) {
      const f = x instanceof StaffApiError ? x : null, msg = f ? f.message : "Could not save. Please try again.";
      const bad = f?.field("work") ?? f?.field("tasks");
      if (bad) { setErr({ to: bad }); setTo(""); focus(toRef); void q.refetch(); }   // the refused person is no longer chosen
      // The reason's refusal keeps PF-6's words in the notice (as before), with the cursor back in the reason.
      else { setErr({ all: msg }); if (f?.problem.code?.startsWith("REASON_")) focus(reasonRef); }
    } finally { setBusy(null); }
  };
  const reasonField = (
    <Field label="Reason (1 to 200 characters)">
      <Input ref={reasonRef} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} data-act-reason />
    </Field>);
  const t = d?.tasks, more = t ? t.count - t.first.length - t.hidden : 0;
  const n = (k: OpenWork["kinds"][number]) => `${k.label}: ${k.count}`;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={later ? `Hand over ${name}'s open work` : `Deactivate ${name}?`} description={later ? `${name} is deactivated. Choose who gets what is still with them, or leave it unassigned.` : words(name)}
      footer={<>
        <Button variant="ghost" onClick={onClose}>{later && d && !some ? "Close" : "Cancel"}</Button>
        {some ? <>
          <Button variant="outline" busy={busy === "unassign"} disabled={!!busy} onClick={() => void go("unassign")} data-handover-unassign>{later ? "Leave it unassigned" : "Deactivate and leave them unassigned"}</Button>
          <Button variant="destructive" busy={busy === "go"} disabled={!!busy} onClick={() => void go("go")} data-handover-confirm>{later ? "Hand over" : "Hand over and deactivate"}</Button>
        </> : later ? null : <Button variant="destructive" busy={busy === "go"} disabled={!d || !!busy} onClick={() => void go("go")} data-act-confirm>{`Deactivate ${name}`}</Button>}
      </>}>
      <div className="flex flex-col gap-3" data-handover>
        {q.isPending ? <p role="status" className="text-sm text-text-muted">Reading {name}'s open work…</p>
          : q.isError ? <Notice tone="danger" title={`Could not read ${name}'s open work`} action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>}>{later ? "Nothing was changed. Try again." : "Nothing was changed. Try again before you deactivate."}</Notice>
          : some && d ? <>
            <p className="text-sm font-medium" data-handover-count={d.count}>{d.count ? `${name} has ${d.count === 1 ? "1 open item" : `${d.count} open items`}.` : `Some of ${name}'s work still needs a person.`}</p>
            <ul className="flex flex-col gap-2 text-sm [overflow-wrap:anywhere]" aria-label={`${name}'s open work`} data-handover-kinds>
              {shown.map((k) => (
                <li key={k.kind} data-handover-kind={k.kind} data-count={k.count}>
                  <span className="font-medium">{n(k)}</span>
                  {k.kind === "tasks" && t ? (
                    <ul className="list-disc pl-5" aria-label={`${name}'s first open tasks`} data-handover-first>
                      {t.first.map((x) => <li key={x.id}>{x.title}</li>)}
                      {t.hidden ? <li className="text-text-muted">{t.hidden === 1 ? "1 task" : `${t.hidden} tasks`} on records you cannot open</li> : null}
                      {more > 0 ? <li className="text-text-muted">and {more} more</li> : null}
                    </ul>
                  ) : k.first.length ? <span className="text-text-muted"> ({k.first.join(", ")}{k.count > k.first.length ? ", …" : ""})</span> : null}
                  {k.notes.length ? <ul className="list-disc pl-5 text-text-muted" data-handover-notes>{k.notes.map((x) => <li key={x}>{x}</li>)}</ul> : null}
                </li>))}
            </ul>
            <Field label="Hand all open work to" error={err.to} calm
              hint={!d.receivers.length ? "Nobody else in your firm can take all of it: leave it unassigned." : d.suggested && to === d.suggested.id ? `Suggested: ${d.suggested.why}.` : undefined}>
              <Select ref={toRef} value={to} onChange={(e) => { setTo(e.target.value); setErr((x) => ({ ...x, to: undefined })); }} data-handover-to>
                <option value="">Choose a colleague…</option>{d.receivers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <p className="text-xs text-text-muted">Done and cancelled work keeps {name}'s name. Anything that cannot move is named after you confirm.</p>
          </> : later && d ? <p className="text-sm" data-left-none>Nothing is left with {name}.</p> : null}
        {d && !later ? reasonField : null}
        {err.all ? <Notice tone="danger" title="Not done"><span data-act-error>{err.all}</span></Notice> : null}
      </div>
    </Dialog>
  );
}
