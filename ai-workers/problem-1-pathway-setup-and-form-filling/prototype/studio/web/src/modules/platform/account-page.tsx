// PF-6 part 1 (concept pf-6-staff r2 §4 "My account", read only): the person's own name, email, roles, licence line and
// two-step state from GET /api/platform/me/account. Editing the own licence and two-step is PF-6 part 2.
// PF-4bp part 3 (R1.5; P-934: "Add a passkey" lives only here, beside "Two-step sign-in", no new card): the Passkeys row.
// Add: POST me/passkeys/start → the browser's passkey dialog → POST me/passkeys; both need a sign-in in the last 5 minutes
// (the server's STEP_UP_REQUIRED words are shown, the session kept: staffChange). The list and Remove are part 4.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import * as React from "react";
import { Button, Notice } from "@/components/ui/controls";
import { browserRefusal, creationOptions, passkeysWork, PASSKEY_PAGE_WORDS, registrationJson } from "./passkey";
import { staffChange } from "./staff/step-up";
import { PlatformFrame } from "./frame";
import { staffApi, StaffApiError, useStaffToken } from "./session";

const Account = z.object({
  staffId: z.string(), displayName: z.string(), email: z.string(), roles: z.array(z.string()),
  twoStep: z.object({ method: z.string().nullable() }).passthrough().nullable(), twoStepRequired: z.boolean(),
  licence: z.object({ representativeType: z.string(), licensingBody: z.string(), licenceNumber: z.string().nullable() }).nullable(),
});
/** A stored code in plain words (EXPERIENCE §5): CASE_OFFICER → "Case officer". */
const words = (code: string) => (code.charAt(0) + code.slice(1).toLowerCase()).replace(/_/g, " ");
const TWO_STEP: Record<string, string> = { TOTP: "On (authenticator app)" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-1 border-b border-border py-3 sm:grid-cols-[12rem_1fr]"><dt className="text-sm text-text-muted">{label}</dt><dd className="text-sm [overflow-wrap:anywhere]">{children}</dd></div>;
}

/** "Add a passkey" (concept §4, §6): the result, or the refusal in words, is said in a live region. */
function Passkeys() {
  const [can] = React.useState(passkeysWork);
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<{ ok: boolean; words: string } | null>(null);
  const add = async () => {
    setBusy(true); setSaid(null);
    try {
      const s = await staffChange<{ options?: Record<string, unknown> }>("/platform/me/passkeys/start", {});
      if (!s?.options) { setSaid({ ok: false, words: "The server answered in a way this page does not understand. Try again." }); return; }
      let cred: Credential | null;
      try { cred = await navigator.credentials.create({ publicKey: creationOptions(s.options) }); }
      catch (e) { setSaid({ ok: false, words: browserRefusal(e) === "InvalidStateError" ? PASSKEY_PAGE_WORDS.already : PASSKEY_PAGE_WORDS.cancelled }); return; }
      if (!cred) { setSaid({ ok: false, words: PASSKEY_PAGE_WORDS.cancelled }); return; }
      await staffChange("/platform/me/passkeys", { credential: registrationJson(cred as PublicKeyCredential) });
      setSaid({ ok: true, words: PASSKEY_PAGE_WORDS.added });
    } catch (e) { setSaid({ ok: false, words: e instanceof StaffApiError ? e.message : "Could not add the passkey. Please try again." }); }
    finally { setBusy(false); }
  };
  return (
    <div data-passkeys>
      <p className="text-text-muted">{PASSKEY_PAGE_WORDS.about}</p>
      {can ? <Button type="button" variant="secondary" size="sm" className="mt-2" busy={busy} onClick={() => void add()} data-add-passkey>Add a passkey</Button>
        : <p className="mt-1" data-passkeys-unsupported>{PASSKEY_PAGE_WORDS.noBrowser}</p>}
      <div role="status" aria-live="polite" className="mt-2" data-passkey-result>{said ? <span className={said.ok ? "" : "text-text-danger"} data-passkey-said={said.ok ? "added" : "refused"}>{said.words}</span> : null}</div>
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
      <Row label="Two-step sign-in">{a.twoStep === null ? "Could not be read from the sign-in provider. Try again later." : a.twoStep.method ? TWO_STEP[a.twoStep.method] ?? `On (${words(a.twoStep.method)})` : "Not set up yet."}{a.twoStepRequired ? <span className="block text-text-muted">Two-step sign-in is required for everyone.</span> : null}</Row>
      <Row label="Passkeys"><Passkeys /></Row>
    </dl>
  );
}

export function AccountPage() {
  return (
    <PlatformFrame crumbs={[{ label: "Profile" }]}>
      <h1 className="mb-1 text-xl font-semibold">Profile</h1>
      <p className="mb-4 text-sm text-text-muted">Your own account, as your firm holds it. Change your licence under <Link className="text-text-link underline" to="/account/licence">Licence</Link>.</p>
      <Profile />
    </PlatformFrame>
  );
}
