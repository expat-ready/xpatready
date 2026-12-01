// qa after-merge (lane B, 1 Dec): PF-22a part 2 (#3860) through the FULL app, as a person's client would call it.
// check_pf22a_custom_fields.ts builds a test module from the feature's own classes; this one proves the routes are wired
// into the real server (features.ts) and probes the qa cases: wrong role, non-English and very long labels, a double
// click (two identical adds at once), a stale save, a firm wall, and Problem Details in plain words. API only (the
// screens are PF-22a parts 4-5). US$0, live AI off. Usage (an isolated copy, never :4400):
//   zsh studio/tools/isolated.sh qa_pf22a 4471 start PLATFORM_IDENTITY=local && (cd studio && DATABASE_URL=postgresql://xr_studio@127.0.0.1:54329/xr_studio_qa_pf22a tsx api/src/front-office/firm-seed.ts) && tsx studio/tests/qa/check_qa_pf22a_full_app.ts 4471 xr_studio_qa_pf22a
// (firm-seed.ts: a fresh copy's two Sample firms have no FO-1a sales setup, so adding a lead answers 500 until it runs.)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const PORT = Number(process.argv[2] ?? 4471), DB = process.argv[3] ?? "xr_studio_qa_pf22a", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-X", "-q", "-Atc", q], { encoding: "utf8" }).trim();
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, detail?: unknown) => {
  if (cond) { pass++; console.log(`ok   ${label}`); } else { fail++; console.log(`FAIL ${label}${detail === undefined ? "" : `\n     ${JSON.stringify(detail).slice(0, 400)}`}`); }
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a probe reads loose JSON answers
type Res = { status: number; body: any; type: string };
const call = async (method: string, path: string, token: string, body?: unknown, headers: Record<string, string> = {}): Promise<Res> => {
  const r = await fetch(`${BASE}/api/platform/custom-fields${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
  const text = await r.text(); let b: any = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b, type: r.headers.get("content-type") ?? "" };
};
const signIn = async (firmKey: string, actorId: string) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) })).json() as { token?: string }).token ?? "";
/** j_10's plain-words test. */
const plain = (w: unknown) => typeof w === "string" && /^[^{}<>]{3,300}$/.test(w) && !/zod|invalid_type|undefined|\[object|Expected |Invalid option|Invalid input|received |Too big|Too small/i.test(w);

const RUN = randomUUID().slice(0, 4);
const owner = await signIn("sample-firm", "user-R"), officer = await signIn("sample-firm", "user-O");
const otherFirm = sql(`select key from platform_firm where key <> 'sample-firm' order by key limit 1`);
const ownerB = await signIn(otherFirm, sql(`select s.actor_id from platform_staff s join platform_role_grant g on g.staff_id = s.id join platform_firm f on f.id = s.firm_id where f.key = '${otherFirm}' and g.role = 'OWNER' and s.actor_id is not null limit 1`));
ok("C1.0 setup: Owner (user-R), Case Officer (user-O) and another firm's Owner sign in on the local stand-in", !!owner && !!officer && !!ownerB);
if (!owner || !officer) process.exit(1);

// Wired into the full server
const list = await call("GET", "?kind=fo_prospect", officer);
ok("PF-22a full app: GET /api/platform/custom-fields?kind=fo_prospect answers 200 with a list for any staff member", list.status === 200 && Array.isArray(list.body?.fields) && list.body?.limit === 50, list);
const noAuth = await fetch(`${BASE}/api/platform/custom-fields?kind=fo_prospect`);
ok("PF-22a full app: no sign-in → 401", noAuth.status === 401, noAuth.status);

// Wrong role
const byOfficer = await call("POST", "", officer, { kind: "fo_prospect", label: "Budget qa", type: "NUMBER" });
ok("PF-22a full app: a Case Officer cannot add a field (403), nothing made", byOfficer.status === 403 && sql(`select count(*) from plat_custom_field where label = 'Budget qa'`) === "0", byOfficer);

// Non-English label
const hindi = await call("POST", "", owner, { kind: "fo_prospect", label: `रेफ़रल 推荐人 ${RUN}`, type: "TEXT" });
ok("PF-22a full app: a Hindi + Chinese label is kept exactly as typed and gets a usable key", hindi.status === 201 && hindi.body.label === `रेफ़रल 推荐人 ${RUN}` && typeof hindi.body.key === "string" && hindi.body.key.length > 0, hindi);
const hindi2 = await call("POST", "", owner, { kind: "fo_prospect", label: `रेफ़रल 推荐 二 ${RUN}`, type: "TEXT" });
ok("PF-22a full app: a second label with the same non-Latin base gets a different key (no clash)", hindi2.status === 201 && hindi2.body.key !== hindi.body.key, { a: hindi.body?.key, b: hindi2.body });

// Very long and empty label
const long = await call("POST", "", owner, { kind: "fo_prospect", label: "L".repeat(5000), type: "TEXT" });
ok("PF-22a full app: a 5,000-character label → 422 at label in plain words (not 500)", long.status === 422 && plain(long.body?.fields?.label), long);
const empty = await call("POST", "", owner, { kind: "fo_prospect", label: "   ", type: "TEXT" });
ok("PF-22a full app: a blank label → 422 at label in plain words", empty.status === 422 && plain(empty.body?.fields?.label), empty);
const badType = await call("POST", "", owner, { kind: "fo_prospect", label: "Odd", type: "COLOUR" });
ok("PF-22a full app: an unknown type → 422 at type in plain words", badType.status === 422 && plain(badType.body?.fields?.type), badType);
ok("PF-22a full app: errors are Problem Details (application/problem+json)", /problem\+json/.test(long.type) && /problem\+json/.test(byOfficer.type), { long: long.type, officer: byOfficer.type });

// Double click: two identical adds at once
const label = `Source ${randomUUID().slice(0, 6)}`;
const [d1, d2] = await Promise.all([1, 2].map(() => call("POST", "", owner, { kind: "fo_prospect", label, type: "TEXT" })));
ok("PF-22a full app: a double click (two identical adds at once) makes one field; the other is refused, not 500",
  [d1.status, d2.status].sort().join() === "201,422" && sql(`select count(*) from plat_custom_field where label = '${label}'`) === "1", { d1: [d1.status, d1.body], d2: [d2.status, d2.body] });

// Values on a real record, a stale save, the firm wall
const fo = async (path: string, body: unknown) => { const r = await fetch(`${BASE}/api/front-office${path}`, { method: "POST", headers: { authorization: `Bearer ${owner}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) as { id?: string } | null }; };
const lead = await fo("/leads", { requestId: randomUUID(), givenNames: "Ana", familyName: "Sample", email: `ana.${randomUUID().slice(0, 6)}@example.com`, source: "Phone call" });
const engaged = lead.body?.id ? await fo(`/leads/${lead.body.id}/engage`, {}) : lead;
const prospect = engaged.body?.id ?? "";
const num = await call("POST", "", owner, { kind: "fo_prospect", label: `Budget ${randomUUID().slice(0, 4)}`, type: "NUMBER" });
ok("PF-22a full app: setup: a NUMBER field and a prospect (lead added and engaged through the front office) exist", num.status === 201 && !!prospect, { num: num.status, lead, engaged });
if (prospect && num.status === 201) {
  const read = await call("GET", `/values/fo_prospect/${prospect}`, owner);
  ok("PF-22a full app: the Owner reads the prospect's values (200, with a version)", read.status === 200 && read.body?.version !== undefined, read);
  const v = read.body?.version;
  const save = await call("PUT", `/values/fo_prospect/${prospect}`, owner, { version: v, values: { [num.body.key]: 12345.678901234567 } });
  const back = await call("GET", `/values/fo_prospect/${prospect}`, owner);
  ok("PF-22a full app: a save is kept exactly as sent and audited once (the value never in the audit summary)", save.status === 200 && JSON.stringify(back.body).includes("12345.678901234567") && sql(`select count(*) from audit_event where entity_key = 'fo_prospect:${prospect}' and action = 'custom_field.values_set' and summary not like '%12345%'`) === "1", { save, back: back.body });
  const stale = await call("PUT", `/values/fo_prospect/${prospect}`, owner, { version: v, values: { [num.body.key]: 1 } });
  ok("PF-22a full app: a save on the version read before → 409 with the current one, plain words", stale.status === 409 && stale.body?.current !== undefined && plain(stale.body?.detail ?? stale.body?.title), stale);
  const word = await call("PUT", `/values/fo_prospect/${prospect}`, owner, { version: back.body?.version, values: { [num.body.key]: "twelve" } });
  ok("PF-22a full app: a word in a NUMBER field → 422 naming the field in plain words", word.status === 422 && Object.values(word.body?.fields ?? {}).some(plain), word);
  const wall = await call("GET", `/values/fo_prospect/${prospect}`, ownerB);
  const wallPut = await call("PUT", `/values/fo_prospect/${prospect}`, ownerB, { version: back.body?.version, values: { [num.body.key]: 2 } });
  ok("PF-22a full app: another firm's Owner gets 404 on this firm's prospect (read and save)", wall.status === 404 && wallPut.status === 404, { wall: wall.status, wallPut: wallPut.status });
  const defs = await call("GET", "?kind=fo_prospect", ownerB);
  ok("PF-22a full app: another firm's Owner sees none of this firm's fields", defs.status === 200 && !JSON.stringify(defs.body).includes(num.body.id), defs.status);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
