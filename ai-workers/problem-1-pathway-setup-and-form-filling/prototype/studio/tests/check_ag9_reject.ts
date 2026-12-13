// AG9-REJECT (R1.63; AG-9-7, AG-9-10; fixes QA-1070): staff accept or reject a file on a checklist line. A rejection needs a
// reason in words; the line goes back to the client as still needed with that reason (their own link page); a new upload
// brings it back to Received (review); each change is one audit line. A pass and a fail each, on an isolated copy of the
// app (its own database and port, never :4400) with the local staff sign-in:
//   RJ1 fail: a reject with no reason, only spaces, only blank-looking characters (break F3), or a letter under a stack of
//       accent marks (Copilot on #6420) is refused (400) in words; nothing changes, no audit line.
//   RJ2 fail: another firm's staff member cannot reject or accept the line (404, as any other firm's line); a client cannot (403).
//   RJ3 pass: the case officer rejects with a reason: Rejected, the reason kept on the line, exactly one audit line naming it.
//   RJ3 fail: a stale view (the version before the reject) cannot reject or accept again (409); a rejected line cannot be accepted.
//   RJ4 pass: the person's own link reads the line as "Still needed" with the reason, and it takes a file.
//   RJ4 fail: a line not rejected carries no such words.
//   RJ5 pass: the person uploads a new file through their own link: the line is Received again (back to review), the
//       reason gone from their link page, one "uploaded" audit line.
//   RJ6 pass: once its virus check passed, the officer accepts it: Approved, one "accepted" audit line. RJ6 fail: a file
//       still being checked for viruses is not accepted yet (409, review I-1); a line with no file has nothing to accept (409).
//   RJW (unit): the client's words end a reason with one mark ("?", "…", "。", "؟", a closing quote or bracket after a
//       full stop: no second one; review n2, Copilot on #6420).
//   RJR (unit, Copilot on #6420): an accept sent without a version is bound to the version its files were checked on
//       (a new upload in between is then a 409, never an approval); the fail: a sent version is kept as sent.
// Sample people and synthetic files only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh rt_ag9 4434 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ag9_reject.ts 4434 xr_studio_rt_ag9
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { CaseChecklists, clientRejectWords } from "../api/src/case-checklist.ts";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4434), DBNAME = process.argv[3] ?? "xr_studio_rt_ag9";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P", OTHER_FIRM = "user-S";
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
const pdf = (tag: string) => new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `AG9-REJECT ${tag} ${run}`]));
const REASON = "Sample: the photo page is cut off at the bottom; send a full scan of it";

// ---------------------------------------------------------------------------------------------- RJW (unit)
{
  const q = clientRejectWords("Is this the right passport?"), plain = clientRejectWords("The page is cut off");
  ok("AG9-REJECT RJW pass: a reason is ended with one full stop, and one ending in \"?\" keeps its own mark", plain.includes("Reason: The page is cut off. Please upload it again.") && q.includes("passport? Please") && !q.includes("?."), { q, plain });
  const ends = ["cut off…", "被裁剪。", "هل هذا صحيح؟", "(see page 2.)", "\"expired.\""].map((x) => clientRejectWords(x));
  ok("AG9-REJECT RJW pass (Copilot on #6420): \"…\", \"。\", \"؟\" and a closing bracket or quote after a full stop get no second mark", ends.every((w, i) => w.includes(`${["cut off…", "被裁剪。", "هل هذا صحيح؟", "(see page 2.)", "\"expired.\""][i]} Please`)), ends);
}
// ---------------------------------------------------------------------------------------------- RJR (unit)
{
  const seenBy: (number | undefined)[] = [];
  // The service with its two reads stubbed (private members: reached through a plain record, as the stand-ins replace them).
  const svc = Object.create(CaseChecklists.prototype) as Record<string, unknown> & Pick<CaseChecklists, "accept">;
  svc.line = async () => ({ row: { version: 7 }, shown: { label: "Sample line", state: "received", documents: [{ current: true, scan: "CLEAN" }] }, person: { label: "Sample Partner" } });
  svc.setState = async (...a: unknown[]) => { seenBy.push(a[6] as number | undefined); return null; };
  await svc.accept({} as never, "00000000-0000-4000-8000-000000000000", {});
  await svc.accept({} as never, "00000000-0000-4000-8000-000000000000", { version: 3 });
  ok("AG9-REJECT RJR pass (Copilot on #6420): an accept without a version is bound to the version its files were checked on (7)", seenBy[0] === 7, seenBy);
  ok("AG9-REJECT RJR fail: a version the person sent is kept as sent (3), so a stale view is still refused", seenBy[1] === 3, seenBy);
}

