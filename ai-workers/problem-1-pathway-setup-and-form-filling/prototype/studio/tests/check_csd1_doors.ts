// CS-D1 part 2 (R1.64; QA-803, Lead 9's ruling on #4471: every door counts): the two remaining case doors on the
// platform's upload rail (PF-F2, tus), a pass and a fail each, on an isolated copy of the app (its own database and port,
// never :4400) with the local staff sign-in:
//   STAFF door with a checklist line (api/src/documents/staff-door.ts rule 5):
//   SL1 the case officer's upload for a checklist line, cut after the first chunk, resumes from the server's offset (HEAD)
//       and finishes: one plat_file (STAFF, SCANNING, the original's sha256), one case_document on the line with the same
//       sha256, the line Received, one audit line naming the staff member; a chunk sent at a wrong offset → 409.
//   SL2 a repeated finish (an empty PATCH at the end, then HEAD) → the same file id, no second plat_file row or document.
//   SL3 another firm's staff member → 404 at creation, nothing staged (one bridged to this firm's case user: 403 since R1.72, refused
//       before the door; a valid sample-solo case person, no actor id, with the upload right: 404, nothing stored, the firm wall); an unknown line id → 404; a line marked Not applicable → 409 in words, nothing staged; a
//       version other than the line's → 409 in words; a Received line takes a replacement (201).
//   SL4 bytes of no allowed kind behind a .pdf name → PF-F4's words at the finish, no row, the line unchanged.
//   CLIENT_LINK door (api/src/documents/client-link-door.ts), the person's own link (C6.16):
//   CL1 the person's upload for their own line through /api/link/files/uploads, cut and resumed, finishes: the Location
//       is under the link's route, plat_file door CLIENT_LINK, one case_document on the line uploaded by person:<subject>,
//       the line Received, the audit line names the person's own link.
//   CL2 a repeated finish → the same file id, nothing stored twice.
//   CL3 no session → 401, nothing staged; a simulated person (x-actor) → 400; a staff token on the link route → 401;
//       before the person has read who sees their answers → 403 in words, nothing staged.
//   CL4 another person's line on the same case, and a line on another case → 404 at creation, nothing staged.
//   CL5 the walls between doors: the staff officer's HEAD of the link's upload id (staff route) → 404; the link's HEAD of
//       the staff upload id (link route) → 404; the link session on the staff route → 401.
//   SL5, CL7 (review I1) a line marked Not applicable between creation and the last byte → 409 at the finish, nothing stored,
//       no staging copy; a version that moved before the finish → 409 "changed after you opened it".
//   CL6 a line marked Not applicable → 409 in words; a PDF that does not open → CS-D1t's words at the finish, nothing stored.
// Sample people and synthetic files only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh csd1d 4436 start PLATFORM_IDENTITY=local && tsx studio/tests/check_csd1_doors.ts 4436 xr_studio_csd1d
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { staffCaseUser } from "../api/src/platform/identity/session/case-person.ts";
import { holdsKey } from "../api/src/platform/identity/catalogue.ts";
import { CASE_UPLOAD_KEY } from "../api/src/documents/staff-door.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_csd1d", NAME = DBNAME.replace(/^xr_studio_/, "");
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const OFFICER = "user-O", REP = "user-R", OTHER = "user-S", CLIENT = "user-P";
const STAFF_UPLOADS = "/api/platform/files/uploads", LINK_UPLOADS = "/api/link/files/uploads";
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };

