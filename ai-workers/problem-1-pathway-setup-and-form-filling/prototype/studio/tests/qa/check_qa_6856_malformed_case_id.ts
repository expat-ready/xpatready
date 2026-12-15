// qa after-merge 14 Dec (#6856, NIGHTLY-RED-1211 j_10 W5): a case id that is not a uuid is 404 on the case routes, never
// a 400/422/500, on the two routes the merge fixed and on their sibling routes. Sample firms only; US$0, no model call.
// Usage, from prototype/:
//   zsh studio/tools/isolated.sh qa_6856 4473 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_6856_malformed_case_id.ts 4473 xr_studio_qa_6856
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { recorder } from "../runtime/api.ts";

const PORT = Number(process.argv[2]), DBNAME = process.argv[3];
if (!PORT || !DBNAME || PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("usage: <port> <db> (never the demo on :4400)"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}` }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};

await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const s = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
const T = s.body?.token as string | undefined;
ok("setup: local staff sign-in for user-R on the Sample firm", !!T, s.text.slice(0, 200));

const bad = ["not-a-uuid", "1", "00000000-0000-0000-0000-00000000000g", "x".repeat(300), "%E0%A4%95"];
const routes: Array<[string, (id: string) => string, unknown?]> = [
  ["GET", (id) => `/runtime/cases/${id}/links`],
  ["POST", (id) => `/runtime/cases/${id}/links`, { toCaseId: "00000000-0000-0000-0000-000000000000", kind: "RELATED" }],
  ["POST", (id) => `/runtime/cases/${id}/links`, {}],
  ["POST", (id) => `/runtime/cases/${id}/links/00000000-0000-0000-0000-000000000000/end`, {}],
  ["GET", (id) => `/runtime/cases/${id}/checklist`],
  ["POST", (id) => `/runtime/cases/${id}/checklist/other`, {}],
  ["POST", (id) => `/runtime/cases/${id}/checklist/request-missing`, {}],
];
for (const [m, path, body] of routes) {
  const seen: Record<string, number> = {};
  for (const id of bad) {
    const staffRoute = path("x").includes("/links");   // links: the staff session; checklist: the case side's x-actor (as check_ag9_request.ts)
    const a = await api(staffRoute ? (T ?? null) : null, m, path(encodeURIComponent(id).replace(/%25/g, "%")), body, staffRoute ? undefined : "user-O");
    seen[id.slice(0, 20)] = a.status;
  }
  const label = `${m} ${path(":id")}${body !== undefined ? ` ${JSON.stringify(body).slice(0, 40)}` : ""}`;
  ok(`#6856 a malformed case id is 404 (never 400/422/500): ${label}`, Object.values(seen).every((v) => v === 404), seen);
}
await db.$disconnect();
process.exitCode = summary() ? 1 : 0;
