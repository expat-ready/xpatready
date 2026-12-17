// R15-C4 (R1.5 clause 4, QA-1090; Lead 4 on #6509, 12 Dec: "The staging walk will deactivate a second staff member,
// expect 401 at the next request, then reactivate them"): a removed or deactivated member is signed out of every device
// at the next request, walked over HTTP against a running app. Two people of one firm:
//   * the manager (staging: the smoke staff user, xr/staging/SMOKE_STAFF_TOTP's own fields; it needs agent/staff:manage);
//   * the leaver (staging: the secret's "leaver" object, a Case officer of the same firm, made by
//     .github/workflows/staging-wall-user.yml with kind "people": the Film 1 Case officer the founder's hand walk made; never the smoke user, never an Owner).
// The steps, each a PASS line (the walk job's log; tests/qa/check_qa1090_staging_deactivation.sh reads them):
//   1. both sign in (staging: our own doors, password then an authenticator code; a local copy: the stand-in);
//      the leaver's token reads GET /api/platform/me (200) and their case list GET /api/runtime/cases (200), and one case
//      when the list shows one;
//   2. the manager deactivates the leaver (POST /api/platform/staff/<id>/deactivate with a reason: 200);
//   3. at the next request the leaver's kept token answers 401 on GET /api/platform/me, and their case reads with it are
//      refused (401 or 403), for the deactivation (STAFF_NOT_ACTIVE on me; never SIGNED_IN_ELSEWHERE). One person holds
//      one session at a time (a newer sign-in ends the older one, identity service.ts), so the kept token is the leaver's
//      only live session: the clause's "every device" rests on that rule (break M6), not on a second device tried here;
//   4. the manager reactivates them (200; a lost manager session is signed in once more and tried again); the kept token
//      stays refused (401 SESSION_REVOKED), and a fresh sign-in reads me again (200),
//      so the next run starts the same way; then the leaver signs out. A finally reactivates them if a step stopped
//      between 2 and 4.
// A step after the deactivation that does not hold is a FAIL and the run exits 1 (the clause itself). A missing leaver, a
// refused sign-in or a refused deactivation (the manager lacks agent/staff:manage) is a WARN (report only, exit 0), as the
// browser walk's first runs: nothing was proven, the lines say why.
// Inputs. Staging: the URL as the one argument and the secret's JSON on stdin (never a command line, never a file).
// A local copy: `--local` after the URL; the Sample seed's manager (the representative, Owner) and leaver (user-o, Case
// officer) of sample-firm through POST /api/platform/session/local (start the copy with PLATFORM_IDENTITY=local).
// The fail check: R15C4_CONTROL=skip-deactivate (local only) skips step 2's POST, so step 3 must FAIL and exit 1.
// Nothing printed holds an email, a password, a key, a code or a token. US$0, never calls a model.
// A local copy (the regression suite; a bare port means http://localhost:<port>):
//   zsh studio/tools/isolated.sh rt_r15c4 4813 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_r15c4_deactivation_walk.ts 4813 --local
//   (the fail check: R15C4_CONTROL=skip-deactivate before tsx, on the same copy: exit 1)
// Staging (staging-walk.yml):
//   aws secretsmanager get-secret-value --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text \
//     | tsx studio/tests/check_r15c4_deactivation_walk.ts https://staging.lab.expatready.com
import { createHmac } from "node:crypto";

const args = process.argv.slice(2), local = args.includes("--local"), rest = args.filter((a) => a !== "--local");
if (rest.length !== 1) { console.error("usage: check_r15c4_deactivation_walk.ts <url | port> [--local]   (staging: the secret's JSON on stdin)"); process.exit(2); }
const base = new URL(/^\d{2,5}$/.test(rest[0]) ? `http://localhost:${rest[0]}` : rest[0]);
const loopback = ["localhost", "127.0.0.1"].includes(base.hostname);
if (local && !loopback) { console.error("check_r15c4_deactivation_walk: --local is for a copy on this machine only"); process.exit(2); }
if (!local && base.protocol !== "https:" && !loopback) { console.error("check_r15c4_deactivation_walk: the URL must be HTTPS"); process.exit(2); }
const CONTROL = process.env.R15C4_CONTROL ?? "";
if (CONTROL && (CONTROL !== "skip-deactivate" || !local)) { console.error("check_r15c4_deactivation_walk: R15C4_CONTROL=skip-deactivate is the local fail check only"); process.exit(2); }
const BASE = base.origin;
if (!local && process.env.SMOKE_INSECURE === "1") { console.log("SKIP  walk: deactivated: staging has a self-signed certificate (STAGING_SELF_SIGNED=1); this walk reads it only over a trusted certificate"); process.exit(0); }
/** Every sign-in starts within this time from the start: the deploy's smoke test signs in as the manager too (the
 *  staging-walk workflow walks only while no deploy run is open; check_r15_staging_walk.ts's header). */
