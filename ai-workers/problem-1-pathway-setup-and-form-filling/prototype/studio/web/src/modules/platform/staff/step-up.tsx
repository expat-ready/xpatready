// PF-6 part 2a (BR-5, AG-1-42; PF-4b's 401 STEP_UP_REQUIRED): "Confirm it's you". A change the server refuses for an
// old sign-in keeps the session (staffApi would end it on any 401), asks the person to sign in again, and the same
// change is sent once more after the new sign-in. On the local stand-in the sign-in again is PF-4's local route.
// PF-4bp-su (R1.5; Desk 22's staging walk, 10 Dec): on any other identity port (Cognito) "Sign in again" is the sign-in page's
// own password-then-code form (PasswordSignIn, part 2a's doors behind SignInPort), the email fixed to the person's own; the
// stand-in route is never called there (it answers 403 LOCAL_SIGN_IN_OFF). Which port: `via` from GET /platform/me.
import * as React from "react";
import { Button, Dialog, Notice } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { endSession, onStaffChange, staffApi, StaffApiError, staffScope, staffToken, useLocalSignIn } from "../session";
import { PasswordSignIn } from "../password-sign-in";

/** One staff change: as staffApi, except that a step-up refusal leaves the session open. */
export async function staffChange<T>(path: string, json: unknown, method = "POST"): Promise<T> {
  const token = staffToken();
  const res = await fetch(`/api${path}`, { method, headers: { accept: "application/json", "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(json) });
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (res.ok) return data as T;
  const problem = problemOf(data, res.status);
  if (res.status === 401 && problem.code !== "STEP_UP_REQUIRED" && staffToken() === token) endSession(problem.code ?? "NOT_SIGNED_IN");
  throw new StaffApiError(res.status, problem);
}

/** A change waiting for the sign-in again. Kept outside React: the new sign-in remounts the page (PlatformFrame). */
type Waiting = { staffId: string; path: string; json: unknown; method: string; what: string; /** "give or remove the Owner role" */ need: string };
/** PF-4bp-su (review r1 I1, r2 I3): `by` is who asked (staffScope, a one-way hash of the person). The moment this tab's
 *  session becomes anyone else's, or nobody's (another person through the dialog's form, a sign-out, a session that ended),
 *  the waiting change is dropped unsent, whatever page opens next; only the asker's own new session (the dialog's sign-in
 *  again, which replaces the token with no signed-out moment) sends it once more. */
/** Fresh review I1: `armed` is set only by this dialog's own sign-in (the stand-in's at once; the password-then-code form's in
 *  its onSignedIn, which runs synchronously after the new token is kept, before the page remounts). An unarmed change (the
 *  form left by Browser Back, a closed panel, any page that opens before the sign-in) is dropped unsent. */
let waiting: (Waiting & { by: string | null; armed: boolean }) | null = null;
const keep = (ask: Waiting | null, armed: boolean) => { waiting = ask ? { ...ask, by: staffScope(), armed } : null; };
const arm = () => { if (waiting && waiting.by !== null && waiting.by === staffScope()) waiting = { ...waiting, armed: true }; else waiting = null; };
onStaffChange(() => { if (waiting && (waiting.by === null || waiting.by !== staffScope())) waiting = null; });
export const takeWaiting = (staffId: string): Waiting | null => {
  const w = waiting;
  if (!w) return null;
  if (w.by === null || w.by !== staffScope() || !w.armed) { waiting = null; return null; }   // another person (or none), or no sign-in yet
  if (w.staffId !== staffId) return null;
  waiting = null; return w;
};

/** `after`: what happens once the person has signed in again; by default the waiting change is sent once more (break r2 m1:
 *  a page that cannot resend, such as Add a passkey, says what to do instead). */
export function ConfirmItsYou({ ask, onClose, after = "After you sign in, the change is sent once more for you." }: { ask: Waiting & { detail: string } | null; onClose: () => void; after?: string }) {
  const signIn = useLocalSignIn();
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  /** PF-4bp-su: not the stand-in: the person's own email for the password-then-code form shown in this dialog. */
  const [provider, setProvider] = React.useState<{ email: string } | null>(null);
  // Fresh review I1: the dialog leaving with its form shown and no sign-in (Browser Back unmounts it) drops the change.
  React.useEffect(() => () => { if (waiting && !waiting.armed) waiting = null; }, []);
  const close = () => { if (provider) waiting = null; setProvider(null); setError(null); onClose(); };
  const go = async () => {
    setBusy(true); setError(null);
    try {
      const me = await staffApi<{ firmKey: string; email: string; via?: string }>("/platform/me");
      if (me.via !== "local") {
        // The active identity port signs in as the sign-in page does; the waiting change is kept for the page that opens
        // under the new sign-in (the form's code step replaces the session, which remounts the page).
        keep(ask, false); setProvider({ email: me.email }); return;
      }
      keep(ask, true);   // the page sends it once more when it opens again under the new sign-in
      await signIn(me.firmKey, me.email);
    } catch (e) { waiting = null; setError(e instanceof StaffApiError ? e.message : "Could not sign in again. Please try again."); } finally { setBusy(false); }
  };
  return (
    <Dialog open={!!ask} onOpenChange={(o) => { if (!o) close(); }} title="Confirm it's you" description={`Confirm it's you: sign in again to ${ask?.need ?? "make this change"}. ${after}`}
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button>{provider ? null : <Button busy={busy} onClick={() => void go()} data-sign-in-again>Sign in again</Button>}</>}>
      <p className="text-sm" data-step-up-words>{ask?.detail}</p>
      {provider ? <div className="mt-3" data-step-up-sign-in><PasswordSignIn headingLevel={3} email={provider.email} onSignedIn={() => { arm(); setProvider(null); }} /></div> : null}
      {error ? <Notice tone="danger" title="Not signed in" className="mt-3">{error}</Notice> : null}
    </Dialog>
  );
}
