// CP1-PASSWORD (GJ10; CR-644): the signed-in client's "Password and sign-in" page behind the portal's gate: change the password
// (current and new; a wrong current password shows the server's words on its field) and sign out of all devices (PF-4p's
// session/end, which ends every session of the account). A change hands this device a fresh session, so the gate reads /me
// again and remounts this page: the "changed" notice is a one-time flag read by the next mount (never the address, so a reload
// or a bookmark does not show it again; review Nit 5).
import * as React from "react";
import { Link } from "react-router-dom";
import { Button, Notice } from "@/components/ui/controls";
import { isProblem, PASSWORD_MAX, PASSWORD_MIN, Session } from "./contract";
import { COPY } from "./copy";
import { HOME } from "./home-page";
import { PageHeading, PasswordField } from "./frame";
import { portalApi, setPortalSession, signOutPortal } from "./session";
import type { SignedIn } from "./states";

/** Set just before a change's fresh session; read once by the page's next mount. */
let changedOnce = false;

export function AccountPage({ token, firmKey }: SignedIn) {
  const [changed] = React.useState(() => { const v = changedOnce; changedOnce = false; return v; });
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [errors, setErrors] = React.useState<{ current?: string | null; next?: string | null }>({});
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const currentField = React.useRef<HTMLInputElement>(null), nextField = React.useRef<HTMLInputElement>(null), sending = React.useRef(false);

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sending.current) return;
    setError(null);
    const local = { current: current ? null : COPY.currentNeeded, next: next.length < PASSWORD_MIN ? COPY.tooShort : next.length > PASSWORD_MAX ? COPY.tooLong : null };
    setErrors(local);
    if (local.current) { currentField.current?.focus(); return; }
    if (local.next) { nextField.current?.focus(); return; }
    setBusy(true); sending.current = true;
    try {
      const s = Session.parse(await portalApi("/password/change", { method: "POST", token, json: { currentPassword: current, newPassword: next } }));
      changedOnce = true;
      setPortalSession({ token: s.token, expiresIn: s.expiresIn, firmKey: s.firmKey });
    } catch (x) {
      setBusy(false); sending.current = false;
      if (!isProblem(x)) { setError(COPY.odd); return; }
      if (x.fields?.currentPassword) { setCurrent(""); setErrors({ current: x.fields.currentPassword }); requestAnimationFrame(() => currentField.current?.focus()); return; }
      if (x.fields?.newPassword) { setErrors({ next: x.fields.newPassword }); nextField.current?.focus(); return; }
      setError(x.status === 0 ? COPY.noAnswer : x.detail ?? COPY.loadFailed);
    }
  };

  return (
    <div className="flex flex-col gap-8" data-portal-page="account">
      <PageHeading>{COPY.accountTitle}</PageHeading>
      {changed ? <Notice tone="ok"><span data-portal-changed>{COPY.changed}</span></Notice> : null}
      <section aria-labelledby="portal-change" className="flex flex-col gap-4">
        <h2 id="portal-change" className="text-lg font-semibold">{COPY.changeTitle}</h2>
        <form className="flex flex-col gap-4" onSubmit={change} noValidate data-portal-change-form>
          <PasswordField ref={currentField} label={COPY.currentPassword} error={errors.current} value={current} onChange={setCurrent} autoComplete="current-password" readOnly={busy} />
          <PasswordField ref={nextField} label={COPY.newPassword} hint={COPY.passwordHint} error={errors.next} value={next} onChange={setNext} autoComplete="new-password" readOnly={busy} />
          {error ? <Notice tone="danger" title="Not changed"><span data-portal-error>{error}</span></Notice> : null}
          <Button type="submit" className="min-h-11 self-start" busy={busy} data-portal-change>{COPY.changeButton}</Button>
        </form>
      </section>
      <section aria-labelledby="portal-devices" className="flex flex-col gap-3">
        <h2 id="portal-devices" className="text-lg font-semibold">{COPY.devicesTitle}</h2>
        <p className="text-base">{COPY.devicesBody}</p>
        <Button type="button" variant="secondary" className="min-h-11 self-start" busy={leaving} onClick={() => { setLeaving(true); void signOutPortal(token); }} data-portal-sign-out-all>{COPY.devicesButton}</Button>
      </section>
      <Link to={`/portal/${encodeURIComponent(firmKey)}`} className="inline-flex min-h-11 items-center self-start text-text-link underline" data-portal-back>{HOME.back}</Link>
    </div>
  );
}
