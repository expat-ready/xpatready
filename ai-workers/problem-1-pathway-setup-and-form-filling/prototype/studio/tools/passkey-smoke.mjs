#!/usr/bin/env node
// R1.5-PROOF (Lead 98, 12:2x IST; the founder's standing rule: no founder clicks for proofs): the passkey proof, run by an
// agent. deploy-smoke.sh check 9 runs it on staging after check 6. It needs Node and nothing else: no npm install, no
// browser, node:crypto and node:http(s) only, because the deploy runner has Node but not the repo's packages.
// It stands in for the browser and the device (a software authenticator, ES256 on P-256, attestation "none"), as Chrome's
// virtual authenticator does in the page's own tests. Written from the W3C's Web Authentication Level 3 §6.1 (authenticator
// data: rpIdHash, flags UP 0x01, UV 0x04, AT 0x40, sign count, then aaguid, credential id length, id, COSE key), §7.1
// and §7.2 (client data {type, challenge, origin, crossOrigin}; the assertion's signature over authenticatorData ||
// SHA-256(clientDataJSON), DER), §8.7 (None attestation), RFC 8949 (CBOR) and RFC 9053 (COSE EC2, crv 1, alg -7).
// The steps, through our own doors only (api/src/platform/identity/session/passkey-door.ts), as the smoke staff user:
//   a. sign in with the email, the password and an authenticator code (as check 6), so the session is fresh (step-up);
//   b. add a new passkey: POST me/passkeys/start, then POST me/passkeys with the credential (origin = the URL given,
//      rpId = the options' relying party, which must be the URL's host or a parent domain of it);
//   c. sign out;
//   d. sign in with that passkey: POST session/passkey/start {email}, then POST session/passkey, and read Home (GET me) 200;
//   e. remove that passkey (DELETE me/passkeys/:id), so the account ends as it started; also when a step failed, in a
//      finally (with a new password sign-in when no fresh session is left), and it then says so.
// Only the passkey this run added is ever removed (the ids listed before the add are left alone).
// Input: the URL as the one argument; the secret xr/staging/SMOKE_STAFF_TOTP's JSON {email, password, totpKey} on stdin
// (never on a command line). Settings: SMOKE_TOTP_USED_STEP, the 30-second step check 6 used (Cognito takes a code once:
// this waits for a later step). The certificate is always checked: no-domain staging (SMOKE_INSECURE=1, a self-signed
// certificate) has passkeys off and deploy-smoke.sh skips check 9 there before this runs (CodeQL on #6442); here
// SMOKE_INSECURE=1 is refused rather than ignored.
// Output: one line per step, "ok <words>" or "no <words>"; deploy-smoke.sh prints them as PASS and WARN/FAIL. A sign-in right after a sign-out waits
// past the next whole second (the server refuses a session whose whole-second sign-in time is not after the sign-out). Exit 0 when every step is ok, 1 otherwise, 2 for a usage error. Nothing printed holds the email, the
// password, the key, a code, a token, a challenge, a credential id or a private key. US$0, never calls a model.
//   printf '%s' "$secret" | node studio/tools/passkey-smoke.mjs https://staging.lab.expatready.com
// PASSKEY_SMOKE_FAULT (tests only; honoured only for http://127.0.0.1): bad-signature, wrong-origin or no-uv at the
// passkey sign-in, add-no-uv at the add; each must be refused by the door.
import { createHash, createHmac, createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";

const lines = [];
const say = (kind, words) => { lines.push(kind); process.stdout.write(`${kind} ${words}\n`); };
const ok = (w) => say("ok", w), no = (w) => say("no", w);

const arg = process.argv[2];
if (!arg || process.argv.length !== 3) { process.stderr.write("usage: passkey-smoke.mjs <url>   (the secret's JSON on stdin)\n"); process.exit(2); }
let base;
try { base = new URL(arg); } catch { process.stderr.write("passkey-smoke: the URL is not valid\n"); process.exit(2); }
const local = base.protocol === "http:" && base.hostname === "127.0.0.1";
if (base.protocol !== "https:" && !local) { process.stderr.write("passkey-smoke: the URL must be HTTPS\n"); process.exit(2); }
const ORIGIN = base.origin;
const FAULT = local ? (process.env.PASSKEY_SMOKE_FAULT ?? "") : "";
if (process.env.SMOKE_INSECURE === "1") { process.stderr.write("passkey-smoke: SMOKE_INSECURE=1 is not supported (the certificate is always checked)\n"); process.exit(2); }

// ------------------------------------------------------------------ HTTP: JSON in, JSON out, a status always
function call(method, path, { body, token } = {}) {
  return new Promise((resolve) => {
    const data = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const headers = { accept: "application/json", ...(data ? { "content-type": "application/json", "content-length": data.length } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) };
    const lib = base.protocol === "https:" ? https : http;
    const req = lib.request(new URL(path, base), { method, headers, timeout: 20_000 }, (res) => {
      const chunks = []; res.on("data", (c) => chunks.push(c));
      res.on("end", () => { const t = Buffer.concat(chunks).toString("utf8"); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* not JSON */ } resolve({ status: res.statusCode ?? 0, body: j }); });
    });
    req.on("timeout", () => req.destroy(new Error("no answer in 20 seconds")));
    req.on("error", (e) => resolve({ status: 0, body: null, error: String(e.code ?? e.message).slice(0, 80) }));
    if (data) req.write(data);
    req.end();
  });
}
/** A refusal in our own words: the status, and the door's code and detail (never a value we sent). */
const why = (r) => r.status === 0 ? `nothing answered (${r.error})` : `answered ${r.status}${r.body?.code ? ` ${r.body.code}` : ""}${typeof r.body?.detail === "string" ? `: ${r.body.detail.slice(0, 200)}` : ""}`;

