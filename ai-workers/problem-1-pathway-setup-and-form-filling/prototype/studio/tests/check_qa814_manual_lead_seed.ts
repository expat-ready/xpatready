// QA-814 (Major, Lead 16 on #4574): a firm whose front office was never seeded (FO-1a: no fo_sales_setup row) adds a
// lead by hand and gets 201 with its setup seeded, never a raw 500 (Prisma P2003 on fo_arrival_receipt_firm_id_fkey).
// The manual leads path (`sales/arrival.ts` arrive) seeds FO-1a on first use, as the booking does; `tools/isolated.sh`
// seeds the Sample firms' FO-1a on start. On an isolated copy of the running app (never :4400), API only, Sample data,
// US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa814 4476 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa814 4476 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa814_manual_lead_seed.ts qa814 4476
//   S1 pass: on a fresh copy the two Sample firms already have a seeded front office (isolated.sh's seed step).
//   S2 pass: a firm made with no front office (as sign-up leaves one: firm, Owner, plan, accepted terms; no fo_sales_setup)
//       adds a lead by hand → 201, the lead is the Owner's; underneath its setup is seeded once (seeded_at, stages,
//       reasons) and the receipt is CREATED.
//   S3 pass: the same Add again (same requestId) → the same lead, no second seed or lead.
//   S4 fail: a bad Add (no source) on another unseeded firm → 422 on the field, never 500.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { firmInTransaction } from "../api/src/platform/firm-scope.ts";

const NAME = process.argv[2] ?? "qa814", PORT = Number(process.argv[3] ?? 4476), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 400)}` : ""}`); };
const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((p) => existsSync(p)) ?? "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

/** A firm with an active Owner and no front office: what sign-up leaves (platform/firms/signup.ts), written as that firm. */
async function bareFirm(tag: string): Promise<{ id: string; key: string; email: string }> {
  const id = randomUUID(), key = `qa814-${tag}-${process.pid}`, email = `owner@${key}.example`;
  await db.$transaction(async (tx) => {
    await firmInTransaction(tx, id);
    await tx.platformFirm.create({ data: { id, key, operatingName: `QA-814 ${tag} (Sample)`, countryCode: "CA", status: "ACTIVE", ownerEmail: email, contactEmail: email, billingEmail: email } });
    const plan = await tx.platformPlan.findUniqueOrThrow({ where: { code: "team" } });
    await tx.$executeRaw`INSERT INTO platform_subscription (id, firm_id, plan_id, status, updated_at) VALUES (gen_random_uuid(), ${id}::uuid, ${plan.id}::uuid, 'ACTIVE'::"PlatformSubscriptionStatus", now())`;
    const staff = await tx.platformStaff.create({ data: { firmId: id, email, displayName: "Owner (Sample)", status: "ACTIVE" } });
    await tx.platformRoleGrant.create({ data: { firmId: id, staffId: staff.id, role: "OWNER", grantedBy: "seed:QA-814-test" } });
    // The Owner has accepted the current terms (else 428 TERMS_PENDING on every route; PF-5t).
    const terms = await tx.$queryRaw<{ id: string }[]>`select distinct on (kind) id::text as id from platform_terms_version where published_at <= now() order by kind, published_at desc, version desc`;
    if (terms.length) await tx.platformTermsAcceptance.createMany({ data: terms.map((t) => ({ firmId: id, staffId: staff.id, versionId: t.id, acceptedAt: new Date() })) });
  });
  return { id, key, email };
}
const signIn = async (firmKey: string, email: string) => (await j("POST", "/api/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string | undefined;

try {
  // S1: isolated.sh's seed step.
  ok("QA-814 S1 pass: on a fresh copy both Sample firms have a seeded front office (isolated.sh runs FO-1a's seed)",
    sql(`select count(*) from fo_sales_setup s join platform_firm f on f.id = s.firm_id where f.key in ('sample-firm', 'sample-solo') and s.seeded_at is not null`) === "2");

  // S2: a firm with no front office adds a lead by hand.
  const f = await bareFirm("a");
  ok("QA-814 S2 setup: the new firm has no fo_sales_setup row", sql(`select count(*) from fo_sales_setup where firm_id = '${f.id}'`) === "0");
  const token = await signIn(f.key, f.email);
  if (!token) throw new Error("STOP  the new firm's Owner could not sign in (start the copy with PLATFORM_IDENTITY=local)");
  const requestId = randomUUID(), body = { requestId, givenNames: "Client", familyName: "A", email: `client.a.${process.pid}@example.com`, source: "Phone call" };
  const add = await j("POST", "/api/front-office/leads", body, token);
  ok("QA-814 S2 pass: the first Add of a firm with no front office answers 201 with the lead (not 500)", add.status === 201 && typeof add.body?.id === "string" && add.body?.door === "MANUAL", { status: add.status, body: add.body });
  const leadId = add.body?.id as string | undefined;
  ok("QA-814 S2 pass: underneath, FO-1a's setup is seeded once (seeded_at, its stages and reasons)",
    sql(`select (seeded_at is not null)::text from fo_sales_setup where firm_id = '${f.id}'`) === "true" && Number(sql(`select count(*) from fo_stage where firm_id = '${f.id}'`)) > 0 && Number(sql(`select count(*) from fo_reason where firm_id = '${f.id}'`)) > 0);
  ok("QA-814 S2 pass: one lead, the Owner's, with its receipt CREATED", !!leadId && sql(`select count(*) from fo_lead where firm_id = '${f.id}'`) === "1"
    && sql(`select r.outcome::text || '|' || (l.owner_staff_id = s.id)::text from fo_arrival_receipt r join fo_lead l on l.id = r.lead_id join platform_staff s on s.firm_id = l.firm_id and s.email = '${f.email}' where r.lead_id = '${leadId}'`) === "CREATED|true");

  // S3: the same Add again.
  const again = await j("POST", "/api/front-office/leads", body, token);
  ok("QA-814 S3 pass: the same Add again → the same lead, no second lead and one setup row", (again.status === 200 || again.status === 201) && again.body?.id === leadId
    && sql(`select count(*) from fo_lead where firm_id = '${f.id}'`) === "1" && sql(`select count(*) from fo_sales_setup where firm_id = '${f.id}'`) === "1", { status: again.status, id: again.body?.id });

  // S4: a refused Add on another unseeded firm stays a field error.
  const g = await bareFirm("b"), tg = await signIn(g.key, g.email);
  const bad = await j("POST", "/api/front-office/leads", { requestId: randomUUID(), givenNames: "Client", email: "client.b@example.com" }, tg);
  ok("QA-814 S4 fail: an Add with no source on an unseeded firm → 422 naming the field, never 500", bad.status === 422 && JSON.stringify(bad.body).includes("source"), { status: bad.status, body: bad.body });
} catch (e) { fail++; console.log(`FAIL  ${String(e).slice(0, 400)}`); } finally { await db.$disconnect(); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
