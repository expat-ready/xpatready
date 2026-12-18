// SE-2 (A629; design/sample-estate-2026-12.md §2a, §4 SE-2): the Sample firm's front office and accounts person — one Sample
// staff member (`user-F`) with exactly ADMIN and BILLING_FINANCE, seeded like the other staff from samples/firms.json (duties
// `front_office` → ADMIN, `billing` → BILLING_FINANCE, api/src/platform/seed-sample-firms.ts rolesOf), and one simulated
// person on the Mac persona switch (api/src/core.ts RUNTIME_ACTORS). Each Done when line with a pass and a fail:
//   S1 seed: on a scratch database migrated with every migration the seed adds the person once with exactly ADMIN and
//      BILLING_FINANCE, no licence; a second run adds nothing; with the person removed, a run adds only them again;
//   S2 seats: `sample-firm` uses 4 of its 5 seats by the app's own count (entitlements/limits.ts seatsUsed, seatLimitOf);
//   S3 unchanged: the Owner (user-R) and the Case Officer (user-O) keep their roles, and a case opened with no officer
//      named still gets user-O (engine/runtime/team.ts openingTeam over the firm the platform keeps, api/src/firms.ts);
//   S4 `me` (on an isolated copy, local sign-in): the front-office (prospect, booking) and billing (invoice, payment) keys,
//      no case-manager (sign-off) key and no Owner-only key;
//   S5 role walls: as the simulated person the case door answers 403 (a case officer is let past it); signed in, the
//      billing pages' reads answer 200 and an Owner-only read 403 (the Owner: 200).
// Mutation: map `billing` to OWNER in rolesOf → S1's "exactly" line and S4/S5's "no Owner key" lines fail.
// Sample people only; no browser, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_se2 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_se2_front_office_person.ts 4461 xr_studio_runtime_se2
//   (the suite releases the Visitor visa on the copy itself when it is missing: tests/runtime/setup_visitor_visa.ts)
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_se2_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const PORT = Number(process.argv[2] ?? 0), COPY_DB = process.argv[3] ?? "";
const FRONT = "user-F", OWNER = "user-R", OFFICER = "user-O";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// What the file says (the seed's only source).
type FileUser = { id: string; name: string; email?: string; duties: string[]; licence: unknown };
const FILE = (JSON.parse(readFileSync(join(STUDIO, "samples", "firms.json"), "utf8")) as { firms: { key: string; users: FileUser[] }[] }).firms;
const fileFront = FILE.find((f) => f.key === "sample-firm")?.users.find((u) => u.id === FRONT);
const RESIDUE = (JSON.parse(readFileSync(join(STUDIO, "samples", "demo-residue-names.json"), "utf8")) as { patterns: string[] }).patterns.map((p) => new RegExp(p, "i"));
ok("SE-2 file pass: samples/firms.json has one front office and accounts person on sample-firm (duties front_office and billing, no licence, example.com e-mail)",
  !!fileFront && JSON.stringify([...fileFront.duties].sort()) === JSON.stringify(["billing", "front_office"]) && fileFront.licence === null && /@sample-firm\.example\.com$/.test(fileFront.email ?? ""), fileFront);