// ------------------------------------------------------------------ the authenticator code (RFC 6238 over RFC 4226)
function unbase32(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); } }
  return out.length ? Buffer.from(out) : null;
}
function totp(key, step) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
let lastStep = Number(process.env.SMOKE_TOTP_USED_STEP ?? -1);
if (!Number.isInteger(lastStep)) lastStep = -1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** A 30-second step later than any code already used (check 6's, or this run's own), with at least 3 seconds left. */
async function freshStep() {
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if (step > lastStep && now % 30 < 27) { lastStep = step; return step; }
    await sleep(Math.max(200, ((step + 1) * 30 - now) * 1000 + 300));
  }
}

// ------------------------------------------------------------------ CBOR (RFC 8949), only what the attestation needs
function cbor(v) {
  const head = (major, n) => n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n])
    : n < 65536 ? Buffer.from([(major << 5) | 25, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(5); b[0] = (major << 5) | 26; b.writeUInt32BE(n, 1); return b; })();
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === "string") { const b = Buffer.from(v, "utf8"); return Buffer.concat([head(3, b.length), b]); }
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  throw new Error("cbor: not supported");
}

// ------------------------------------------------------------------ the software authenticator
const sha = (x) => createHash("sha256").update(x).digest();
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
const UP = 0x01, UV = 0x04, AT = 0x40;
const held = { id: randomBytes(32), keys: generateKeyPairSync("ec", { namedCurve: "P-256" }), count: 0, rpId: "", userHandle: undefined };
const credId = held.id.toString("base64url");
/** The relying party may be the URL's host or a parent domain of it (W3C: a registrable suffix), never another site. */
const rpFits = (rpId) => typeof rpId === "string" && rpId.length > 0 && (base.hostname === rpId || base.hostname.endsWith(`.${rpId}`));

function create(options) {
  const rpId = options?.rp?.id ?? base.hostname;
  held.rpId = rpId; held.userHandle = typeof options?.user?.id === "string" ? options.user.id : undefined;
  const jwk = held.keys.publicKey.export({ format: "jwk" });
  const cose = new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, "base64url")], [-3, Buffer.from(jwk.y, "base64url")]]);
  const idLen = Buffer.alloc(2); idLen.writeUInt16BE(held.id.length);
  const flags = UP | (FAULT === "add-no-uv" ? 0 : UV) | AT;
  const authData = Buffer.concat([sha(rpId), Buffer.from([flags]), u32(0), Buffer.alloc(16), idLen, held.id, cbor(cose)]);
  const clientData = Buffer.from(JSON.stringify({ type: "webauthn.create", challenge: options.challenge, origin: ORIGIN, crossOrigin: false }));
  return { id: credId, rawId: credId, type: "public-key", authenticatorAttachment: "platform", clientExtensionResults: {},
    response: { clientDataJSON: clientData.toString("base64url"), attestationObject: cbor(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]])).toString("base64url"),
      transports: ["internal"], publicKeyAlgorithm: -7, publicKey: held.keys.publicKey.export({ format: "der", type: "spki" }).toString("base64url"), authenticatorData: authData.toString("base64url") } };
}
function get(options) {
  held.count++;
  const rpId = typeof options?.rpId === "string" ? options.rpId : held.rpId;
  const authData = Buffer.concat([sha(rpId), Buffer.from([UP | (FAULT === "no-uv" ? 0 : UV)]), u32(held.count)]);
  const origin = FAULT === "wrong-origin" ? "https://another-site.example.com" : ORIGIN;
  const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge: options.challenge, origin, crossOrigin: false }));
  const sig = createSign("SHA256").update(Buffer.concat([authData, sha(clientData)])).sign(held.keys.privateKey);
  if (FAULT === "bad-signature") sig[sig.length - 1] ^= 1;
  return { id: credId, rawId: credId, type: "public-key", authenticatorAttachment: "platform", clientExtensionResults: {},
    response: { clientDataJSON: clientData.toString("base64url"), authenticatorData: authData.toString("base64url"), signature: sig.toString("base64url"), ...(held.userHandle ? { userHandle: held.userHandle } : {}) } };
}

