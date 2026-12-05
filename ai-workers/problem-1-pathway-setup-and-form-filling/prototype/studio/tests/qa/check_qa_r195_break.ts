// qa capability R1.95 (4 Dec): a break-it pass on custom fields and saved views, after PF-22s parts 4 (#4876) and 5 (#4880)
// merged. API probes (long, non-English, duplicate, two adds at once, stale version, wrong role) and the two screens at
// 400 and 1024 px (no sideways scroll, the Views menu and Settings › Custom fields reachable). Sample values only, a run
// tag in every name; US$0, no model call. Never :4400. Run from prototype/:
//   zsh studio/tools/isolated.sh qa195 4473 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa195 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r195_break.ts qa195 4473
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "qa195", Number(process.argv[3] ?? 4473)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the journeys
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const CF = "/platform/custom-fields", SV = "/platform/saved-views", LIST = "fo.pipeline.individual";
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const email = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
  const signIn = async (e: string) => {
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: e, secondStep: true }) });
    const b = (await r.json()) as { token?: string; detail?: string }; if (b.token) return b.token;
    console.error(`STOP  local sign-in refused for ${e}: ${b.detail}`); process.exit(2);
  };
  const R = await signIn(email("user-R")), T = await signIn(email("user-T")), O = await signIn(email("user-O"));
  ok("R1.95 break setup: Sample firm, Owner, Case Manager, Case Officer signed in", !!A && !!R && !!T && !!O);

  // B1 long label refused with words on the field; B2 non-English accepted and kept exactly
  const long = await api(R, "POST", CF, { kind: "fo_prospect", label: `L${run}`.padEnd(400, "x"), type: "TEXT" });
  ok("R1.95 B1: a 400-character label is refused 422 with the words on `label`", long.status === 422 && typeof long.body?.fields?.label === "string", [long.status, long.text.slice(0, 160)]);
  const intl = `Partenaire référent 推荐人 ${run}`;
  const ni = await api(R, "POST", CF, { kind: "fo_prospect", label: intl, type: "TEXT" });
  const stored = sql(`select label from plat_custom_field where firm_id = '${A}' and label like '%${run}' and type = 'TEXT'`);
  ok("R1.95 B2: a non-English label is added (201) and stored exactly as typed", [200, 201].includes(ni.status) && stored === intl, [ni.status, stored]);
  // B3 duplicate, other case and spacing
  const dup = await api(R, "POST", CF, { kind: "fo_prospect", label: `  PARTENAIRE RÉFÉRENT 推荐人 ${run} `, type: "TEXT" });
  ok("R1.95 B3: the same label in other case and spacing is refused 422 \"is already a field here\"", dup.status === 422 && /already a field/.test(dup.body?.fields?.label ?? ""), [dup.status, dup.text.slice(0, 160)]);
  // B4 two adds at once: one field
  const twin = `Twin ${run}`;
  const both = await Promise.all([0, 1].map(() => api(R, "POST", CF, { kind: "fo_prospect", label: twin, type: "NUMBER" })));
  const rows = sql(`select count(*) from plat_custom_field where firm_id = '${A}' and label = '${twin}'`);
  ok("R1.95 B4: two adds of one label at once leave one field; the other is refused in words (409 or 422)", rows === "1" && both.filter((b) => [200, 201].includes(b.status)).length === 1 && both.some((b) => [409, 422].includes(b.status)), [both.map((b) => b.status), rows]);
  // B5 stale version; B6 Case Manager may not change a field
  const list = await api(R, "GET", `${CF}?kind=fo_prospect`);
  const f = (list.body?.fields ?? []).find((x: { label: string }) => x.label === twin);
  const first = await api(R, "PATCH", `${CF}/${f?.id}`, { helpText: "first", version: f?.version });
  const stale = await api(R, "PATCH", `${CF}/${f?.id}`, { helpText: "second", version: f?.version });
  ok("R1.95 B5: a change on a stale version is refused 409 STALE_VERSION with words, the first change kept", first.status === 200 && stale.status === 409 && stale.body?.code === "STALE_VERSION" && sql(`select help_text from plat_custom_field where id = '${f?.id}'`) === "first", [first.status, stale.status, stale.text.slice(0, 140)]);
  const byAgent = await api(T, "PATCH", `${CF}/${f?.id}`, { archived: true, confirm: true });
  ok("R1.95 B6: the Case Manager archiving a field by the API is refused 403 and the field stays", byAgent.status === 403 && sql(`select archived_at is null from plat_custom_field where id = '${f?.id}'`) === "t", byAgent.status);
  // B7 views: another person cannot read, rename or delete a personal view; same request twice makes one view
  const rid = randomUUID(), vbody = { requestId: rid, list: LIST, name: `Mine ${run}`, filter: {} };
  const [v1, v2] = [await api(T, "POST", SV, vbody), await api(T, "POST", SV, vbody)];
  ok("R1.95 B7: the same save request twice (double click) makes one view", [200, 201].includes(v1.status) && v2.body?.id === v1.body?.id && sql(`select count(*) from plat_saved_view where name = 'Mine ${run}'`) === "1", [v1.status, v2.status]);
  const ren = await api(O, "PATCH", `${SV}/${v1.body?.id}`, { name: "taken" }), del = await api(O, "DELETE", `${SV}/${v1.body?.id}`);
  const seen = await api(O, "GET", `${SV}?list=${LIST}`);
  ok("R1.95 B8: the Case Officer neither sees, renames nor deletes the Case Manager's view (404/403), it stays", ![200, 204].includes(ren.status) && ![200, 204].includes(del.status) && !seen.text.includes(`Mine ${run}`) && sql(`select name from plat_saved_view where id = '${v1.body?.id}'`) === `Mine ${run}`, [ren.status, del.status]);
  const vlong = await api(T, "POST", SV, { requestId: randomUUID(), list: LIST, name: "v".repeat(300), filter: {} });
  ok("R1.95 B9: a 300-character view name is refused with words", vlong.status >= 400 && vlong.status < 500 && /characters/.test(vlong.text), [vlong.status, vlong.text.slice(0, 140)]);
  const badf = await api(T, "POST", SV, { requestId: randomUUID(), list: LIST, name: `Bad ${run}`, filter: { "cf.no_such_field": "x" } });
  ok("R1.95 B10: a filter on a field that does not exist is refused 400 INVALID_FILTER naming the part", badf.status === 400 && /cf\.no_such_field/.test(badf.text), [badf.status, badf.text.slice(0, 140)]);

  // S1-S2 screens at 400 and 1024 px
  for (const w of [400, 1024]) {
    for (const [t, path, want] of [[R, "/platform/custom-fields", /Custom fields/], [T, "/front-office/pipeline", /Views/]] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
      await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
      const p = await ctx.newPage(); await p.goto(`${BASE}${path}`); await p.waitForTimeout(1500);
      const txt = await p.locator("body").innerText().catch(() => "");
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await p.screenshot({ path: `${process.env.SHOTS ?? "/tmp"}/r195-${w}-${path.split("/").pop()}.png` }).catch(() => {});
      ok(`R1.95 S ${path} at ${w} px: ${want.source} shown, no sideways scroll`, want.test(txt) && overflow <= 1, { overflow });
      await ctx.close();
    }
  }
} finally { await browser.close(); await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
