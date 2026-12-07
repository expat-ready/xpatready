// PF-4bp part 2 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md r2.1 §5 question 2, P-934 and Lead 39's answer
// on #5293): the local stand-in's own WebAuthn check, over node:crypto only (no new package, STANDARDS §1). It is never
// used on Cognito, which checks passkeys itself; it lets the stand-in refuse what Cognito refuses, so the Done-when tests
// (a passkey from another relying party refused) mean something on a lane. Written from the W3C's Web Authentication
// Level 3 (https://www.w3.org/TR/webauthn-3/) §7.1 "Registering a New Credential" and §7.2 "Verifying an Authentication
// Assertion", §6.1 "Authenticator Data" (rpIdHash 32 bytes, flags UP 0x01, UV 0x04, AT 0x40, ED 0x80, signCount 4 bytes
// big-endian, then aaguid 16, credentialIdLength 2, credentialId, the COSE public key), §5.8.1 client data (type,
// challenge, origin, crossOrigin), RFC 8949 (CBOR) and RFC 9053 / IANA COSE (kty 2 EC2 with crv 1 P-256, alg -7 ES256;
// kty 3 RSA, alg -257 RS256). The spec pages are not reachable from a cloud lane: written from those section numbers and
// checked only against this row's own software authenticator (tests/fixtures/pf4bp-passkey), never a browser's; the
// browser test of the page's PR (virtual authenticator) is the first check against a real client.
// What it checks: attestation "none" only (the options ask for none); the client data's type, challenge (constant time) and
// exact origin, never cross-origin; rpIdHash = SHA-256 of our relying party id (another site's passkey is refused); user
// present and user verified (a passkey counts as both steps only with verification, QA-643); the credential id in the
// authenticator data is the one named; ES256 or RS256 only; the signature over authenticatorData || SHA-256(clientDataJSON);
// a sign count that moves forward unless both are 0 (a cloned key); the user handle, when given, is the person's.
// Every refusal is a WebAuthnRefused with a short reason for the audit line (never key material, never the email).
import { checkPrimeSync, createHash, createPublicKey, timingSafeEqual, verify, type KeyObject } from "node:crypto";

export class WebAuthnRefused extends Error { constructor(readonly why: string) { super(why); this.name = "WebAuthnRefused"; } }
const no = (why: string): never => { throw new WebAuthnRefused(why); };

// ------------------------------------------------------------------ CBOR, the subset WebAuthn uses (RFC 8949)
const MAX_DEPTH = 6;
/** One CBOR item at `at`: unsigned and negative integers (up to 32 bits), byte and text strings, arrays, maps (as Map),
 *  false, true and null. Anything else (floats, tags, indefinite lengths, 64-bit lengths) is refused. */
export function cborItem(b: Buffer, at: number, depth = 0): [unknown, number] {
  if (depth > MAX_DEPTH) no("cbor too deep");
  if (at >= b.length) no("cbor cut short");
  const ib = b[at], major = ib >> 5, info = ib & 31;
  let p = at + 1, n: number;
  const need = (k: number) => { if (p + k > b.length) no("cbor cut short"); };
  if (info < 24) n = info;
  else if (info === 24) { need(1); n = b[p]; p += 1; }
  else if (info === 25) { need(2); n = b.readUInt16BE(p); p += 2; }
  else if (info === 26) { need(4); n = b.readUInt32BE(p); p += 4; }
  else return no("cbor length not supported");
  switch (major) {
    case 0: return [n, p];
    case 1: return [-1 - n, p];
    case 2: need(n); return [b.subarray(p, p + n), p + n];
    case 3: need(n); return [b.subarray(p, p + n).toString("utf8"), p + n];
    case 4: { const out: unknown[] = []; for (let i = 0; i < n; i++) { const [v, q] = cborItem(b, p, depth + 1); out.push(v); p = q; } return [out, p]; }
    case 5: { const out = new Map<unknown, unknown>(); for (let i = 0; i < n; i++) { const [k, q] = cborItem(b, p, depth + 1); const [v, r] = cborItem(b, q, depth + 1); if (out.has(k)) no("cbor key twice"); out.set(k, v); p = r; } return [out, p]; }
    case 7: return info === 20 ? [false, p] : info === 21 ? [true, p] : info === 22 ? [null, p] : no("cbor simple value not supported");
    default: return no("cbor type not supported");
  }
}
export function cborDecode(b: Buffer): unknown { const [v, end] = cborItem(b, 0); if (end !== b.length) no("cbor trailing bytes"); return v; }

