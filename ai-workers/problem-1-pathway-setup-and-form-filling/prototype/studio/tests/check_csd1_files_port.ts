// CS-D1 part 1 (Release 1 rows R1.64, R1.66; brief design/briefs/CS-D1.md part 1, named cases DW1-DW6; QA-819): case
// documents stored through FilesPort under their case's firm, read through it and PF-F3's scan gate, the backfill of
// firm_id, and the move tool. Each case has a pass and a fail. No model call (US$0). Values Sample.
// Run (an isolated copy, never :4400):
//   zsh studio/tools/isolated.sh csd1 4481 start && tsx studio/tests/check_csd1_files_port.ts 4481 xr_studio_csd1
//   (then zsh studio/tools/isolated.sh csd1 4481 stop; the form run-suites.sh parses, LR-110)
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4481), process.argv[3] ?? "xr_studio_csd1"], NAME = DBNAME.replace(/^xr_studio_/, "");
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), VARDIR = join(STUDIO, "var", `isolated-${NAME}`);
const FILES = join(VARDIR, "front-office-files"), WS = join(VARDIR, "workspaces", "demo");
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const PSQL = "/opt/homebrew/opt/postgresql@18/bin/psql", URL = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
/** A script in one psql session; answers its output and its error text. */
const psql = (script: string) => { const r = spawnSync(PSQL, [URL, "-qAt", "-v", "ON_ERROR_STOP=1"], { input: script, encoding: "utf8" }); return { out: r.stdout.trim(), err: r.stderr.trim(), code: r.status }; };
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", SOLO = "user-S", CLIENT = "user-P", TYPE = "letter_of_invitation";
const fx = (n: string) => new Uint8Array(readFileSync(join(STUDIO, "tests", "fixtures", "file-types", n)));
const pdf = (n: string) => new Uint8Array(textPdf([`SYNTHETIC SPECIMEN - CS-D1 ${n}`, run]));

// ---- setup: one Sample case in each Sample firm --------------------------------------------------------------------------
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const open = async (actor: string, rep: string, officers: string[]) => (await call("POST", "/runtime/cases", { combinationId: vv(), reference: `CSD1-${actor}-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client CSD1 ${run}` }, representative: rep, caseOfficers: officers }, actor)).body?.id as string;
const caseA = await open(OFFICER, REP, [OFFICER]), caseB = await open(SOLO, SOLO, [SOLO]);
const subjectOf = async (caseId: string, actor: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, actor)).body?.people ?? [])[0]?.subject as string;
const A = await subjectOf(caseA, OFFICER), B = await subjectOf(caseB, SOLO);
const firmA = sql(`select firm_id from runtime_case where id = '${caseA}'`), firmB = sql(`select firm_id from runtime_case where id = '${caseB}'`);
ok("setup: a Sample case in each Sample firm (two firms)", !!caseA && !!caseB && !!A && !!B && !!firmA && !!firmB && firmA !== firmB, { caseA, caseB, firmA, firmB });

