// CS-D1 part 3 (R1.64, R1.66; AG-9-21, AG-9-55): the link page's read of a person's own documents, the scan words on the
// checklist, and DW9 (the re-upload ask), a pass and a fail each, on an isolated copy of the app (its own database and
// port, never :4400) with the local staff sign-in and the reference app's stand-in scanner (EICAR only):
//   L1  no session → 401; before the person has read who sees their answers → 403 in words.
//   L2  after it: 200 with the person's own lines only (none of the principal's), each with takes_file and its version.
//   SW1 a clean upload through the STAFF door reads, on the staff checklist, "Checking for viruses…" while scanning and no
//       scan words once CLEAN; the link reads "Uploaded ✓" for the person's own clean file.
//   DW9 a PDF holding the EICAR test string, uploaded through the person's own link, is QUARANTINED: the document row is
//       kept, its line keeps its state (Received), staff read "Removed — infected file", the link reads the re-upload
//       words, the file answers 410, and exactly one re-upload email to the person's link address is in the outbox (its
//       key the file's id, its words naming the document type, never the file name or the signature).
//   DW9 fail: a clean file queues no re-upload email.
//   AA1-AA9 (askAgain, unit; AA8 a line the link page no longer offers asks nothing; AA9 a suppressed send is not an ask; AA6 a send that throws answers not-sent at its savepoint; AA7 no line, no ask): a key that is no case document asks nothing; a person with no link asks nothing; an
//       accepted link's address is preferred to a newer unaccepted one; an address MessagePort would refuse is not sent; the key is the file's, so a repeated event is the
//       same message (MessagePort's idempotency).
// Sample people and synthetic files only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh csd1p3 4437 start PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_csd1_part3.ts 4437 xr_studio_csd1p3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { askAgain, REUPLOAD_SUBJECT, reuploadKey } from "../api/src/documents/reupload-ask.ts";
import { EICAR } from "../ports/scan.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4437), DBNAME = process.argv[3] ?? "xr_studio_csd1p3";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P";
const STAFF_UPLOADS = "/api/platform/files/uploads", LINK_UPLOADS = "/api/link/files/uploads";
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------- AA: askAgain, as a unit
{
  const sent: { address: string; key: string; text: string; subject: string }[] = [];
  const msg = { send: async (_tx: unknown, m: { address: string; idempotencyKey: string; content: { text: string; subject: string } }) => { sent.push({ address: m.address, key: m.idempotencyKey, text: m.content.text, subject: m.content.subject }); return { outboxId: "x", state: "QUEUED", reason: null, repeated: false }; } };
  const stmts: string[] = [];
  const tx = (doc: unknown, links: unknown[]) => ({ caseDocument: { findFirst: async () => doc }, personLink: { findMany: async () => links }, $executeRawUnsafe: async (q: string) => { stmts.push(q); return 0; } }) as never;
  const e = { fileId: "11111111-1111-4111-8111-111111111111", firmId: "22222222-2222-4222-8222-222222222222", door: "CLIENT_LINK" as const, key: "case-documents/x/y", signatureName: "EICAR-Test-File" };
  const name = async () => "Passport (Sample)";
  const open = async () => true;
  const r1 = await askAgain(tx(null, []), e, msg as never, name, open);
  ok("CS-D1 AA1 fail: a key that is no case document asks nothing", r1 === "not-a-case-document" && sent.length === 0, r1);
  const r2 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, []), e, msg as never, name, open);
  ok("CS-D1 AA2 fail: a person with no link (no address in the case's records) is not emailed", r2 === "no-address" && sent.length === 0, r2);
  const r3 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "new@example.com", acceptedAt: null }, { address: "kept@example.com", acceptedAt: new Date() }]), e, msg as never, name, open);
  ok("CS-D1 AA3 pass: asked once, to the accepted link's address (not a newer unaccepted one), naming the type in words, never the file name or signature",
    r3 === "asked" && sent.length === 1 && sent[0].address === "kept@example.com" && sent[0].subject === REUPLOAD_SUBJECT && sent[0].text.includes("Passport (Sample)") && !/EICAR|case-documents|passport\b/.test(sent[0].text), sent);
  const r5 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "not an address", acceptedAt: new Date() }]), e, msg as never, name, open);
  ok("CS-D1 AA5 fail: an address MessagePort would refuse is not sent (no throw inside the scan job's transaction)", r5 === "no-address" && sent.length === 1, r5);
  await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, msg as never, name, open);
  const n7 = sent.length;
  const r7 = await askAgain(tx({ subjectId: "s", documentType: "letter_of_invitation", checklistLineId: null }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, msg as never, name, open);
  ok("CS-D1 AA7 fail (fresh review I-1): a staff upload with no checklist line is never asked of the client (the link page has no button for it)", r7 === "no-line" && sent.length === n7, r7);
  const n0 = sent.length;
  const r6 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, { send: async () => { throw new Error("Sample: the message store refused"); } } as never, name, open);
  ok("CS-D1 AA6 fail (review I-1): a send that throws answers not-sent, rolled back to its own savepoint, and never throws into the scan job",
    r6 === "not-sent" && sent.length === n0 && stmts.at(-1) === "ROLLBACK TO SAVEPOINT case_reupload_ask", { r6, last: stmts.at(-1) });
  ok("CS-D1 AA4 pass: a repeated event for the same file carries the same idempotency key (MessagePort keeps one message)", sent.length === 2 && sent[0].key === sent[1].key && sent[0].key === reuploadKey(e.fileId), sent.map((x) => x.key));
  // Copilot on #4841: a line that left the person's link page (moved to waiting or not needed, or past taking files)
  // has no upload button, so its file is never asked for again.
  const n8 = sent.length;
  const r8 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, msg as never, name, async () => false);
  ok("CS-D1 AA8 fail (Copilot): a line the link page no longer offers an upload for is never asked of the client", r8 === "line-closed" && sent.length === n8, r8);
  // Copilot on #4841: MessagePort answers SUPPRESSED (consent refused, a blocked address) without throwing: not an ask.
  const supp = { send: async () => ({ outboxId: "x", state: "SUPPRESSED", reason: "Sample: blocked", repeated: false }) };
  const r9 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, supp as never, name, open);
  const rep = { send: async () => ({ outboxId: "x", state: "SENT", reason: null, repeated: true }) };
  const r10 = await askAgain(tx({ subjectId: "s", documentType: "passport", checklistLineId: "l" }, [{ address: "kept@example.com", acceptedAt: new Date() }]), e, rep as never, name, open);
  ok("CS-D1 AA9 fail (Copilot): a send MessagePort suppresses answers suppressed, not asked; a repeat of a first send that went answers asked", r9 === "suppressed" && r10 === "asked", { r9, r10 });
}