ok("SE-2 file fail (IR-2b): the person's name matches no residue pattern (a realistic Sample name, never a test word)", !!fileFront && !RESIDUE.some((r) => r.test(fileFront.name)), fileFront?.name);

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;   // read by core.ts at import: every app import below comes after it
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { Db, RUNTIME_ACTORS } = await import("../api/src/core.ts");
const { seedSampleFirms, rolesOf } = await import("../api/src/platform/seed-sample-firms.ts");
const { seatsUsed, seatLimitOf } = await import("../api/src/platform/entitlements/limits.ts");
const { firmByKey } = await import("../api/src/firms.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { DUTY_KEYS } = await import("../api/src/platform/identity/keys.ts");
const { openingTeam } = await import("../engine/runtime/team.ts");
const { ACTORS } = await import("../api/src/core.ts");
const { CaseActor } = await import("../ports/audit.ts");
const { actorTypeOfWord } = await import("../api/src/platform/audit/context.ts");
const { homeOf, PEOPLE, staffPagesOf } = await import("../web/src/lib/simulated-people.ts");

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the check's own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
const rolesHeld = async (actorId: string) => (await q<{ r: string }>("select g.role::text as r from platform_role_grant g join platform_staff s on s.id = g.staff_id where s.actor_id = $1 and g.ended_at is null order by 1", [actorId])).map((x) => x.r);
const SIGN_OFF: readonly string[] = [...DUTY_KEYS.represent];
let ownerOnly: string[] = [];

try {
  // ---------------------------------------------------------------- S1 the seed adds the person once
  const first = await seedSampleFirms(db);
  const row = (await q<{ id: string; firm: string; email: string; status: string; cred: string }>("select s.id::text as id, f.key as firm, s.email, s.status::text as status, (select count(*) from platform_staff_credential c where c.staff_id = s.id)::text as cred from platform_staff s join platform_firm f on f.id = s.firm_id where s.actor_id = $1", [FRONT]));
  ok("SE-2 S1 pass: the seed adds the front office person once, on sample-firm, active, with no licence record", row.length === 1 && row[0]!.firm === "sample-firm" && row[0]!.status === "ACTIVE" && row[0]!.cred === "0" && row[0]!.email === fileFront?.email, { row, first });
  ok("SE-2 S1 pass: their roles are exactly Admin and Billing and finance", JSON.stringify(await rolesHeld(FRONT)) === JSON.stringify(["ADMIN", "BILLING_FINANCE"]), await rolesHeld(FRONT));
  ok("SE-2 S1 fail (rolesOf): front_office alone gives Admin only, billing alone Billing and finance only, and neither gives Owner, Case manager or Case officer",
    JSON.stringify(rolesOf({ id: "x", name: "x", duties: ["front_office"], licence: null })) === JSON.stringify(["ADMIN"]) && JSON.stringify(rolesOf({ id: "x", name: "x", duties: ["billing"], licence: null })) === JSON.stringify(["BILLING_FINANCE"])
      && !rolesOf({ id: "x", name: "x", duties: ["front_office", "billing"], licence: null }).some((r) => ["OWNER", "CASE_MANAGER", "CASE_OFFICER"].includes(r)));
  const again = await seedSampleFirms(db);
  ok("SE-2 S1 pass (idempotent): a second run adds nothing (no staff, grant, credential, firm or subscription)", again.staffAdded === 0 && again.grantsAdded === 0 && again.credentialsAdded === 0 && again.firmsAdded === 0 && again.subscriptionsAdded === 0, again);
  // Acceptances are insert-only, so the person is taken out of the seed's sight (no actor id, another e-mail) and deactivated.
  await q("update platform_staff set actor_id = null, email = 'gone.se2@sample-firm.example.com', status = 'DEACTIVATED' where id = $1::uuid", [row[0]!.id]);
  await q("update platform_role_grant set ended_at = now(), ended_by = 'check:se2' where staff_id = $1::uuid and ended_at is null", [row[0]!.id]);
  const missing = await seedSampleFirms(db);
  ok("SE-2 S1 fail side (adds only a missing person): with the person gone, a run adds exactly them (1 staff, 2 grants) and nobody else", missing.staffAdded === 1 && missing.grantsAdded === 2 && missing.credentialsAdded === 0 && JSON.stringify(await rolesHeld(FRONT)) === JSON.stringify(["ADMIN", "BILLING_FINANCE"]), missing);

  // ---------------------------------------------------------------- S2 seats by the app's own count
  const firmId = (await q<{ id: string }>("select id::text as id from platform_firm where key = 'sample-firm'"))[0]!.id;
  const used = await withFirm(firmId, () => seatsUsed(db, firmId)), limit = (await withFirm(firmId, () => seatLimitOf(db, firmId))).limit;
  // PRICING-APPLY (P-1044): the Team plan is the "Up to 4 users" band, so its seats are read from the plan table, never typed.
  const teamSeats = Number((await q<{ n: string }>("select seats_limit::text as n from platform_plan where code = 'team'"))[0]!.n);
  ok(`SE-2 S2 pass: sample-firm uses 4 of its ${teamSeats} seats (the Team plan, as stored), by the app's own count`, used === 4 && limit === teamSeats, { used, limit, teamSeats });
  ok("SE-2 S2 fail side: the solo firm's count is unchanged (1 person)", (await q<{ n: string }>("select count(*)::text as n from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-solo'"))[0]!.n === "1");

  // ---------------------------------------------------------------- S3 the others are unchanged
  ok("SE-2 S3 pass: the Owner keeps Owner + Case manager, the second representative Case manager, the Case Officer Case officer",
    JSON.stringify(await rolesHeld(OWNER)) === JSON.stringify(["CASE_MANAGER", "OWNER"]) && JSON.stringify(await rolesHeld("user-T")) === JSON.stringify(["CASE_MANAGER"]) && JSON.stringify(await rolesHeld(OFFICER)) === JSON.stringify(["CASE_OFFICER"]));
  const firm = await firmByKey(db, "sample-firm");
  const team = firm ? openingTeam(firm, {}) : null;
  ok("SE-2 S3 pass: a case opened with no officer named still gets the Case Officer (user-O) and the Owner as representative of record",
    !!team && !("field" in team) && team.representative === OWNER && JSON.stringify(team.officers) === JSON.stringify([OFFICER]), { team, users: firm?.users.map((u) => [u.id, u.duties]) });
  ok("SE-2 S3 fail side: the front office person may not be the representative of record (no licence, no sign-off keys)", !!firm && openingTeam(firm, { representative: FRONT }) !== null && "field" in openingTeam(firm, { representative: FRONT }));

  // ---------------------------------------------------------------- the simulated person agrees with the file
  const persona = RUNTIME_ACTORS.find((a) => a.id === FRONT);
  ok("SE-2 persona pass: the Mac persona switch has the person, on sample-firm, with the file's duties (check_c611_team's rule)",
    !!persona && (persona as { firmKey?: string }).firmKey === "sample-firm" && JSON.stringify([...persona.duties].sort()) === JSON.stringify([...(fileFront?.duties ?? [])].sort()), persona);
  ok("SE-2 persona fail: the person holds no case, represent or answer duty as a simulated person", !!persona && !(persona.duties as readonly string[]).some((d) => ["case", "represent", "answer", "firm_admin"].includes(d)), persona?.duties);

  // ---------------------------------------------------------------- S7 every simulated person is a word the audit takes (breaker B1)
  // The three lists: AuditPort's CaseActor (ports/audit.ts), actorTypeOfWord (platform/audit/context.ts) and the database's
  // aud_event_actor_type (the audit_event insert trigger). A staff person missing from any one is a write with no audit line.
  const want = (duties: readonly string[]) => (duties.includes("answer") ? "CLIENT" : "FIRM_STAFF");
  const people = [...ACTORS, ...RUNTIME_ACTORS].map((a) => ({ id: a.id, want: want(a.duties as readonly string[]) }));
  const dbType = async (w: string) => (await q<{ t: string | null }>("select aud_event_actor_type($1)::text as t", [w]))[0]!.t;
  const lists = await Promise.all(people.map(async (x) => ({ ...x, port: CaseActor.safeParse(x.id).success, code: actorTypeOfWord(x.id), db: await dbType(x.id) })));
  const off = lists.filter((x) => !x.port || x.code !== x.want || x.db !== x.want);
  ok("SE-2 S7 pass (B1): every simulated person, user-F included, is taken by AuditPort's CaseActor, actorTypeOfWord and the database trigger with the same type", off.length === 0 && lists.some((x) => x.id === FRONT), off);
  ok("SE-2 S7 fail side: an id no list knows (user-Z) is refused by all three", !CaseActor.safeParse("user-Z").success && actorTypeOfWord("user-Z") === "SEED" && (await dbType("user-Z")) === null);

  // ---------------------------------------------------------------- S8 the person picker sends them where they can work (reviewer I3)
  ok("SE-2 S8 pass (I3): the front office person's first page is the staff Home, signed in as user-F on sample-firm (not the case list, which refuses them)",
    homeOf(FRONT) === "/home" && JSON.stringify(staffPagesOf(FRONT)) === JSON.stringify({ firmKey: "sample-firm", actorId: FRONT }), { home: homeOf(FRONT), staff: staffPagesOf(FRONT) });
  // QA-1342 (FILM-MAJORS-FIX): the firm's case people are signed in to their Sample firm too, and still start at the case list.
  const FIRM_OF: Record<string, string> = { "user-O": "sample-firm", "user-R": "sample-firm", "user-T": "sample-firm", "user-S": "sample-solo" };
  ok("SE-2 S8 fail side: every other firm person still starts at the case list (the case people signed in to their firm, QA-1342), a Studio person or client at their own first page with no staff sign-in",
    PEOPLE.filter((x) => x.id !== FRONT).every((x) => JSON.stringify(staffPagesOf(x.id)) === JSON.stringify(FIRM_OF[x.id] ? { firmKey: FIRM_OF[x.id], actorId: x.id } : null) && homeOf(x.id) === (x.group === "staff" ? "/content" : "/cases")));

  ownerOnly = (await q<{ k: string }>("select permission_key as k from platform_role_permission o where role = 'OWNER' and not exists (select 1 from platform_role_permission x where x.role <> 'OWNER' and x.permission_key = o.permission_key) order by 1")).map((x) => x.k);
} catch (e) {
  fail++; console.log("FAIL  unexpected error —", e);
} finally {
  await db.$disconnect(); await sql.end();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}

// ---------------------------------------------------------------- S4, S5 on an isolated copy (its start-up seed made the person)
if (!PORT || !COPY_DB) {
  fail++; console.log("FAIL  S4/S5 need an isolated copy: give its port and database (see the usage line)");
} else {
  const BASE = `http://127.0.0.1:${PORT}/api`;
  const signIn = async (actorId: string) => {
    const r = await fetch(`${BASE}/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
    return ((await r.json()) as { token?: string }).token ?? "";
  };
  const get = async (path: string, token: string) => { const r = await fetch(`${BASE}${path}`, { headers: { authorization: `Bearer ${token}` } }); return { status: r.status, body: (await r.json().catch(() => null)) as Record<string, unknown> | null }; };
  try {
    const front = await signIn(FRONT), owner = await signIn(OWNER);
    const me = await get("/platform/me", front);
    const keys = (me.body?.keys ?? []) as string[], roles = (me.body?.roles ?? []) as string[], duties = (me.body?.duties ?? []) as string[];
    ok("SE-2 S4 pass: the person's me lists Admin and Billing and finance, with the front-office keys (prospects, bookings) and the billing keys (invoices, payments)",
      me.status === 200 && JSON.stringify([...roles].sort()) === JSON.stringify(["ADMIN", "BILLING_FINANCE"]) && ["agent/prospect:create", "agent/prospect:view-dashboard", "agent/booking:create", "agent/invoice:create", "agent/invoice:issue", "agent/payment:record", "agent/billing-report:view"].every((k) => keys.includes(k)), { status: me.status, roles, n: keys.length });
    ok("SE-2 S4 fail side: no case-manager (sign-off) key and no represent duty", !SIGN_OFF.some((k) => keys.includes(k)) && !duties.includes("represent"), { signOff: SIGN_OFF.filter((k) => keys.includes(k)), duties });
    ok("SE-2 S4 fail side: no Owner-only key (the keys only the Owner role holds)", ownerOnly.length > 0 && !ownerOnly.some((k) => keys.includes(k)), { held: ownerOnly.filter((k) => keys.includes(k)), ownerOnly });

    // S5 role walls.
    const door = async (actor: string) => (await fetch(`${BASE}/runtime/checklist-lines/00000000-0000-0000-0000-000000000000/documents`, { method: "POST", headers: { "x-actor": actor } })).status;
    const asFront = await door(FRONT), asOfficer = await door(OFFICER);
    ok("SE-2 S5 fail (case wall): as the simulated person the case door answers 403; a case officer is let past it (not 403)", asFront === 403 && asOfficer !== 403, { asFront, asOfficer });
    // Breaker r2 m2: the refusal names what the front office lacks (a case duty) and, at the case door, the way in (staff sign-in).
    const doorWords = await (await fetch(`${BASE}/runtime/checklist-lines/00000000-0000-0000-0000-000000000000/documents`, { method: "POST", headers: { "x-actor": FRONT } })).json().catch(() => ({})) as { detail?: string; message?: string };
    const listWords = await (await fetch(`${BASE}/runtime/cases`, { headers: { "x-actor": FRONT } })).json().catch(() => ({})) as { detail?: string; message?: string };
    const said = [doorWords.detail ?? doorWords.message ?? "", listWords.detail ?? listWords.message ?? ""];
    ok("SE-2 S5 words: the case door tells the simulated front office to sign in as staff; neither refusal calls them a configuration person (the list's own words name the case duty)", /sign in as staff/.test(said[0]) && /case duty/.test(said[1]) && said.every((w) => !/configuration/.test(w)), said);
    const inv = await get("/front-office/money/invoices", front), subs = await get("/platform/billing/invoices", front);
    ok("SE-2 S5 pass (billing wall): signed in, the invoices list and the firm's subscription invoices answer 200", inv.status === 200 && subs.status === 200, { inv: inv.status, subs: subs.status });
    const rail = await get("/front-office/money/payment-account", front), railOwner = await get("/front-office/money/payment-account", owner);
    ok("SE-2 S5 fail (Owner wall): the card payment account (Owner only, agent/payment-rail:connect) answers 403 for them and 200 for the Owner", rail.status === 403 && railOwner.status === 200, { rail: rail.status, owner: railOwner.status });

    // S6 (breaker B1, reviewer I2; Lead 7's ruling: one person, Admin + Billing and finance): the Admin role holds
    // agent/case:edit, so signed in the person may work a case, and every such write is audited as user-F.
    const vvOf = () => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${COPY_DB}`, "-Atc", "select id from combination where combination_key = 'vv.single'"], { encoding: "utf8" }).trim();
    let vv = vvOf();
    // Round 6 (Lead 3, LR-110): the usage line is run-suites.sh's one form, so the suite releases the Visitor visa itself.
    if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), COPY_DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = vvOf(); }
    if (!vv) { fail++; console.log("FAIL  S6 needs the Visitor visa released on the copy: tests/runtime/setup_visitor_visa.ts did not release it"); }
    else {
      const copySql = (t: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${COPY_DB}`, "-Atc", t], { encoding: "utf8" }).trim();
      const ref = `SE2-F-${Date.now().toString(36)}`;
      const opened = await fetch(`${BASE}/runtime/cases`, { method: "POST", headers: { "content-type": "application/json", "x-staff-session": front }, body: JSON.stringify({ combinationId: vv, reference: ref, clientActor: "user-P", principal: { displayName: "Client A" } }) });
      const caseId = ((await opened.json().catch(() => null)) as { id?: string } | null)?.id ?? "";
      const lines = caseId ? Number(copySql(`select count(*) from audit_event where actor = 'user-F' and actor_type = 'FIRM_STAFF' and case_id = '${caseId}'`)) : 0;
      ok("SE-2 S6 pass (B1, I2): signed in, the front office person opens a case (201: the Admin role works cases), and the opening is audited as user-F (FIRM_STAFF)", opened.status === 201 && lines >= 1, { status: opened.status, caseId, lines });
      const saved = Number(copySql(`select count(*) from runtime_case where reference = '${ref}'`)), unaudited = Number(copySql("select count(*) from runtime_case c where c.created_by = 'user-F' and not exists (select 1 from audit_event a where a.actor = 'user-F' and a.case_id = c.id)"));
      ok("SE-2 S6 fail side (B1): no case the person made is without its audit line", saved === 1 && unaudited === 0, { saved, unaudited });
    }
  } catch (e) {
    fail++; console.log("FAIL  unexpected error on the copy —", e);
  }
}
console.log(`\nSE-2: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