/** The multipart case-level upload (no checklist line). */
const up = async (caseId: string, subjectId: string, name: string, bytes: Uint8Array, actor = OFFICER) => {
  const fd = new FormData(); fd.append("subjectId", subjectId); fd.append("documentType", TYPE); fd.append("file", new Blob([new Uint8Array(bytes)]), name);
  const res = await fetch(`http://127.0.0.1:${PORT}/api/runtime/cases/${caseId}/documents`, { method: "POST", headers: { "x-actor": actor }, body: fd });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const read = async (id: string, actor = OFFICER) => { const r = await fetch(`http://127.0.0.1:${PORT}/api/runtime/documents/${id}/file`, { headers: { "x-actor": actor } }); return { status: r.status, bytes: new Uint8Array(await r.arrayBuffer()) }; };
const fileOf = (firm: string, key: string) => join(FILES, firm, key);
const keysUnder = (firm: string, subject: string) => { const d = join(FILES, firm, "case-files", subject); return existsSync(d) ? readdirSync(d).filter((f) => !/\.(meta|tmp)$/.test(f)).length : 0; };
const rows = (subject: string) => Number(sql(`select count(*) from case_document where subject_id = '${subject}'`));

// ---- DW2: stored under the case's firm; another firm's id reads 404 --------------------------------------------------
const bytesA = pdf("DW2 firm A");
const u1 = await up(caseA, A, "letter.pdf", bytesA);
const d1 = u1.body?.document?.id as string, key1 = sql(`select storage_key from case_document where id = '${d1}'`);
ok("CS-D1 DW2 pass: an upload stores under <root>/<firm id>/case-files/<subject>/<document>.pdf of the case's firm, the row naming that firm and key",
  u1.status === 201 && key1 === `case-files/${A}/${d1}.pdf` && sql(`select firm_id from case_document where id = '${d1}'`) === firmA && sql(`select path is null from case_document where id = '${d1}'`) === "t"
  && existsSync(fileOf(firmA, key1)) && sha(readFileSync(fileOf(firmA, key1))) === sha(bytesA), { status: u1.status, key1 });
const uB = await up(caseB, B, "letter-b.pdf", pdf("DW2 firm B"), SOLO);   // a document in the other firm too (DW1 counts both)
const other = await read(d1, SOLO);
ok("CS-D1 DW2 fail: the same document id read by the other Sample firm is 404 (\"No such document.\"), nothing under its folder, firm A's file unchanged",
  uB.status === 201 && other.status === 404 && !existsSync(fileOf(firmB, key1)) && sha(readFileSync(fileOf(firmA, key1))) === sha(bytesA), other.status);

// ---- DW3: a changed file answers 409; the unaltered one reads 200 with the same bytes ------------------------------------
const u2 = await up(caseA, A, "letter2.pdf", pdf("DW3 to alter")), d2 = u2.body?.document?.id as string, key2 = sql(`select storage_key from case_document where id = '${d2}'`);
const same = await read(d1);
ok("CS-D1 DW3 pass: an unaltered file reads 200 with the same bytes", same.status === 200 && sha(same.bytes) === sha(bytesA), same.status);
chmodSync(fileOf(firmA, key2), 0o644); writeFileSync(fileOf(firmA, key2), pdf("DW3 altered on disk"));
const changed = await fetch(`http://127.0.0.1:${PORT}/api/runtime/documents/${d2}/file`, { headers: { "x-actor": OFFICER } });
ok("CS-D1 DW3 fail: a file altered in the store answers 409 in today's words", changed.status === 409 && /changed on disk since it was uploaded/.test(await changed.text()), changed.status);

// ---- DW4: PF-F4's check; nothing stored on a refusal ---------------------------------------------------------------------
const before = { rows: rows(A), keys: keysUnder(firmA, A) };
const exe = new TextEncoder().encode("MZ\x90\0\x03\0\0\0\x04\0\0\0This program cannot be run in DOS mode.");
const big = new Uint8Array(25 * 1024 * 1024 + 1); big.set(pdf("big"));
const PNG = fx("sample.png"), bigPng = new Uint8Array(10 * 1024 * 1024 + 1); bigPng.set(PNG);
const whole = pdf("DW4 whole"), cut = whole.slice(0, Math.floor(whole.length / 2));
const refused = [await up(caseA, A, "invoice.pdf", exe), await up(caseA, A, "big.pdf", big), await up(caseA, A, "big.png", bigPng), await up(caseA, A, "cut.pdf", cut)];
ok("CS-D1 DW4 fail: an .exe renamed .pdf, a 25 MB + 1 byte PDF, a 10 MB + 1 byte PNG and a truncated PDF are refused; no row and no key is stored",
  refused.every((r) => r.status >= 400 && r.status < 500) && /damaged|could not be opened/i.test(JSON.stringify(refused[3].body)) && rows(A) === before.rows && keysUnder(firmA, A) === before.keys,
  refused.map((r) => r.status));
const jpg = await up(caseA, A, "photo.png", fx("sample.jpg")), dj = jpg.body?.document?.id as string;
const okPdf = await up(caseA, A, "whole.pdf", whole);
ok("CS-D1 DW4 pass: a JPEG named .png is stored as image/jpeg with a .jpg name and key; a whole PDF passes",
  jpg.status === 201 && sql(`select media_type from case_document where id = '${dj}'`) === "image/jpeg" && /\.jpg$/.test(sql(`select file_name from case_document where id = '${dj}'`)) && sql(`select storage_key from case_document where id = '${dj}'`).endsWith(".jpg") && okPdf.status === 201,
  { jpg: jpg.status, pdf: okPdf.status });

// ---- DW6: two uploads of one type keep both; the old one readable by its id ----------------------------------------------
const versions = Number(sql(`select count(*) from case_document where subject_id = '${A}' and document_type = '${TYPE}'`)), current = Number(sql(`select count(*) from case_document where subject_id = '${A}' and document_type = '${TYPE}' and current`));
const old = await read(d1);
ok("CS-D1 DW6 pass: every upload of one type for one person is kept (one current), the first one still readable by its id", versions === 4 && current === 1 && old.status === 200 && sha(old.bytes) === sha(bytesA), { versions, current, old: old.status });
ok("CS-D1 DW6 fail: an unknown document id is 404 in the same words", (await read(randomUUID())).status === 404);

// ---- QA-819: a read goes through PF-F3's gate: 409 while SCANNING, 410 once QUARANTINED ----------------------------------
const u3 = await up(caseA, A, "scan.pdf", pdf("QA-819")), d3 = u3.body?.document?.id as string, k3 = sql(`select storage_key from case_document where id = '${d3}'`);
// SCAN-MULTIPART: the route writes the file's scan record itself (and scans it at once); set back to SCANNING, as before
// its scanner answered (only the scan columns may change, plat_file_write).
const reg = psql(`select set_config('app.firm_id', '${firmA}', false);
update plat_file set scan_state = 'SCANNING', scanned_at = null, signature_name = null where firm_id = '${firmA}' and key = '${k3}' and door = 'STAFF';`);
const scanning = await fetch(`http://127.0.0.1:${PORT}/api/runtime/documents/${d3}/file`, { headers: { "x-actor": OFFICER } }), sw = await scanning.text();
ok("QA-819 pass: a case document whose file is SCANNING answers 409 \"Still being checked\" (the gate inside FilesPort)", reg.code === 0 && scanning.status === 409 && /Still being checked/.test(sw), { reg: reg.err.slice(0, 200), status: scanning.status });
const q = psql(`select set_config('app.firm_id', '${firmA}', false);
update plat_file set scan_state = 'QUARANTINED', scanned_at = now() where firm_id = '${firmA}' and key = '${k3}';`);
const quarantined = await fetch(`http://127.0.0.1:${PORT}/api/runtime/documents/${d3}/file`, { headers: { "x-actor": OFFICER } }), qw = await quarantined.text();
ok("QA-819 fail: a case document whose file is QUARANTINED answers 410 \"Removed: unsafe file\", never its bytes", q.code === 0 && quarantined.status === 410 && /Removed: unsafe file/.test(qw) && !qw.includes("CS-D1"), { q: q.err.slice(0, 200), status: quarantined.status });

// ---- DW5: the move tool ---------------------------------------------------------------------------------------------------
/** An old row (before this part): its file at var/workspaces/demo/<path>, no storage_key. */
const oldRow = (bytes: Uint8Array | null) => {
  const id = randomUUID(), rel = `people/${A}/documents/${id}.pdf`;
  if (bytes) { mkdirSync(join(WS, "people", A, "documents"), { recursive: true }); writeFileSync(join(WS, rel), bytes); }
  const b = bytes ?? pdf("missing");
  sql(`insert into case_document (id, workspace_id, subject_id, document_type, file_name, media_type, size_bytes, sha256, path, current, superseded_at, uploaded_by, firm_id)
       select '${id}', workspace_id, subject_id, '${TYPE}', 'old.pdf', 'application/pdf', ${b.length}, '${sha(b)}', '${rel}', false, now(), 'user-O', firm_id from case_document where id = '${d1}'`);
  return id;
};
const tool = () => { const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tools", "csd1-move-documents.ts")],
  { encoding: "utf8", env: { ...process.env, DATABASE_URL: URL, STUDIO_VAR: VARDIR, PLATFORM_ENVIRONMENT: "local" } }); return { code: r.status, out: `${r.stdout}${r.stderr}`.trim() }; };
