// PF-4bp part 2 (P-606 (8)): PasskeyPort's contract (api/src/platform/identity/session/passkey.ts), run by LocalPasskeys
// and CognitoPasskeys (on the recorded fake Cognito, tests/fixtures/pf4bp-passkey) in tests/check_pf4bp_passkey_port.ts.
// The port file's sentences: a signed-in person registers a passkey (start, then finish with the browser's answer) and can
// then sign in with it (start with the email, finish with the browser's assertion); a passkey made for another relying
// party is refused, at registration and at sign-in (the row's fail test, concept §7 BR-5 M4); so is one without user
// verification (QA-643: a passkey counts as both steps only with it), a tampered signature, a second use of one challenge,
// and a passkey the person never added; an unknown email or a person with no passkey gets { ok: false } from start. The
// door around it (limits, decoys, the sealed attempt, one session, audit, step-up) is PR 2's and tested there.
// PF-4bp part 4 (PR 1): list, remove and mfa. A person lists their own passkeys (id, name or none, when added); removes one,
// which then neither lists nor signs in; an id that is not theirs (unknown, another person's) is not-found and changes
// nothing; with passkey MFA off a passkey does not sign in (the stand-in's start says not ok, Cognito asks for another
// step, which is refused), and with it on it does.
// The port lives outside ports/ and this folder imports only its own files, so the shape is restated here; the harness
// hands over a software authenticator (the browser's part), so no WebAuthn maths lives in this folder.
import { defineContract, expect } from "./contract.ts";

type Person = { staffId: string; firmId: string; firmKey: string; active: boolean; locked: boolean };
type Json = Record<string, unknown>;
type Owner = { staffId: string; token: string };
/** PasskeyPort as the doors use it (passkey.ts). */
export type PasskeyPortShape = {
  readonly via: "local" | "cognito";
  readonly ready: boolean;
  registerStart(owner: Owner): Promise<{ options: Json }>;
  registerFinish(owner: Owner, credential: unknown): Promise<{ ok: true } | { ok: false; why: "refused" | "expired" }>;
  start(email: string, person: Person | null): Promise<{ ok: true; session: string; username: string; options: Json } | { ok: false }>;
  finish(a: { session: string; username: string }, credential: unknown): Promise<{ ok: true; username: string; token?: string } | { ok: false; why: "refused" | "expired" }>;
  list(owner: Owner): Promise<{ id: string; name: string | null; addedAt: number }[]>;
  remove(owner: Owner, id: string): Promise<{ ok: true } | { ok: false; why: "not-found" }>;
  mfa(owner: Owner, on: boolean): Promise<void>;
};
/** The browser's part: makes and uses passkeys for the options it is given. `rpId` forces another relying party (another
 *  site's passkey); `uv: false` an authenticator that did not verify the person. */
export type Authenticator = {
  create(options: Json, o?: { rpId?: string; origin?: string; uv?: boolean }): Json;
  get(options: Json, o?: { rpId?: string; origin?: string; uv?: boolean; up?: boolean; tamper?: boolean; sameCount?: boolean }): Json;
};
export type PasskeyWho = { email: string; person: Person; owner: Owner };
export type PasskeyHarness = {
  port: PasskeyPortShape;
  /** The relying party id the adapter's pool or stand-in uses. */
  rpId: string;
  /** A staff member the provider knows, signed in (an access token), with no passkey yet. */
  fresh(): Promise<PasskeyWho>;
  authenticator(): Authenticator;
  /** Whether the provider holds passkey MFA on for the person (read from the provider's own state, not the port). */
  mfaOn(w: PasskeyWho): boolean;
};
const EVIL = "evil.example";

async function added(h: PasskeyHarness, w: PasskeyWho, a: Authenticator) {
  const { options } = await h.port.registerStart(w.owner);
  const c = a.create(options), r = await h.port.registerFinish(w.owner, c);
  if (!r.ok) throw new Error(`setup: registration refused (${r.why})`);
  await h.port.mfa(w.owner, true);   // as the door's BR-4 does after an add
  return String(c.id);
}
/** Signs in with the person's passkey through the port: true when signed in. */
async function signsIn(h: PasskeyHarness, w: PasskeyWho, a: Authenticator) {
  const s = await h.port.start(w.email, w.person);
  if (!s.ok) return false;
  return (await h.port.finish(s, a.get(s.options))).ok;
}

