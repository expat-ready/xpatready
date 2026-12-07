// PF-4bp part 2 (R1.5 passkeys, QA-643; concept product/screens/PF-4bp/concept.md r2.1 §5, P-934, Lead 39 on #5293):
// PasskeyPort, the provider's side of passkeys, behind the identity port as SignInPort is. Two adapters: CognitoPasskeys
// (cognito-passkey.ts: the staff pool's Passkey client, USER_AUTH with PREFERRED_CHALLENGE WEB_AUTHN, and
// Start/CompleteWebAuthnRegistration with the person's own access token) and LocalPasskeys here (the stand-in, checking
// WebAuthn itself over node:crypto, webauthn.ts). Both run one contract (ports/contracts/passkey-port.contract.ts,
// tests/check_pf4bp_passkey_port.ts). The steps:
//   register (a signed-in person adds a passkey): registerStart → the browser's PublicKeyCredentialCreationOptions (JSON);
//     registerFinish(the browser's RegistrationResponseJSON) → added, or refused (another site's passkey, no user
//     verification, a failed check) or expired (the challenge ended or was never given).
//   sign in: start(email) → the PublicKeyCredentialRequestOptions and the provider's session; finish(the browser's
//     AuthenticationResponseJSON) → signed in (Cognito: its tokens), or refused, or expired.
// start answers { ok: false } for an unknown email and for a person with no passkey, after asking the provider either way:
// the door around it (PR 2, concept BR-5) answers decoy options so every email looks the same. Not here yet, and named
// as this PR's outstanding part in its body: the HTTP doors (limits, the sealed attempt, one session, the audit lines,
// step-up before adding, the passkey MFA switch, BR-2 to BR-6).
// Never logged: a credential, a challenge, a session, a token, an email.
import { createHash, randomBytes } from "node:crypto";
import type { Person } from "./sign-in.ts";
import { verifyAssertion, verifyRegistration, WebAuthnRefused, type Stored } from "./webauthn.ts";

export const PASSKEY_PORT = Symbol("PASSKEY_PORT");
/** WebAuthn options or a credential, as the W3C's JSON forms carry them (base64url strings). */
export type PasskeyJson = Record<string, unknown>;
/** The signed-in person adding a passkey: our staff id and their access token (Cognito authorizes with it). */
export type PasskeyOwner = { staffId: string; token: string };
export type PasskeyStart = { ok: true; session: string; username: string; options: PasskeyJson } | { ok: false };
export type PasskeySignedIn = { ok: true; username: string; token?: string; expiresIn?: number; refreshToken?: string };
export type PasskeyFinish = PasskeySignedIn | { ok: false; why: "refused" | "expired" };
export type PasskeyAdded = { ok: true } | { ok: false; why: "refused" | "expired" };

export interface PasskeyPort {
  readonly via: "local" | "cognito";
  /** Whether passkeys work on this server (Cognito: the Passkey client and its secret are set); else every step answers 503. */
  readonly ready: boolean;
  registerStart(owner: PasskeyOwner): Promise<{ options: PasskeyJson }>;
  registerFinish(owner: PasskeyOwner, credential: unknown): Promise<PasskeyAdded>;
  /** `person`: the staff member the email names here, or null (then refused, after the provider was asked). */
  start(email: string, person: Person | null): Promise<PasskeyStart>;
  finish(a: { session: string; username: string }, credential: unknown): Promise<PasskeyFinish>;
}

/** A WebAuthn ceremony's life (Sample: WebAuthn's own recommended timeout range is minutes; the door's attempt is 15). */
export const CEREMONY_MS = 5 * 60_000;
/** The relying party's display name in the options (the browser shows it). */
export const RP_NAME = "ExpatReady";

/** The local stand-in. Passkeys live in this process's memory (lost on restart: no migration, concept §5 m7). Its relying
 *  party is the host of the page's address (STUDIO_PUBLIC_URL on a lane), its origin that address. */