const BUDGET_MS = 240_000, STARTED = Date.now();
const inBudget = () => Date.now() - STARTED < BUDGET_MS;

let warns = 0, fails = 0, passes = 0;
const pass = (w: string) => { passes++; console.log(`PASS  walk: deactivated: ${w}`); };
const warn = (w: string) => { warns++; console.log(`WARN  walk: deactivated: ${w} (report only, R15-C4: nothing proven)`); };
const fail = (w: string) => { fails++; console.log(`FAIL  walk: deactivated: ${w}`); };
class Stop extends Error {}

// ------------------------------------------------------------------ who
type Person = { email: string; password?: string; key?: Buffer; lastStep: number };
function unbase32(s: string): Buffer | null {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); } }
  return out.length ? Buffer.from(out) : null;
}
const personOf = (o: unknown): Person | null => {
  const x = (o ?? {}) as { email?: unknown; password?: unknown; totpKey?: unknown };
  const key = typeof x.totpKey === "string" ? unbase32(x.totpKey) : null;
  return typeof x.email === "string" && x.email && typeof x.password === "string" && x.password && key && key.length <= 64
    ? { email: x.email, password: x.password, key, lastStep: Math.floor(Date.now() / 30_000) } : null;   // a code of this step may be used already
};
let manager: Person, leaver: Person;
if (local) {
  manager = { email: "representative@sample-firm.example.com", lastStep: 0 };
  leaver = { email: "user-o@sample-firm.example.com", lastStep: 0 };
} else {
  const raw = await new Promise<string>((resolve) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); });
  const secret = ((): Record<string, unknown> | null => { try { return JSON.parse(raw); } catch { return null; } })();
  const m = personOf(secret), l = personOf(secret?.leaver);
  if (!m) { warn("the secret on stdin is not a JSON object with the text fields email, password and a base32 totpKey"); process.exit(0); }
  if (!l) { warn('the secret holds no "leaver" {email, password, totpKey} yet: the founder's hand walk stages the Film 1 Case officer and staging-wall-user (kind "people") puts it there (R15-C4, P-1051)'); process.exit(0); }
  if (l.email.toLowerCase() === m.email.toLowerCase()) { warn("the secret's leaver is the smoke user itself: refused, the smoke user is never deactivated"); process.exit(0); }
  manager = m; leaver = l;
}

// ------------------------------------------------------------------ HTTP
type Answer = { status: number; code: string; body: Record<string, unknown> };
async function call(method: string, path: string, o: { bearer?: string; staffSession?: string; body?: unknown } = {}): Promise<Answer> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (o.body !== undefined) headers["content-type"] = "application/json";
  if (o.bearer) headers.authorization = `Bearer ${o.bearer}`;
  if (o.staffSession) headers["x-staff-session"] = o.staffSession;
  const r = await fetch(`${BASE}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body), signal: AbortSignal.timeout(30_000) });
  const body: Record<string, unknown> = await r.json().then((b) => (b && typeof b === "object" ? b as Record<string, unknown> : {}), () => ({}));
  return { status: r.status, code: typeof body.code === "string" ? body.code.replace(/[^A-Z_]/g, "").slice(0, 40) : "", body };
}
const said = (a: Answer) => `${a.status}${a.code ? ` ${a.code}` : ""}`;
function totp(key: Buffer, step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** A code of a 30-second step later than any this walk (or the run before it) used for that person (Cognito takes a code once). */
async function freshCode(p: Person) {
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if (step > p.lastStep && now % 30 < 25) { p.lastStep = step; return totp(p.key!, step); }
    await new Promise((r) => setTimeout(r, Math.max(200, ((step + 1) * 30 - now) * 1000 + 300)));
  }
}
/** A token for the person (staging: password, then a code; local: the stand-in), or null with the refusal. */
async function signIn(p: Person, who: string): Promise<{ token: string } | { refused: string }> {
  if (local) {
    const a = await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", email: p.email, secondStep: true } });
    return a.status === 200 && typeof a.body.token === "string" ? { token: a.body.token } : { refused: `the stand-in sign-in answered ${said(a)} for the ${who} (start the copy with PLATFORM_IDENTITY=local)` };
  }
  if (!inBudget()) return { refused: `past the walk's ${BUDGET_MS / 1000}-second budget, so the ${who} was not signed in (a deploy's smoke test could be signing in)` };
  const d1 = await call("POST", "/api/platform/session/sign-in", { body: { email: p.email, password: p.password } });
  const attempt = typeof d1.body.attempt === "string" ? d1.body.attempt : "";
  if (d1.status !== 200 || d1.body.step !== "code" || !attempt) return { refused: `the password door answered ${said(d1)}${d1.body.step && d1.body.step !== "code" ? ` asking for step '${String(d1.body.step).slice(0, 20)}'` : ""} for the ${who}` };
  const d2 = await call("POST", "/api/platform/session/sign-in/code", { body: { attempt, code: await freshCode(p) } });
  return d2.status === 200 && typeof d2.body.token === "string" ? { token: d2.body.token } : { refused: `the code door answered ${said(d2)} for the ${who}` };
}
const refused = (a: Answer) => a.status === 401 || a.status === 403;

// ------------------------------------------------------------------ the walk
let mTok = "", deactivated = false, leaverId = "";
const lTokens: string[] = [];
try {
  const m = await signIn(manager, "manager");
  if ("refused" in m) { warn(`sign-in: ${m.refused}`); throw new Stop(); }
  mTok = m.token;
  const mMe = await call("GET", "/api/platform/me", { bearer: mTok });
  const keys = Array.isArray(mMe.body.keys) ? mMe.body.keys as unknown[] : [];
  if (mMe.status !== 200) { warn(`the manager's GET /api/platform/me answered ${said(mMe)}`); throw new Stop(); }
  if (!keys.includes("agent/staff:manage")) { warn("the manager does not hold agent/staff:manage, so it cannot deactivate anyone: the tech lead decides who manages on this firm"); throw new Stop(); }

  // 1. the leaver signed in (their one live session), the token live
  const l1 = await signIn(leaver, "leaver");
  if ("refused" in l1) { warn(`sign-in: ${l1.refused}`); throw new Stop(); }
  lTokens.push(l1.token);
  const me1 = await call("GET", "/api/platform/me", { bearer: l1.token });
  leaverId = typeof me1.body.staffId === "string" ? me1.body.staffId : "";
  if (me1.status !== 200 || !leaverId) { warn(`the leaver's GET /api/platform/me answered ${said(me1)}`); throw new Stop(); }
  if (me1.body.firmKey !== mMe.body.firmKey) { warn("the leaver is not on the manager's firm, so the manager cannot deactivate them"); throw new Stop(); }
  // break M1: only a Case officer with no other role is the leaver (never an Owner, an Admin or anyone else)
  if (JSON.stringify(me1.body.roles) !== JSON.stringify(["CASE_OFFICER"])) { warn("the leaver is not a Case officer with no other role: refused, this walk deactivates only that member"); throw new Stop(); }
  if (me1.body.staffId === mMe.body.staffId) { warn("the leaver is the manager: refused"); throw new Stop(); }
  const live = await call("GET", "/api/platform/me", { bearer: l1.token });
  if (live.status !== 200) { warn(`before: the leaver's token answered ${said(live)} on GET /api/platform/me, not 200`); throw new Stop(); }
  const list = await call("GET", "/api/runtime/cases", { staffSession: l1.token });
  if (list.status !== 200) { warn(`before: the leaver's case list GET /api/runtime/cases answered ${said(list)}, not 200`); throw new Stop(); }
  const ids = JSON.stringify(list.body).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? [];
  let caseId = "";
  for (const id of ids.slice(0, 5)) { if ((await call("GET", `/api/runtime/cases/${id}`, { staffSession: l1.token })).status === 200) { caseId = id; break; } }
  pass(`before: the leaver's one live session (one person holds one session at a time) reads GET /api/platform/me 200 and their case list 200${caseId ? " and one case read 200" : " (no case of theirs to read; the list is the case read)"}`);

  // 2. the manager deactivates them. Marked before the call: a timeout after the server committed, or an odd answer,
  //    still reaches the finally's reactivation (break M3; a reactivation of someone never deactivated answers 409).
  if (CONTROL === "skip-deactivate") console.log("INFO  walk: deactivated: CONTROL run (R15C4_CONTROL=skip-deactivate): the deactivation is skipped, so the next steps must FAIL");
  else {
    deactivated = true;
    const d = await call("POST", `/api/platform/staff/${leaverId}/deactivate`, { bearer: mTok, body: { reason: "R15-C4 staging walk: a deactivated member is signed out at the next request (reactivated at once)" } });
    if (d.status !== 200 || d.body.status !== "DEACTIVATED") {
      // a definite refusal (a 4xx other than 401: no key, already deactivated by someone else) changed nothing of ours, so
      // the finally undoes nothing (round 2 Nit B); a 401, a 5xx or an odd 200 may have landed, so it is still undone
      if (d.status >= 400 && d.status < 500 && d.status !== 401) deactivated = false;
      warn(`the manager's POST /api/platform/staff/<id>/deactivate answered ${said(d)}, not 200`); throw new Stop();
    }
    pass("the manager deactivated the leaver: POST /api/platform/staff/<id>/deactivate 200, status DEACTIVATED");
  }

  // 3. the next request. Only the deactivation's own refusal counts (review Nit 2, break M5): 401 STAFF_NOT_ACTIVE on
  //    me; a case read refused 401 or 403 with any code but SIGNED_IN_ELSEWHERE (a newer sign-in would end it too).
  const a = await call("GET", "/api/platform/me", { bearer: l1.token });
  if (a.status === 401 && a.code === "STAFF_NOT_ACTIVE") pass("the leaver's kept token answers 401 on GET /api/platform/me at the next request (STAFF_NOT_ACTIVE)");
  else fail(`the leaver's kept token answers ${said(a)} on GET /api/platform/me after the deactivation, not 401 STAFF_NOT_ACTIVE`);
  for (const [path, what] of [["/api/runtime/cases", "case list"], ...(caseId ? [[`/api/runtime/cases/${caseId}`, "case read"]] : [])] as [string, string][]) {
    const c = await call("GET", path, { staffSession: l1.token });
    const shown = path.replace(/[0-9a-f-]{36}/, "<id>");
    if (refused(c) && c.code !== "SIGNED_IN_ELSEWHERE") pass(`the leaver's ${what} (GET ${shown}) with the kept session is refused at the next request: ${said(c)} (401 or 403)`);
    else fail(`the leaver's ${what} (GET ${shown}) with the kept session answers ${said(c)} after the deactivation, not 401 or 403 for the deactivation`);
  }
} catch (e) {
  if (!(e instanceof Stop)) fail(`stopped: ${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)}`);
} finally {
  // 4. reactivated (also when a step stopped after the deactivation call), the kept token still refused, a fresh sign-in
  //    reads me. A manager session lost meanwhile is signed in once more and the reactivation tried again (review Nit 3).
  if (deactivated) {
    try {
      const reactivate = () => call("POST", `/api/platform/staff/${leaverId}/reactivate`, { bearer: mTok, body: { reason: "R15-C4 staging walk: reactivated after the check" } });
      let r = await reactivate();
      if (r.status === 401) {
        const m2 = await signIn(manager, "manager");
        if ("token" in m2) { mTok = m2.token; r = await reactivate(); }
      }
      const reactivated = r.status === 200 && r.body.status === "ACTIVE";
      if (reactivated) pass("reactivated: POST /api/platform/staff/<id>/reactivate 200, status ACTIVE");
      else if (r.status === 409 && r.code === "NOT_DEACTIVATED") warn("reactivate: the leaver was not deactivated (the deactivation did not land); nothing to undo");
      else fail(`reactivate answered ${said(r)}: the leaver stays deactivated (reactivate them in Team; until then the next run warns at their sign-in)`);
      if (reactivated) {
        const kept = await call("GET", "/api/platform/me", { bearer: lTokens[0] });
        if (kept.status === 401 && kept.code === "SESSION_REVOKED") pass("after reactivation the kept token still answers 401 (SESSION_REVOKED: the deactivation ended that session for good)");
        else fail(`after reactivation the kept token answers ${said(kept)}, not 401 SESSION_REVOKED: a reactivation brought an ended session back`);
        await new Promise((res) => setTimeout(res, 2_200));   // a sign-in in the same second as the revocation is refused (service.ts)
        const again = await signIn(leaver, "leaver");
        if ("refused" in again) warn(`after reactivation: ${again.refused}`);
        else {
          lTokens.push(again.token);
          const me = await call("GET", "/api/platform/me", { bearer: again.token });
          if (me.status === 200) pass("after reactivation a fresh sign-in reads GET /api/platform/me 200 (the next run starts the same way)");
          else fail(`after reactivation a fresh sign-in's GET /api/platform/me answered ${said(me)}`);
          if (!local) await call("POST", "/api/platform/session/sign-out", { bearer: again.token }).catch(() => undefined);
        }
      }
    } catch (e) { fail(`reactivation stopped: ${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)}`); }
  }
  // staging: the manager's session ends here, as the browser walk's does (inside the budget only)
  if (!local && mTok && inBudget()) await call("POST", "/api/platform/session/sign-out", { bearer: mTok }).catch(() => undefined);
}
console.log(`R15-C4 deactivation walk against ${BASE}${CONTROL ? " (CONTROL: deactivation skipped)" : ""}: ${passes} PASS, ${fails} FAIL, ${warns} WARN`);
process.exit(fails ? 1 : 0);
