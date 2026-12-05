// PF-4bs part 2b (P-606 (8)): SignInPort's contract (api/src/platform/identity/session/sign-in.ts), run by LocalSignIn and
// CognitoSignIn (on the recorded fake Cognito, tests/fixtures/pf4bs-cognito) in tests/check_pf4bs_sign_in.ts. The port
// file's sentences: the password step answers "set-up" with the key (first sign-in) or "code", with a session and a
// username for the code step, or refuses; the code step signs in, or refuses as a wrong code ("code") or an ended attempt
// ("expired"). The door around it (limits, the sealed attempt, its expiry, our session) is tested in that file, not here.
// The port lives outside ports/ and this folder imports only its own files, so the shape is restated here; the harness
// computes the codes (the key's RFC 6238 maths stays out of this folder).
import { defineContract, expect } from "./contract.ts";

type Person = { staffId: string; firmId: string; firmKey: string; active: boolean; locked: boolean };
type Step = "code" | "set-up";
/** SignInPort as the door uses it (sign-in.ts). */
export type SignInPortShape = {
  readonly via: "local" | "cognito";
  password(email: string, password: string, person: Person | null, from?: string): Promise<{ ok: true; step: Step; session: string; username: string; key?: string } | { ok: false }>;
  code(a: { session: string; username: string; step: Step }, code: string): Promise<{ ok: true; username: string; token?: string; expiresIn?: number } | { ok: false; why: "code" | "old-code" | "expired" }>;
};
export type SignInWho = { email: string; password: string; person: Person };
/** What an adapter's test hands the contract. */
export type SignInHarness = {
  port: SignInPortShape;
  /** A staff member the provider knows, with their password, who has not set up an authenticator app yet. */
  fresh(): Promise<SignInWho>;
  /** The right code now: from `key` (the set-up step's), else from the app the person set up. */
  code(who: SignInWho, key?: string): string;
  /** Moves the adapter's clock on (a code works once: the next one is in a later 30-second step). */
  advance(ms: number): void;
};
const wrong = (c: string) => String((Number(c) + 500_000) % 1_000_000).padStart(6, "0");

export const signInPortContract = defineContract("SignInPort", (make: () => SignInHarness) => [
  { name: "a first sign-in with the right password asks for set-up with a base32 key; the code from that key signs in", async run() {
    const h = make(), w = await h.fresh();
    const a = await h.port.password(w.email, w.password, w.person, "203.0.113.9");
    expect(a.ok && a.step === "set-up" && typeof a.key === "string" && /^[A-Z2-7]{16,}=*$/.test(a.key) && !!a.session && !!a.username, "set-up with a key", a);
    if (!a.ok) return;
    const r = await h.port.code(a, h.code(w, a.key));
    expect(r.ok, "the key's code signs in", r);
  } },
  { name: "once set up, the next sign-in asks for the code only (no key), and the right code signs in", async run() {
    const h = make(), w = await h.fresh();
    const a = await h.port.password(w.email, w.password, w.person);
    if (!a.ok) throw new Error("setup: the password step refused");
    expect((await h.port.code(a, h.code(w, a.key))).ok, "setup: set-up finished");
    h.advance(30_000);
    const b = await h.port.password(w.email, w.password, w.person);
    expect(b.ok && b.step === "code" && b.key === undefined, "code step, no key", b);
    if (!b.ok) return;
    expect((await h.port.code(b, h.code(w))).ok, "the right code signs in");
  } },
  { name: "a wrong password is refused; so is a person who is not a staff member here, even with the right password", async run() {
    const h = make(), w = await h.fresh();
    const bad = await h.port.password(w.email, `${w.password}-wrong`, w.person), stranger = await h.port.password(w.email, w.password, null);
    expect(!bad.ok && !stranger.ok, "both refused", [bad, stranger]);
  } },
  { name: "a wrong code is refused as a wrong code (not an ended attempt), and the same attempt then takes the right one", async run() {
    const h = make(), w = await h.fresh();
    const a = await h.port.password(w.email, w.password, w.person);
    if (!a.ok) throw new Error("setup: the password step refused");
    const right = h.code(w, a.key), r1 = await h.port.code(a, wrong(right));
    expect(!r1.ok && r1.why === "code", "a wrong code on set-up", r1);
    expect((await h.port.code(a, right)).ok, "the right code on the same attempt");
    h.advance(30_000);
    const b = await h.port.password(w.email, w.password, w.person);
    if (!b.ok) throw new Error("setup: the second password step refused");
    const r2 = await h.port.code(b, wrong(h.code(w)));
    expect(!r2.ok && r2.why === "code", "a wrong code on the code step", r2);
    expect((await h.port.code(b, h.code(w))).ok, "the right code on the same attempt");
  } },
  { name: "a code already used is refused on a new attempt (a code works once)", async run() {
    const h = make(), w = await h.fresh();
    const a = await h.port.password(w.email, w.password, w.person);
    if (!a.ok) throw new Error("setup: the password step refused");
    expect((await h.port.code(a, h.code(w, a.key))).ok, "setup: set-up finished");
    h.advance(30_000);
    const b = await h.port.password(w.email, w.password, w.person);
    if (!b.ok) throw new Error("setup: the second password step refused");
    const used = h.code(w);
    expect((await h.port.code(b, used)).ok, "setup: signed in");
    const c = await h.port.password(w.email, w.password, w.person);
    if (!c.ok) throw new Error("setup: the third password step refused");
    const r = await h.port.code(c, used);
    expect(!r.ok && (r.why === "code" || r.why === "old-code"), "the used code is refused (QA-833: the stand-in says old-code; Cognito answers CodeMismatchException for a reused code in the recorded answers, so wrong and old are one reason there)", r);
  } },
]);
