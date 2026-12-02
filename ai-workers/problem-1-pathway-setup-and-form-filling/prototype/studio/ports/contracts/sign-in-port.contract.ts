// PF-4bs part 2b (P-606 (8)): SignInPort's contract (api/src/platform/identity/session/sign-in.ts), run by LocalSignIn and
// CognitoSignIn (on the recorded fake Cognito, tests/fixtures/pf4bc-cognito) in tests/check_pf4bs_cognito_sign_in.ts. The
// port file's sentences and its door's needs: a right password for a person never set up answers step "set-up" with the
// authenticator key as base32 text; a code from that key finishes set-up; later sign-ins answer step "code" with no key; a
// wrong password and an unknown person are refused alike; a wrong code is "code" and the attempt can be tried again (the
// door allows 5 per attempt); a code is accepted once. The port lives outside ports/ and this folder imports only its own
// files, so the shape is restated here and the codes are worked out here (RFC 6238 over node:crypto), from the key the port
// showed, never from the adapter's insides. Not pinned: "expired" (the door's sealed attempt carries its own 15 minutes;
// the stand-in keeps no provider session), and whether a token comes back (Cognito's yes, the stand-in's no: the door
// makes its own session then).
import { createHmac } from "node:crypto";
import { defineContract, expect } from "./contract.ts";

type Person = { staffId: string; firmId: string; firmKey: string; active: boolean; locked: boolean };
type Step = "code" | "set-up";
/** SignInPort as the door uses it (sign-in.ts). */
export type SignInPortShape = {
  readonly via: "local" | "cognito";
  password(email: string, password: string, person: Person | null): Promise<{ ok: true; step: Step; session: string; username: string; key?: string } | { ok: false }>;
  code(a: { session: string; username: string; step: Step }, code: string): Promise<{ ok: true; username: string; token?: string } | { ok: false; why: "code" | "expired" }>;
};
/** What an adapter's test hands the contract. */
export type SignInHarness = {
  port: SignInPortShape;
  /** A staff member the provider knows, with their password set and no authenticator app yet. */
  person(): { email: string; password: string; person: Person };
  /** The adapter's clock now, and moving it on (codes are by 30-second steps). */
  now(): number;
  advance(ms: number): void;
};

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const unb32 = (t: string) => { let bits = 0, v = 0; const out: number[] = []; for (const ch of t) { v = (v << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
/** RFC 6238 (SHA-1, 30 s, 6 digits) from the base32 key the port showed. */
const codeFrom = (key: string, at: number) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(at / 30_000))); const h = createHmac("sha1", unb32(key)).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0"); };
const wrong = (c: string) => String((Number(c) + 500_000) % 1_000_000).padStart(6, "0");
const STEP = 30_000;

/** Signs the person in for the first time and sets up their authenticator app; returns the key it showed. */
async function setUp(h: SignInHarness, p: ReturnType<SignInHarness["person"]>) {
  const a = await h.port.password(p.email, p.password, p.person);
  expect(a.ok && a.step === "set-up" && typeof a.key === "string" && /^[A-Z2-7]{16,}$/.test(a.key), "a first sign-in asks to set up, showing the key as base32 text", a);
  const r = await h.port.code({ session: a.session, username: a.username, step: "set-up" }, codeFrom(a.key!, h.now()));
  expect(r.ok && r.username === a.username, "the code from the shown key finishes set-up", r);
  return { key: a.key!, username: a.username };
}

export const signInPortContract = defineContract("SignInPort", (make: () => SignInHarness) => [
  { name: "a first sign-in asks to set up with the key as text; the code from that key signs in", async run() {
    const h = make(); await setUp(h, h.person());
  } },
  { name: "after set-up, the next sign-in asks for the code (no key), and the right code signs the same person in", async run() {
    const h = make(), p = h.person(), { key, username } = await setUp(h, p);
    h.advance(STEP);
    const a = await h.port.password(p.email, p.password, p.person);
    expect(a.ok && a.step === "code" && a.key === undefined && a.username === username, "step code, no key, the same person", a);
    const r = await h.port.code({ session: a.session, username: a.username, step: "code" }, codeFrom(key, h.now()));
    expect(r.ok && r.username === username, "signed in", r);
  } },
  { name: "a wrong password and an unknown person are refused alike", async run() {
    const h = make(), p = h.person();
    const w = await h.port.password(p.email, `${p.password}x`, p.person), u = await h.port.password(`nobody.${p.email}`, p.password, null);
    expect(!w.ok && !u.ok && JSON.stringify(w) === JSON.stringify(u), "both { ok: false }", [w, u]);
  } },
  { name: "a wrong code is refused as \"code\", and the same attempt then takes the right code", async run() {
    const h = make(), p = h.person(), { key } = await setUp(h, p);
    h.advance(STEP);
    const a = await h.port.password(p.email, p.password, p.person);
    expect(a.ok, "the password", a); if (!a.ok) return;
    const at = { session: a.session, username: a.username, step: "code" as const }, right = codeFrom(key, h.now());
    const r1 = await h.port.code(at, wrong(right));
    expect(!r1.ok && r1.why === "code", "a wrong code → code", r1);
    const r2 = await h.port.code(at, right);
    expect(r2.ok, "the right code on the same attempt", r2);
  } },
  { name: "a wrong code at set-up is refused as \"code\" and the person is not set up; the same set-up attempt then takes the right code", async run() {
    const h = make(), p = h.person();
    const a = await h.port.password(p.email, p.password, p.person);
    expect(a.ok && a.step === "set-up", "set-up", a); if (!a.ok) return;
    const r = await h.port.code({ session: a.session, username: a.username, step: "set-up" }, wrong(codeFrom(a.key!, h.now())));
    expect(!r.ok && r.why === "code", "a wrong set-up code → code", r);
    h.advance(STEP);
    const again = await h.port.password(p.email, p.password, p.person);
    expect(again.ok && again.step === "set-up", "the next sign-in still asks to set up", again);
    // Break M2 on part 2b: "try again" must be true at set-up too (the door says it after a wrong code).
    const h2 = make(), q = h2.person(), b = await h2.port.password(q.email, q.password, q.person);
    expect(b.ok && b.step === "set-up", "set-up (2)", b); if (!b.ok) return;
    const at = { session: b.session, username: b.username, step: "set-up" as const };
    const w = await h2.port.code(at, wrong(codeFrom(b.key!, h2.now()))), ok2 = await h2.port.code(at, codeFrom(b.key!, h2.now()));
    expect(!w.ok && w.why === "code" && ok2.ok, "a wrong set-up code, then the right one on the same attempt, signs in", [w, ok2]);
  } },
  { name: "a code is accepted once: the same code on a new attempt is refused", async run() {
    const h = make(), p = h.person(), { key } = await setUp(h, p);
    h.advance(STEP);
    const code = codeFrom(key, h.now());
    const a = await h.port.password(p.email, p.password, p.person); if (!a.ok) return expect(false, "the password", a);
    expect((await h.port.code({ session: a.session, username: a.username, step: "code" }, code)).ok, "first use");
    const b = await h.port.password(p.email, p.password, p.person); if (!b.ok) return expect(false, "the password again", b);
    const r = await h.port.code({ session: b.session, username: b.username, step: "code" }, code);
    expect(!r.ok, "the same code again is refused", r);
  } },
]);