try {
  // -------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
  if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const VV = vv();
  const opened = await call("POST", "/runtime/cases", { combinationId: VV, reference: `CSD1P3-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client CSD1P3 ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const caseId = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  const S = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, OFFICER)).body?.subject_id as string;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
  type Doc = { id: string; current: boolean; scan?: string; scan_words?: string };
  type Line = { id: string; state: string; version: number; set?: unknown; never_waivable?: boolean; documents: Doc[] };
  const linesOf = async (subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const open = (ls: Line[]) => ls.filter((l) => !l.set && !l.never_waivable && ["not_requested", "requested", "rejected"].includes(l.state));
  const pLines = open(await linesOf(P)), sLines = open(await linesOf(S));
  ok("CS-D1 part 3 setup: a Sample case with the principal's and the partner's open lines", !!caseId && pLines.length >= 1 && sLines.length >= 2, { caseId, p: pLines.length, s: sLines.length });
  const tOfficer = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: sql(`select email from platform_staff where actor_id = '${OFFICER}'`), secondStep: true }) })).json().catch(() => ({}))) as { token?: string }).token ?? "";
  if (!tOfficer) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

  // The partner's own link: sent by the client, opened with its code.
  const A = `partner.csd1p3.${run}@example.com`;
  await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: A }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: tok }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  const linkGet = async (token: string | null) => { const r = await fetch(`${BASE}/api/link/documents`, { headers: token ? { authorization: `Bearer ${token}` } : {} }); return { status: r.status, body: await r.json().catch(() => null) as { detail?: string; lines?: { id: string; takes_file: boolean; version: number; files: { words: string; removed: boolean }[] }[] } | null }; };

  // ------------------------------------------------------------------------------------------- L1, L2
  const none = await linkGet(null), before = await linkGet(session);
  ok("CS-D1 L1 fail: no session → 401; before the person has read who sees their answers → 403 in words", none.status === 401 && before.status === 403 && /Read who sees your answers first/.test(before.body?.detail ?? ""), { none: none.status, before: before.status, detail: before.body?.detail });
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${session}` } });
  const after = await linkGet(session), mineIds = new Set((after.body?.lines ?? []).map((l) => l.id));
  const theirs = (await linesOf(S)).map((l) => l.id), principals = (await linesOf(P)).map((l) => l.id);
  ok("CS-D1 L2 pass: after it, 200 with the partner's own lines only (each of theirs, none of the principal's), each with takes_file and its version",
    after.status === 200 && mineIds.size === theirs.length && theirs.every((x) => mineIds.has(x)) && principals.every((x) => !mineIds.has(x)) && (after.body?.lines ?? []).some((l) => l.takes_file && typeof l.version === "number"), { status: after.status, n: mineIds.size, theirs: theirs.length });

  // ------------------------------------------------------------------------------- the tus calls
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const meta = (m: Record<string, string>) => Object.entries(m).map(([key, v]) => `${key} ${b64(v)}`).join(",");
  const tus = async (token: string, method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array) => {
    const r = await fetch(`${BASE}${path}`, { method, headers: { authorization: `Bearer ${token}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
    return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
  };
  const upload = async (base: string, token: string, door: string, lineId: string, bytes: Uint8Array) => {
    const c = await tus(token, "POST", base, { "upload-length": String(bytes.length), "upload-metadata": meta({ door, lineId, filename: "document.pdf", filetype: "application/pdf" }) });
    const id = (c.headers.get("location") ?? "").split("/").pop() ?? "";
    const r = await tus(token, "PATCH", `${base}/${id}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, bytes);
    return { create: c.status, finish: r.status, fileId: r.headers.get("upload-file-id") ?? "", text: r.text || c.text };
  };
  const pdf = (tag: string, extra: string[] = []) => new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `CS-D1 part 3 ${tag} ${run}`, ...extra]));
  const scanOf = (fileId: string) => sql(`select scan_state from plat_file where id = '${fileId}'`);
  const settled = async (fileId: string) => { for (let i = 0; i < 120; i++) { const s = scanOf(fileId); if (s === "CLEAN" || s === "QUARANTINED") return s; await wait(500); } return scanOf(fileId); };
  const outbox = (fileId: string) => sql(`select count(*) || '|' || coalesce(max(address), '') from msg_outbox where idempotency_key = '${reuploadKey(fileId)}'`);

  // ---------------------------------------------------------------------- SW1: a clean file's words, both sides
  const Lc = pLines[0], clean = pdf("clean");
  const up1 = await upload(STAFF_UPLOADS, tOfficer, "STAFF", Lc.id, clean);
  const docNow = (await linesOf(P)).find((l) => l.id === Lc.id)?.documents.find((d) => d.current);
  const early = scanOf(up1.fileId);
  ok("CS-D1 SW1 pass: right after the upload, staff read \"Checking for viruses…\" while the file is scanning (or no words if the scan already passed)",
    up1.finish === 204 && !!docNow && (docNow.scan === "SCANNING" ? docNow.scan_words === "Checking for viruses…" : docNow.scan === "CLEAN" && docNow.scan_words === "Checked"), { up1, docNow, early });
  const cleanState = await settled(up1.fileId);
  const docClean = (await linesOf(P)).find((l) => l.id === Lc.id)?.documents.find((d) => d.current);
  ok("CS-D1 SW1 pass: once the scan passes, the file is CLEAN and the staff checklist carries scan CLEAN (the screen shows no warning words)", cleanState === "CLEAN" && docClean?.scan === "CLEAN", { cleanState, docClean });
  ok("CS-D1 DW9 fail: a clean file queues no re-upload email", outbox(up1.fileId) === "0|", outbox(up1.fileId));

  // -------------------------------------------------------------------------------- DW9: the EICAR file
  // The EICAR string raw, after the PDF's end as a comment line (inside a text line the PDF writer escapes its brackets).
  const Lq = sLines[0], bad = new Uint8Array(Buffer.concat([Buffer.from(pdf("eicar")), Buffer.from(`\n%${EICAR}\n`)]));
  const up2 = await upload(LINK_UPLOADS, session, "CLIENT_LINK", Lq.id, bad);
  ok("CS-D1 DW9 setup: the partner's PDF holding the EICAR test string is stored through their own link (the rail takes it; the scan judges it)", up2.create === 201 && up2.finish === 204 && !!up2.fileId, up2);
  const q = await settled(up2.fileId);
  const lineQ = (await linesOf(S)).find((l) => l.id === Lq.id), docQ = lineQ?.documents.find((d) => d.current);
  const rowQ = sql(`select count(*) || '|' || max(sha256) from case_document where checklist_line_id = '${Lq.id}'`);
  ok("CS-D1 DW9 pass: QUARANTINED; the document row is kept and its line keeps its state (Received); staff read \"Removed — infected file\"",
    q === "QUARANTINED" && rowQ === `1|${sha(bad)}` && lineQ?.state === "received" && docQ?.scan === "QUARANTINED" && docQ?.scan_words === "Removed — infected file", { q, rowQ, state: lineQ?.state, docQ });
  const linkQ = (await linkGet(session)).body?.lines?.find((l) => l.id === Lq.id);
  ok("CS-D1 DW9 pass: the link page reads the re-upload words for that file, and the line still takes a new file",
    !!linkQ && linkQ.takes_file && linkQ.files.length === 1 && linkQ.files[0].removed && /Please upload it again/.test(linkQ.files[0].words), linkQ);
  const served = await call("GET", `/runtime/documents/${docQ?.id}/file`, undefined, OFFICER);
  ok("CS-D1 DW9 fail: the quarantined file is never served (410)", served.status === 410, served.status);
  const ob = outbox(up2.fileId), text = sql(`select coalesce(subject_id::text, '') from msg_outbox where idempotency_key = '${reuploadKey(up2.fileId)}'`);
  ok("CS-D1 DW9 pass: exactly one re-upload email to the partner's link address, for the partner, keyed by the file", ob === `1|${A}` && text === S, { ob, text });
  // Review I-1: a send that fails after a SQL error, inside a real transaction, leaves that transaction usable (the
  // quarantine and the Owners' notice would commit): the savepoint takes the failure alone.
  const rk = sql(`select storage_key from case_document where checklist_line_id = '${Lq.id}' and current`);
  const real = await db.$transaction(async (t) => {
    const r = await askAgain(t, { fileId: up2.fileId, firmId: sql(`select firm_id from plat_file where id = '${up2.fileId}'`), door: "CLIENT_LINK", key: rk, signatureName: "EICAR-Test-File" },
      { send: async (x: typeof t) => { await x.$executeRawUnsafe("select 1/0"); } } as never, async () => "Fee payment receipt", async () => true);
    const after = await t.$queryRawUnsafe<{ n: number }[]>("select 1 as n");
    return { r, after: after[0]?.n };
  }).catch((x: Error) => ({ r: `threw: ${x.message.slice(0, 120)}`, after: 0 }));
  ok("CS-D1 DW9 fail (review I-1): in a real transaction, a send failing on a SQL error answers not-sent and the transaction still commits", real.r === "not-sent" && real.after === 1, real);
  ok("CS-D1 DW9 pass: one file.quarantined event for the file (PF-F3), so the door was told once", sql(`select count(*) from module_event where type = 'file.quarantined' and subject_id = '${up2.fileId}'`) === "1");
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
