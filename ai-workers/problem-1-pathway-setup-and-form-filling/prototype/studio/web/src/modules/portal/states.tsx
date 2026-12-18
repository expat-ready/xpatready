// PF-4ps (b2) (concept BR-6, §4 "States"): every session state a client can meet, never a blank page. The gate every signed-in
// portal page goes through: no session (or one that ended) → Sign in with "Please sign in again."; a paused account → Paused;
// a closed account, a moved record, an account not active or a closed firm → a full page in the server's words; the firm's
// portal switched off → a neutral notice; no answer → "Try again". (b3) puts Home and the Case page behind the same gate.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { CLOSED_CODES, KEEPS_SESSION, Me, type Problem } from "./contract";
import { COPY } from "./copy";
import { PageHeading, PortalFrame, useFrameBrand } from "./frame";
import { keepAcrossStay, portalApi, signOutPortal, usePortalEnded, usePortalToken } from "./session";
import { SessionWarning } from "./session-warning";

const TITLES: Record<string, string> = { CLIENT_PAUSED: COPY.pausedTitle, CLIENT_REVOKED: COPY.closedTitle, CLIENT_MERGED: COPY.closedTitle, CLIENT_NOT_ACTIVE: COPY.closedTitle, FIRM_CLOSED: COPY.firmClosedTitle, FIRM_NOT_AVAILABLE: COPY.notAvailableTitle };
const FALLBACK: Record<string, string> = {   // only when an answer carried no sentence; the server's words come first
  CLIENT_PAUSED: "Your access to the portal is paused. Contact your firm.", FIRM_NOT_AVAILABLE: "This isn't available right now. Contact your firm.",
};

/** A state drawn in place of the page: its heading, the server's sentence, and a way on when there is one. */
export function StateBody({ state, title, words, action }: { state: string; title: string; words: string; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3" data-portal-state={state}>
      <PageHeading>{title}</PageHeading>
      <p className="text-base [overflow-wrap:anywhere]" data-portal-state-words>{words}</p>
      {action}
    </section>
  );
}

/** A refusal or failure of a signed-in read, as its page (BR-6). */
function Refused({ problem, retry, signOut }: { problem: Problem; retry: () => void; /** Paused or not available: the session is kept, so the client can still end it here (a shared phone). */ signOut?: () => void }) {
  const code = problem.code ?? "";
  if (TITLES[code]) return <StateBody state={code === "CLIENT_PAUSED" ? "paused" : code === "FIRM_NOT_AVAILABLE" ? "not-available" : "closed"} title={TITLES[code]} words={problem.detail ?? FALLBACK[code] ?? COPY.loadFailed}
    action={signOut && KEEPS_SESSION.has(code) ? <Button type="button" variant="secondary" className="min-h-11 self-start" onClick={signOut} data-portal-sign-out>{COPY.signOut}</Button> : undefined} />;
  return <StateBody state="error" title={COPY.errorTitle} words={problem.status === 0 ? COPY.noAnswer : COPY.errorBody}
    action={<Button type="button" className="min-h-11 self-start" onClick={retry} data-portal-retry>{COPY.tryAgain}</Button>} />;
}

/** The signed-in client: their account (`/me`) and the token, for the page behind the gate. */
export type SignedIn = { me: Me; token: string; firmKey: string };

/** Every signed-in page's gate and frame. `children` draws the page once /me has answered. */
export function PortalGate({ title, children }: { title: string; children: (s: SignedIn) => React.ReactNode }) {
  const { firmKey = "" } = useParams();
  const token = usePortalToken(firmKey), ended = usePortalEnded();
  // QA-1421: across "Stay signed in" the account's answer is kept while the new token's loads (the page stays mounted).
  const me = useQuery({ queryKey: ["portal", firmKey, "me", token], enabled: !!token, retry: false, refetchOnWindowFocus: true, placeholderData: keepAcrossStay,
    queryFn: async () => Me.parse(await portalApi("/me", { token })) });
  const [leaving, setLeaving] = React.useState(false);
  const drawn = useFrameBrand(firmKey, me.data ? me.data.firm.name ?? "" : undefined);
  const firmName = me.data?.firm.name ?? null;
  if (!token) {
    // A closed account's words stay on screen (BR-6); any other end goes to Sign in, which says why.
    if (ended && CLOSED_CODES.has(ended.code)) return <PortalFrame title={TITLES[ended.code]} firmName={null} drawn={drawn}><Refused problem={{ status: 401, ...ended }} retry={() => undefined} /></PortalFrame>;
    return <Navigate to={`/portal/${encodeURIComponent(firmKey)}/sign-in`} replace />;
  }
  if (me.isPending) return <PortalFrame title={title} firmName={null} drawn={{ brand: drawn.brand, waiting: false }}><Loading label={COPY.loading} rows={3} /></PortalFrame>;
  if (me.isError) {
    const p = me.error as unknown as Problem;
    return <PortalFrame title={TITLES[p.code ?? ""] ?? title} firmName={null} drawn={drawn}><Refused problem={p} retry={() => void me.refetch()} signOut={() => void signOutPortal(token)} /></PortalFrame>;
  }
  const signOut = async () => { setLeaving(true); await signOutPortal(token); };
  return <PortalFrame title={title} firmName={firmName} drawn={drawn} signedIn={{ name: me.data.name, onSignOut: () => void signOut(), busy: leaving }}>{children({ me: me.data, token, firmKey })}<SessionWarning token={token} /></PortalFrame>;
}

/** (b2)'s landing behind the gate: who is signed in. (b3) replaces it with Home (cases and "Last update"). */
export function SignedInLanding({ me }: SignedIn) {
  return (
    <section className="flex flex-col gap-2" data-portal-landing>
      <PageHeading>{COPY.welcome(me.name)}</PageHeading>
      <p className="text-base">{COPY.signedInBody}</p>
    </section>
  );
}
