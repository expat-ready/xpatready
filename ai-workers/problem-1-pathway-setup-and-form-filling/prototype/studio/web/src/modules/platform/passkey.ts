// PF-4bp part 3 (R1.5; concept screens/PF-4bp r2.1 §3 BR-1, §6): the browser's side of passkeys, shared by the sign-in
// card's "Sign in with a passkey" and My account › Profile's "Add a passkey". The server speaks the W3C JSON forms
// (base64url strings); the browser's navigator.credentials wants ArrayBuffers, so this file converts both ways by hand
// (no package; the browsers' own parse…FromJSON is not in every supported version). Only the fields WebAuthn names are
// read; the server checks everything else.

/** BR-1: passkeys work in this browser (a secure page with WebAuthn). */
export const passkeysWork = () => typeof window !== "undefined" && window.isSecureContext && typeof window.PublicKeyCredential === "function" && !!navigator.credentials;

const fromB64u = (s: string): ArrayBuffer => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out.buffer;
};
const toB64u = (buf: ArrayBuffer | ArrayBufferView): string => {
  const u = buf instanceof ArrayBuffer ? new Uint8Array(buf) : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  let s = ""; for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
type J = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const descriptors = (v: unknown): PublicKeyCredentialDescriptor[] | undefined => Array.isArray(v)
  ? v.map((d: J) => ({ type: "public-key" as const, id: fromB64u(str(d.id)), ...(Array.isArray(d.transports) ? { transports: d.transports as AuthenticatorTransport[] } : {}) })) : undefined;

/** The server's creation options (JSON) → navigator.credentials.create's. */
export function creationOptions(o: J): PublicKeyCredentialCreationOptions {
  const user = (o.user ?? {}) as J;
  return { ...(o as unknown as PublicKeyCredentialCreationOptions), challenge: fromB64u(str(o.challenge)), user: { ...(user as unknown as PublicKeyCredentialUserEntity), id: fromB64u(str(user.id)) },
    excludeCredentials: descriptors(o.excludeCredentials) ?? [] };
}
/** The server's request options (JSON) → navigator.credentials.get's. */
export function requestOptions(o: J): PublicKeyCredentialRequestOptions {
  return { ...(o as unknown as PublicKeyCredentialRequestOptions), challenge: fromB64u(str(o.challenge)), allowCredentials: descriptors(o.allowCredentials) };
}

/** A new passkey → RegistrationResponseJSON. */
export function registrationJson(c: PublicKeyCredential): J {
  const r = c.response as AuthenticatorAttestationResponse;
  return { id: c.id, rawId: toB64u(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults?.() ?? {},
    ...(c.authenticatorAttachment ? { authenticatorAttachment: c.authenticatorAttachment } : {}),
    response: { clientDataJSON: toB64u(r.clientDataJSON), attestationObject: toB64u(r.attestationObject), transports: r.getTransports?.() ?? [] } };
}
/** A sign-in → AuthenticationResponseJSON. */
export function assertionJson(c: PublicKeyCredential): J {
  const r = c.response as AuthenticatorAssertionResponse;
  return { id: c.id, rawId: toB64u(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults?.() ?? {},
    ...(c.authenticatorAttachment ? { authenticatorAttachment: c.authenticatorAttachment } : {}),
    response: { clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature), ...(r.userHandle ? { userHandle: toB64u(r.userHandle) } : {}) } };
}

/** The browser's refusal by its DOMException name ("NotAllowedError": none on this device or cancelled; "InvalidStateError":
 *  this device already has one), or null for anything else. */
export const browserRefusal = (e: unknown) => (e instanceof DOMException || (e as { name?: unknown })?.name ? String((e as { name: unknown }).name) : null);

/** Concept §6, our words. */
export const PASSKEY_PAGE_WORDS = {
  noEmail: "Type your email first, then choose Sign in with a passkey.",
  none: "No passkey for that email on this device, or the sign-in was cancelled. Try again, or sign in with your password.",
  already: "This device already has a passkey for your account.",
  cancelled: "Adding the passkey was cancelled or timed out. Nothing was changed.",
  added: "Passkey added.",
  again: "You signed in again. Choose Add a passkey to add it now.",
  afterSignIn: "After you sign in, choose Add a passkey again.",
  noBrowser: "This browser can't use passkeys. Try a current version of Chrome, Edge, Safari or Firefox.",
  about: "A passkey signs you in with your fingerprint, face or device PIN, without your password or code.",
} as const;