try {
  // -------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
  if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = vv();
  /** A Sample case of sample-firm with its client and an adult partner (the person the link is for). */
  const newCase = async (tag: string) => {
    const opened = await call("POST", "/runtime/cases", { combinationId: VV, reference: `CSD1D-${tag}-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client CSD1D ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
    const id = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
    const S = (await call("POST", `/runtime/cases/${id}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, OFFICER)).body?.subject_id as string;
    for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${id}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
    return { id, P, S };
  };
  type Line = { id: string; state: string; version: number; set?: unknown; never_waivable?: boolean; document: { key: string } };
  const linesOf = async (caseId: string, subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const k = await newCase("a"), k2 = await newCase("b");
  /** The officer marks a line Not applicable (with the version they saw); true when it took. */
  const markNotApplicable = async (caseId: string, subject: string, lineId: string) => {
    const l = (await linesOf(caseId, subject)).find((x) => x.id === lineId);
    const r = await call("POST", `/runtime/checklist-lines/${lineId}/not-applicable`, { reason: "Sample: not needed for this test (CS-D1 part 2)", version: l?.version }, OFFICER);
    return r.status < 300;
  };
  const open = (ls: Line[]) => ls.filter((l) => !l.set && !l.never_waivable && ["not_requested", "requested", "rejected"].includes(l.state));
  const pLines = open(await linesOf(k.id, k.P)), p2Lines = open(await linesOf(k2.id, k2.P)), sLines = open(await linesOf(k.id, k.S)), otherCase = open(await linesOf(k2.id, k2.S));
  ok("CS-D1 part 2 setup: a Sample case of sample-firm with the principal's and the partner's open checklist lines, and a second case",
    !!VV && !!k.id && pLines.length >= 3 && sLines.length >= 3 && otherCase.length >= 1 && p2Lines.length >= 2, { VV, k, p: pLines.length, s: sLines.length, o: otherCase.length });
  const signIn = async (actor: string, firmKey = "sample-firm") => {
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email: sql(`select email from platform_staff where actor_id = '${actor}'`), secondStep: true }) });
    return ((await r.json().catch(() => ({}))) as { token?: string }).token ?? "";
  };
  const tOfficer = await signIn(OFFICER), tOther = await signIn(OTHER, "sample-solo");
  if (!tOfficer || !tOther) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

  // ------------------------------------------------------------------------------------------- the tus calls
  type R = { status: number; headers: Headers; text: string };
  const tus = async (token: string | null, method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array): Promise<R> => {
    const r = await fetch(`${BASE}${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
    return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
  };
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const meta = (m: Record<string, string>) => Object.entries(m).map(([key, v]) => `${key} ${b64(v)}`).join(",");
  const create = (base: string, token: string | null, door: string, lineId: string, size: number, m: Record<string, string> = {}, extra: Record<string, string> = {}) =>
    tus(token, "POST", base, { "upload-length": String(size), "upload-metadata": meta({ door, lineId, filename: "document.pdf", filetype: "application/pdf", ...m }), ...extra });
  const idOf = (r: R) => (r.headers.get("location") ?? "").split("/").pop() ?? "";
  const patch = (base: string, token: string, id: string, offset: number, chunk: Uint8Array) => tus(token, "PATCH", `${base}/${id}`, { "upload-offset": String(offset), "content-type": "application/offset+octet-stream" }, chunk);
  const head = (base: string, token: string, id: string) => tus(token, "HEAD", `${base}/${id}`);
  const staged = (id: string) => !!id && existsSync(join(STUDIO, "var", `isolated-${NAME}`, "upload-staging", `${id}.json`));
  const fileRows = () => Number(sql(`select count(*) from plat_file`));
  const docsOn = (lineId: string) => Number(sql(`select count(*) from case_document where checklist_line_id = '${lineId}'`));
  const stateOf = (lineId: string) => sql(`select state from checklist_line where id = '${lineId}'`);
  const pdf = (tag: string) => new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CS-D1 part 2 ${tag} ${run}`,
    ...Array.from({ length: 400 }, (_, i) => `Sample filler line ${String(i).padStart(5, "0")} so the file has two chunks (CS-D1 part 2).`)]));
  /** Create, send the first part, "drop" (a new request), HEAD for the server's offset, send the rest from there. */
  const cutAndResume = async (base: string, token: string, door: string, lineId: string, bytes: Uint8Array, m: Record<string, string> = {}) => {
    const c = await create(base, token, door, lineId, bytes.length, m), id = idOf(c), half = Math.floor(bytes.length / 2);
    const first = c.status === 201 ? await patch(base, token, id, 0, bytes.subarray(0, half)) : null;
    const h = first ? await head(base, token, id) : null, offset = Number(h?.headers.get("upload-offset") ?? -1);
    const wrong = first ? await patch(base, token, id, 0, bytes.subarray(0, 10)) : null;   // a chunk at a wrong offset
    const rest = offset === half ? await patch(base, token, id, offset, bytes.subarray(offset)) : null;
    return { c, id, first, offset, half, wrong, rest, fileId: rest?.headers.get("upload-file-id") ?? "" };
  };

  // ---------------------------------------------------------------- SL1: STAFF with a checklist line, cut and resumed
  const staffId = sql(`select id from platform_staff where actor_id = '${OFFICER}'`);
  const L1 = pLines[0], b1 = pdf("sl1"), files1 = fileRows();
  const s1 = await cutAndResume(STAFF_UPLOADS, tOfficer, "STAFF", L1.id, b1);
  ok("CS-D1 SL1 pass: the case officer's upload for a checklist line opens (201), its first half lands (204), HEAD gives the server's offset (the half), and the rest from there finishes (204) with the stored file's id",
    s1.c.status === 201 && s1.first?.status === 204 && s1.offset === s1.half && s1.rest?.status === 204 && !!s1.fileId, { c: s1.c.status, text: s1.c.text, first: s1.first?.status, offset: s1.offset, half: s1.half, rest: s1.rest?.status, restText: s1.rest?.text });
  ok("CS-D1 SL1 fail: a chunk sent at a wrong offset after the drop → 409 (nothing stored twice)", s1.wrong?.status === 409, s1.wrong?.status);
  const row1 = sql(`select door || '|' || scan_state || '|' || sha256 || '|' || key from plat_file where id = '${s1.fileId}'`);
  const d1 = sql(`select count(*) || '|' || max(sha256) || '|' || max(uploaded_by) || '|' || max(document_type) from case_document where checklist_line_id = '${L1.id}'`);
  ok("CS-D1 SL1 pass: one plat_file (STAFF, SCANNING, the original's sha256, under case-documents/<person>/<upload id>) and one case_document on the line with the same sha256, uploaded by the case user; the line is Received",
    fileRows() === files1 + 1 && row1 === `STAFF|SCANNING|${sha(b1)}|case-documents/${k.P}/${s1.id}` && d1 === `1|${sha(b1)}|${OFFICER}|${L1.document.key}` && stateOf(L1.id) === "received", { row1, d1, state: stateOf(L1.id) });
  ok("CS-D1 SL1 pass: one audit line \"uploaded\" for the document, naming the signed-in staff member (staff:<id>)",
    sql(`select count(*) || '|' || max(actor) from audit_event where action = 'uploaded' and entity = 'case document' and entity_key = (select id::text from case_document where checklist_line_id = '${L1.id}')`) === `1|staff:${staffId}`);

  // ---------------------------------------------------------------- SL2: a repeated finish stores nothing twice
  const again = await patch(STAFF_UPLOADS, tOfficer, s1.id, b1.length, new Uint8Array(0)), againHead = await head(STAFF_UPLOADS, tOfficer, s1.id);
  ok("CS-D1 SL2 fail: an empty PATCH at the end and a HEAD after the finish → the same file id, no second plat_file row, one document on the line",
    [again.headers.get("upload-file-id"), againHead.headers.get("upload-file-id")].every((x) => x === null || x === s1.fileId) && againHead.headers.get("upload-offset") === String(b1.length) && fileRows() === files1 + 1 && docsOn(L1.id) === 1,
    { again: again.status, againHead: againHead.status, ids: [again.headers.get("upload-file-id"), againHead.headers.get("upload-file-id")] });

  // ---------------------------------------------------------------- SL3: who and which line
  const L3 = pLines[1], files3 = fileRows();
  const solo = await create(STAFF_UPLOADS, tOther, "STAFF", L3.id, 1000);
  ok("CS-D1 SL3 fail: sample-solo's Owner asking to upload to a sample-firm checklist line → 404 at creation, nothing staged", solo.status === 404 && !idOf(solo) && fileRows() === files3, { status: solo.status, text: solo.text });
  const unknown = await create(STAFF_UPLOADS, tOfficer, "STAFF", "00000000-0000-4000-8000-000000000000", 1000);
  ok("CS-D1 SL3 fail: an unknown line id → 404, nothing staged", unknown.status === 404 && !idOf(unknown), unknown.status);
  const na = await markNotApplicable(k.id, k.P, pLines[2].id);
  const closed = await create(STAFF_UPLOADS, tOfficer, "STAFF", pLines[2].id, 1000);
  ok("CS-D1 SL3 fail: a line marked Not applicable → 409 in words (\"request it again before uploading. Nothing was stored.\"), nothing staged",
    na && closed.status === 409 && /request it again before uploading\. Nothing was stored\./.test(closed.text) && !idOf(closed), { na, status: closed.status, text: closed.text });
  const replace = await create(STAFF_UPLOADS, tOfficer, "STAFF", L1.id, 1000);
  ok("CS-D1 SL3 pass: a Received line takes a new file (it replaces the current one, as the multipart route) (201)", replace.status === 201, { status: replace.status, text: replace.text });
  const stale = await create(STAFF_UPLOADS, tOfficer, "STAFF", L3.id, 1000, { version: String(L3.version + 7) });
  ok("CS-D1 SL3 fail: a version other than the line's → 409 in words (\"changed after you opened it\"), nothing staged", stale.status === 409 && /changed after you opened it/.test(stale.text) && !idOf(stale), { status: stale.status, text: stale.text });
  const fresh = await create(STAFF_UPLOADS, tOfficer, "STAFF", L3.id, 1000, { version: String(L3.version) });
  ok("CS-D1 SL3 pass: the same line with the version the officer saw opens (201)", fresh.status === 201 && staged(idOf(fresh)), { status: fresh.status, text: fresh.text });

  // SL3b (labelled test data, CS-D1u DW3's way): sample-solo's Owner's sign-in bridged to a sample-firm case user. Since
  // R1.72 the person gate refuses it (staffCaseUser: linked to another firm's person), before any case or line is read.
  // Restored after.
  const soloStaff = sql(`select id from platform_staff where actor_id = '${OTHER}'`), rep2Staff = sql(`select id from platform_staff where actor_id = 'user-T'`);
  rawSql(`update platform_staff set actor_id = null where id = '${rep2Staff}'; update platform_staff set actor_id = 'user-T' where id = '${soloStaff}'`);
  const tCross = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-solo", email: sql(`select email from platform_staff where id = '${soloStaff}'`), secondStep: true }) }).then((r) => r.json()).then((j: { token?: string }) => j.token ?? "").catch(() => "");
  const filesX = fileRows(), cross = await create(STAFF_UPLOADS, tCross, "STAFF", L3.id, 1000);
  rawSql(`update platform_staff set actor_id = '${OTHER}' where id = '${soloStaff}'; update platform_staff set actor_id = 'user-T' where id = '${rep2Staff}'`);
  // R1.72: the door reads the signed-in staff member's own case user (staffCaseUser), and a case user of another firm is
  // none of theirs, so the bridged session is refused before the line is looked up (403, as check_csd1u's bridge).
  ok("CS-D1 SL3 fail (the person gate): a sample-solo session bridged to a sample-firm case user → 403 \"not linked to a case user\", nothing staged", !!tCross && cross.status === 403 && /not linked to a case user/.test(cross.text) && !idOf(cross) && fileRows() === filesX, { signedIn: !!tCross, status: cross.status, text: cross.text });
  // R1.72 (Lead 21 on #7889, labelled test data): the wall between firms with a VALID case person of sample-solo. Its Owner
  // with no actor id (as an invited person) is let in by their staff id: they pass the door's earlier gates (the upload
  // right in their firm; staffCaseUser answers a runtime case user with the case duty), so the 404 on a sample-firm line
  // is the firm wall, never the person gate. What answers it is the database's row rule (checklist_line and runtime_case:
  // firm_id = platform_session_firm(), CS-W4): the line's case read in sample-solo's firm finds nothing, before
  // Runtime.reach and before the door's own firm check (probes on #7889). The door's own check is proved by a direct call
  // in check_csd1u_staff_door.ts DW3. Restored after.
  const soloFirm = sql(`select id from platform_firm where key = 'sample-solo'`);
  rawSql(`update platform_staff set actor_id = null where id = '${soloStaff}'`);
  const soloGate = await staffCaseUser(db, soloFirm, soloStaff), soloRight = await holdsKey(db, soloFirm, soloStaff, CASE_UPLOAD_KEY);
  const tSolo = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-solo", email: sql(`select email from platform_staff where id = '${soloStaff}'`), secondStep: true }) }).then((r) => r.json()).then((j: { token?: string }) => j.token ?? "").catch(() => "");
  const filesW = fileRows(), docsW = Number(sql(`select count(*) from case_document`)), wall = await create(STAFF_UPLOADS, tSolo, "STAFF", L3.id, 1000, { version: String(L3.version) });
  rawSql(`update platform_staff set actor_id = '${OTHER}' where id = '${soloStaff}'`);
  ok("CS-D1 SL3 pass (the firm wall's person): sample-solo's Owner with no actor id passes the door's person gates (upload right; staffCaseUser: runtime, case duty, known by their staff id)",
    soloRight && !!soloGate && soloGate.area === "runtime" && (soloGate.duties as readonly string[]).includes("case") && soloGate.id === soloStaff.toLowerCase(), { soloRight, gate: soloGate && { id: soloGate.id, area: soloGate.area, duties: soloGate.duties } });
  ok("CS-D1 SL3 fail (the firm wall, the database row rule answers first): that valid sample-solo case person asking to upload to a sample-firm checklist line → 404 at creation, nothing staged or stored",
    !!tSolo && wall.status === 404 && !idOf(wall) && fileRows() === filesW && Number(sql(`select count(*) from case_document`)) === docsW, { signedIn: !!tSolo, status: wall.status, text: wall.text });

  // SL5 (review I1 on #4484): the door's check again with the bytes. A line marked Not applicable after the upload opened
  // and before its last byte → 409 in words at the finish: no plat_file row, no document, the line unchanged, the staging
  // copy gone. A version seen at creation that moved before the finish → 409 "changed after you opened it".
  const finishAfter = async (base: string, token: string, door: string, lineId: string, change: () => Promise<unknown>, m: Record<string, string> = {}) => {
    const bytes = pdf(`mid-${lineId.slice(0, 6)}`), c = await create(base, token, door, lineId, bytes.length, m), id = idOf(c), half = Math.floor(bytes.length / 2);
    const first = await patch(base, token, id, 0, bytes.subarray(0, half));
    await change();
    const rest = await patch(base, token, id, half, bytes.subarray(half));
    return { create: c.status, first: first.status, status: rest.status, text: rest.text, staged: staged(id) };
  };
  const L5 = p2Lines[0], files5a = fileRows();   // the second case's principal: lines no other step touches
  const sl5 = await finishAfter(STAFF_UPLOADS, tOfficer, "STAFF", L5.id, () => markNotApplicable(k2.id, k2.P, L5.id));
  ok("CS-D1 SL5 fail: the officer's upload for a line marked Not applicable between creation and the last byte → 409 in words at the finish; no plat_file row, no document, the line Not applicable, the staging copy gone",
    sl5.create === 201 && sl5.first === 204 && sl5.status === 409 && /request it again before uploading\. Nothing was stored\./.test(sl5.text) && fileRows() === files5a && docsOn(L5.id) === 0 && stateOf(L5.id) === "not_applicable" && !sl5.staged, sl5);
  const L5v = p2Lines[1], v5 = (await linesOf(k2.id, k2.P)).find((x) => x.id === L5v.id)!.version;
  const sl5v = await finishAfter(STAFF_UPLOADS, tOfficer, "STAFF", L5v.id, () => call("POST", `/runtime/checklist-lines/${L5v.id}/request`, { version: v5 }, OFFICER), { version: String(v5) });
  ok("CS-D1 SL5 fail: an upload opened with the line's version, the line requested before the finish → 409 \"changed after you opened it\", nothing stored",
    sl5v.create === 201 && sl5v.status === 409 && /changed after you opened it/.test(sl5v.text) && fileRows() === files5a && docsOn(L5v.id) === 0 && !sl5v.staged, sl5v);

  // ---------------------------------------------------------------- SL4: PF-F4 at the finish
  const junk = new Uint8Array(Buffer.from("MZ this is not a PDF, only a Sample of other bytes behind a .pdf name ".repeat(20)));
  const j = await create(STAFF_UPLOADS, tOfficer, "STAFF", L3.id, junk.length), jp = await patch(STAFF_UPLOADS, tOfficer, idOf(j), 0, junk);
  ok("CS-D1 SL4 fail: bytes of no allowed kind behind a .pdf name → PF-F4's words at the finish (\"Nothing was stored.\"), no plat_file row, no document, the line unchanged",
    j.status === 201 && jp.status >= 400 && jp.status < 500 && /Nothing was stored\./.test(jp.text) && fileRows() === files3 && docsOn(L3.id) === 0 && stateOf(L3.id) === L3.state, { create: j.status, status: jp.status, text: jp.text });

  // ---------------------------------------------------------------- the partner's own link (C6.16), a session
  const A = `partner.csd1d.${run}@example.com`;
  const sent = await call("POST", `/runtime/cases/${k.id}/people/${k.S}/link`, { address: A }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  // The demo inbox's copy is written in the send's own transaction (person-link.ts), so it is there when the call answers.
  const token = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = (await call("POST", "/link/code", { token, code }, null)).body?.session as string ?? "";
  ok("CS-D1 CL setup: the partner's own link is sent, opened with its code, and gives a session", sent.status < 300 && !!token && !!code && !!session, { sent: sent.status, token: !!token, code: !!code });

  // ---------------------------------------------------------------- CL3: no session, simulated person, consent first
  const C1 = sLines[0], files5 = fileRows();
  const none = await create(LINK_UPLOADS, null, "CLIENT_LINK", C1.id, 1000);
  ok("CS-D1 CL3 fail: no session on the link route → 401, nothing staged", none.status === 401 && !idOf(none) && fileRows() === files5, { status: none.status, text: none.text });
  const simulated = await create(LINK_UPLOADS, session, "CLIENT_LINK", C1.id, 1000, {}, { "x-actor": CLIENT });
  ok("CS-D1 CL3 fail: a simulated person (x-actor) on the link route → 400, nothing staged", simulated.status === 400 && !idOf(simulated), simulated.status);
  const staffOnLink = await create(LINK_UPLOADS, tOfficer, "CLIENT_LINK", C1.id, 1000);
  ok("CS-D1 CL3 fail: a staff token on the link route → 401, nothing staged", staffOnLink.status === 401 && !idOf(staffOnLink), staffOnLink.status);
  const early = await create(LINK_UPLOADS, session, "CLIENT_LINK", C1.id, 1000);
  ok("CS-D1 CL3 fail: before the person has read who sees their answers → 403 in words, nothing staged", early.status === 403 && /Read who sees your answers first/.test(early.text) && !idOf(early), { status: early.status, text: early.text });
  const consent = await tus(session, "POST", "/api/link/consent");
  ok("CS-D1 CL3 pass: the person reads who sees their answers (consent 200)", consent.status === 200, consent.status);

  // ---------------------------------------------------------------- CL1: the person's own line, cut and resumed
  const c1b = pdf("cl1");
  const c1 = await cutAndResume(LINK_UPLOADS, session, "CLIENT_LINK", C1.id, c1b);
  ok("CS-D1 CL1 pass: the person's upload for their own line opens (201) with a Location under the link's route, its first half lands, HEAD gives the half, the rest finishes (204) with the file's id",
    c1.c.status === 201 && (c1.c.headers.get("location") ?? "").startsWith(`${LINK_UPLOADS}/`) && c1.first?.status === 204 && c1.offset === c1.half && c1.rest?.status === 204 && !!c1.fileId,
    { c: c1.c.status, text: c1.c.text, loc: c1.c.headers.get("location"), first: c1.first?.status, offset: c1.offset, rest: c1.rest?.status, restText: c1.rest?.text });
  ok("CS-D1 CL1 fail: a chunk at a wrong offset after the drop → 409", c1.wrong?.status === 409, c1.wrong?.status);
  const crow = sql(`select door || '|' || scan_state || '|' || sha256 || '|' || key from plat_file where id = '${c1.fileId}'`);
  const cd = sql(`select count(*) || '|' || max(sha256) || '|' || max(uploaded_by) from case_document where checklist_line_id = '${C1.id}'`);
  ok("CS-D1 CL1 pass: one plat_file (CLIENT_LINK, SCANNING, the original's sha256, under case-documents/<person>/<upload id>) and one case_document on the line uploaded by person:<subject>; the line is Received",
    fileRows() === files5 + 1 && crow === `CLIENT_LINK|SCANNING|${sha(c1b)}|case-documents/${k.S}/${c1.id}` && cd === `1|${sha(c1b)}|person:${k.S}` && stateOf(C1.id) === "received", { crow, cd, state: stateOf(C1.id) });
  ok("CS-D1 CL1 pass: one audit line \"uploaded\", by person:<subject>, in the person's own words (\"(own link) uploaded\")",
    /^1\|person:.*\|The .* \(own link\) uploaded/.test(sql(`select count(*) || '|' || max(actor) || '|' || max(summary) from audit_event where action = 'uploaded' and entity = 'case document' and entity_key = (select id::text from case_document where checklist_line_id = '${C1.id}')`)));

  // ---------------------------------------------------------------- CL2: a repeated finish
  const cAgain = await patch(LINK_UPLOADS, session, c1.id, c1b.length, new Uint8Array(0)), cHead = await head(LINK_UPLOADS, session, c1.id);
  ok("CS-D1 CL2 fail: an empty PATCH at the end and a HEAD → the same file id, no second plat_file row, one document on the line",
    [cAgain.headers.get("upload-file-id"), cHead.headers.get("upload-file-id")].every((x) => x === null || x === c1.fileId) && fileRows() === files5 + 1 && docsOn(C1.id) === 1, { again: cAgain.status, head: cHead.status });

  // ---------------------------------------------------------------- CL4: only the link's own lines
  const files6 = fileRows();
  const principals = await create(LINK_UPLOADS, session, "CLIENT_LINK", pLines[2].id, 1000);
  ok("CS-D1 CL4 fail: the partner's link asking for the principal's line on the same case → 404, nothing staged", principals.status === 404 && !idOf(principals) && fileRows() === files6, { status: principals.status, text: principals.text });
  const elsewhere = await create(LINK_UPLOADS, session, "CLIENT_LINK", otherCase[0].id, 1000);
  ok("CS-D1 CL4 fail: a line on another case → 404, nothing staged", elsewhere.status === 404 && !idOf(elsewhere), { status: elsewhere.status, text: elsewhere.text });
  const own = await create(LINK_UPLOADS, session, "CLIENT_LINK", sLines[1].id, 1000);
  ok("CS-D1 CL4 pass: the partner's own other line opens (201)", own.status === 201 && staged(idOf(own)), { status: own.status, text: own.text });

  // ---------------------------------------------------------------- CL5: the walls between doors and sessions
  const staffHead = await head(STAFF_UPLOADS, tOfficer, idOf(own)), linkHead = await head(LINK_UPLOADS, session, idOf(fresh));
  ok("CS-D1 CL5 fail: the staff officer's HEAD of the link's upload id → 404; the link's HEAD of a staff upload id → 404", staffHead.status === 404 && linkHead.status === 404, { staffHead: staffHead.status, linkHead: linkHead.status });
  const linkOnStaff = await create(STAFF_UPLOADS, session, "CLIENT_LINK", sLines[1].id, 1000);
  ok("CS-D1 CL5 fail: the link session on the staff route → 401, nothing staged", linkOnStaff.status === 401 && !idOf(linkOnStaff), linkOnStaff.status);
  const doorSwap = await create(LINK_UPLOADS, session, "STAFF", sLines[1].id, 1000);
  ok("CS-D1 CL5 fail: the link session naming the STAFF door → 404, nothing staged", doorSwap.status === 404 && !idOf(doorSwap), doorSwap.status);

  // CL7 (review I1 on #4484): the CLIENT_LINK door's check again with the bytes: the officer marks the person's line Not
  // applicable between creation and the last byte → 409 in words, nothing stored, the line unchanged, no staging copy.
  const C7 = sLines[1], files7 = fileRows();
  const cl7 = await finishAfter(LINK_UPLOADS, session, "CLIENT_LINK", C7.id, () => markNotApplicable(k.id, k.S, C7.id));
  ok("CS-D1 CL7 fail: the person's upload for a line the officer marks Not applicable before the last byte → 409 in words at the finish; no plat_file row, no document, the line Not applicable, the staging copy gone",
    cl7.create === 201 && cl7.first === 204 && cl7.status === 409 && /request it again before uploading/.test(cl7.text) && fileRows() === files7 && docsOn(C7.id) === 0 && stateOf(C7.id) === "not_applicable" && !cl7.staged, cl7);

  // ---------------------------------------------------------------- CL6: the line's state and CS-D1t
  const naS = stateOf(sLines[1].id) === "not_applicable";   // marked by the officer in CL7
  const recv = await create(LINK_UPLOADS, session, "CLIENT_LINK", sLines[1].id, 1000);
  ok("CS-D1 CL6 fail: the person's line marked Not applicable by the officer → 409 in words at creation, nothing staged", naS && recv.status === 409 && /request it again before uploading/.test(recv.text) && !idOf(recv), { naS, status: recv.status, text: recv.text });
  const broken = new Uint8Array(Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.from("Sample bytes of a PDF that does not open (CS-D1 part 2)\n".repeat(30))]));
  const bc = await create(LINK_UPLOADS, session, "CLIENT_LINK", sLines[2].id, broken.length), bp = await patch(LINK_UPLOADS, session, idOf(bc), 0, broken);
  ok("CS-D1 CL6 fail: a PDF that does not open → refused at the finish in words (\"Nothing was stored.\"), no plat_file row, no document, the line unchanged",
    bc.status === 201 && bp.status >= 400 && bp.status < 500 && /Nothing was stored\./.test(bp.text) && fileRows() === files6 && docsOn(sLines[2].id) === 0 && stateOf(sLines[2].id) === sLines[2].state, { create: bc.status, text: bc.text, status: bp.status, ptext: bp.text });
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
