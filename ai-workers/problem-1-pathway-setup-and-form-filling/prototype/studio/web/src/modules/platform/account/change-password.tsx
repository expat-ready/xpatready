// QA-1420 (OWASP ASVS 4.0.3 2.1.5; UX-IA my-account "Sign-in: password Change"; the client portal's account page is the
// pattern): My account › Profile, the Password row. "Change password" opens the form in place: the rule first, then the
// current password and the new one, each with Show password (components/ui/password-input.tsx, SHOW-PASSWORD #7678),
// then "Save new password" and "Cancel". POST /api/platform/me/password; a refusal shows the server's words on its field
// (focused), any other in a notice; the success is said in a live region and the person's other sessions have ended
// (this one goes on). Nothing typed is kept after the form closes; the values are never logged.
import * as React from "react";
import { Button, Field, Notice } from "@/components/ui/controls";
import { PasswordInput } from "@/components/ui/password-input";
import { endSession, StaffApiError } from "../session";
import { staffChange } from "../staff/step-up";

/** The rule as the server words it (provider.ts PASSWORD_RULE_WORDS; the web cannot import the API, so
 *  check_qa1420_change_password_browser.ts fails when the two differ); the server decides, this only says it first. */
export const PASSWORD_RULE_WORDS = "Use 12 to 256 characters, with an upper-case letter, a lower-case letter and a digit, and no space at the start or end.";
export const CHANGE_PAGE_WORDS = {
  about: "Change the password you sign in with.",
  open: "Change password",
  save: "Save new password",
  cancel: "Cancel",
  ruleFirst: "Your new password:",
  current: "Current password",
  next: "New password",
  currentNeeded: "Enter your current password.",
  newNeeded: "Enter a new password.",
  same: "Choose a password that is different from your current one.",
  changed: "Your password was changed. You've been signed out on your other devices; this one stays signed in.",
  failed: "Your password was not changed. Please try again.",
  notConfirmed: "Not confirmed",
  signInAgain: "Sign in again",
} as const;
/** The rule as the server checks it (provider.ts passwordBreaksRule): said here before sending, the server decides. */
const breaksRule = (p: string) => p.length < 12 || p.length > 256 || !/[A-Z]/.test(p) || !/[a-z]/.test(p) || !/[0-9]/.test(p) || p.trim() !== p;

export function ChangePassword() {
  const [open, setOpen] = React.useState(false);
  const [current, setCurrent] = React.useState(""), [next, setNext] = React.useState("");
  const [errors, setErrors] = React.useState<{ current?: string | null; next?: string | null }>({});
  const [error, setError] = React.useState<{ words: string } | null>(null), [done, setDone] = React.useState(false), [busy, setBusy] = React.useState(false);
  const opener = React.useRef<HTMLButtonElement>(null), currentField = React.useRef<HTMLInputElement>(null), nextField = React.useRef<HTMLInputElement>(null);
  const [unconfirmed, setUnconfirmed] = React.useState<string | null>(null);
  const formId = React.useId();
  const close = (changed: boolean) => {
    setOpen(false); setCurrent(""); setNext(""); setErrors({}); setError(null); setDone(changed);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    const local = { current: current ? null : CHANGE_PAGE_WORDS.currentNeeded, next: !next ? CHANGE_PAGE_WORDS.newNeeded : breaksRule(next) ? PASSWORD_RULE_WORDS : next === current ? CHANGE_PAGE_WORDS.same : null };
    setErrors(local);
    if (local.current) { currentField.current?.focus(); return; }
    if (local.next) { nextField.current?.focus(); return; }
    setBusy(true);
    try {
      await staffChange("/platform/me/password", { currentPassword: current, newPassword: next });
      close(true);
    } catch (x) {
      if (x instanceof StaffApiError && x.field("currentPassword")) { setCurrent(""); setErrors({ current: x.field("currentPassword") }); requestAnimationFrame(() => currentField.current?.focus()); }
      else if (x instanceof StaffApiError && x.field("newPassword")) { setErrors({ next: x.field("newPassword") }); requestAnimationFrame(() => nextField.current?.focus()); }
      else if (x instanceof StaffApiError && x.problem.code === "PASSWORD_CHANGE_UNCONFIRMED") {
        // Review r2 Important 5: the server ended every session, this one too, so the page does as it says: the form closes,
        // nothing typed is kept, and the warning keeps the server's words (which password to try) with "Sign in again".
        setOpen(false); setCurrent(""); setNext(""); setErrors({}); setError(null); setDone(false); setUnconfirmed(x.message);
      }
      else setError({ words: x instanceof StaffApiError ? x.message : CHANGE_PAGE_WORDS.failed });
    } finally { setBusy(false); }
  };
  if (unconfirmed) return (
    <div data-change-password>
      <Notice tone="warn" title={CHANGE_PAGE_WORDS.notConfirmed}><span data-change-password-unconfirmed>{unconfirmed}</span></Notice>
      <Button type="button" size="sm" className="mt-2" onClick={() => endSession("SIGN_IN_AGAIN")} data-change-password-sign-in-again>{CHANGE_PAGE_WORDS.signInAgain}</Button>
    </div>
  );
  return (
    <div data-change-password>
      {!open ? <>
        <p className="text-text-muted">{CHANGE_PAGE_WORDS.about}</p>
        <Button ref={opener} type="button" variant="secondary" size="sm" className="mt-2" onClick={() => { setDone(false); setOpen(true); requestAnimationFrame(() => currentField.current?.focus()); }} data-change-password-open>{CHANGE_PAGE_WORDS.open}</Button>
      </> : (
        <form id={formId} className="flex max-w-md flex-col gap-3" onSubmit={(e) => void submit(e)} noValidate data-change-password-form>
          <p className="text-sm" data-change-password-rule><span className="font-medium">{CHANGE_PAGE_WORDS.ruleFirst}</span> {PASSWORD_RULE_WORDS}</p>
          <Field label={CHANGE_PAGE_WORDS.current} error={errors.current}>
            <PasswordInput ref={currentField} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" maxLength={1000} readOnly={busy} data-current-password />
          </Field>
          <Field label={CHANGE_PAGE_WORDS.next} hint={errors.next ? undefined : PASSWORD_RULE_WORDS} error={errors.next}>
            <PasswordInput ref={nextField} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" maxLength={1000} readOnly={busy} data-new-password />
          </Field>
          {error ? <Notice tone="danger" title="Not changed"><span data-change-password-error>{error.words}</span></Notice> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" busy={busy} data-change-password-save>{CHANGE_PAGE_WORDS.save}</Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => close(false)} data-change-password-cancel>{CHANGE_PAGE_WORDS.cancel}</Button>
          </div>
        </form>
      )}
      <div role="status" aria-live="polite" className="mt-2" data-change-password-result>{done ? <span data-change-password-done>{CHANGE_PAGE_WORDS.changed}</span> : null}</div>
    </div>
  );
}