// ------------------------------------------------------------------ the secret
const raw = await new Promise((resolve) => { const c = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); });
let secret;
try { secret = JSON.parse(raw); } catch { secret = null; }
const email = secret?.email, password = secret?.password, key = typeof secret?.totpKey === "string" ? unbase32(secret.totpKey) : null;
if (typeof email !== "string" || typeof password !== "string" || !key || key.length > 64) {
  no("the secret on stdin is not a JSON object with the text fields email, password and a base32 totpKey");
  process.exit(1);
}

/** Password and authenticator code, through check 6's two doors: a fresh session's token, or null (one "no" line said). */
async function passwordSignIn(what) {
  const d1 = await call("POST", "/api/platform/session/sign-in", { body: { email, password } });
  if (d1.status !== 200 || typeof d1.body?.attempt !== "string") { no(`${what}: the password door ${why(d1)}`); return null; }
  if (d1.body.step !== "code") { no(`${what}: the password door asked for step '${String(d1.body.step ?? "none").slice(0, 20)}', not 'code'`); return null; }
  const d2 = await call("POST", "/api/platform/session/sign-in/code", { body: { attempt: d1.body.attempt, code: totp(key, await freshStep()) } });
  if (d2.status !== 200 || typeof d2.body?.token !== "string") { no(`${what}: the authenticator code ${why(d2)}`); return null; }
  return d2.body.token;
}
const listIds = async (token) => { const r = await call("GET", "/api/platform/me/passkeys", { token }); return r.status === 200 && Array.isArray(r.body?.passkeys) ? r.body.passkeys.map((p) => String(p.id)) : null; };
/** Review r1 (Major): a sign-out writes its revocation in milliseconds and Cognito's auth_time is whole seconds, so a
 *  session issued in the same second as a sign-out is refused (identity/service.ts: authTime*1000 <= revokedAt). Every
 *  sign-in after a sign-out waits until past the next whole second, with a margin. */
let signedOutAt = 0;
const signOut = async (token) => { const r = await call("POST", "/api/platform/session/sign-out", { token }); signedOutAt = Date.now(); return r; };
/** The clean-up's last sign-out: a refusal is said (Copilot on #6442), never taken as signed out. */
const endSession = async (token) => { const o = await signOut(token); if (o.status !== 200) no(`clean-up: signing out ${why(o)}, so that session may stay live until it runs out`); };
const pastSignOut = async () => { const t = Math.floor(signedOutAt / 1000) * 1000 + 1000 + 1200 - Date.now(); if (signedOutAt && t > 0) await sleep(t); };
/** This run's passkey in a list: its own credential id, or the one id that was not there before the add. */
const oursIn = (ids) => { if (!ids || !before) return null; const fresh = ids.filter((id) => !before.includes(id)); return ids.includes(credId) ? credId : fresh.length === 1 ? fresh[0] : fresh.length ? undefined : null; };

