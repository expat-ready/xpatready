// PF-6 part 1 (concept pf-6-staff r2 §4 "My account", read only): the person's own name, email, roles, licence line and
// two-step state from GET /api/platform/me/account. Editing the own licence and two-step is PF-6 part 2.
// PF-4bp part 3 (R1.5; P-934: "Add a passkey" lives only here, beside "Two-step sign-in", no new card): the Passkeys row.
// Add: POST me/passkeys/start → the browser's passkey dialog → POST me/passkeys; both need a sign-in in the last 5 minutes
// (STEP_UP_REQUIRED opens the existing "Confirm it's you" ask, concept BR-3; after the new sign-in the page asks the person
// to choose Add a passkey again, focused, rather than replaying it: a browser may open the passkey dialog only from a click).
// PF-4bp part 4 PR 2 (concept §4, §5): the list (GET me/passkeys: name, "Added …", Remove) and Remove (a confirm, then
// DELETE me/passkeys/:id; the last one says the person signs in with password and code again). Remove needs the same fresh
// sign-in: STEP_UP_REQUIRED opens "Confirm it's you" and, unlike Add (no browser dialog is needed), the removal is sent once
// more after the new sign-in. An id already gone answers the server's PASSKEY_NOT_FOUND words and the list is read again.
// SOCIAL-SIGN-IN part c: the "Sign in with Google" row (social-sign-in.tsx SocialLinks), where a first link starts.
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import * as React from "react";
import { Button, Dialog, Notice } from "@/components/ui/controls";
import { addedOn, browserRefusal, creationOptions, passkeysWork, PASSKEY_PAGE_WORDS, registrationJson } from "./passkey";
import { ConfirmItsYou, staffChange, takeWaiting } from "./staff/step-up";
import { PlatformFrame } from "./frame";
import { twoStepWords } from "./account/two-step-words";
import { SocialLinks } from "./social-sign-in";
import { staffApi, StaffApiError, useStaffToken } from "./session";

const Account = z.object({
  staffId: z.string(), displayName: z.string(), email: z.string(), roles: z.array(z.string()),
  twoStep: z.object({ method: z.string().nullable() }).passthrough().nullable(), twoStepRequired: z.boolean(),
  licence: z.object({ representativeType: z.string(), licensingBody: z.string(), licenceNumber: z.string().nullable() }).nullable(),
});
/** A stored code in plain words (EXPERIENCE §5): CASE_OFFICER → "Case officer". */
const words = (code: string) => (code.charAt(0) + code.slice(1).toLowerCase()).replace(/_/g, " ");

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1 border-b border-border py-3 sm:grid-cols-[12rem_1fr]"><dt className="text-sm text-text-muted">{label}</dt><dd className="text-sm [overflow-wrap:anywhere]">{children}</dd></div>;
}

/** "Passkey, added 8 Dec 2026, 10:12": a passkey told apart from the others, for Remove's name and the confirm. */
const named = (k: { name: string | null; addedAt: string }) => { const when = addedOn(k.addedAt); return `${k.name || PASSKEY_PAGE_WORDS.unnamed}${when ? `, a${when.slice(1)}` : ""}`; };
const PasskeyList = z.object({ passkeys: z.array(z.object({ id: z.string(), name: z.string().nullable(), addedAt: z.string() })) });
type Passkey = z.infer<typeof PasskeyList>["passkeys"][number];
const LIST = "/platform/me/passkeys";