const oldBytes = pdf("DW5 old file"), o1 = oldRow(oldBytes);
const t1 = tool(), t2 = tool(), mk = sql(`select storage_key from case_document where id = '${o1}'`);
const moved = await read(o1);
ok("CS-D1 DW5 pass: the move tool moves an old row's file and sets storage_key (then it reads through FilesPort); run twice it moves nothing",
  t1.code === 0 && /moved 1, already \d+, missing 0, changed 0, failed 0/.test(t1.out) && mk === `case-files/${A}/${o1}.pdf` && sha(readFileSync(fileOf(firmA, mk))) === sha(oldBytes) && moved.status === 200
  && t2.code === 0 && /^moved 0, /.test(t2.out.split("\n").pop() ?? ""), { t1: t1.out.slice(-200), t2: t2.out.slice(-200), moved: moved.status });
const o2 = oldRow(null), t3 = tool();
ok("CS-D1 DW5 fail: an old row whose file is missing makes the tool exit 1 with the id named", t3.code === 1 && t3.out.includes(o2) && /missing 1/.test(t3.out), t3.out.slice(-300));
sql(`delete from case_document where id = '${o2}'`);
// PR #4741 review (Copilot, move tool): a database holding two workspaces. A row of the other workspace whose relative path
// also exists, with other bytes, in this workspace's folder: the tool reads the ROW's workspace folder, never this one.
const otherKey = `csd1w${run}`.slice(0, 30), otherWs = sql(`insert into workspace (id, key, label) values (gen_random_uuid(), '${otherKey}', 'CS-D1 Sample second workspace') returning id`);
const wsBytes = pdf("DW5 other workspace"), o3 = randomUUID(), rel3 = `people/${A}/documents/${o3}.pdf`;
mkdirSync(join(VARDIR, "workspaces", otherKey, "people", A, "documents"), { recursive: true }); writeFileSync(join(VARDIR, "workspaces", otherKey, rel3), wsBytes);
mkdirSync(join(WS, "people", A, "documents"), { recursive: true }); writeFileSync(join(WS, rel3), pdf("DW5 same path, this workspace"));
sql(`insert into case_document (id, workspace_id, subject_id, document_type, file_name, media_type, size_bytes, sha256, path, current, superseded_at, uploaded_by, firm_id)
     select '${o3}', '${otherWs}', subject_id, '${TYPE}', 'old.pdf', 'application/pdf', ${wsBytes.length}, '${sha(wsBytes)}', '${rel3}', false, now(), 'user-O', firm_id from case_document where id = '${d1}'`);
