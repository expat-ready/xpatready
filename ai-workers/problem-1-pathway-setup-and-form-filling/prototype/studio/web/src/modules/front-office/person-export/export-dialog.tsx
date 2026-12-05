// PF-26s (R1.34; concept-addendum.md §4, §8): the "Export personal data" dialog. States: Not available yet (503
// NOT_AVAILABLE_YET, the API's own words, no reason field), Ask (a required Why, at most REASON_MAX characters), Preparing
// (after Send), Export failed (503 NOT_STARTED) + Try again. Focus goes back to "More" when it closes (§8.5).
import * as React from "react";
import { Button, Dialog, Field, Input, Notice } from "@/components/ui/controls";
import { StaffApiError } from "../sales/session";
import { useRequestExport } from "./api";
import { possibleMatchWords, REASON_MAX, reasonProblem, refusalOf, type Line } from "./rules";

export type DialogMode = "unavailable" | "ask" | "sent" | "failed";
type ScopeIn = { personId: string; name: string; possibleMatch: string | null; refusal: { title: string | null; detail: string | null } | null; line: Line; moreRef: React.RefObject<HTMLButtonElement | null> };
/** After Send, the dialog follows the line under the header (review r1 nit 2). */
const SENT_WORDS: Record<NonNullable<Line>["kind"], string> = {
  preparing: "Preparing export… You can close this: the line under the header says when it is ready.",
  ready: "Your export is ready: download it from the line under the header.",
  failed: "Export failed. Close this and choose Try again on the line under the header.",
  expired: "This download has expired. Close this and choose Request again on the line under the header.",
};
const NOT_AVAILABLE = { title: "Not available yet", detail: "One person's data export opens once every part of the product adds its data to it." };

export function ExportDialog({ mode, onMode, scope }: { mode: DialogMode | null; onMode: (m: DialogMode | null) => void; scope: ScopeIn }) {
  const send = useRequestExport(scope.personId);
  const [reason, setReason] = React.useState(""), [fieldError, setFieldError] = React.useState<string | null>(null), [notice, setNotice] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState<{ title: string | null; detail: string | null } | null>(null);
  // A new opening starts clean.
  React.useEffect(() => { if (mode === "ask" || mode === "unavailable") { setReason(""); setFieldError(null); setNotice(null); send.reset(); } }, [mode]);   // eslint-disable-line react-hooks/exhaustive-deps -- on each opening only
  const close = () => onMode(null);
  const shown = React.useRef(false);
  React.useEffect(() => { shown.current = mode !== null; }, [mode]);
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (send.isPending) return;
    const missing = reasonProblem(reason);
    setNotice(null); setFieldError(missing);
    if (missing) return;
    send.mutate(reason.trim(), {
      onSuccess: () => { if (shown.current) onMode("sent"); },   // break m1: closed while sending → it stays closed; the line says the rest
      onError: (err) => {
        if (!shown.current) return;
        if (!(err instanceof StaffApiError)) { setNotice("Could not send. Please try again."); return; }
        const r = refusalOf(err.status, err.problem);
        if (r.to === "unavailable") { setSaid({ title: err.problem.title ?? null, detail: err.problem.detail ?? null }); onMode("unavailable"); }
        else if (r.to === "failed") onMode("failed");
        else if (r.to === "field") setFieldError(r.text);
        else setNotice(r.text);
      },
    });
  };
  const words = said ?? scope.refusal;
  const footer = mode === "ask"
    ? <><Button variant="ghost" onClick={close}>Cancel</Button><Button busy={send.isPending} onClick={() => submit()} data-export-send>Send</Button></>
    : mode === "failed" ? <><Button variant="ghost" onClick={close}>Close</Button><Button onClick={() => onMode("ask")}>Try again</Button></>
    : <Button onClick={close}>Close</Button>;
  return (
    <Dialog open={mode !== null} onOpenChange={(o) => { if (!o) close(); }} title={`Export personal data: ${scope.name}`} returnFocus={() => scope.moreRef.current} footer={footer}>
      <div data-export-dialog={mode ?? ""} className="flex flex-col gap-4">
        {mode === "unavailable" ? <Notice tone="info" title={words?.title ?? NOT_AVAILABLE.title}>{words?.detail ?? NOT_AVAILABLE.detail}</Notice> : null}
        {mode === "failed" ? <Notice tone="danger" title="Export failed">The export could not be started. Try again.</Notice> : null}
        {mode === "sent" ? <p role="status" className="text-sm">{SENT_WORDS[scope.line?.kind ?? "preparing"]}</p> : null}
        {mode === "ask" ? (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <p className="text-sm">The file holds every part of the product's data about this one person. Asking for it is logged.</p>
            {scope.possibleMatch ? <Notice tone="info" title={possibleMatchWords(scope.possibleMatch)} /> : null}
            {notice ? <Notice tone="danger" title={notice} /> : null}
            <Field label="Why" hint={fieldError ? undefined : "For example: the person asked for their data"} error={fieldError}>
              <Input required maxLength={REASON_MAX} autoComplete="off" value={reason} onChange={(e) => { setReason(e.target.value); setFieldError(null); }} data-export-reason />
            </Field>
          </form>
        ) : null}
      </div>
    </Dialog>
  );
}
