// QA-818 (qa capability R1.66, 3 Dec): a case document uploaded on the tus rail (CS-D1 part 2, #4484) is served by
// GET /api/runtime/documents/:id/file whatever its file's scan state: while SCANNING (expected 409 "Still being checked")
// and after the scan QUARANTINED it (expected 410 "Removed: unsafe file"). R1.66: "nothing served while scanning; an
// infected test file is held". Fails today; passes when case documents read through PF-F3's gate.
// Run (an isolated copy, never :4400):
//   zsh studio/tools/isolated.sh qa818 4473 start --ttl 20 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa818 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa818_case_document_scan_gate.ts qa818 4473
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { EICAR } from "../../ports/scan.ts";
import { client, recorder } from "../runtime/api.ts";

const [NAME, PORT] = [process.argv[2] ?? "qa818", Number(process.argv[3] ?? 4473)];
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
const caseId = (await call("POST", "/runtime/cases", { combinationId: vv(), reference: `QA818-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client QA818 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
const people = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? [];
const lines = (people[0]?.lines ?? []).filter((l: { set?: unknown; state: string }) => !l.set && ["not_requested", "requested", "rejected"].includes(l.state)) as { id: string }[];
const token = await tokenOf(OFFICER);
ok("QA-818 setup: a Sample case with an open checklist line; the officer signed in", !!caseId && lines.length >= 2 && !!token, { caseId, lines: lines.length });

/** One whole upload on the STAFF door for a checklist line; answers the plat_file id and the case document id. */
const upload = async (lineId: string, bytes: Uint8Array) => {
  const c = await tus(token, "POST", UPLOADS, { "upload-length": String(bytes.length), "upload-metadata": meta({ door: "STAFF", lineId, filename: "document.pdf", filetype: "application/pdf" }) });
  const id = (c.headers.get("location") ?? "").split("/").pop() ?? "";
  const p = await tus(token, "PATCH", `${UPLOADS}/${id}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, bytes);
  const fileId = p.headers.get("upload-file-id") ?? "";
  return { create: c.status, patch: p.status, fileId, docId: sql(`select id from case_document where checklist_line_id = '${lineId}' and current`) };
};
const state = (fileId: string) => sql(`select scan_state from plat_file where id = '${fileId}'`);
const get = async (docId: string) => { const r = await call("GET", `/runtime/documents/${docId}/file`, undefined, OFFICER); return { status: r.status, said: typeof r.body === "string" ? `${r.body.length} chars, starts ${JSON.stringify(r.body.slice(0, 8))}` : r.body }; };   // as j_69 reads it

// A: a clean file, read at once (the scan job runs every few seconds; read in the same tick as the finish).
const a = await upload(lines[0].id, new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - QA-818 clean", run])));
const aState = state(a.fileId), aGet = await get(a.docId);
ok("QA-818 A: a case document whose file is still SCANNING is not served (409 Still being checked)",
  !!a.docId && (aState !== "SCANNING" || aGet.status === 409), { upload: a, stateWhenRead: aState, get: aGet });

// B: a PDF holding the EICAR test string: the scan quarantines it; the case document must not be served.
const pdf = Buffer.from(textPdf(["SYNTHETIC SPECIMEN - QA-818 infected test file", run]));
const b = await upload(lines[1].id, new Uint8Array(Buffer.concat([pdf, Buffer.from(`\n%${EICAR}\n`)])));
let bState = state(b.fileId);
for (let i = 0; i < 60 && bState !== "QUARANTINED"; i++) { await new Promise((r) => setTimeout(r, 1000)); bState = state(b.fileId); }
const bGet = await get(b.docId);
ok("QA-818 B: the scan quarantines the EICAR test file (plat_file QUARANTINED)", bState === "QUARANTINED", { upload: b, state: bState });
ok("QA-818 B: a case document whose file is QUARANTINED is not served (410 Removed: unsafe file)", bState === "QUARANTINED" && bGet.status === 410, { get: bGet });

await db.$disconnect();
process.exit(summary() ? 1 : 0);
