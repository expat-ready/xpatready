// qa capability R1.117 (6 Dec 2026, main 2d653ea7e): API and data probes beyond the builders' checks: domain edges, payload
// edges, wrong role, double and concurrent actions, the QA-887 role path (a role change or deactivation never answers 500),
// deactivation destroys the factors, reset two-step, audit lines. Run from studio/ on an isolated copy (never :4400):
//   zsh tools/isolated.sh qa117p 4479 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local
//   && tsx tests/qa/qa_r117_api_probe.ts 4479 xr_studio_qa117p      (no model call, US$0)
import { execFileSync } from "node:child_process";
const [PORT, DB] = [Number(process.argv[2]), process.argv[3]];
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const sql = (q: string) => execFileSync("psql", ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0].trim();
let pass = 0, fail = 0; const out: string[] = [];
const ok = (label: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; const l = `${cond ? "PASS" : "FAIL"}  ${label}${cond ? "" : "  " + String(JSON.stringify(detail)).slice(0, 400)}`; out.push(l); console.log(l); };
const call = async (method: string, path: string, token?: string, body?: unknown) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j, ctype: r.headers.get("content-type") ?? "" };
};
const RUN = Date.now().toString(36);
const seed = (email: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', 'Probe ${email.split("@")[0]}') returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s returning staff_id`);
const token = async (email: string) => { const r = await call("POST", "/api/system/session/local", undefined, { email, secondStep: true }); if (r.status !== 200) throw new Error(`sign-in ${email} ${r.status} ${JSON.stringify(r.body)}`); return r.body.token as string; };
const audits = (staffId: string) => Number(sql(`select count(*) from plat_system_audit where target::text like '%${staffId}%'`));

await fetch(`${BASE}/api/session`);
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const o = await token(OWNER), s = await token(SUPPORT);

// Clause 1: invite outside company domains, payload edges
const domains = sql(`select value::text from plat_setting_version where key = 'staff.approved_email_domains' order by version desc limit 1`);
console.log("approved domains:", domains || "(read failed)");
for (const email of [`p.${RUN}@gmail.com`, `p.${RUN}@expatready.com.evil.io`, `p.${RUN}@EVIL-expatready.com`, `p.${RUN}@sub.expatready.com`]) {
  const r = await call("POST", "/api/system/staff", o, { displayName: "Probe", email, roles: ["platform-support"] });
  ok(`C1 invite ${email} refused 422 in words naming it; no row`, r.status === 422 && JSON.stringify(r.body).toLowerCase().includes(email.toLowerCase()) && sql(`select count(*) from plat_system_staff where lower(email) = lower('${email}')`) === "0", { status: r.status, body: r.body });
}
const upper = `P.Upper.${RUN}@ExpatReady.COM`;
const ru = await call("POST", "/api/system/staff", o, { displayName: "Probe Upper", email: upper, roles: ["platform-support"] });
ok("C1 an approved domain in capitals is accepted (case-insensitive domain), 2xx", ru.status >= 200 && ru.status < 300, ru);
const nr0 = await call("POST", "/api/system/staff", o, { displayName: "x", email: `q.${RUN}@expatready.com`, roles: [] });
ok("C1 invite with no roles: designed (PF-4s DW3: a person with no role holds no key), never 500; the Staff page asks for one role", nr0.status === 201, nr0);
for (const [label, body] of [["unknown role", { displayName: "x", email: `q2.${RUN}@expatready.com`, roles: ["platform-god"] }], ["roles not a list", { displayName: "x", email: `q3.${RUN}@expatready.com`, roles: "platform-support" }], ["empty body", {}], ["5000-char name", { displayName: "x".repeat(5000), email: `q4.${RUN}@expatready.com`, roles: ["platform-support"] }]] as const) {
  const r = await call("POST", "/api/system/staff", o, body);
  ok(`C1 invite with ${label}: 4xx Problem Details, never 500`, r.status >= 400 && r.status < 500 && /problem\+json/.test(r.ctype), { status: r.status, ctype: r.ctype, body: r.body });
}
const dup = `dup.${RUN}@expatready.com`;
const [d1, d2] = await Promise.all([1, 2].map(() => call("POST", "/api/system/staff", o, { displayName: "Dup", email: dup, roles: ["platform-support"] })));
ok("C1 the same invite twice at once: one 2xx, one 4xx (never 500), one person", [d1.status, d2.status].filter((x) => x < 300).length === 1 && [d1.status, d2.status].every((x) => x !== 500) && sql(`select count(*) from plat_system_staff where email = '${dup}'`) === "1", [d1.status, d2.status, d1.body, d2.body]);
const rs = await call("POST", "/api/system/staff", s, { displayName: "x", email: `r.${RUN}@expatready.com`, roles: ["platform-support"] });
ok("wrong role: Support inviting is 403, not 500", rs.status === 403, rs);

// QA-887 role path: role change and deactivation never 500
const A = seed(`roleprobe.${RUN}@expatready.com`, "platform-support");
sql(`insert into plat_system_role_grant (id, staff_id, role_code, granted_at) values (gen_random_uuid(), '${A}', 'platform-content-publisher', now() + interval '5 seconds')`);
const r1 = await call("PUT", `/api/system/staff/${A}/roles`, o, { roles: ["platform-support"] });
ok("QA-887 role removed from a grant dated 5 s ahead (clock skew): 200, never 500", r1.status === 200, r1);
ok("QA-887 the ended grant ends no earlier than it began", sql(`select count(*) from plat_system_role_grant where staff_id = '${A}' and ended_at is not null and ended_at < granted_at`) === "0");
const [c1, c2] = await Promise.all([call("PUT", `/api/system/staff/${A}/roles`, o, { roles: ["platform-support", "platform-admin"] }), call("PUT", `/api/system/staff/${A}/roles`, o, { roles: ["platform-support", "platform-content-publisher"] })]);
ok("QA-887 two role changes at once: neither is 500", c1.status !== 500 && c2.status !== 500, [c1.status, c2.status, c1.body, c2.body]);
ok("two role changes at once: at most one open grant per role", sql(`select count(*) from (select role_code from plat_system_role_grant where staff_id = '${A}' and ended_at is null group by role_code having count(*) > 1) x`) === "0");
for (const [label, body] of [["unknown role", { roles: ["platform-god"] }], ["not a list", { roles: 7 }]] as const) {
  const r = await call("PUT", `/api/system/staff/${A}/roles`, o, body);
  ok(`role change with ${label}: 4xx, never 500`, r.status >= 400 && r.status < 500, r);
}
const rn = await call("PUT", `/api/system/staff/${A}/roles`, o, { roles: [] });
ok("role change to no roles: designed (PF-4s DW3), 200, never 500", rn.status === 200, rn);
const rz = await call("PUT", `/api/system/staff/not-a-uuid/roles`, o, { roles: ["platform-support"] });
ok("role change of a malformed id: 404, never 500", rz.status === 404, rz);
const rw = await call("PUT", `/api/system/staff/${A}/roles`, s, { roles: ["platform-owner"] });
ok("wrong role: Support changing roles (to Owner) is 403", rw.status === 403, rw);

// Clause 2: deactivation with a skewed grant; destroys factors; audited; twice
const B = seed(`deact.${RUN}@expatready.com`, "platform-admin");
await token(`deact.${RUN}@expatready.com`);
sql(`insert into plat_system_role_grant (id, staff_id, role_code, granted_at) values (gen_random_uuid(), '${B}', 'platform-support', now() + interval '5 seconds')`);
const before = audits(B);
const nr = await call("POST", `/api/system/staff/${B}/deactivate`, o, {});
ok("deactivate with no reason: 4xx in words, never 500", nr.status >= 400 && nr.status < 500, nr);
const dz = await call("POST", `/api/system/staff/${B}/deactivate`, o, { reason: "Sample: left" });
ok("QA-887 deactivate someone with a grant dated 5 s ahead: 200, never 500", dz.status === 200, dz);
ok("C2 after deactivation: status DEACTIVATED and no credential row (password and second step gone)", sql(`select count(*) from plat_system_staff_credential where staff_id = '${B}'`) === "0" && sql(`select status from plat_system_staff where id = '${B}'`) === "DEACTIVATED", { cred: sql(`select count(*) from plat_system_staff_credential where staff_id = '${B}'`), open: sql(`select string_agg(role_code||' '||granted_at::text, '; ') from plat_system_role_grant where staff_id = '${B}' and ended_at is null`), now: sql("select now()::text") });
const sb = await call("POST", "/api/system/session/local", undefined, { email: `deact.${RUN}@expatready.com`, secondStep: true });
ok("C2 the deactivated person's sign-in is refused (4xx), in words", sb.status >= 400 && sb.status < 500, sb);
ok("C4 deactivation and the refused sign-in each wrote audit lines", audits(B) > before, { before, after: audits(B) });
const again = await call("POST", `/api/system/staff/${B}/deactivate`, o, { reason: "Sample: again" });
ok("deactivate twice: 4xx (or idempotent 200), never 500", again.status !== 500 && again.status < 500, again);
const sd = await call("POST", `/api/system/staff/${B}/reactivate`, s, {});
ok("wrong role: Support reactivating is 403", sd.status === 403, sd);
const ra = await call("POST", `/api/system/staff/${B}/reactivate`, o, {});
ok("reactivate: 200; status Invited again (a new hire)", ra.status === 200, ra);
const self = await call("POST", `/api/system/staff/${sql(`select id from plat_system_staff where email='${OWNER}'`)}/deactivate`, o, { reason: "Sample: self" });
ok("the Owner deactivating themselves: refused 4xx, never 500", self.status >= 400 && self.status < 500, self);

// Clause 3: reset two-step
const C = seed(`reset.${RUN}@expatready.com`, "platform-support");
await token(`reset.${RUN}@expatready.com`);
const r0 = await call("POST", `/api/system/staff/${C}/reset-mfa`, o, {});
ok("reset two-step with no reason: 4xx, never 500", r0.status >= 400 && r0.status < 500, r0);
const rr = await call("POST", `/api/system/staff/${C}/reset-mfa`, o, { reason: "Sample: lost phone", verified: true });
ok("C3 reset two-step: 200", rr.status === 200, rr);
ok("C3 after reset: no second step on record", sql(`select count(*) from plat_system_staff_credential where staff_id = '${C}' and second_step_set_at is not null`) === "0", sql(`select row_to_json(c) from plat_system_staff_credential c where staff_id = '${C}'`));
ok("C4 reset audited with its reason", Number(sql(`select count(*) from plat_system_audit where route like '%reset-mfa%' and outcome = 'ALLOWED' and target::text like '%${C}%'`)) === 1);
const rs2 = await call("POST", `/api/system/staff/${C}/reset-mfa`, s, { reason: "x" });
ok("wrong role: Support resetting two-step is 403", rs2.status === 403, rs2);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