/** "Add a passkey" (concept §4, §6): the result, or the refusal in words, is said in a live region. */
const ADD_START = "/platform/me/passkeys/start";
function Passkeys({ staffId }: { staffId: string }) {
  const [can] = React.useState(passkeysWork);
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<{ ok: boolean; words: string } | null>(null);
  const [ask, setAsk] = React.useState<React.ComponentProps<typeof ConfirmItsYou>["ask"]>(null);
  const [removing, setRemoving] = React.useState<{ key: Passkey; last: boolean; nth: string; from: HTMLElement | null } | null>(null), [removeBusy, setRemoveBusy] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);
  const token = useStaffToken(), qc = useQueryClient(), listKey = ["pf", "passkeys", token];
  const list = useQuery({ queryKey: listKey, enabled: !!token, retry: false, queryFn: async () => PasskeyList.parse(await staffApi(LIST)).passkeys });
  const reread = () => qc.invalidateQueries({ queryKey: ["pf", "passkeys"] });
  const focusAfter = (to?: HTMLElement | null) => requestAnimationFrame(() => ((to?.isConnected ? to : null) ?? button.current ?? document.querySelector<HTMLElement>("[data-passkey-list]") ?? document.querySelector<HTMLElement>("[data-passkeys]"))?.focus());
  /** DELETE me/passkeys/:id; `again`: the replay after "Confirm it's you" (no second step-up ask). */
  const remove = async (id: string, again = false) => {
    setRemoveBusy(true); setSaid(null);
    let stepUp = false;
    try {
      await staffChange(`${LIST}/${encodeURIComponent(id)}`, {}, "DELETE");
      setSaid({ ok: true, words: PASSKEY_PAGE_WORDS.removed });
    } catch (e) {
      if (!again && e instanceof StaffApiError && e.problem.code === "STEP_UP_REQUIRED") {
        stepUp = true; setAsk({ staffId, path: `${LIST}/${encodeURIComponent(id)}`, json: {}, method: "DELETE", what: "remove a passkey", need: "remove a passkey", detail: e.message }); return;
      }
      setSaid({ ok: false, words: e instanceof StaffApiError ? e.message : "Could not remove the passkey. Please try again." });
    } finally { setRemoveBusy(false); setRemoving(null); if (!stepUp) { await reread(); focusAfter(); } }
  };
  // Back from "Confirm it's you": Add is not replayed (the passkey dialog needs the person's own click), asked again, focused;
  // a removal is sent once more.
  React.useEffect(() => {
    const w = takeWaiting(staffId);
    if (w?.path === ADD_START) requestAnimationFrame(() => { setSaid({ ok: true, words: PASSKEY_PAGE_WORDS.again }); button.current?.focus(); });
    else if (w?.method === "DELETE" && w.path.startsWith(`${LIST}/`)) { const id = decodeURIComponent(w.path.slice(LIST.length + 1)); requestAnimationFrame(() => void remove(id, true)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount (the new sign-in remounts the page)
  }, [staffId]);
  const add = async () => {
    setBusy(true); setSaid(null);
    try {
      const s = await staffChange<{ options?: Record<string, unknown> }>(ADD_START, {});
      if (!s?.options) { setSaid({ ok: false, words: "The server answered in a way this page does not understand. Try again." }); return; }
      let cred: Credential | null;
      try { cred = await navigator.credentials.create({ publicKey: creationOptions(s.options) }); }
      catch (e) { setSaid({ ok: false, words: browserRefusal(e) === "InvalidStateError" ? PASSKEY_PAGE_WORDS.already : PASSKEY_PAGE_WORDS.cancelled }); return; }
      if (!cred) { setSaid({ ok: false, words: PASSKEY_PAGE_WORDS.cancelled }); return; }
      await staffChange("/platform/me/passkeys", { credential: registrationJson(cred as PublicKeyCredential) });
      setSaid({ ok: true, words: PASSKEY_PAGE_WORDS.added }); await reread();
    } catch (e) {
      if (e instanceof StaffApiError && e.problem.code === "STEP_UP_REQUIRED") { setAsk({ staffId, path: ADD_START, json: {}, method: "POST", what: "add a passkey", need: "add a passkey", detail: e.message }); return; }
      setSaid({ ok: false, words: e instanceof StaffApiError ? e.message : "Could not add the passkey. Please try again." });
    } finally { setBusy(false); requestAnimationFrame(() => button.current?.focus()); }
  };
  const keys = list.data;
  return (
    <div data-passkeys tabIndex={-1} className="outline-none">
      {list.isError ? <div role="alert" data-passkey-list-error><p className="text-text-danger">{list.error instanceof StaffApiError ? list.error.message : PASSKEY_PAGE_WORDS.listFailed}</p>
          <Button type="button" variant="secondary" size="sm" className="mt-1" busy={list.isFetching} onClick={() => void list.refetch()} data-passkey-list-again>Try again</Button></div>
        : !keys ? <p role="status" className="text-text-muted" data-passkey-list-loading>Loading your passkeys…</p>
        : keys.length === 0 ? <p className="text-text-muted" data-passkey-none>{PASSKEY_PAGE_WORDS.empty} {PASSKEY_PAGE_WORDS.about}</p>
        : <ul className="divide-y divide-border rounded-lg border border-border" aria-label="Your passkeys" tabIndex={-1} data-passkey-list>
            {keys.map((k, i) => {
              const name = k.name || PASSKEY_PAGE_WORDS.unnamed, when = addedOn(k.addedAt);
              return (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-passkey-item>
                  <span><span className="font-medium [overflow-wrap:anywhere]">{name}</span>{when ? <span className="block text-xs text-text-muted" data-passkey-added>{when}</span> : null}</span>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${named(k)} (${i + 1} of ${keys.length})`} disabled={removeBusy}
                    onClick={(e) => setRemoving({ key: k, last: keys.length === 1, nth: `${i + 1} of ${keys.length}`, from: e.currentTarget })} data-remove-passkey>Remove</Button>
                </li>
              );
            })}
          </ul>}
      {can ? <Button ref={button} type="button" variant="secondary" size="sm" className="mt-2" busy={busy} onClick={() => void add()} data-add-passkey>Add a passkey</Button>
        : <p className="mt-1" data-passkeys-unsupported>{PASSKEY_PAGE_WORDS.noBrowser}</p>}
      <Dialog open={!!removing} onOpenChange={(o) => { if (!o && !removeBusy) { const from = removing?.from; setRemoving(null); focusAfter(from); } }} returnFocus={() => removing?.from} title={PASSKEY_PAGE_WORDS.removeTitle}
        description={removing ? `${named(removing.key)} (${removing.nth}).` : undefined}
        footer={<><Button variant="ghost" onClick={() => { const from = removing?.from; setRemoving(null); focusAfter(from); }} disabled={removeBusy}>Cancel</Button><Button variant="destructive" busy={removeBusy} onClick={() => removing && void remove(removing.key.id)} data-confirm-remove>Remove passkey</Button></>}>
        <p className="text-sm" data-remove-words>{removing?.last ? PASSKEY_PAGE_WORDS.removeLast : PASSKEY_PAGE_WORDS.removeOne}</p>
      </Dialog>
      <ConfirmItsYou ask={ask} after={ask?.method === "DELETE" ? PASSKEY_PAGE_WORDS.afterSignInRemove : PASSKEY_PAGE_WORDS.afterSignIn} onClose={() => { setAsk(null); focusAfter(); }} />
      <div role="status" aria-live="polite" className="mt-2" data-passkey-result>{said ? <span className={said.ok ? "" : "text-text-danger"} data-passkey-said={said.words === PASSKEY_PAGE_WORDS.added ? "added" : said.words === PASSKEY_PAGE_WORDS.removed ? "removed" : said.ok ? "note" : "refused"}>{said.words}</span> : null}</div>
    </div>
  );
}

function Profile() {
  const token = useStaffToken();
  const q = useQuery({ queryKey: ["pf", "account", token], enabled: !!token, retry: false, queryFn: async () => Account.parse(await staffApi("/platform/me/account")) });
  if (q.isError) return <Notice tone="danger" title="Could not load your account">{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>;
  const a = q.data;
  if (!a) return <p role="status" className="text-sm text-text-muted" data-loading>Loading your account…</p>;
  const l = a.licence;
  return (
    <dl className="max-w-3xl" data-account>
      <Row label="Name">{a.displayName}</Row>
      <Row label="Email">{a.email}</Row>
      <Row label="Roles">{a.roles.length ? a.roles.map(words).join(", ") : "No role"}</Row>
      <Row label="Licence">{l ? [words(l.representativeType), l.licensingBody, l.licenceNumber].filter(Boolean).join(" · ") : "No licence recorded."}</Row>
      <Row label="Two-step sign-in"><span data-two-step-state>{twoStepWords(a.twoStep)}</span>{a.twoStepRequired ? <span className="block text-text-muted">Two-step sign-in is required for everyone.</span> : null}</Row>
      <Row label="Passkeys"><Passkeys staffId={a.staffId} /></Row>
      <Row label="Sign in with Google"><SocialLinks staffId={a.staffId} /></Row>
    </dl>
  );
}

export function AccountPage() {
  return (
    <PlatformFrame crumbs={[{ label: "Profile" }]}>
      <h1 className="mb-1 text-2xl font-semibold">Profile</h1>
      <p className="mb-4 text-sm text-text-muted">Your own account, as your firm holds it. Change your licence under <Link className="text-text-link underline" to="/account/licence">Licence</Link>.</p>
      <Profile />
    </PlatformFrame>
  );
}
