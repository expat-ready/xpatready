// QA-882, QA-883, QA-884 (R1.10, PF-28: one 422 names every field, in plain words; a bad path key is not found before a
// field error), the faults walk j_10 W2/W3 found (#5339). Each fault a fail line (fails on main fb0f945a2 and 4021e1d,
// passes with the fix) and a control line (a good call still reaches the service, so the fix took nothing away).
//   QA-882 (a) POST /api/system/switches/:key: the reason guard reads the body schema, so a missing reason never hides a field.
//   QA-882 (b) PUT  /api/system/platform-settings/:key: `value` is checked with the other fields, not after them.
//   QA-882 (c) POST /api/system/maintenance: a message's length is checked whether or not `on` is true.
//   QA-883 (a) maintenance `estimatedEnd`, (b) tasks/bulk `action` (and the rest named with it), (c) reports/export `metric`: plain words.
//   QA-884     PUT/POST /api/system/templates/:key/{draft,publish,rollback}: an unknown key is 404 before the body.
// Run from prototype/: zsh studio/tools/isolated.sh qa882 4482 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local
//   PLATFORM_SYSTEM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa882_884_fields.ts 4482 xr_studio_qa882
//   (never :4400). Scratch rows: one Sample operator holding every system role, as j_10 makes.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { recorder, type Res } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4482), DB = process.argv[3] ?? "xr_studio_qa882";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const { ok, summary } = recorder();
const call = async (method: string, path: string, token: string | undefined, body?: unknown): Promise<Res> => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
// As j_10 judges a field error: 422, the field named, its words plain (no code, no zod words, no pattern in <>).
const wordsOf = (a: Res, k: string) => String((a.body?.fields as Record<string, unknown> | undefined)?.[k] ?? "");
const plain = (w: string) => /^[^{}<>]{3,200}$/.test(w) && !/zod|invalid_type|undefined|\[object/i.test(w) && !/Expected |Invalid option|Invalid input|Invalid discriminator|received /.test(w);
const names = (a: Res, k: string) => a.status === 422 && Object.hasOwn((a.body?.fields as object) ?? {}, k) && plain(wordsOf(a, k));
const brief = (a: Res) => ({ status: a.status, code: a.body?.code, fields: a.body?.fields });
const LONG = "a".repeat(20_001), KEY600 = "a".repeat(600);

const run = randomUUID().slice(0, 8), email = `qa882.operator.${run}@expatready.example`;
const opId = sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', 'Sample Operator QA882') returning id) select id from s`);
sql(`insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), '${opId}', code from plat_system_role`);
const op = async () => (await call("POST", "/system/session/local", undefined, { email, secondStep: true })).body?.token as string | undefined;
const firm = (await call("POST", "/platform/session/local", undefined, { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string | undefined;
const t0 = await op();
if (!t0 || !firm) { console.error("STOP a sign-in was refused (start the copy with PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local)"); process.exit(2); }

// ---------------------------------------------------------------------------------------------------------- QA-882 (a)
const sw = "/system/switches/platform.data-erasure";
const swU = await call("POST", sw, await op(), { pf28Unknown: "x" });
ok("QA-882 (a) fail: switch, an unknown field with no reason: one 422 names both the unknown field and the reason", swU.status === 422 && Object.hasOwn(swU.body?.fields ?? {}, "pf28Unknown") && names(swU, "reason"), brief(swU));
const swL = await call("POST", sw, await op(), { on: LONG });
ok("QA-882 (a) fail: switch, a 20,001-character `on` with no reason: `on` is named", names(swL, "on"), brief(swL));
const swOk = await call("POST", sw, await op(), { on: true, reason: "QA-882 control" });
ok("QA-882 (a) control: a good body with a reason reaches the service (the switch is on already: 409 SAME_STATE)", swOk.status === 409 && swOk.body?.code === "SAME_STATE", brief(swOk));

// ---------------------------------------------------------------------------------------------------------- QA-882 (b)
const st = "/system/platform-settings/staff.auto_logout";
const stO = await call("PUT", st, await op(), { value: { pf28: 1 } });
ok("QA-882 (b) fail: setting, a wrong `value` with no expectedVersion: the value's fields are named with expectedVersion", stO.status === 422 && Object.keys(stO.body?.fields ?? {}).some((k) => k.startsWith("value")) && Object.hasOwn(stO.body?.fields ?? {}, "expectedVersion"), brief(stO));
const stN = await call("PUT", st, await op(), { value: 12345 });
ok("QA-882 (b) fail: setting, `value` of the wrong type alone: `value` is named in plain words", names(stN, "value"), brief(stN));
const stOk = await call("PUT", st, await op(), { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED" }, expectedVersion: 999_999, reason: "QA-882 control" });
ok("QA-882 (b) control: a good value with an old version reaches the version check (409 STALE_VERSION)", stOk.status === 409 && stOk.body?.code === "STALE_VERSION", brief(stOk));

// ------------------------------------------------------------------------------------------------ QA-882 (c), QA-883 (a)
const mt = "/system/maintenance";
const mtL = await call("POST", mt, await op(), { messageEn: LONG });
ok("QA-882 (c) fail: maintenance, a 20,001-character English message alone: messageEn is named", names(mtL, "messageEn"), brief(mtL));
const mtE = await call("POST", mt, await op(), { estimatedEnd: 12345 });
ok("QA-883 (a) fail: maintenance, estimatedEnd of the wrong type: named in plain words, not \"Invalid input\"", names(mtE, "estimatedEnd"), brief(mtE));
const mtOk = await call("POST", mt, await op(), { on: true, reason: "QA-882 control" });
ok("QA-882 (c) control: turning on with no messages still names both messages", names(mtOk, "messageEn") && names(mtOk, "messageFr"), brief(mtOk));

// ------------------------------------------------------------------------------------------------ QA-883 (b), (c)
const bk = "/platform/tasks/bulk";
const bkE = await call("POST", bk, firm, {});
ok("QA-883 (b) fail: tasks bulk, {}: `action` in plain words (not \"Invalid discriminator value\")", names(bkE, "action"), brief(bkE));
const bkI = await call("POST", bk, firm, { ids: { pf28: 1 } });
ok("QA-883 (b) fail: tasks bulk, a wrong `ids` with no action: `ids` is named, not only `action`", names(bkI, "ids"), brief(bkI));
const bkB = await call("POST", bk, firm, { action: "bogus" });
ok("QA-883 (b) fail: tasks bulk, a wrong action alone: `action` and `ids` (every action needs it) in one 422", names(bkB, "action") && names(bkB, "ids"), brief(bkB));
const bkP = await call("POST", bk, firm, { action: "reprioritise", ids: ["x"] });
ok("QA-883 (b) fail (review r1 I1): reprioritise with a bad id and no priority: the id and `priority` in one 422", names(bkP, "ids.0") && names(bkP, "priority"), brief(bkP));
const bkOk = await call("POST", bk, firm, { action: "complete", ids: [randomUUID()] });
ok("QA-883 (b) control: a good body reaches the tasks (an unknown task: 404)", bkOk.status === 404, brief(bkOk));
const ex = await call("POST", "/platform/reports/export", firm, { metric: "not a metric" });
ok("QA-883 (c) fail: reports export, a malformed metric: `metric` in plain words (not the key's pattern)", names(ex, "metric"), brief(ex));

// ---------------------------------------------------------------------------------------------------------- QA-884
// A catalogue entry of this run (a fresh copy's catalogue is empty), made through the console's own door.
const real = `qa882.sample-${run}`;
const made = await call("POST", "/system/templates", await op(), { key: real, name: "QA-884 Sample entry", kind: "LIBRARY", owningModule: "qa", recipient: "Client A", priority: "GOOD", release: "R1", channels: ["EMAIL"], defaultPurpose: "SERVICE", fields: {} });
ok("QA-884 setup: a Sample catalogue entry is made", made.status === 201 || made.status === 200, brief(made));
for (const [m, tail] of [["PUT", "draft"], ["POST", "publish"], ["POST", "rollback"]] as const) {
  const long = await call(m, `/system/templates/${KEY600}/${tail}`, await op(), {});
  const unknown = await call(m, `/system/templates/no.such.template-${run}/${tail}`, await op(), {});
  ok(`QA-884 fail: ${m} templates/:key/${tail}, a 600-character key and an unknown key with {}: the one 404, before the body`, long.status === 404 && unknown.status === 404, { long: brief(long), unknown: brief(unknown) });
}
const draftOk = await call("PUT", `/system/templates/${real}/draft`, await op(), {});
ok("QA-884 control: a catalogue key with {} still reads the body (422 naming channel)", draftOk.status === 422 && Object.hasOwn(draftOk.body?.fields ?? {}, "channel"), { key: real, ...brief(draftOk) });

process.exit(summary() ? 1 : 0);
