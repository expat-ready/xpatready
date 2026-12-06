// PF-4bp part 2: a software passkey authenticator for the port's contract, standing in for the browser and the device
// (the page's PR uses Chrome's virtual authenticator instead). It answers the W3C JSON forms (RegistrationResponseJSON,
// AuthenticationResponseJSON, base64url fields) for the options it is given, with an ES256 key (P-256) made here: client
// data {type, challenge, origin, crossOrigin false}; authenticator data = SHA-256(rp id) | flags (UP 0x01, UV 0x04, AT 0x40
// on registration) | sign count | attested credential (aaguid zero, id, COSE EC2 key); attestation "none" with an empty
// statement; the assertion's signature over authenticatorData || SHA-256(clientDataJSON), DER (W3C WebAuthn L3 §6.1,
// §7.1, §7.2, §8.7 None attestation). Written apart from webauthn.ts (its own CBOR encoder and decoder below), so a
// mistake in one is not repeated in the other. `rpId`/`origin` force another site's passkey; `uv: false` an authenticator
// that did not verify the person; `up: false` one with no user present; `sameCount` repeats the last sign count (a
// cloned key); `tamper` flips one signature byte.
import { createHash, createSign, generateKeyPairSync, randomBytes, type KeyObject } from "node:crypto";

type Json = Record<string, unknown>;

// ---- CBOR (RFC 8949), only what WebAuthn needs: integers, byte and text strings, arrays, maps
export function cbor(v: unknown): Buffer {
  const head = (major: number, n: number) => n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n])
    : n < 65536 ? Buffer.from([(major << 5) | 25, n >> 8, n & 255]) : Buffer.concat([Buffer.from([(major << 5) | 26]), (() => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; })()]);
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === "string") { const b = Buffer.from(v, "utf8"); return Buffer.concat([head(3, b.length), b]); }
  if (Array.isArray(v)) return Buffer.concat([head(4, v.length), ...v.map(cbor)]);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  throw new Error(`cbor: ${typeof v} not supported here`);
}
/** Decodes the same subset (the fake Cognito reads a registration with it). */
export function uncbor(b: Buffer, at = 0): [unknown, number] {
  const ib = b[at], major = ib >> 5, info = ib & 31;
  let p = at + 1, n = info;
  if (info === 24) { n = b[p]; p += 1; } else if (info === 25) { n = b.readUInt16BE(p); p += 2; } else if (info === 26) { n = b.readUInt32BE(p); p += 4; } else if (info > 26) throw new Error("uncbor: length");
  if (major === 0) return [n, p];
  if (major === 1) return [-1 - n, p];
  if (major === 2) return [b.subarray(p, p + n), p + n];
  if (major === 3) return [b.subarray(p, p + n).toString("utf8"), p + n];
  if (major === 4) { const out: unknown[] = []; for (let i = 0; i < n; i++) { const [x, q] = uncbor(b, p); out.push(x); p = q; } return [out, p]; }
  if (major === 5) { const out = new Map<unknown, unknown>(); for (let i = 0; i < n; i++) { const [k, q] = uncbor(b, p); const [x, r] = uncbor(b, q); out.set(k, x); p = r; } return [out, p]; }
  throw new Error("uncbor: type");
}

const sha = (x: Buffer | string) => createHash("sha256").update(x).digest();
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
type Held = { id: Buffer; rpId: string; privateKey: KeyObject; count: number; userHandle: string };

/** `origin`: the page's origin as the browser reports it (e.g. https://app.staging.lab.expatready.com). */
export function softAuthenticator(origin: string) {
  const held: Held[] = [];
  return {
    held,
    create(options: Json, o: { rpId?: string; origin?: string; uv?: boolean } = {}): Json {
      const rpId = o.rpId ?? String((options.rp as Json).id), { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
      const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string }, id = randomBytes(16);
      const cose = new Map<number, unknown>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, "base64url")], [-3, Buffer.from(jwk.y, "base64url")]]);
      const idLen = Buffer.alloc(2); idLen.writeUInt16BE(id.length);
      const authData = Buffer.concat([sha(rpId), Buffer.from([0x01 | (o.uv === false ? 0 : 0x04) | 0x40]), u32(0), Buffer.alloc(16), idLen, id, cbor(cose)]);
      const clientData = Buffer.from(JSON.stringify({ type: "webauthn.create", challenge: options.challenge, origin: o.origin ?? origin, crossOrigin: false }));
      held.push({ id, rpId, privateKey, count: 0, userHandle: String((options.user as Json).id) });
      const b = id.toString("base64url");
      return { id: b, rawId: b, type: "public-key", authenticatorAttachment: "platform", clientExtensionResults: {},
        response: { clientDataJSON: clientData.toString("base64url"), attestationObject: cbor(new Map<string, unknown>([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]])).toString("base64url"), transports: ["internal"] } };
    },
    get(options: Json, o: { rpId?: string; origin?: string; uv?: boolean; up?: boolean; tamper?: boolean; sameCount?: boolean } = {}): Json {
      const allow = (options.allowCredentials as { id: string }[] | undefined)?.map((c) => c.id) ?? [];
      const k = held.find((h) => !allow.length || allow.includes(h.id.toString("base64url"))) ?? held[0];
      if (!k) throw new Error("softAuthenticator: no passkey held");
      if (!o.sameCount) k.count++;
      const rpId = o.rpId ?? String(options.rpId ?? k.rpId);
      const authData = Buffer.concat([sha(rpId), Buffer.from([(o.up === false ? 0 : 0x01) | (o.uv === false ? 0 : 0x04)]), u32(k.count)]);
      const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: options.challenge, origin: o.origin ?? origin, crossOrigin: false }));
      const sig = createSign("SHA256").update(Buffer.concat([authData, sha(clientData)])).sign(k.privateKey);
      if (o.tamper) sig[sig.length - 1] ^= 1;
      const b = k.id.toString("base64url");
      return { id: b, rawId: b, type: "public-key", authenticatorAttachment: "platform", clientExtensionResults: {},
        response: { clientDataJSON: clientData.toString("base64url"), authenticatorData: authData.toString("base64url"), signature: sig.toString("base64url"), userHandle: k.userHandle } };
    },
  };
}
