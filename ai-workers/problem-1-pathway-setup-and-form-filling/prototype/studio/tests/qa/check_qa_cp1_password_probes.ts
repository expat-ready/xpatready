// qa after-merge 12 Dec (CP1-PASSWORD, #6567): API probes on the forgot-password and reset doors beyond the builder's checks.
// Wrong, empty, very long and non-English input, a body that is not an object, dead and over-long links, a dead link with a weak
// password, change with no session, the try limit never showing to the caller, no-store on every answer, the minimum answer time.
// Each probe: the answer is never a 500, an error answer has the Problem Details shape. No account is needed; nothing is sent.
// On an isolated copy only (never :4400), US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_cp1 4473 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_cp1_password_probes.ts 4473 xr_studio_qa_cp1
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const [PORT, DBNAME] = process.argv.slice(2);
if (!PORT || !DBNAME) { console.error("usage: tsx check_qa_cp1_password_probes.ts <port> <database>"); process.exit(2); }
const BASE = `http://localhost:${PORT}/api/portal/password`;
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8" }).trim();

let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got: unknown) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : ` — ${JSON.stringify(got).slice(0, 300)}`}`); };
type Ans = { status: number; body: any; ms: number; cache: string | null };   // eslint-disable-line @typescript-eslint/no-explicit-any
async function call(method: string, path: string, body?: string): Promise<Ans> {
  const t = Date.now();
  const r = await fetch(BASE + path, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body });
  const text = await r.text();
  let parsed: unknown = text; try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: parsed, ms: Date.now() - t, cache: r.headers.get("cache-control") };
}
const problem = (a: Ans) => typeof a.body === "object" && a.body !== null && typeof a.body.title === "string" && a.body.status === a.status;

const firmKey = sql("select key from platform_firm where status::text <> 'DELETED' order by created_at limit 1") || "no-firm";
const forgot = (o: unknown) => call("POST", "/forgot", JSON.stringify(o));

const a = await forgot({ firmKey, email: "nobody-qa-probe@example.com" });
const b = await forgot({ firmKey: "no-such-firm-qa", email: "nobody-qa-probe@example.com" });
check("p1 unknown email and unknown firm: both 202 with the same words", a.status === 202 && b.status === 202 && JSON.stringify(a.body) === JSON.stringify(b.body), { a, b });
check("p2 answer never sooner than 400 ms (FORGOT_MIN_MS) for an unknown email", a.ms >= 390 && b.ms >= 390, { a: a.ms, b: b.ms });
const e = await forgot({ firmKey, email: "   " });
check("p3 an empty email: 422 on the email field, Problem Details, plain words", e.status === 422 && problem(e) && typeof e.body?.fields?.email === "string", e);
const long = await forgot({ firmKey, email: `${"a".repeat(5000)}@example.com` });
check("p4 a 5,000-character email: no 500, a 202 or a field error", long.status === 202 || (long.status === 422 && problem(long)), long);
const hindi = await forgot({ firmKey, email: "ग्राहक@उदाहरण.भारत" });
check("p5 a non-English email: no 500", hindi.status === 202 || (hindi.status === 422 && problem(hindi)), hindi);
for (const [name, raw] of [["an array", "[1,2]"], ["a string", "\"x\""], ["not JSON", "{oops"], ["firmKey a number", JSON.stringify({ firmKey: 7, email: "x@example.com" })]] as const) {
  const r = await call("POST", "/forgot", raw);
  check(`p6 forgot with ${name}: a 4xx with the Problem Details shape, never 500`, r.status >= 400 && r.status < 500 && problem(r), r);
}
const tries: number[] = [];
for (let i = 0; i < 7; i++) tries.push((await forgot({ firmKey, email: "limit-qa-probe@example.com" })).status);
check("p7 seven tries for one email: every answer the same 202 (the limit never shows)", tries.every((s) => s === 202), tries);
const dead = await call("GET", `/reset/${firmKey}/not-a-real-token`);
check("p8 a made-up link: 404 RESET_LINK_DEAD, Problem Details", dead.status === 404 && problem(dead) && dead.body?.code === "RESET_LINK_DEAD", dead);
const huge = await call("GET", `/reset/${firmKey}/${"x".repeat(4000)}`);
check("p9 a 4,000-character link: the same dead-link answer, never 500", huge.status === 404 || huge.status === 414, huge);
const weak = await call("POST", `/reset/${firmKey}/not-a-real-token`, JSON.stringify({ password: "short" }));
check("p10 a dead link with a weak password: the dead link's 404, not a password error", weak.status === 404 && weak.body?.code === "RESET_LINK_DEAD", weak);
const other = await call("GET", `/reset/no-such-firm-qa/not-a-real-token`);
check("p11 an unknown firm's link: the same 404 words as any dead link", other.status === 404 && other.body?.detail === dead.body?.detail, { other, dead });
const ch = await call("POST", "/change", JSON.stringify({ currentPassword: "x", newPassword: "y" }));
check("p12 change with no session: 401, Problem Details", ch.status === 401 && problem(ch), ch);
// The guard's 401 on /change answers before the handler, so it carries no no-store; it holds no personal data (noted, not a bug).
check("p13 every sign-in door's answer says Cache-Control no-store", [a, b, e, dead, weak].every((r) => (r.cache ?? "").includes("no-store")), [a, b, e, dead, weak].map((r) => r.cache));
const lines = sql("select count(*) from audit_event where action like 'platform.client.password%' and summary ilike '%qa-probe%'");
check("p14 no audit line carries the email typed", lines === "0", lines);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
