// PF-21rs B1 (R1.85; concept r2 §4 "Data requests to us", board §5; SA-11-27, BR-5, BR-7; row W1, W2): one request made to
// ExpatReady, /system/privacy/requests/:id. Its facts, its steps in order (each by our staff member's name, or the daily
// check), and its next moves: only those the API accepts from its status (Overdue is never chosen: the daily check sets
// it). Completing asks what was done; a note is optional (@SystemChange, BR-7). The API's refusals show in its words.
// HUMAN-REVIEW-1: a Human review shows what is to be reviewed and, once completed, the outcome; completing one asks
// whether the result was kept or changed.
import * as React from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Notice, Select, Textarea } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { SystemFrame, useSystemStaff } from "../frame";
import { systemApi, SystemApiError, useSystemToken } from "../session";
import { actorWords, firmWords, momentUtc } from "./contract";
import { dayWords, DSR_KEY, dueWords, moveWords, MOVES, REQUEST_COPY as C, REQUEST_STATUS_WORDS, requestFieldErrors, RequestOne, REVIEW_KIND_WORDS, REVIEW_OUTCOME_WORDS, REVIEW_OUTCOMES, stepWords, torontoToday, TYPE_WORDS } from "./requests";

type Move = "IN_PROGRESS" | "COMPLETED" | "HELD";
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid gap-1 py-1.5 sm:grid-cols-[12rem_1fr]"><dt className="text-xs font-medium text-text-muted">{label}</dt><dd className="text-sm [overflow-wrap:anywhere] whitespace-pre-line">{children}</dd></div>
);

function MoveDialog({ id, from, review, move, onOpenChange, onMoved, onStale, returnFocus }: { id: string; from: RequestOne["status"]; review: boolean; move: Move | null; onOpenChange: (o: boolean) => void; onMoved: (m: Move) => void; onStale: (words: string) => void; returnFocus: () => HTMLElement | null }) {
  const [actions, setActions] = React.useState(""), [note, setNote] = React.useState(""), [outcome, setOutcome] = React.useState(""), [errors, setErrors] = React.useState<Record<string, string>>({}), [busy, setBusy] = React.useState(false);
  const form = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (move) { setActions(""); setNote(""); setOutcome(""); setErrors({}); } }, [move]);
  React.useEffect(() => { if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [errors]);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !move) return;
    // Review nit 1: both missing are named at once (the API's own words), not one per try.
    if (move === "COMPLETED" && review && !outcome) { setErrors({ outcome: C.outcomeNeeded, ...(actions.trim() ? {} : { actionsTaken: "Say what was done to complete it." }) }); return; }
    setBusy(true); setErrors({});
    const body: Record<string, unknown> = { status: move };
    if (move === "COMPLETED") body.actionsTaken = actions;   // sent as typed: an empty one is the API's field error
    if (move === "COMPLETED" && review && outcome) body.outcome = outcome;   // none chosen: the API says "Say whether the result was kept or changed."
    if (note.trim()) body.note = note;
    try {
      // Break M1 (#3818): the request is read again first; moved by someone else since this dialog opened → nothing is sent.
      const now = RequestOne.parse(await systemApi(`/register/requests/${encodeURIComponent(id)}`));
      if (now.status !== from) { onStale(C.stale); return; }
      await systemApi(`/register/requests/${encodeURIComponent(id)}/status`, { method: "POST", json: body }); onMoved(move);
    }
    catch (x) {
      // Review m1: a move the request's status no longer allows (changed elsewhere): the dialog closes and the page reloads.
      if (x instanceof SystemApiError && x.status === 409 && (x.problem.code === "MOVE_REFUSED" || x.problem.code === "SAME_STATUS")) { onStale(`${x.message} ${C.stale}`); return; }
      setErrors(x instanceof SystemApiError && x.problem.fields ? requestFieldErrors(x.problem.fields) : { other: x instanceof SystemApiError ? x.message : "Could not save. Please try again." }); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={!!move} onOpenChange={onOpenChange} guard title={move ? `${moveWords(from, move)}?` : ""} description={move === "COMPLETED" ? C.actionsHint : move === "HELD" ? C.heldLead : undefined} returnFocus={returnFocus}
      footer={<><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" form="move-request" busy={busy} data-move-send>{move ? moveWords(from, move) : ""}</Button></>}>
      <form id="move-request" ref={form} onSubmit={go} noValidate className="flex flex-col gap-4">
        {move === "COMPLETED" && review ? <Field label="Outcome of the review" hint={C.outcomeHint} error={errors.outcome}><Select value={outcome} onChange={(e) => { setOutcome(e.target.value); setErrors((o) => { const r = { ...o }; delete r.outcome; return r; }); }} aria-invalid={errors.outcome ? true : undefined} data-field="outcome">
          <option value="">Choose…</option>{REVIEW_OUTCOMES.map((o) => <option key={o} value={o}>{REVIEW_OUTCOME_WORDS[o]}</option>)}</Select></Field> : null}
        {move === "COMPLETED" ? <Field label="What was done" error={errors.actionsTaken}><Textarea rows={3} value={actions} onChange={(e) => { setActions(e.target.value); setErrors(({ actionsTaken: _g, ...r }) => r); }} aria-invalid={errors.actionsTaken ? true : undefined} data-field="actionsTaken" /></Field> : null}
        <Field label="Note" hint={C.noteHint} error={errors.note}><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={errors.note ? true : undefined} data-field="note" /></Field>
        {errors.other ? <Notice tone="danger"><span data-move-error>{errors.other}</span></Notice> : null}
      </form>
    </Dialog>
  );
}