const t4 = tool(), k4 = sql(`select storage_key from case_document where id = '${o3}'`);
ok("CS-D1 DW5 pass (review, two workspaces): a row of another workspace is moved from ITS workspace's folder (its bytes, not this workspace's file at the same path)",
  t4.code === 0 && /moved 1, .*changed 0, failed 0/.test(t4.out) && k4 === `case-files/${A}/${o3}.pdf` && sha(readFileSync(fileOf(firmA, k4))) === sha(wsBytes), t4.out.slice(-200));
const o4 = randomUUID(), b4 = pdf("DW5 no folder");
sql(`insert into case_document (id, workspace_id, subject_id, document_type, file_name, media_type, size_bytes, sha256, path, current, superseded_at, uploaded_by, firm_id)
     select '${o4}', '${otherWs}', subject_id, '${TYPE}', 'old.pdf', 'application/pdf', ${b4.length}, '${sha(b4)}', 'people/${A}/documents/${o4}.pdf', false, now(), 'user-O', firm_id from case_document where id = '${d1}'`);
mkdirSync(join(WS, "people", A, "documents"), { recursive: true }); writeFileSync(join(WS, "people", A, "documents", `${o4}.pdf`), b4);   // the same bytes, but in THIS workspace only
const t5 = tool();
ok("CS-D1 DW5 fail (review, two workspaces): a row whose file is only in another workspace's folder is missing (exit 1, id named), never taken from there",
  t5.code === 1 && t5.out.includes(o4) && /missing 1/.test(t5.out) && sql(`select storage_key is null from case_document where id = '${o4}'`) === "t", t5.out.slice(-300));
