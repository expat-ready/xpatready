// PF-4ps (b2) (concept BR-4, BR-5, §4 "Set up your portal"; PF-4pw's link check, PF-4pa part 1's activation): the invitation
// email's link /portal/:firmKey/activate/:token. The token is in the address, so the page asks for no referrer, and on
// success goes to the portal with `replace`, so the token leaves the history (challenge m5). A link that is used, voided,
// expired, moved or of another firm draws the one dead-link page and no form, in activation's LINK_DEAD words (the link
// check's own 404 says only "No such invitation."); so does a 404 mid-way.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Notice } from "@/components/ui/controls";
import { isProblem, LinkCheck, PASSWORD_MAX, PASSWORD_MIN, Session, type Problem } from "./contract";
import { COPY } from "./copy";
import { PageHeading, PasswordField, PortalFrame, useFrameBrand } from "./frame";
import { portalApi, setPortalSession } from "./session";
import { StateBody } from "./states";

/** `<meta name="referrer" content="no-referrer">` while the page is open. */
function useNoReferrer() {
  React.useEffect(() => {
    const m = Object.assign(document.createElement("meta"), { name: "referrer", content: "no-referrer" });
    m.setAttribute("data-portal-no-referrer", "");
    document.head.prepend(m);
    return () => m.remove();
  }, []);
}

export function ActivatePage() {
  useNoReferrer();
  const { firmKey = "", token = "" } = useParams();
  const navigate = useNavigate();
  const path = `/invitations/${encodeURIComponent(firmKey)}/${encodeURIComponent(token)}`;
  const link = useQuery({ queryKey: ["portal", firmKey, "link", token], retry: false, refetchOnWindowFocus: false, queryFn: async () => LinkCheck.parse(await portalApi(path)) });
  const [password, setPassword] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [deadMidway, setDeadMidway] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const field = React.useRef<HTMLInputElement>(null), sending = React.useRef(false);
  const firmName = link.data?.firm.name ?? null;
  const drawn = useFrameBrand(firmKey, link.data ? firmName ?? "" : undefined);
  const problem = link.error as unknown as Problem | null;
  const dead = deadMidway || problem?.status === 404;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sending.current) return;   // two submits in one task send once (breaker N1)
    setError(null);
    // BR-4: the page checks the length only; the server decides the rest and its words go on the field.
    const local = password.length < PASSWORD_MIN ? COPY.tooShort : password.length > PASSWORD_MAX ? COPY.tooLong : null;
    setFieldError(local);
    if (local) { field.current?.focus(); return; }
    setBusy(true); sending.current = true;
    try {
      const s = Session.parse(await portalApi(`${path}/activate`, { method: "POST", json: { password } }));
      setPortalSession({ token: s.token, expiresIn: s.expiresIn, firmKey: s.firmKey });
      navigate(`/portal/${encodeURIComponent(s.firmKey)}`, { replace: true });
    } catch (x) {
      setBusy(false); sending.current = false;
      if (!isProblem(x)) { setError(COPY.odd); return; }
      if (x.status === 404) { setDeadMidway(true); return; }
      if (x.fields?.password) { setFieldError(x.fields.password); field.current?.focus(); return; }
      setError(x.status === 0 ? COPY.noAnswer : x.detail ?? COPY.loadFailed);
    }
  };

  return (
    <PortalFrame title={dead ? COPY.linkDeadTitle : COPY.setUpTitle} firmName={firmName} drawn={link.isPending ? { brand: null, waiting: true } : drawn}>
      {dead ? <StateBody state="link-dead" title={COPY.linkDeadTitle} words={COPY.linkDead} />
        : link.isError ? <StateBody state="error" title={COPY.errorTitle} words={problem?.status === 0 ? COPY.noAnswer : COPY.errorBody}
            action={<Button type="button" className="min-h-11 self-start" onClick={() => void link.refetch()} data-portal-retry>{COPY.tryAgain}</Button>} />
        : link.data ? (
          <section className="flex flex-col gap-4" data-portal-page="set-up">
            <PageHeading>{COPY.setUpTitle}</PageHeading>
            <p className="text-base [overflow-wrap:anywhere]">{COPY.setUpLead(firmName)}</p>
            <form className="flex flex-col gap-4" onSubmit={send} noValidate>
              <PasswordField ref={field} label={COPY.createPassword} hint={COPY.passwordHint} error={fieldError} value={password} onChange={setPassword} autoComplete="new-password" readOnly={busy} />
              {error ? <Notice tone="danger" title="Not set up"><span data-portal-error>{error}</span></Notice> : null}
              <Button type="submit" className="min-h-11 self-start" busy={busy} data-portal-submit>{COPY.setUpButton}</Button>
            </form>
          </section>
        ) : null}
    </PortalFrame>
  );
}
