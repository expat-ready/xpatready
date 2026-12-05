// PF-115 part 2 (concept screens/PF-115/concept-part2.md §8 M1; SA-7-10): "Confirm it's you" for our console. A change the
// server refuses with 401 STEP_UP_REQUIRED keeps the session (session.ts) and the page's form; this dialog signs the same
// staff member in again on the stand-in (their own email, shown read-only: challenge round 2 on M1) and sends the change
// once more. Cancel sends nothing. PF-116 part 2 reuses it for its form.
import * as React from "react";
import { Button, Dialog, Notice } from "@/components/ui/controls";
import { useSystemStaff } from "./frame";
import { SystemApiError, systemStepUp } from "./session";
import { SECURITY_COPY as C } from "./security-settings-contract";

/** Thrown to the caller when the person cancels "Confirm it's you": nothing was sent, nothing to say. */
export class StepUpCancelled extends Error { constructor() { super("cancelled"); } }

type Ask = { attempt: () => void; cancel: () => void; detail: string };

/** `run(fn)`: sends a change; a step-up refusal opens the dialog and the same change is sent again after the new sign-in.
 *  The promise settles with the change's own answer or refusal, or StepUpCancelled. */
export function useStepUp() {
  const me = useSystemStaff();
  const from = React.useRef<HTMLElement | null>(null);   // breaker m2: where the focus goes back when the dialog closes
  const [ask, setAsk] = React.useState<Ask | null>(null), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const run = React.useCallback(<T,>(fn: () => Promise<T>) => new Promise<T>((resolve, reject) => {
    const attempt = async () => {
      try { resolve(await fn()); }
      catch (e) {
        if (e instanceof SystemApiError && e.status === 401 && e.problem.code === "STEP_UP_REQUIRED") { from.current = document.activeElement as HTMLElement | null; setAsk({ attempt: () => void attempt(), cancel: () => reject(new StepUpCancelled()), detail: e.message }); }
        else reject(e);
      }
    };
    void attempt();
  }), []);
  const close = () => { ask?.cancel(); setAsk(null); setError(null); };
  const go = async () => {
    if (!ask) return;
    setBusy(true); setError(null);
    try { await systemStepUp(me.email, me.staffId); const a = ask; setAsk(null); a.attempt(); }
    catch (e) { setError(e instanceof Error ? e.message : C.saveFailed); }
    finally { setBusy(false); }
  };
  const dialog = (
    <Dialog open={!!ask} onOpenChange={(o) => { if (!o) close(); }} title={C.confirmTitle} description={C.confirmLead} returnFocus={() => (from.current?.isConnected ? from.current : null)}
      footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button busy={busy} onClick={() => void go()} data-sign-in-again>{C.signInAgain}</Button></>}>
      <p className="text-sm" data-step-up-words>{ask?.detail}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 text-sm"><dt className="text-text-muted">Work email</dt><dd className="[overflow-wrap:anywhere]" data-step-up-email>{me.email}</dd></dl>
      {error ? <Notice tone="danger" title="Not signed in" className="mt-3"><span role="alert" data-step-up-error>{error}</span></Notice> : null}
    </Dialog>
  );
  return { run, dialog };
}