sql(`delete from case_document where id in ('${o3}', '${o4}')`);

// ---- PR #4741 review (Copilot, f-c06e9a1a): the multipart routes are under PF-15's plan storage limit, as the rail is ----
const planA = sql(`select plan_id from platform_subscription where firm_id = '${firmA}' and status <> 'ENDED'`);
const limitBefore = sql(`select limit_value from platform_plan_limit where plan_id = '${planA}' and metric = 'STORAGE_MB'`);
const overBefore = sql(`select count(*) from platform_storage_over where firm_id = '${firmA}'`);
const hard = psql(`select set_config('app.firm_id', '${firmA}', false);
update platform_plan_limit set limit_value = 0 where plan_id = '${planA}' and metric = 'STORAGE_MB';
insert into platform_storage_over (firm_id, first_over_at, used_bytes, limit_mb) values ('${firmA}', now() - interval '20 days', 1, 0)
  on conflict (firm_id) do update set first_over_at = now() - interval '20 days', back_under_at = null;`);
const lim0 = { rows: rows(A), keys: keysUnder(firmA, A) };
const overUp = await up(caseA, A, "over.pdf", pdf("over the limit"));
ok("CS-D1 storage fail (review): a firm 14 days over its plan storage limit is refused on the multipart route as on the rail (409 PLAN_LIMIT_REACHED storage_mb); no row, no key",
  hard.code === 0 && overUp.status === 409 && overUp.body?.code === "PLAN_LIMIT_REACHED" && overUp.body?.metric === "storage_mb" && rows(A) === lim0.rows && keysUnder(firmA, A) === lim0.keys, { hard: hard.err, status: overUp.status, body: overUp.body });
psql(`select set_config('app.firm_id', '${firmA}', false);
update platform_plan_limit set limit_value = ${limitBefore || "null"} where plan_id = '${planA}' and metric = 'STORAGE_MB';
${overBefore === "0" ? `delete from platform_storage_over where firm_id = '${firmA}';` : `update platform_storage_over set back_under_at = now() where firm_id = '${firmA}';`}`);
const underUp = await up(caseA, A, "under.pdf", pdf("under the limit"));
ok("CS-D1 storage pass (review): with the limit back, the same upload is stored (201)", underUp.status === 201, underUp.status);

// ---- DW1: the migration's backfill (re-run inside a transaction that is rolled back) ---------------------------------------
const mig = readFileSync(join(STUDIO, "prisma", "migrations", "20261203100000_evidence__csd1_case_document_store", "migration.sql"), "utf8");
const block = /DO \$csd1\$[\s\S]*?END \$csd1\$;/.exec(mig)![0];
const total = Number(sql("select count(*) from case_document")), firms = sql("select count(distinct firm_id) from case_document");
const back = psql(`begin;
alter table case_document alter column firm_id drop not null;
alter table case_document disable trigger case_cases_firm_fixed, disable trigger case_evidence_firm_fill;   -- CS-W2 evidence: a firm never changes and is refilled from the person; both set aside to re-run CS-D1's backfill
update case_document set firm_id = null;
${block}
select count(*) || ' ' || count(*) filter (where d.firm_id is not null and d.firm_id = (select min(p.firm_id::text)::uuid from case_participant p where p.subject_id = d.subject_id)) from case_document d;
rollback;`);
const [all, matched] = (back.out.split("\n").pop() ?? "").split(" ").map(Number);
ok("CS-D1 DW1 pass: the backfill gives every existing case_document the firm of its case (counted against the rows, both Sample firms present)",
  back.code === 0 && total > 0 && all === total && matched === total && Number(firms) === 2 && sql(`select count(*) from case_document where firm_id = '${firmA}'`) !== "0", { total, all, matched, firms, err: back.err.slice(0, 200) });