try {
  // ------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
  if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const opened = await call("POST", "/runtime/cases", { combinationId: vv(), reference: `AG9R-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client AG9R ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const caseId = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  const S = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, OFFICER)).body?.subject_id as string;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
  type Line = { id: string; label: string; state: string; state_reason: string | null; version: number; set?: unknown; never_waivable?: boolean; documents: { id: string; current: boolean }[] };
  const linesOf = async (subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const lineOf = async (id: string) => (await linesOf(S)).find((l) => l.id === id)!;
  const open = (await linesOf(S)).filter((l) => !l.set && !l.never_waivable && ["not_requested", "requested"].includes(l.state));
  ok("AG9-REJECT setup: a Sample case with two open lines for the partner", !!caseId && open.length >= 2, { caseId, n: open.length });
  const [L, other] = open;
  const audits = (id: string) => Number(sql(`select count(*) from audit_event where entity_key = '${id}'`));
  const lastAudit = (id: string) => sql(`select action || '|' || summary from audit_event where entity_key = '${id}' order by at desc limit 1`);

  // The officer uploads a file on the line (the multipart door): Received.
  const send = async (lineId: string, actor: string) => {
    const fd = new FormData(); fd.append("file", new Blob([pdf("staff")]), "passport.pdf");
    const r = await fetch(`${BASE}/api/runtime/checklist-lines/${lineId}/documents`, { method: "POST", headers: { "x-actor": actor }, body: fd });
    return r.status;
  };
  const up = await send(L.id, OFFICER);
  ok("AG9-REJECT setup: the officer's file on the line is stored and the line is Received", up === 201 && (await lineOf(L.id)).state === "received", { up, state: (await lineOf(L.id)).state });

  // The partner's own link: sent by the client, opened with its code, who sees their answers read.
  const A = `partner.ag9r.${run}@example.com`;
  await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: A }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(A)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  await call("POST", "/link/code/send", { token: tok }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  await fetch(`${BASE}/api/link/consent`, { method: "POST", headers: { authorization: `Bearer ${session}` } });
  type LinkLine = { id: string; state_words: string; ask: string | null; takes_file: boolean; version: number; files: { file_name: string; words: string }[] };
  const linkLine = async (id: string) => ((await (await fetch(`${BASE}/api/link/documents`, { headers: { authorization: `Bearer ${session}` } })).json().catch(() => null)) as { lines?: LinkLine[] } | null)?.lines?.find((l) => l.id === id);
  ok("AG9-REJECT setup: the partner's own link reads their lines", !!session && !!(await linkLine(L.id)), { session: !!session });

  const act = (id: string, verb: "accept" | "reject", body: unknown, actor = OFFICER) => call("POST", `/runtime/checklist-lines/${id}/${verb}`, body, actor);

  // -------------------------------------------------------------------------------------------------- RJ1
  const before = await lineOf(L.id), a0 = audits(L.id);
  const none = await act(L.id, "reject", { version: before.version }), blank = await act(L.id, "reject", { reason: "   ​ ", version: before.version });
  const looksBlank = await act(L.id, "reject", { reason: "\u3164\u2800\u00AD", version: before.version });   // break F3
  const stacked = await act(L.id, "reject", { reason: `Z${"\u0301".repeat(40)} page`, version: before.version });   // Copilot on #6420
  const still = await lineOf(L.id);
  ok("AG9-REJECT RJ1 fail: a reject with no reason, or only spaces, is refused (400) in words; the line stays Received, no audit line",
    none.status === 400 && blank.status === 400 && looksBlank.status === 400 && stacked.status === 400 && /reason in words/.test(JSON.stringify(none.body)) && still.state === "received" && still.version === before.version && audits(L.id) === a0, { none: none.status, blank: blank.status, state: still.state, body: none.body });

  // -------------------------------------------------------------------------------------------------- RJ2
  const otherR = await act(L.id, "reject", { reason: REASON }, OTHER_FIRM), otherA = await act(L.id, "accept", {}, OTHER_FIRM), clientR = await act(L.id, "reject", { reason: REASON }, CLIENT);
  const after2 = await lineOf(L.id);
  ok("AG9-REJECT RJ2 fail: another firm's staff member is refused (404, reject and accept) and a client is refused (403); nothing changes, no audit line",
    otherR.status === 404 && otherA.status === 404 && clientR.status === 403 && after2.state === "received" && after2.version === before.version && audits(L.id) === a0, { otherR: otherR.status, otherA: otherA.status, clientR: clientR.status, state: after2.state });

  // -------------------------------------------------------------------------------------------------- RJ3
  const rj = await act(L.id, "reject", { reason: `  ${REASON}  `, version: before.version });
  const rejected = await lineOf(L.id);
  ok("AG9-REJECT RJ3 pass: the case officer rejects with a reason: Rejected, the reason kept (trimmed), the file kept as history, exactly one audit line naming the reason",
    rj.status === 200 && rejected.state === "rejected" && rejected.state_reason === REASON && rejected.documents.length === 1 && audits(L.id) === a0 + 1 && lastAudit(L.id).startsWith("rejected|") && lastAudit(L.id).includes(REASON) && lastAudit(L.id).includes("Received to Rejected"),
    { status: rj.status, state: rejected.state, reason: rejected.state_reason, audit: lastAudit(L.id) });
  const stale = await act(L.id, "reject", { reason: REASON, version: before.version }), acceptRejected = await act(L.id, "accept", { version: rejected.version });
  ok("AG9-REJECT RJ3 fail: a stale view cannot reject again (409) and a rejected line cannot be accepted (409) until a new file comes; no audit line",
    stale.status === 409 && acceptRejected.status === 409 && audits(L.id) === a0 + 1 && (await lineOf(L.id)).state === "rejected", { stale: stale.status, accept: acceptRejected.status });

  // -------------------------------------------------------------------------------------------------- RJ4
  const seen = await linkLine(L.id), plain = await linkLine(other.id);
  ok("AG9-REJECT RJ4 pass: the person's own link reads the line as Still needed with the reason, and it takes a file",
    seen?.state_words === "Still needed" && !!seen.ask && seen.ask.includes(REASON) && /upload it again/.test(seen.ask) && seen.takes_file === true && seen.files.length === 1 && seen.files[0].words === "Not accepted", seen);
  ok("AG9-REJECT RJ4 fail: a line not rejected carries no such words", !!plain && plain.ask === null && plain.state_words !== "Still needed", plain);

  // -------------------------------------------------------------------------------------------------- RJ5
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  const meta = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `${k} ${b64(v)}`).join(",");
  const tus = async (method: string, path: string, headers: Record<string, string> = {}, body?: Uint8Array) => {
    const r = await fetch(`${BASE}${path}`, { method, headers: { authorization: `Bearer ${session}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: Buffer.from(body) } : {}) });
    return { status: r.status, headers: r.headers, text: (await r.text()).trim() };
  };
  const bytes = pdf("again");
  const a5 = audits(L.id), uploadedBefore = Number(sql(`select count(*) from audit_event where action = 'uploaded' and summary like '%case ${caseId.slice(0, 8)}%'`));
  const c = await tus("POST", "/api/link/files/uploads", { "upload-length": String(bytes.length), "upload-metadata": meta({ door: "CLIENT_LINK", lineId: L.id, version: String(seen?.version ?? ""), filename: "passport-full.pdf", filetype: "application/pdf" }) });
  const f = await tus("PATCH", `/api/link/files/uploads/${(c.headers.get("location") ?? "").split("/").pop()}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, bytes);
  const fileId = f.headers.get("upload-file-id") ?? "";
  const scanOf = () => sql(`select scan_state from plat_file where id = '${fileId}'`);
  // QA-1079: the wait is on the scan's own state and fails loudly with its own words when the scan has not finished.
  for (let i = 0; i < 240 && !["CLEAN", "QUARANTINED"].includes(scanOf()); i++) await new Promise((w) => setTimeout(w, 500));
  if (!["CLEAN", "QUARANTINED"].includes(scanOf())) throw new Error(`AG9-REJECT RJ5: the virus scan of the re-uploaded file did not finish in 120 s (scan_state ${scanOf() || "(none)"})`);
  const back = await lineOf(L.id), seen2 = await linkLine(L.id);
  const uploadedAfter = Number(sql(`select count(*) from audit_event where action = 'uploaded' and summary like '%case ${caseId.slice(0, 8)}%'`));
  ok("AG9-REJECT RJ5 pass: a new file through the person's own link brings the line back to Received (review); the reason is gone from their page; the old file is history; one uploaded audit line",
    c.status === 201 && f.status === 204 && back.state === "received" && back.state_reason === null && back.documents.length === 2 && back.documents.filter((d) => d.current).length === 1
      && seen2?.ask === null && seen2?.state_words !== "Still needed" && uploadedAfter === uploadedBefore + 1 && audits(L.id) === a5,
    { create: c.status, finish: f.status, text: f.text || c.text, state: back.state, docs: back.documents.length, ask: seen2?.ask, uploaded: [uploadedBefore, uploadedAfter] });

  // -------------------------------------------------------------------------------------------------- RJ6
  // Review I-1: the same file while its virus check runs (its scan state set back to SCANNING here, as just after an upload).
  const scanned = scanOf(), scannedAt = sql(`select scanned_at from plat_file where id = '${fileId}'`);
  rawSql(`update plat_file set scan_state = 'SCANNING', scanned_at = null where id = '${fileId}'`);   // the table's check: only a finished scan has a time
  const early = await act(L.id, "accept", { version: back.version }), still6 = await lineOf(L.id);
  rawSql(`update plat_file set scan_state = '${scanned}', scanned_at = ${scannedAt ? `'${scannedAt}'` : "null"} where id = '${fileId}'`);   // QA-1079: psql prints NULL as ""
  ok("AG9-REJECT RJ6 fail (review I-1): a file still being checked for viruses is not accepted yet (409, in words); the line stays Received, no audit line",
    scanned === "CLEAN" && early.status === 409 && /still being checked for viruses/.test(String(early.body?.detail ?? "")) && still6.state === "received" && audits(L.id) === a5, { scanned, status: early.status, detail: early.body?.detail, state: still6.state });
  const acc = await act(L.id, "accept", { version: back.version }), accepted = await lineOf(L.id);
  ok("AG9-REJECT RJ6 pass: the officer accepts the new file: Approved, exactly one accepted audit line",
    acc.status === 200 && accepted.state === "approved" && audits(L.id) === a5 + 1 && lastAudit(L.id).startsWith("accepted|") && lastAudit(L.id).includes("Received to Approved"), { status: acc.status, state: accepted.state, audit: lastAudit(L.id) });
  const nothing = await act(other.id, "accept", {}), nothingR = await act(other.id, "reject", { reason: REASON });
  ok("AG9-REJECT RJ6 fail: a line with no file has nothing to accept or reject (409); no audit line", nothing.status === 409 && nothingR.status === 409 && audits(other.id) === 0, { accept: nothing.status, reject: nothingR.status, body: nothing.body });
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