function RequestBody() {
  const { id = "" } = useParams(), [params, setParams] = useSearchParams(), token = useSystemToken(), me = useSystemStaff(), qc = useQueryClient();
  const one = useQuery({ queryKey: ["sys", "request", id, token], enabled: !!token, retry: false, queryFn: async () => RequestOne.parse(await systemApi(`/register/requests/${encodeURIComponent(id)}`)) });
  const [move, setMove] = React.useState<Move | null>(null), [openedAt, setOpenedAt] = React.useState<RequestOne["status"]>("PENDING"), [done, setDone] = React.useState<string | null>(params.get("logged") ? C.logged : null);
  const heading = React.useRef<HTMLHeadingElement>(null), actionsRef = React.useRef<HTMLDivElement>(null), doneLine = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => { if (params.get("logged")) setParams({}, { replace: true }); }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  React.useEffect(() => { if (one.data && done) heading.current?.focus(); }, [!!one.data]);   // eslint-disable-line react-hooks/exhaustive-deps -- the first answer
  const r = one.data;
  if (!r && !one.isError) return <p role="status" className="text-sm text-text-muted" data-loading>Loading the request…</p>;
  const refused = one.error instanceof SystemApiError ? one.error : null;
  if (!r) return <div className="mx-auto flex max-w-5xl flex-col gap-4"><h1 className="text-2xl font-semibold">Request</h1>
    <Notice tone="danger" title="Not available" action={refused && refused.status !== 404 && refused.status !== 403 ? <Button variant="outline" size="sm" onClick={() => void one.refetch()}>Retry</Button> : undefined}>
      <span data-request-error>{refused ? (refused.status === 404 ? C.missing : refused.message) : C.loadFailed}</span></Notice>
    <Link to="/system/privacy/requests" className="text-sm text-text-link">Back to Data requests to us</Link></div>;
  const s = REQUEST_STATUS_WORDS[r.status], due = dueWords(r, torontoToday()), manage = me.keys.includes(DSR_KEY), moves = MOVES[r.status];
  const reload = () => { void qc.invalidateQueries({ queryKey: ["sys", "request", id] }); void qc.invalidateQueries({ queryKey: ["sys", "requests"] }); };
  const moved = (m: Move) => { setDone(`Moved to ${REQUEST_STATUS_WORDS[m].word}.`); setMove(null); reload(); };
  const stale = (words: string) => { setDone(words); setMove(null); reload(); };
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <Link to="/system/privacy/requests" className="text-sm text-text-link">← Data requests to us</Link>
      <header className="flex flex-col gap-2">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none [overflow-wrap:anywhere]">{TYPE_WORDS[r.type]} request from {r.requester}</h1>
        <p className={cn("font-medium", s.tone)} data-request-status={r.status} title={s.hint}><span aria-hidden>{s.mark} </span>{s.word}{due ? <span className="font-normal text-text-muted"> · target {dayWords(r.targetDate)}, {due}</span> : null}</p>
        {/* Review M2: always there, so the focus can land on it after a move (the move buttons are replaced by the reload). */}
        <p ref={doneLine} tabIndex={-1} role="status" className={cn("text-sm text-text-ok outline-none", !done && "sr-only")} data-done>{done ?? ""}</p>
        {manage ? <div ref={actionsRef} className="flex flex-wrap gap-2" data-request-moves>
          {moves.length ? moves.map((m, i) => <Button key={m} variant={i === 0 ? "default" : "outline"} className="max-sm:min-h-11" onClick={() => { setOpenedAt(r.status); setMove(m); }}>{moveWords(r.status, m)}</Button>) : <p className="text-sm text-text-muted">{C.completedNoMore}</p>}
        </div> : null}
        {manage && r.status !== "COMPLETED" ? <p className="text-xs text-text-muted">{C.overdueByCheck}</p> : null}
      </header>
      <section aria-labelledby="request-facts" className="rounded-xl border border-border bg-surface-raised p-4">
        <h2 id="request-facts" className="mb-2 text-base font-semibold">The request</h2>
        <dl>
          <Row label="Requester">{r.requester} · {r.requesterEmail}</Row>
          <Row label="Received on"><time dateTime={r.receivedOn}>{dayWords(r.receivedOn)}</time></Row>
          <Row label="Target date"><time dateTime={r.targetDate} data-target-date>{dayWords(r.targetDate)}</time> (30 days after receipt; our own reminder)</Row>
          {r.firmId ? <Row label="Firm">{firmWords({ id: r.firmId, name: r.firmName })}</Row> : null}
          {r.review ? <Row label="To review"><span data-review-kind={r.review.kind}>{REVIEW_KIND_WORDS[r.review.kind]}</span><span className="block" data-review-ref>{r.review.ref}</span></Row> : null}
          {r.review?.outcome ? <Row label="Outcome"><span data-review-outcome={r.review.outcome}>{REVIEW_OUTCOME_WORDS[r.review.outcome]}</span></Row> : null}
          {r.personId ? <Row label="Person record"><code className="select-all font-mono text-xs [overflow-wrap:anywhere]" data-person-id>{r.personId}</code><span className="block text-xs text-text-muted">{C.personCopy}</span></Row> : null}
          {r.actionsTaken ? <Row label="What was done"><span data-actions-taken>{r.actionsTaken}</span></Row> : null}
          {r.completedOn ? <Row label="Completed on"><time dateTime={r.completedOn}>{dayWords(r.completedOn)}</time></Row> : null}
          <Row label="Logged by">{actorWords(r.recordedBy, r.recordedByName)}</Row>
        </dl>
      </section>
      <section aria-labelledby="request-steps" className="rounded-xl border border-border bg-surface-raised p-4">
        <h2 id="request-steps" className="mb-2 text-base font-semibold">Steps</h2>
        <ol aria-label="Steps" className="flex flex-col">
          {r.steps.map((x) => <li key={x.seq} className="border-b border-border py-2 text-sm last:border-b-0" data-step={x.kind}>
            <p className="font-medium">{stepWords(x)}</p>
            <p className="text-xs text-text-muted"><time dateTime={x.at}>{momentUtc(x.at)}</time> · {actorWords(x.actor, x.actorName)}</p>
            {x.note ? <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{x.note}</p> : null}
          </li>)}
        </ol>
      </section>
      {manage ? <MoveDialog id={r.id} from={openedAt} review={r.type === "HUMAN_REVIEW"} move={move} onOpenChange={(o) => { if (!o) setMove(null); }} onMoved={moved} onStale={stale} returnFocus={() => (done || doneLine.current?.textContent ? doneLine.current : actionsRef.current?.querySelector("button")) ?? heading.current} /> : null}
    </div>
  );
}

export function RequestPage() {
  return <SystemFrame crumbs={[{ label: "Data requests to us", to: "/system/privacy/requests" }, { label: "Request" }]}><RequestBody /></SystemFrame>;
}