const orphan = psql(`begin;
alter table case_document alter column firm_id drop not null;
alter table case_document disable trigger case_cases_firm_fixed, disable trigger case_evidence_firm_fill;   -- CS-W2 evidence: a firm never changes and is refilled from the person; both set aside to re-run CS-D1's backfill
update case_document set firm_id = null;
with s as (insert into answer_subject (id, workspace_id, party_id, subject_kind, label) select gen_random_uuid(), workspace_id, party_id, subject_kind, 'Orphan (CS-D1 DW1)' from answer_subject where id = '${A}' returning id)
update case_document set subject_id = (select id from s) where id = '${d1}';
${block}
rollback;`);
ok("CS-D1 DW1 fail: a row whose person is on no case stops the migration with its id listed", orphan.code !== 0 && orphan.err.includes("CS-D1 part 1 stopped") && orphan.err.includes(d1) && /on no case/.test(orphan.err), orphan.err.slice(0, 300));
ok("CS-D1 DW1 (data): after the rollback nothing changed (no empty firm)", sql("select count(*) from case_document where firm_id is null") === "0" && sql(`select subject_id from case_document where id = '${d1}'`) === A);

// ---- PR #4741 review: the store's own failures (no server: the port's fake) ------------------------------------------------
{
  const { fakeFiles } = await import("../ports/files.ts");
  const { readCaseFile, caseFileBytes, CaseFileUnreadable, withStoredCaseFile, CHANGED_WORDS } = await import("../api/src/documents/store.ts");
  const { FileStillChecking } = await import("../api/src/platform/files/scan/gate.ts");
  const firm = randomUUID(), subject = randomUUID(), body = pdf("unit");
  const status = (e: unknown) => (e as { getStatus?: () => number }).getStatus?.();
  const said = (e: unknown) => JSON.stringify((e as { getResponse?: () => unknown }).getResponse?.() ?? String(e));
  const breaking = (err: Error) => ({ ...fakeFiles(), get: async () => { throw err; } });
  const row = { firmId: firm, storageKey: `case-files/${subject}/x.pdf`, path: null, sha256: sha(body) };
  const integrity = await readCaseFile(breaking(Object.assign(new Error("IntegrityMismatch"), { name: "S3FilesError" })), row).then(() => null, (e: unknown) => e);
  const checking = await readCaseFile(breaking(new FileStillChecking()), row).then(() => null, (e: unknown) => e);
  const forCheck = await caseFileBytes(breaking(new Error("damaged")), row).then(() => "read", (e: unknown) => e instanceof CaseFileUnreadable ? "unreadable" : "other");
  ok("review f-d7ef7489 fail: a store read that throws (S3's IntegrityMismatch) answers 409 in the changed words, never a 500; \"check unchanged\" sees it as unreadable (found changed)",
    status(integrity) === 409 && said(integrity).includes(CHANGED_WORDS.slice(0, 30)) && forCheck === "unreadable", { status: status(integrity), forCheck });
  ok("review f-d7ef7489 pass: the scan gate's own refusal passes through as it is (409 Still being checked)", status(checking) === 409 && /Still being checked/.test(said(checking)), said(checking).slice(0, 120));
  const store = fakeFiles();
  const refused = await withStoredCaseFile(store, firm, subject, "pdf", body, "application/pdf", async () => { throw new Error("the line changed"); }).then(() => null, (e: unknown) => e);
  let kept = "";
  const done = await withStoredCaseFile(store, firm, subject, "pdf", body, "application/pdf", async (st) => { kept = st.key; return st.docId; });
  ok("review f-80afba2b / f-ff5030db fail: a write that throws after the put deletes the key it put (no bytes left in the firm's storage), the error goes on",
    refused instanceof Error && (refused as Error).message === "the line changed" && store.count === 1 && await store.usedBytes(firm) === body.length, { count: store.count });
  ok("review f-80afba2b pass: a write that succeeds keeps its key, named by the document id the write got", !!done && kept === `case-files/${subject}/${done}.pdf` && await store.exists(firm, kept));
}

process.exit(summary() ? 1 : 0);