export class LocalPasskeys implements PasskeyPort {
  readonly via = "local" as const;
  readonly ready = true;
  private readonly keys = new Map<string, Stored[]>();                                   // staff id → their passkeys
  private readonly adding = new Map<string, { challenge: string; until: number }>();     // staff id → the open registration
  private readonly sessions = new Map<string, { staffId: string; challenge: string; until: number }>();
  readonly rpId: string;
  constructor(readonly origin: string, private readonly now: () => number) {
    const u = new URL(origin);
    if (u.pathname !== "/" || u.search || u.hash) throw new Error("LocalPasskeys: the origin is a scheme, host and port only");
    this.origin = u.origin; this.rpId = u.hostname;
  }
  /** The WebAuthn user handle: not the staff id itself (W3C: "should not contain personally identifying information"). */
  private handle(staffId: string) { return createHash("sha256").update(`pf4bp user ${staffId}`).digest().subarray(0, 32).toString("base64url"); }
  private sweep() { const t = this.now(); for (const m of [this.adding, this.sessions] as Map<string, { until: number }>[]) for (const [k, v] of m) if (v.until <= t) m.delete(k); }
  /** How many passkeys a person has (the door's later list reads it; the contract's harness too). */
  count(staffId: string) { return this.keys.get(staffId)?.length ?? 0; }

  async registerStart(owner: PasskeyOwner) {
    this.sweep();
    const challenge = randomBytes(32).toString("base64url");
    this.adding.set(owner.staffId, { challenge, until: this.now() + CEREMONY_MS });
    return { options: {
      challenge, rp: { id: this.rpId, name: RP_NAME }, user: { id: this.handle(owner.staffId), name: owner.staffId, displayName: owner.staffId },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], timeout: CEREMONY_MS, attestation: "none",
      authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
      excludeCredentials: (this.keys.get(owner.staffId) ?? []).map((k) => ({ type: "public-key", id: k.id })),
    } };
  }

  async registerFinish(owner: PasskeyOwner, credential: unknown): Promise<PasskeyAdded> {
    this.sweep();
    const open = this.adding.get(owner.staffId);
    if (!open) return { ok: false, why: "expired" };
    this.adding.delete(owner.staffId);   // one try per challenge
    try {
      const k = verifyRegistration(credential, { rpId: this.rpId, origin: this.origin, challenge: open.challenge });
      if ([...this.keys.values()].some((l) => l.some((x) => x.id === k.id))) return { ok: false, why: "refused" };   // already registered (to anyone)
      this.keys.set(owner.staffId, [...(this.keys.get(owner.staffId) ?? []), { ...k, userHandle: this.handle(owner.staffId) }]);
      return { ok: true };
    } catch (e) { if (e instanceof WebAuthnRefused) return { ok: false, why: "refused" }; throw e; }
  }

  async start(_email: string, person: Person | null): Promise<PasskeyStart> {
    this.sweep();
    const mine = person ? this.keys.get(person.staffId) ?? [] : [];
    if (!person || !mine.length) return { ok: false };
    const challenge = randomBytes(32).toString("base64url"), session = randomBytes(24).toString("base64url");
    this.sessions.set(session, { staffId: person.staffId, challenge, until: this.now() + CEREMONY_MS });
    return { ok: true, session, username: person.staffId, options: {
      challenge, rpId: this.rpId, timeout: CEREMONY_MS, userVerification: "required",
      allowCredentials: mine.map((k) => ({ type: "public-key", id: k.id })),
    } };
  }

  async finish(a: { session: string; username: string }, credential: unknown): Promise<PasskeyFinish> {
    this.sweep();
    const s = this.sessions.get(a.session);
    if (!s || s.staffId !== a.username) return { ok: false, why: "expired" };
    this.sessions.delete(a.session);   // one try per challenge, as Cognito's session
    const id = (credential as { id?: unknown } | null)?.id, mine = this.keys.get(s.staffId) ?? [], k = mine.find((x) => x.id === id);
    if (!k) return { ok: false, why: "refused" };
    try {
      const { signCount } = verifyAssertion(credential, { rpId: this.rpId, origin: this.origin, challenge: s.challenge }, k);
      k.signCount = signCount;
      return { ok: true, username: s.staffId };
    } catch (e) { if (e instanceof WebAuthnRefused) return { ok: false, why: "refused" }; throw e; }
  }
}