// ------------------------------------------------------------------ the shapes
const B64URL = /^[A-Za-z0-9_-]*$/;
/** A base64url field of the credential JSON (W3C RegistrationResponseJSON / AuthenticationResponseJSON), at most `max` bytes. */
function bytes(v: unknown, what: string, max: number): Buffer {
  if (typeof v !== "string" || !B64URL.test(v) || v.length > Math.ceil((max * 4) / 3)) no(`${what} not base64url`);
  return Buffer.from(v as string, "base64url");
}
const obj = (v: unknown, what: string) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : no(`${what} not an object`));

export type PublicKey = { key: KeyObject; alg: -7 | -257 };
/** What the relying party expects of this ceremony. `challenge` is base64url, as the options carried it. */
export type Expected = { rpId: string; origin: string; challenge: string };
export type Registered = PublicKey & { id: string; signCount: number };
export type Stored = PublicKey & { id: string; signCount: number; userHandle: string };

const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest();
const sameBytes = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

function clientData(raw: Buffer, type: "webauthn.create" | "webauthn.get", e: Expected) {
  let c: Record<string, unknown>;
  try { c = obj(JSON.parse(raw.toString("utf8")), "client data"); } catch (x) { if (x instanceof WebAuthnRefused) throw x; return no("client data not JSON"); }
  if (c.type !== type) no("client data type");
  if (typeof c.challenge !== "string" || !sameBytes(Buffer.from(c.challenge), Buffer.from(e.challenge))) no("challenge not ours");
  if (c.origin !== e.origin) no("origin not ours");
  if (c.crossOrigin === true) no("cross-origin");
}

type AuthData = { rpIdHash: Buffer; up: boolean; uv: boolean; signCount: number; credentialId?: Buffer; cose?: unknown };
export function parseAuthData(b: Buffer, attested: boolean): AuthData {
  if (b.length < 37) no("authenticator data cut short");
  const flags = b[32], out: AuthData = { rpIdHash: b.subarray(0, 32), up: !!(flags & 0x01), uv: !!(flags & 0x04), signCount: b.readUInt32BE(33) };
  if (!attested) { if (b.length !== 37 && !(flags & 0x80)) no("authenticator data trailing bytes"); return out; }
  if (!(flags & 0x40) || b.length < 55) no("no attested credential");
  const len = b.readUInt16BE(53);
  if (len < 16 || len > 1023 || 55 + len > b.length) no("credential id length");
  out.credentialId = b.subarray(55, 55 + len);
  const [cose, end] = cborItem(b, 55 + len);
  if (end !== b.length && !(flags & 0x80)) no("authenticator data trailing bytes");
  out.cose = cose;
  return out;
}

const asKey = (jwk: Record<string, string>): KeyObject => { try { return createPublicKey({ key: jwk, format: "jwk" }); } catch { return no("public key invalid"); } };

