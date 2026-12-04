// PF-29f part p5b (concept r2.1 BR-13, S6; AG-13-63; PF-29e): Deactivate with the hand-over. The dialog reads the person's
// open tasks first (GET /platform/staff/:id/open-tasks). None → today's Deactivate (a reason). Some → the count, the first
// 10, one owner picker (active colleagues who see tasks, never the leaver; the server's list) and two ways on: "Reassign
// and deactivate" or "Deactivate and leave them unassigned". The choice rides in the deactivate request (and in its
// "Confirm it's you" re-send) and the server applies it in the deactivation's own transaction, tasks opened meanwhile
// included; the toast says the number the server moved. A refusal is said on its field, with the cursor there.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../session";
import { handoverToast, noneToast, OpenTasks } from "./contract";

type Leaver = { id: string; name: string };
/** Opened again after the request re-sent from "Confirm it's you" was refused (break p5b M2): the reason kept, the refusal shown. */
export type Again = { reason: string; err: { to?: string; all?: string } };
/** Sends the deactivation; `what` is the toast (its MOVED_TOKEN is filled from the answer). Throws the server's refusal. */
export type Send = (json: { reason: string; tasks?: { to: string } | "unassign" }, what: string) => Promise<void>;

const words = (name: string) => `${name}'s sessions end at once and they cannot sign in. Their work stays, shown as "(Inactive) ${name}". Their seat is freed. They are not emailed.`;

/** Drawn only while open, and fresh for each person (its state starts empty each time it opens). */
export function DeactivateDialog({ leaver, onClose, send, again }: { leaver: Leaver | null; onClose: () => void; send: Send; again?: Again | null }) {
  return leaver ? <Open key={leaver.id} leaver={leaver} onClose={onClose} send={send} again={again ?? null} /> : null;
}

function Open({ leaver, onClose, send, again }: { leaver: Leaver; onClose: () => void; send: Send; again: Again | null }) {
  const q = useQuery({ queryKey: ["pf", "staff", "open-tasks", leaver.id], retry: false, staleTime: 0, gcTime: 0,
    queryFn: async () => OpenTasks.parse(await staffApi(`/platform/staff/${encodeURIComponent(leaver.id)}/open-tasks`)) });
  const [reason, setReason] = React.useState(again?.reason ?? ""), [to, setTo] = React.useState(""), [busy, setBusy] = React.useState<"go" | "unassign" | null>(null);
  const [err, setErr] = React.useState<{ to?: string; all?: string }>(again?.err ?? {});
  const reasonRef = React.useRef<HTMLInputElement>(null), toRef = React.useRef<HTMLSelectElement>(null);
  const name = leaver.name, d = q.data, some = !!d && d.count > 0;
  // The cursor goes to the field in error once the busy button is enabled again (a disabled button drops the focus, and
  // the dialog's focus trap would take it back).
  const want = React.useRef<React.RefObject<HTMLElement | null> | null>(again ? (again.err.to ? toRef : reasonRef) : null);
  React.useEffect(() => { if (busy || !want.current?.current) return;   // waits for the field to be drawn (opened again: the list is read first)
   const r = want.current; want.current = null; requestAnimationFrame(() => r.current?.focus()); });
  const focus = (r: React.RefObject<HTMLElement | null>) => { want.current = r; setErr((x) => ({ ...x })); };
  const go = async (how: "go" | "unassign") => {
    const e: typeof err = {};
    if (some && how === "go" && !to) e.to = `Choose who gets ${name}'s open tasks, or leave them unassigned.`;
    setErr(e);
    if (e.to) { focus(toRef); return; }
    const owner = d?.receivers.find((r) => r.id === to)?.name ?? null;
    setBusy(how);
    try {
      await send({ reason, tasks: some && how === "go" ? { to } : "unassign" },
        some ? handoverToast(name, how === "go" ? owner : null) : noneToast(name));
    } catch (x) {
      const f = x instanceof StaffApiError ? x : null, msg = f ? f.message : "Could not save. Please try again.";
      if (f?.field("tasks")) { setErr({ to: f.field("tasks")! }); setTo(""); focus(toRef); void q.refetch(); }   // the refused person is no longer chosen
      // The reason's refusal keeps PF-6's words in the notice (as before), with the cursor back in the reason.
      else { setErr({ all: msg }); if (f?.problem.code?.startsWith("REASON_")) focus(reasonRef); }
    } finally { setBusy(null); }
  };
  const reasonField = (
    <Field label="Reason (1 to 200 characters)">
      <Input ref={reasonRef} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} data-act-reason />
    </Field>);
  const more = d ? d.count - d.first.length - d.hidden : 0;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={`Deactivate ${name}?`} description={words(name)}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        {some ? <>
          <Button variant="outline" busy={busy === "unassign"} disabled={!!busy} onClick={() => void go("unassign")} data-handover-unassign>Deactivate and leave them unassigned</Button>
          <Button variant="destructive" busy={busy === "go"} disabled={!!busy} onClick={() => void go("go")} data-handover-confirm>Reassign and deactivate</Button>
        </> : <Button variant="destructive" busy={busy === "go"} disabled={!d || !!busy} onClick={() => void go("go")} data-act-confirm>{`Deactivate ${name}`}</Button>}
      </>}>
      <div className="flex flex-col gap-3" data-handover>
        {q.isPending ? <p role="status" className="text-sm text-text-muted">Reading {name}'s open tasks…</p>
          : q.isError ? <Notice tone="danger" title={`Could not read ${name}'s open tasks`} action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>}>Nothing was changed. Try again before you deactivate.</Notice>
          : some ? <>
            <p className="text-sm font-medium" data-handover-count={d.count}>{name} has {d.count === 1 ? "1 open task" : `${d.count} open tasks`}.</p>
            <ul className="list-disc pl-5 text-sm [overflow-wrap:anywhere]" aria-label={`${name}'s first open tasks`} data-handover-first>
              {d.first.map((t) => <li key={t.id}>{t.title}</li>)}
              {d.hidden ? <li className="text-text-muted">{d.hidden === 1 ? "1 task" : `${d.hidden} tasks`} on records you cannot open</li> : null}
              {more > 0 ? <li className="text-text-muted">and {more} more</li> : null}
            </ul>
            <Field label="Give their open tasks to" error={err.to} calm hint={d.receivers.length ? undefined : "Nobody else in your firm can take tasks: leave them unassigned."}>
              <Select ref={toRef} value={to} onChange={(e) => { setTo(e.target.value); setErr((x) => ({ ...x, to: undefined })); }} data-handover-to>
                <option value="">Choose a colleague…</option>{d.receivers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <p className="text-xs text-text-muted">Done and cancelled tasks keep {name}'s name.</p>
          </> : null}
        {d ? reasonField : null}
        {err.all ? <Notice tone="danger" title="Not done"><span data-act-error>{err.all}</span></Notice> : null}
      </div>
    </Dialog>
  );
}