let password1 = null, passkeyToken = null, before = null, tried = false, ours = null;
try {
  // a. signed in, fresh
  password1 = await passwordSignIn("sign-in");
  if (!password1) throw new Error("stop");
  before = await listIds(password1);
  if (!before) { no("the passkey list (GET /api/platform/me/passkeys) could not be read before the add"); throw new Error("stop"); }
  ok(`signed in with the password and an authenticator code; the account has ${before.length} passkey(s) before this run`);

  // b. add a passkey
  const s = await call("POST", "/api/platform/me/passkeys/start", { body: {}, token: password1 });
  // review r2 R2-1: no-domain staging (passkeys off by design) is skipped before this script runs (deploy-smoke.sh,
  // SMOKE_INSECURE=1); on a stage with a domain a 503 PASSKEYS_NOT_SET_UP means passkeys broke, so it is a refusal below
  if (s.status !== 200 || typeof s.body?.options?.challenge !== "string") { no(`adding: POST /api/platform/me/passkeys/start ${why(s)}`); throw new Error("stop"); }
  if (!rpFits(s.body.options.rp?.id)) { no(`adding: the options name the relying party '${String(s.body.options.rp?.id).slice(0, 80)}', which is not ${base.hostname} or a parent domain of it`); throw new Error("stop"); }
  tried = true;   // review r1 nit 2: from here on the provider may hold a passkey of this run (a timeout, a 5xx after it registered)
  const a = await call("POST", "/api/platform/me/passkeys", { body: { credential: create(s.body.options) }, token: password1 });
  if (a.status !== 201 && a.status !== 200) { no(`adding: POST /api/platform/me/passkeys ${why(a)}`); throw new Error("stop"); }
  const after = await listIds(password1);
  ours = oursIn(after);
  if (!ours) { no(`adding: added (answered ${a.status}), but the list then showed ${after ? after.filter((id) => !before.includes(id)).length : "no readable"} new passkey(s), so this run's own could not be told apart`); throw new Error("stop"); }
  ok(`added a passkey (ES256, attestation none, user verified) for relying party ${s.body.options.rp.id} from origin ${ORIGIN}: POST /api/platform/me/passkeys answered ${a.status}`);

  // c. signed out
  const o = await signOut(password1);
  password1 = null;
  if (o.status !== 200) { no(`signing out after the add: POST /api/platform/session/sign-out ${why(o)}`); throw new Error("stop"); }
  ok("signed out (POST /api/platform/session/sign-out 200)");

  // d. signed in with the passkey, Home read
  await pastSignOut();
  const ps = await call("POST", "/api/platform/session/passkey/start", { body: { email } });
  if (ps.status !== 200 || typeof ps.body?.attempt !== "string" || typeof ps.body?.options?.challenge !== "string") { no(`passkey sign-in: POST /api/platform/session/passkey/start ${why(ps)}`); throw new Error("stop"); }
  const pf = await call("POST", "/api/platform/session/passkey", { body: { attempt: ps.body.attempt, credential: get(ps.body.options) } });
  if (pf.status !== 200 || typeof pf.body?.token !== "string") { no(`passkey sign-in: POST /api/platform/session/passkey ${why(pf)}`); throw new Error("stop"); }
  passkeyToken = pf.body.token;
  const me = await call("GET", "/api/platform/me", { token: passkeyToken });
  if (me.status !== 200) { no(`passkey sign-in: signed in, but GET /api/platform/me ${why(me)}`); throw new Error("stop"); }
  ok("signed in with that passkey through our passkey door (POST /api/platform/session/passkey 200) and GET /api/platform/me answers 200 (Home)");
} catch (e) {
  if (!(e instanceof Error && e.message === "stop")) no(`stopped: ${String(e?.message ?? e).slice(0, 120)}`);
} finally {
  // e. the passkey this run added is removed, whatever happened above (also an add that timed out or failed after the
  //    provider registered it: the list says), with one new password sign-in when no live session is left
  if (tried) {
    let token = passkeyToken ?? password1, again = false;
    const fresh = async () => { if (token) await signOut(token); await pastSignOut(); again = true; token = await passwordSignIn("clean-up sign-in"); return token; };
    let ids = token ? await listIds(token) : null;
    if (!ids) { await fresh(); ids = token ? await listIds(token) : null; }
    if (!token || !ids) no("clean-up: could not sign in and read the list to remove the passkey this run added: it may still be on the smoke staff user (check My account › Profile)");
    else {
      const mine = oursIn(ids) ?? (ids.includes(ours ?? "") ? ours : null);
      if (mine === null) ok(`clean-up: no passkey of this run is on the account (the add did not take): ${ids.length} passkey(s), as it started`);
      else if (mine === undefined) no(`clean-up: the list holds ${ids.filter((id) => !before.includes(id)).length} passkeys not there before this run and none is its own, so nothing was removed: check the smoke staff user's passkeys in My account › Profile`);
      else {
        let d = await call("DELETE", `/api/platform/me/passkeys/${encodeURIComponent(mine)}`, { token });
        if (d.status === 401 && !again && await fresh()) d = await call("DELETE", `/api/platform/me/passkeys/${encodeURIComponent(mine)}`, { token });   // review r1 nit 2: a dead or old session
        const left = token ? await listIds(token) : null;
        const removed = (d.status === 204 || d.status === 200) && !!left && !left.includes(mine) && left.length === before.length;
        if (removed) ok(`removed the passkey this run added (DELETE /api/platform/me/passkeys/:id ${d.status}${again ? ", after a new password sign-in" : ""}): the account has ${left.length} passkey(s), as it started`);
        else no(`clean-up: DELETE /api/platform/me/passkeys/:id ${why(d)}; the list then had ${left ? left.length : "an unreadable number of"} passkey(s), ${before.length} before this run`);
      }
    }
    if (token) await endSession(token);
  } else if (password1) await endSession(password1);
}
process.exit(lines.includes("no") ? 1 : 0);