/** A COSE_Key (RFC 9052 §7) as a node KeyObject: EC2 P-256 with ES256, or RSA with RS256 (2048 bits or more). */
export function coseKey(cose: unknown): PublicKey {
  if (!(cose instanceof Map)) return no("public key not a COSE map");
  const kty = cose.get(1), alg = cose.get(3);
  const b = (k: number, n?: number) => { const v = cose.get(k); if (!Buffer.isBuffer(v) || (n !== undefined && v.length !== n)) no("public key field"); return (v as Buffer).toString("base64url"); };
  if (kty === 2 && alg === -7) {
    if (cose.get(-1) !== 1) no("curve not P-256");
    // break m1: a point off the curve makes node throw; that is a refused key, never a 500
    return { alg: -7, key: asKey({ kty: "EC", crv: "P-256", x: b(-2, 32), y: b(-3, 32) }) };
  }
  if (kty === 3 && alg === -257) {
    // break m2: the exponent is 65537 (01 00 01), as every authenticator makes it; e = 1 or 3 is refused
    const e = cose.get(-2);
    if (!Buffer.isBuffer(e) || !e.equals(Buffer.from([1, 0, 1]))) no("RSA exponent not 65537");
    // re-check m2: the modulus is 2048 to 4096 bits, odd and not prime (a prime n gives away d = e⁻¹ mod n−1, so anyone
    // could sign without the device). The size cap also bounds the work a key can cost us.
    const nb = cose.get(-1);
    if (!Buffer.isBuffer(nb) || nb.length === 0 || nb[0] === 0) no("public key field");
    const bits = (nb as Buffer).length * 8 - Math.clz32((nb as Buffer)[0]) + 24;
    if (bits < 2048) no("RSA key under 2048 bits");
    if (bits > 4096) no("RSA key over 4096 bits");
    if (!((nb as Buffer)[(nb as Buffer).length - 1] & 1) || checkPrimeSync(nb as Buffer)) no("RSA modulus not a product of primes");
    return { alg: -257, key: asKey({ kty: "RSA", n: b(-1), e: b(-2) }) };
  }
  return no("key type or algorithm not supported (ES256 or RS256 only)");
}

function credentialOf(credential: unknown) {
  const c = obj(credential, "credential"), r = obj(c.response, "credential response");
  if (c.type !== "public-key") no("credential type");
  if (typeof c.id !== "string" || c.id !== c.rawId) no("credential id and rawId differ");
  const id = bytes(c.id, "credential id", 1023);
  if (id.length < 16) no("credential id length");
  return { c, r, id };
}

/** §7.1: a new passkey, checked as the options asked (attestation none, user verification required). */
export function verifyRegistration(credential: unknown, e: Expected): Registered {
  const { r, id } = credentialOf(credential);
  clientData(bytes(r.clientDataJSON, "client data", 4096), "webauthn.create", e);
  const att = cborDecode(bytes(r.attestationObject, "attestation object", 16384));
  if (!(att instanceof Map)) return no("attestation object not a map");
  if (att.get("fmt") !== "none") no("attestation not none");
  const stmt = att.get("attStmt");
  if (!(stmt instanceof Map) || stmt.size !== 0) no("attestation statement not empty");
  const raw = att.get("authData");
  if (!Buffer.isBuffer(raw)) return no("no authenticator data");
  const a = parseAuthData(raw, true);
  if (!sameBytes(a.rpIdHash, sha256(e.rpId))) no("relying party not ours");
  if (!a.up) no("user not present");
  if (!a.uv) no("user not verified");
  if (!sameBytes(a.credentialId!, id)) no("credential id not the one named");
  return { id: id.toString("base64url"), signCount: a.signCount, ...coseKey(a.cose) };
}

/** §7.2: a sign-in with a stored passkey. Answers the new sign count, which the caller keeps. */
export function verifyAssertion(credential: unknown, e: Expected, stored: Stored): { signCount: number } {
  const { r, id } = credentialOf(credential);
  if (id.toString("base64url") !== stored.id) no("credential not this person's");
  const cd = bytes(r.clientDataJSON, "client data", 4096), raw = bytes(r.authenticatorData, "authenticator data", 4096), sig = bytes(r.signature, "signature", 1024);
  clientData(cd, "webauthn.get", e);
  const a = parseAuthData(raw, false);
  if (!sameBytes(a.rpIdHash, sha256(e.rpId))) no("relying party not ours");
  if (!a.up) no("user not present");
  if (!a.uv) no("user not verified");
  if (r.userHandle !== undefined && r.userHandle !== null && r.userHandle !== stored.userHandle) no("user handle not this person's");
  const signed = Buffer.concat([raw, sha256(cd)]);
  let good: boolean;
  try { good = verify("sha256", signed, stored.key, sig); } catch { good = false; }
  if (!good) no("signature");
  if ((a.signCount !== 0 || stored.signCount !== 0) && a.signCount <= stored.signCount) no("sign count did not move forward");
  return { signCount: a.signCount };
}
