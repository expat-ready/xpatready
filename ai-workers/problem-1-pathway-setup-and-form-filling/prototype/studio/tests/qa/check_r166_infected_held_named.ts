// qa capability R1.66, 5 Dec (Lead 31): "A file is not served until its scan is clean; an infected test file is held and
// named" (clause 2), read like a person. A case officer uploads two files on a Sample case's checklist through the tus
// rail's STAFF door: a clean PDF and a PDF holding the EICAR test string (built at run time, never committed). Then:
//   R1 the clean file reaches CLEAN and is served (200);
//   R2 the EICAR file is QUARANTINED and the document's bytes answer 410 "Removed: unsafe file" (held);
//   R3 the checklist API names it for staff: scan QUARANTINED, scan_words "Removed — infected file";
//   R4 on the case page (a browser, signed in as the officer) the checklist shows "Removed — infected file" beside it;
//   R5 no page error.
// The local store binds the stand-in scanner (EICAR = infected); GuardDuty on S3 is the deployed half (#5053), not run here.
// US$0, no model call, never :4400. From prototype/:
//   zsh studio/tools/isolated.sh r166 4475 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh r166 4475 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r166_infected_held_named.ts r166 4475
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { EICAR } from "../../ports/scan.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "r166", Number(process.argv[3] ?? 4475)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P", UPLOADS = "/api/platform/files/uploads";
const b64 = (v: string) => Buffer.from(v).toString("base64");
const meta = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `${k} ${b64(v)}`).join(",");
const tus = async (token: string, method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { authorization: `Bearer ${token}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
  return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
};
const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
const tokenOf = async (actor: string) => ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: emailOf(actor), secondStep: true }) })).json().catch(() => ({}))) as { token?: string }).token ?? "";

await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const caseId = (await call("POST", "/runtime/cases", { combinationId: vv(), reference: `R166-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client R166 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
const people = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? [];
const lines = (people[0]?.lines ?? []).filter((l: { set?: unknown; state: string }) => !l.set && ["not_requested", "requested", "rejected"].includes(l.state)) as { id: string }[];
const token = await tokenOf(OFFICER);
ok("R1.66 setup: a Sample case with two open checklist lines; the officer signed in", !!caseId && lines.length >= 2 && !!token, { caseId, lines: lines.length });

const upload = async (lineId: string, bytes: Uint8Array, filename: string) => {
  const c = await tus(token, "POST", UPLOADS, { "upload-length": String(bytes.length), "upload-metadata": meta({ door: "STAFF", lineId, filename, filetype: "application/pdf" }) });
  const id = (c.headers.get("location") ?? "").split("/").pop() ?? "";
  const p = await tus(token, "PATCH", `${UPLOADS}/${id}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, bytes);
  const fileId = p.headers.get("upload-file-id") ?? "";
  return { create: c.status, patch: p.status, fileId, docId: sql(`select id from case_document where checklist_line_id = '${lineId}' and current`) };
};
const state = (fileId: string) => sql(`select scan_state from plat_file where id = '${fileId}'`);
const until = async (fileId: string, want: string) => { let s = state(fileId); for (let i = 0; i < 60 && s !== want; i++) { await new Promise((r) => setTimeout(r, 1000)); s = state(fileId); } return s; };
const get = async (docId: string) => { const r = await call("GET", `/runtime/documents/${docId}/file`, undefined, OFFICER); return { status: r.status, said: typeof r.body === "string" ? `${r.body.length} chars` : r.body }; };

const cleanName = `r166-clean-${run}.pdf`, badName = `r166-eicar-${run}.pdf`;
const a = await upload(lines[0].id, new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - R1.66 clean", run])), cleanName);
const pdf = Buffer.from(textPdf(["SYNTHETIC SPECIMEN - R1.66 infected test file", run]));
const b = await upload(lines[1].id, new Uint8Array(Buffer.concat([pdf, Buffer.from(`\n%${EICAR}\n`)])), badName);
const aState = await until(a.fileId, "CLEAN"), bState = await until(b.fileId, "QUARANTINED");
const aGet = await get(a.docId), bGet = await get(b.docId);
ok("R1.66 R1: the clean file is scanned CLEAN and served (200)", aState === "CLEAN" && aGet.status === 200, { upload: a, state: aState, get: aGet.status });
ok("R1.66 R2: the EICAR test file is QUARANTINED and held: its bytes answer 410 Removed: unsafe file", bState === "QUARANTINED" && bGet.status === 410, { upload: b, state: bState, get: bGet });

const after = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? [];
const docs = (after[0]?.lines ?? []).flatMap((l: { documents?: { id: string; scan?: string; scan_words?: string }[] }) => l.documents ?? []);
const bDoc = docs.find((d: { id: string }) => d.id === b.docId);
ok("R1.66 R3: the checklist names the held file for staff: scan QUARANTINED, \"Removed — infected file\"", bDoc?.scan === "QUARANTINED" && bDoc?.scan_words === "Removed — infected file", bDoc);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
try {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", colorScheme: "light" })).newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE.replace("127.0.0.1", "localhost")}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(emailOf(OFFICER)); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE.replace("127.0.0.1", "localhost")}/cases/${caseId}`);
  const tab = p.getByRole("tab", { name: /checklist|documents/i }).first();
  if (await tab.count()) await tab.click().catch(() => undefined);
  const held = p.locator('[data-scan="QUARANTINED"]').first();
  await held.waitFor({ timeout: 30_000 }).catch(() => undefined);
  const words = (await held.textContent().catch(() => "")) ?? "";
  const row = (await held.locator("xpath=..").textContent().catch(() => "")) ?? "";
  await p.screenshot({ path: process.env.SHOT ?? `/tmp/r166-${run}.png`, fullPage: true }).catch(() => undefined);
  ok("R1.66 R4: on the case page the officer reads \"Removed — infected file\" beside the EICAR file", words.includes("Removed — infected file") && row.includes(badName), { words, row: row.slice(0, 200) });
} finally { await browser.close(); }
ok("R1.66 R5: no page error", errors.length === 0, errors);

await db.$disconnect();
process.exit(summary() ? 1 : 0);