export const passkeyPortContract = defineContract("PasskeyPort", (make: () => PasskeyHarness) => [
  { name: "pass: registration options name our relying party, require user verification and give a challenge; the passkey made for them is added", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    expect(h.port.ready, "ready");
    const { options } = await h.port.registerStart(w.owner);
    const rp = options.rp as { id?: unknown } | undefined, sel = options.authenticatorSelection as { userVerification?: unknown } | undefined;
    expect(rp?.id === h.rpId && sel?.userVerification === "required" && typeof options.challenge === "string" && (options.challenge as string).length >= 16, "options", options);
    const r = await h.port.registerFinish(w.owner, a.create(options));
    expect(r.ok, "added", r);
  } },
  { name: "pass: after adding a passkey the person signs in with it: start with the email gives request options and a session; the assertion signs in", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    await added(h, w, a);
    const s = await h.port.start(w.email, w.person);
    expect(s.ok && !!s.session && !!s.username && typeof s.options.challenge === "string", "request options", s);
    if (!s.ok) return;
    const f = await h.port.finish(s, a.get(s.options));
    expect(f.ok, "signed in", f);
  } },
  { name: "fail (the row's): a passkey from another relying party is refused at sign-in, and is never added at registration", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    await added(h, w, a);
    const s = await h.port.start(w.email, w.person);
    if (!s.ok) throw new Error("setup: start refused");
    // the relying party alone differs (the page's origin is ours): only the rpIdHash check can refuse it
    const f = await h.port.finish(s, a.get(s.options, { rpId: EVIL }));
    expect(!f.ok && f.why === "refused", "another site's assertion refused", f);
    const s2 = await h.port.start(w.email, w.person);
    if (!s2.ok) throw new Error("setup: start refused");
    const f2 = await h.port.finish(s2, a.get(s2.options, { rpId: EVIL, origin: `https://${EVIL}` }));
    expect(!f2.ok && f2.why === "refused", "another site's assertion from its own page refused", f2);
    const w2 = await h.fresh(), { options } = await h.port.registerStart(w2.owner);
    const r = await h.port.registerFinish(w2.owner, h.authenticator().create(options, { rpId: EVIL }));
    expect(!r.ok && r.why === "refused", "another site's passkey not added", r);
    expect(!(await h.port.start(w2.email, w2.person)).ok, "so the person still has no passkey");
  } },
  { name: "fail: without user verification a passkey is neither added nor accepted at sign-in (QA-643)", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    const { options } = await h.port.registerStart(w.owner);
    const r = await h.port.registerFinish(w.owner, a.create(options, { uv: false }));
    expect(!r.ok && r.why === "refused", "no UV at registration refused", r);
    const w2 = await h.fresh(), b = h.authenticator();
    await added(h, w2, b);
    const s = await h.port.start(w2.email, w2.person);
    if (!s.ok) throw new Error("setup: start refused");
    const f = await h.port.finish(s, b.get(s.options, { uv: false }));
    expect(!f.ok && f.why === "refused", "no UV at sign-in refused", f);
  } },
  { name: "fail: a tampered signature, a passkey the person never added and a second use of one challenge are refused", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    await added(h, w, a);
    const s1 = await h.port.start(w.email, w.person);
    if (!s1.ok) throw new Error("setup: start refused");
    expect(!(await h.port.finish(s1, a.get(s1.options, { tamper: true }))).ok, "tampered refused");
    const s2 = await h.port.start(w.email, w.person);
    if (!s2.ok) throw new Error("setup: start refused");
    const stranger = h.authenticator(), other = await h.fresh();
    await added(h, other, stranger);
    expect(!(await h.port.finish(s2, stranger.get(s2.options))).ok, "someone else's passkey refused");
    const s3 = await h.port.start(w.email, w.person);
    if (!s3.ok) throw new Error("setup: start refused");
    const good = a.get(s3.options);
    expect((await h.port.finish(s3, good)).ok, "the right one signs in");
    expect(!(await h.port.finish(s3, a.get(s3.options))).ok, "the same challenge a second time refused");
  } },
  { name: "fail: an assertion with no user present, or whose sign count did not move forward (a cloned key), is refused", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    await added(h, w, a);
    const s1 = await h.port.start(w.email, w.person);
    if (!s1.ok) throw new Error("setup: start refused");
    expect(!(await h.port.finish(s1, a.get(s1.options, { up: false }))).ok, "no user present refused");
    const s2 = await h.port.start(w.email, w.person);
    if (!s2.ok) throw new Error("setup: start refused");
    expect((await h.port.finish(s2, a.get(s2.options))).ok, "setup: a sign-in moves the count on");
    const s3 = await h.port.start(w.email, w.person);
    if (!s3.ok) throw new Error("setup: start refused");
    expect(!(await h.port.finish(s3, a.get(s3.options, { sameCount: true }))).ok, "the same sign count again refused");
  } },
  { name: "pass (part 4): the person's passkeys list with an id and when each was added; a removed one no longer lists or signs in", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator(), b = h.authenticator(), t0 = Date.now();
    expect((await h.port.list(w.owner)).length === 0, "none before");
    const ida = await added(h, w, a), idb = await added(h, w, b);
    const l = await h.port.list(w.owner);
    expect(l.length === 2 && [ida, idb].every((id) => l.some((k) => k.id === id)) && l.every((k) => typeof k.id === "string" && k.id.length >= 16 && (k.name === null || typeof k.name === "string") && k.addedAt >= t0 - 2000 && k.addedAt <= Date.now() + 2000), "two listed", l);
    const r = await h.port.remove(w.owner, l[0].id);
    expect(r.ok, "removed", r);
    const l2 = await h.port.list(w.owner);
    expect(l2.length === 1 && l2[0].id === l[1].id, "one left", l2);
    const gone = l[0].id === ida ? a : b, kept = gone === a ? b : a;
    expect(!(await signsIn(h, w, gone)), "the removed passkey no longer signs in");
    expect(await signsIn(h, w, kept), "the other one still does");
  } },
  { name: "fail (part 4): removing an unknown id or another person's passkey is not-found and changes nothing", async run() {
    const h = make(), w = await h.fresh(), other = await h.fresh(), a = h.authenticator(), o = h.authenticator();
    await added(h, w, a); await added(h, other, o);
    const theirs = (await h.port.list(other.owner))[0].id;
    const r1 = await h.port.remove(w.owner, theirs), r2 = await h.port.remove(w.owner, "bm90LWEtcGFzc2tleS1pZC0wMDAw");
    expect(!r1.ok && r1.why === "not-found" && !r2.ok && r2.why === "not-found", "not-found", [r1, r2]);
    expect((await h.port.list(other.owner)).length === 1 && (await h.port.list(w.owner)).length === 1, "nothing changed");
    expect(await signsIn(h, other, o), "theirs still signs them in");
  } },
  { name: "pass and fail (part 4, BR-4): passkey MFA on lets a passkey sign in; off, the same passkey does not", async run() {
    const h = make(), w = await h.fresh(), a = h.authenticator();
    await added(h, w, a);
    expect(h.mfaOn(w), "on after mfa(true)");
    expect(await signsIn(h, w, a), "signs in while on");
    await h.port.mfa(w.owner, false);
    expect(!h.mfaOn(w), "off after mfa(false)");
    expect(!(await signsIn(h, w, a)), "does not sign in while off");
    await h.port.mfa(w.owner, false);   // idempotent
    await h.port.mfa(w.owner, true);
    expect(h.mfaOn(w) && (await signsIn(h, w, a)), "on again: signs in");
  } },
  { name: "fail: start refuses an unknown email and a person with no passkey; registerFinish with no open registration is not added", async run() {
    const h = make(), w = await h.fresh();
    expect(!(await h.port.start(w.email, w.person)).ok, "no passkey yet");
    expect(!(await h.port.start("nobody@example.test", null)).ok, "unknown email");
    const w2 = await h.fresh(), a = h.authenticator(), { options } = await h.port.registerStart(w.owner);
    const r = await h.port.registerFinish(w2.owner, a.create({ ...options }));
    expect(!r.ok, "a registration answered for someone who never started one is not added", r);
  } },
]);
