// qa after-merge #6470 (PL-8 part 1, public /status) and #6423 (R1.21 SA4-TAXNUM), 11 Dec: probes beyond the merged checks.
//   p1 /api/health/status: signed out 200 with only asOf, maintenance and five parts; Cache-Control no-store; other verbs
//      404; a query string changes nothing; 40 reads at once all 200 with the same asOf (the 30 s shared reading);
//   p2 /status page answers 200 (the web shell) signed out;
//   p3 tax numbers: Arabic-Indic digits, a non-breaking space inside, 41 characters, an emoji: each 422 on its field,
//      nothing stored;
//   p4 an Ontario firm that also sends a QST number: what is stored (recorded, not asserted as wrong);
//   p5 the address moves from Ontario to Quebec after the GST/HST number is saved: the read says not recorded and Quebec.
// US$0, no Stripe call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_tax 4472 start PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6470_6423_after_merge.ts 4472 xr_studio_qa_tax
import "reflect-metadata";
import { client, recorder } from "../runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4472), DB = process.argv[3] ?? "xr_studio_qa_tax", BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)); // Flaky-reason: not a retry: sign-up refuses a form sent under 3 s, and the mail is polled
const run = Date.now().toString(36);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any; headers: Headers }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b, headers: r.headers };
};

// p1, p2: the public status read
const s = await j("GET", "/api/health/status");
const keys = s.body && typeof s.body === "object" ? Object.keys(s.body).sort().join(",") : "";
ok("p1 signed out: 200, only asOf/maintenance/parts, five parts, no-store", s.status === 200 && keys === "asOf,maintenance,parts" && s.body.parts?.length === 5 && /no-store/.test(s.headers.get("cache-control") ?? ""), { status: s.status, keys, cc: s.headers.get("cache-control") });
const verbs = await Promise.all(["POST", "PUT", "PATCH", "DELETE"].map((m) => j(m, "/api/health/status", {})));
ok("p1 fail: POST, PUT, PATCH, DELETE are 404", verbs.every((v) => v.status === 404), verbs.map((v) => v.status));
const q = await j("GET", "/api/health/status?firm=sample&debug=1");
ok("p1 a query string changes nothing (same keys, five parts)", q.status === 200 && Object.keys(q.body).sort().join(",") === keys && q.body.parts.length === 5);
const many = await Promise.all(Array.from({ length: 40 }, () => j("GET", "/api/health/status")));
ok("p1 40 reads at once: all 200, one shared reading (one asOf)", many.every((m) => m.status === 200) && new Set(many.map((m) => m.body.asOf)).size === 1, { statuses: [...new Set(many.map((m) => m.status))], asOfs: new Set(many.map((m) => m.body.asOf)).size });
const page = await fetch(`${BASE}/status`);
ok("p2 /status answers 200 signed out", page.status === 200, page.status);

// p3-p5: tax numbers
async function firm(tag: string) {
  const email = `owner.qa6423.${tag}.${run}@example.com`;
  const pub = await j("GET", "/api/public/plans"); await wait(3300);
  await j("POST", "/api/public/signup", { email, password: "Correct-horse-9!", firmName: `Sample QA Tax ${tag} ${run}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
  let mail: { subject: string; body: string } | undefined;
  for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await j("GET", `/api/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your Expat Ready verification code"); }
  const m = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
  const made = m ? await j("POST", "/api/public/signup/verify", { token: m[1], code: m[2] }) : { status: 0, body: {} as { firmKey?: string } };
  if (!made.body.firmKey) throw new Error(`STOP  no firm from sign-up (${tag})`);
  const ses = await j("POST", "/api/platform/session/local", { firmKey: made.body.firmKey, email, secondStep: true });
  const token = ses.body?.token as string;
  const pending = await j("GET", "/api/platform/me/terms", undefined, token);
  const ids = (pending.body?.pending ?? []).map((t: { id: string }) => t.id);
  if (ids.length) await j("POST", "/api/platform/me/terms/accept", { versionIds: ids }, token);
  return { id: sql(`select id from platform_firm where key = '${made.body.firmKey}'`), token };
}
type F = Awaited<ReturnType<typeof firm>>;
const version = async (f: F) => (await j("GET", "/api/platform/billing", undefined, f.token)).body?.taxNumbers?.version ?? null;
const put = async (f: F, body: Record<string, unknown>) => j("PUT", "/api/platform/billing/tax-numbers", { ...body, version: await version(f) }, f.token);
const stored = (f: F) => sql(`select coalesce((select coalesce(gst_hst_number,'-') || '|' || coalesce(qst_number,'-') || '|' || not_registered::text from platform_firm_tax where firm_id = '${f.id}'), 'none')`);
const address = (f: F, p: string, city: string, pc: string) => j("PUT", "/api/platform/billing/address", { street_number: "100", street_name: "Main Street", city, province_state: p, postal_code: pc }, f.token);

const on = await firm("on");
await address(on, "ON", "Toronto", "M5V 2T6");
const odd: [string, string][] = [["Arabic-Indic digits", "١٢٣٤٥٦٧٨٩ RT ٠٠٠١"], ["a non-breaking space inside the number", "123\u00a0456789 RT 0001"], ["41 characters", "123456789 RT 0001".padEnd(41, " x")], ["an emoji", "123456789 RT 0001 🙂"]];
for (const [what, v] of odd) {
  const r = await put(on, { notRegistered: false, gstHstNumber: v });
  ok(`p3 fail: ${what} is 422 naming gstHstNumber, nothing stored`, r.status === 422 && !!r.body?.fields?.gstHstNumber && stored(on) === "none", { status: r.status, fields: r.body?.fields });
}
const onQst = await put(on, { notRegistered: false, gstHstNumber: "123456789 RT 0001", qstNumber: "1234567890 TQ 0001" });
console.log(`INFO  p4 an Ontario firm sending a QST number: ${onQst.status}, stored ${stored(on)}`);
ok("p4 an Ontario firm with a GST/HST number saves (200)", onQst.status === 200, onQst.status);
await put(on, { notRegistered: false, gstHstNumber: "123456789 RT 0001" });
await address(on, "QC", "Montreal", "H3A 3G4");
const after = await j("GET", "/api/platform/billing", undefined, on.token);
ok("p5 address moved to Quebec after the number was saved: the read says Quebec, not recorded (the QST number is now asked)", after.body?.taxNumbers?.quebec === true && after.body?.taxNumbers?.recorded === false, after.body?.taxNumbers);

process.exit(summary() ? 1 : 0);
