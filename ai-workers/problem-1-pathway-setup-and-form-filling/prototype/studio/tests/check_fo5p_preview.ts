// FO-5p (BACKLOG row FO-5p; AG-12-89; R1.45's retainer part): preview a retainer or consultation agreement template with a
// real record. Each line of the row's Done when passes and fails here, on one scratch database (every migration, PF-3's
// and FO-1a's Sample seeds), dropped at the end:
//   D1 a record the person may not open → 404 (own-only Case Officer, another firm's prospect or template, a bad id);
//   D2 the preview shows the real values and the mark ("Preview — not sent" on every page: each section's headers);
//   D3 a missing must-fill value is listed (the fee with no amount; an empty printed value), and not when it is filled;
//   D4 nothing stored, no version (retainers, versions, fee rows, files, audit lines, events unchanged), while a draft does;
//   D5 "Send me a test" goes only to the caller's own address ("[Test]" subject, the marked file attached, one note on the
//      template's history and none on the client's); a body naming an address is refused, named; a failed email notes nothing.
// In process: the services, the controller, the real FilesPort and docxtemplater, fake mail. No server, no browser, no
// network, no model call (US$0). Sample values.
//   tsx studio/tests/check_fo5p_preview.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import PizZip from "pizzip";
import { fakeMail } from "../ports/mail.ts";
import { MessagesMail } from "../api/src/platform/messages/send/mail.ts";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { MARK, markPreview } from "../api/src/front-office/retainers/preview/mark.ts";
import { RetainerPreviewController } from "../api/src/front-office/retainers/preview/routes.ts";
import { RetainerPreview, SAMPLE } from "../api/src/front-office/retainers/preview/service.ts";
import { Retainers } from "../api/src/front-office/retainers/service.ts";
import { Leads } from "../api/src/front-office/sales/leads.ts";
import { Prospects } from "../api/src/front-office/sales/prospects.ts";
import { auditEvent, platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { dutiesOf, type StaffContext } from "../api/src/platform/identity/keys.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { clearingConflicts } from "./lib/conflict-clear.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo5p_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `fo5p-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
async function refusal(fn: () => Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try { await fn(); return null; } catch (e) {
    const x = e as { getStatus?: () => number; getResponse?: () => unknown };
    return x.getStatus ? { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> } : { status: 0, body: { error: String(e) } };
  }
}
/** The text of a .docx's body. */
/** The text Word shows in a part: each paragraph's `w:t` runs, one line per paragraph (read, never stripped: CodeQL). */
const wordText = (xml: string) => xml.split("</w:p>").map((para) => [...para.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("")).join("\n");
const bodyText = (b: Uint8Array) => wordText(new PizZip(b).file("word/document.xml")?.asText() ?? "");
/** Every section's default (and first, with titlePg) header, resolved as Word does (a section without one inherits the
 *  earlier section's), and whether each holds the mark: an independent reading, not mark.ts's own. */
function marksEverySection(b: Uint8Array): { sections: number; unmarked: string[] } {
  const zip = new PizZip(b), doc = zip.file("word/document.xml")?.asText() ?? "", rels = zip.file("word/_rels/document.xml.rels")?.asText() ?? "";
  const target = (rid: string) => new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1] ?? new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1];
  const held: Record<string, string> = {}, unmarked: string[] = [];
  // As Word reads it: a tracked page-setup change's old w:sectPr is history, not the section (review round 1, Important 1).
  const live = doc.replace(/<w:sectPrChange\b[^>]*?(?:\/>|>[^]*?<\/w:sectPrChange>)/g, "");
  const sects = [...live.matchAll(/<w:sectPr\b[^>]*?(?:\/>|>([^]*?)<\/w:sectPr>)/g)];
  sects.forEach((s, i) => {
    const inner = s[1] ?? "";
    for (const r of inner.matchAll(/<w:headerReference\b[^>]*>/g)) {
      const type = /w:type="(\w+)"/.exec(r[0])?.[1] ?? "default", rid = /r:id="([^"]+)"/.exec(r[0])?.[1] ?? "";
      held[type] = target(rid) ?? "?";
    }
    for (const type of ["default", ...(/<w:titlePg\s*\/>/.test(inner) ? ["first"] : [])]) {
      const part = held[type], xml = part ? zip.file(`word/${part}`)?.asText() ?? "" : "";
      if (!xml.includes(`string="${MARK}"`) || !wordText(xml).includes(MARK)) unmarked.push(`section ${i + 1} ${type}: ${part ?? "none"}`);
    }
  });
  return { sections: sects.length, unmarked };
}
/** A template with the firm's own header on every page and a different first page (titlePg), in two sections. */
function withOwnHeader(): Uint8Array {
  const zip = new PizZip(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]));
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  zip.file("word/header1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W}><w:p><w:r><w:t>Firm letterhead (Sample)</w:t></w:r></w:p></w:hdr>`);
  zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>`);
  zip.file("[Content_Types].xml", zip.file("[Content_Types].xml")!.asText().replace("</Types>", `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>`));
  const doc = zip.file("word/document.xml")!.asText().replace("<w:document ", `<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" `)
    .replace("<w:body>", `<w:body><w:p><w:pPr><w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:titlePg/></w:sectPr></w:pPr></w:p>`);
  zip.file("word/document.xml", doc);
  return new Uint8Array(zip.generate({ type: "uint8array", compression: "DEFLATE" }));
}

/** A template whose section has no header now, but a tracked page-setup change whose OLD settings named the firm's header
 *  (Word writes this when "Track changes" is on and a header is removed): review round 1, Important 1. */
function withTrackedPageSetup(): Uint8Array {
  const zip = new PizZip(withOwnHeader());
  const doc = zip.file("word/document.xml")!.asText()
    .replace(`<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:titlePg/></w:sectPr>`, `<w:sectPr><w:sectPrChange w:id="1" w:author="Sample" w:date="2026-11-30T00:00:00Z"><w:sectPr><w:headerReference w:type="default" r:id="rId1"/></w:sectPr></w:sectPrChange></w:sectPr>`)
    .replace(/<w:sectPr\/><\/w:body>/, `<w:sectPr><w:sectPrChange w:id="2" w:author="Sample" w:date="2026-11-30T00:00:00Z"><w:sectPr><w:headerReference w:type="default" r:id="rId1"/></w:sectPr></w:sectPrChange></w:sectPr></w:body>`);
  zip.file("word/document.xml", doc);
  return new Uint8Array(zip.generate({ type: "uint8array", compression: "DEFLATE" }));
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  ok("FO-5p setup: the Sample firms have their front office", fo.failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM = sql(`select operating_name from platform_firm where id = '${A}'`);
  const ctxOf = (actorId: string, firmKey: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R", "sample-firm"), O = ctxOf("user-O", "sample-firm"), S = ctxOf("user-S", "sample-solo");
  const R_EMAIL = sql(`select email from platform_staff where id = '${R.staffId}'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: false, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never), reason: "FO-5p: own records only" });

  const files = new LocalFiles(join(WORK, "files")), clock = { now: () => Date.parse("2026-11-30T09:00:00Z") }, mail = fakeMail();
  const svc = new Retainers(db, files, clock), preview = new RetainerPreview(db, svc, files, mail), routes = new RetainerPreviewController(preview);
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);
  const tpl = await svc.uploadTemplate(R, { name: "FO-5p retainer (Sample)" }, { bytes: buildDocx(["# Retainer", "Client: {client.name} ({client.email}, {client.phone})", "Representative: {representative.name}", "Firm: {firm.name}, version {agreement.version}", "{#fees}", "{label}: {amount} ({when}{due_on})", "{/fees}", "Total {fees.total}"]), size: 1000 });
  const sTpl = await svc.uploadTemplate(S, { name: "Solo retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  let n = 0;
  const prospect = async (c: StaffContext, given: string, family: string) => {
    const l = (await leads.add(c, { requestId: randomUUID(), givenNames: given, familyName: family, email: `${given.toLowerCase()}${++n}@example.com`, source: "Phone call" })) as { id: string };
    return (await pros.engage(c, l.id)).id;
  };
  const mine = await prospect(R, "Farah", "Haddad"), solo = await prospect(S, "Lina", "Solo");
  const FEE = [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }];
  const req = (c: StaffContext) => ({ platform: c });
  const res = { headers: {} as Record<string, string>, setHeader(k: string, v: string) { this.headers[k] = v; return this; } };

  // ------------------------------------------------------------------------------------- D1 only records the person may open
  const own = await routes.preview(req(R), tpl.id, { prospectId: mine, fees: FEE }, res as never);
  ok("FO-5p D1 pass: the Owner previews with a prospect they own (200 JSON: the file, the record, stored false, no-store)",
    own.record.kind === "PROSPECT" && own.record.id === mine && own.stored === false && own.file.length > 100 && res.headers["Cache-Control"] === "no-store", { record: own.record, cache: res.headers });
  const asO = await refusal(() => preview.preview(O, tpl.id, { prospectId: mine }));
  ok("FO-5p D1 fail: the Case Officer (own records only) gets the one not-found (404) for the Owner's prospect, naming nothing of it",
    asO?.status === 404 && !JSON.stringify(asO.body).includes("Haddad"), asO);
  const other = await refusal(() => preview.preview(R, tpl.id, { prospectId: solo }));
  const otherTpl = await refusal(() => preview.preview(R, sTpl.id, {}));
  const badTpl = await refusal(() => preview.preview(R, "not-an-id", {}));
  const badPid = await refusal(() => preview.preview(R, tpl.id, { prospectId: "nope" }));
  ok("FO-5p D1 fail: another firm's prospect and another firm's template are 404; a path id that is not an id is 404; a prospectId that is not an id is 422 on its field",
    other?.status === 404 && otherTpl?.status === 404 && badTpl?.status === 404 && badPid?.status === 422 && JSON.stringify(badPid.body).includes("prospectId"), { other: other?.status, otherTpl: otherTpl?.status, badTpl: badTpl?.status, badPid });

  // ------------------------------------------------------------------------------------- D2 real values and the mark
  const ownBytes = new Uint8Array(Buffer.from(own.file, "base64")), ownText = bodyText(ownBytes), m = marksEverySection(ownBytes);
  const repName = sql(`select display_name from platform_staff where id = '${R.staffId}'`);
  ok(`FO-5p D2 pass: the file shows the prospect's own values as the database holds them (Farah Haddad, ${FIRM}, the Owner as representative, CAD 1,500.00) and "version Preview"`,
    ownText.includes("Client: Farah Haddad (farah") && ownText.includes(`Firm: ${FIRM}, version Preview`) && ownText.includes(`Representative: ${repName}`) && ownText.includes("Deposit on signing: CAD 1,500.00 (On signing)"), ownText.slice(0, 400));
  ok(`FO-5p D2 pass: "${MARK}" is on every page (each section's header holds the line and the diagonal mark) and named in the answer`, m.sections >= 1 && m.unmarked.length === 0 && own.mark === MARK, m);
  const own2 = await preview.preview(R, (await svc.uploadTemplate(R, { name: "With letterhead (Sample)" }, { bytes: withOwnHeader(), size: 2000 })).id, { prospectId: mine, fees: FEE });
  const m2 = marksEverySection(own2.bytes), hdr = new PizZip(own2.bytes).file("word/header1.xml")?.asText() ?? "";
  ok("FO-5p D2 pass: with the firm's own header and a different first page over two sections, every section's pages carry the mark and the firm's header stays",
    m2.sections === 2 && m2.unmarked.length === 0 && hdr.includes("Firm letterhead (Sample)") && hdr.includes(MARK), m2);
  const tracked = withTrackedPageSetup();
  const own3 = await preview.preview(R, (await svc.uploadTemplate(R, { name: "Tracked page setup (Sample)" }, { bytes: tracked, size: 3000 })).id, { prospectId: mine, fees: FEE });
  const m3 = marksEverySection(own3.bytes);
  ok("FO-5p D2 pass (review round 1, Important 1): a template with a tracked page-setup change (its old settings name a header, the live section has none) is marked on every section",
    m3.sections === 2 && m3.unmarked.length === 0 && !new PizZip(own3.bytes).file("word/document.xml")!.asText().includes("sectPrChange"), m3);
  const fooled = new PizZip(tracked);
  fooled.file("word/header1.xml", fooled.file("word/header1.xml")!.asText().replace("</w:hdr>", `<w:p><w:r><w:t>${MARK}</w:t></w:r><w:r><w:pict><v:shape xmlns:v="urn:schemas-microsoft-com:vml"><v:textpath string="${MARK}"/></v:shape></w:pict></w:r></w:p></w:hdr>`));
  const mFooled = marksEverySection(new Uint8Array(fooled.generate({ type: "uint8array" })));
  ok("FO-5p D2 fail (review round 1, Important 1): marking only the header the tracked change names (the round-1 code's result) is caught: the live sections show no mark",
    mFooled.unmarked.length === 2, mFooled);
  const unmarkedTemplate = marksEverySection(withOwnHeader());
  ok("FO-5p D2 fail: the check itself finds an unmarked file (the same template before marking: no mark on any section: both default headers and the first page)", unmarkedTemplate.unmarked.length === 3, unmarkedTemplate);
  const sample = await preview.preview(R, tpl.id, {}), sampleText = bodyText(sample.bytes);
  ok("FO-5p D2 fail: without a record, the preview is the Sample record's made-up details, never a real person's (and still marked)",
    sample.record.kind === "SAMPLE" && sampleText.includes(`Client: ${SAMPLE.client}`) && !sampleText.includes("Haddad") && sampleText.includes("Professional fee (Sample): CAD 2,500.00") && marksEverySection(sample.bytes).unmarked.length === 0, sampleText.slice(0, 300));
  // One source for the values: a draft's stored file reads as the preview does, line for line, but the version.
  const draft = await svc.draft(R, mine, { templateId: tpl.id, fees: FEE }) as { id: string };
  const stored = await files.get(A, sql(`select file_key from fo_retainer_version where retainer_id = '${draft.id}' and n = 1`));
  const strip = (t: string) => t.split("\n").filter((l) => !/version (Preview|1)$/.test(l)).join("\n");
  ok("FO-5p D2 pass: the preview reads exactly as the draft made from the same record and fees, but its version line (\"Preview\" for \"1\")",
    !!stored && strip(bodyText(stored.bytes)) === strip(ownText) && bodyText(stored.bytes).includes("version 1"), { draft: bodyText(stored?.bytes ?? new Uint8Array()).slice(0, 200) });
  await svc.withdraw(R, draft.id, { reason: "FO-5p check (Sample)", expectedVersion: 1, expectedStatus: "DRAFT" }).catch(() => undefined);

  // ------------------------------------------------------------------------------------- D3 a missing must-fill value is listed
  const noFee = await preview.preview(R, tpl.id, { prospectId: mine });
  sql(`update fo_person set phone = null where id = (select subject_person_id from fo_prospect where id = '${mine}')`);
  const noPhone = await preview.preview(R, tpl.id, { prospectId: mine, fees: FEE });
  ok("FO-5p D3 pass: with no fee amount, the gaps beside the download list the fee as blocking Send, in plain words (labelled \"Fee\", never template syntax: review round 1, Nit 4)",
    noFee.gaps.some((g) => g.field === "fees" && g.blocksSend && /Fee is missing/.test(g.says) && g.label === "Fee") && noFee.gaps.every((g) => !/[{}]/.test(g.label + g.says)), noFee.gaps);
  ok("FO-5p D3 pass: a printed value the record leaves empty (the client's phone) is listed as missing, not blocking",
    noPhone.gaps.some((g) => g.field === "client.phone" && !g.blocksSend && /phone/i.test(g.says)), noPhone.gaps);
  ok("FO-5p D3 fail: with the fee filled, no fee gap is listed; the Sample preview lists no gap at all",
    !own.gaps.some((g) => g.field === "fees") && sample.gaps.length === 0, { own: own.gaps, sample: sample.gaps });

  // ------------------------------------------------------------------------------------- D4 nothing stored, no version
  const listFiles = () => { try { return execFileSync("find", [join(WORK, "files"), "-type", "f"], { encoding: "utf8" }).split("\n").filter(Boolean).length; } catch { return 0; } };
  const snap = () => ({ retainers: count("fo_retainer"), versions: count("fo_retainer_version"), fees: count("fo_retainer_fee_row"), audit: count("audit_event"), events: count("module_event"), files: listFiles(), mails: mail.sent.length });
  const s0 = snap();
  await preview.preview(R, tpl.id, { prospectId: mine, fees: FEE }); await preview.preview(R, tpl.id, {}); await routes.preview(req(R), tpl.id, { prospectId: mine }, res as never);
  const s1 = snap();
  ok("FO-5p D4 pass: three previews store nothing: no retainer, version, fee row, file, audit line, event or email", JSON.stringify(s0) === JSON.stringify(s1), { s0, s1 });
  const other2 = await prospect(R, "Omar", "Stored");
  await svc.draft(R, other2, { templateId: tpl.id, fees: FEE });
  const s2 = snap();
  ok("FO-5p D4 fail: the same counts move for a draft (a retainer, a version, a file, an audit line): the check would see a preview that stored",
    s2.retainers === s1.retainers + 1 && s2.versions === s1.versions + 1 && s2.files > s1.files && s2.audit > s1.audit + 0, { s1, s2 });

  // ------------------------------------------------------------------------------------- D5 "Send me a test": the caller's own address only
  const before = mail.sent.length, notesBefore = count("audit_event", `entity = 'fo_retainer_template' and entity_key = '${tpl.id}' and action = 'retainer.template.test_sent'`);
  const clientAudit = count("audit_event", `entity_key = '${mine}' or detail::text like '%${mine}%'`);
  const t = await routes.sendTest(req(R), tpl.id, { prospectId: mine, fees: FEE });
  const sent = mail.sent.slice(before);
  const att = sent[0]?.attachments?.[0];
  ok("FO-5p D5 pass: one email, to the caller's own staff email only, \"[Test]\" in the subject, the marked preview attached",
    sent.length === 1 && sent[0].to === R_EMAIL && t.sentTo === R_EMAIL && sent[0].subject.startsWith("[Test] ") && !!att && marksEverySection(att.bytes).unmarked.length === 0 && bodyText(att.bytes).includes("Farah Haddad"), { sent: sent.map((x) => [x.to, x.subject]) });
  const noteRow = sql(`select detail::text from audit_event where entity = 'fo_retainer_template' and entity_key = '${tpl.id}' and action = 'retainer.template.test_sent' order by id desc limit 1`);
  ok("FO-5p D5 pass: noted once on the template's history, and never on the client's record (no line names the prospect, the person or an address)",
    count("audit_event", `entity = 'fo_retainer_template' and entity_key = '${tpl.id}' and action = 'retainer.template.test_sent'`) === notesBefore + 1
      && count("audit_event", `entity_key = '${mine}' or detail::text like '%${mine}%'`) === clientAudit && !noteRow.includes("@") && !noteRow.includes("Haddad"), noteRow);
  const toOther = await refusal(() => routes.sendTest(req(R), tpl.id, { prospectId: mine, to: "client@example.com" }));
  ok("FO-5p D5 fail: a body naming an address (to) is refused, 422 naming the field; nothing sent, nothing noted",
    toOther?.status === 422 && JSON.stringify(toOther.body).includes("to") && mail.sent.length === before + 1, toOther);
  const failing = new RetainerPreview(db, svc, files, fakeMail({ failOn: () => true }));
  const notes1 = count("audit_event", `action = 'retainer.template.test_sent'`);
  const failed = await refusal(() => failing.sendTest(R, tpl.id, {}));
  ok("FO-5p D5 fail: an email the mail port refuses notes nothing on the template's history (the note and the hand-over go together)",
    failed !== null && count("audit_event", `action = 'retainer.template.test_sent'`) === notes1, failed);
  const asOTest = await refusal(() => preview.sendTest(O, tpl.id, { prospectId: mine }));
  const noMail = await refusal(() => new RetainerPreview(db, svc, files, null).sendTest(R, tpl.id, {}));
  ok("FO-5p D5 fail: the Case Officer cannot send a test of the Owner's prospect (404), and a copy with no mail port says so (503), sending nothing",
    asOTest?.status === 404 && noMail?.status === 503 && mail.sent.length === before + 1, { asOTest: asOTest?.status, noMail: noMail?.status });

  // The app's mail sender (sendIn: the outbox row in the caller's transaction; review round 1, Important 2 and Nit 5).
  const notes = () => count("audit_event", `action = 'retainer.template.test_sent'`);
  let dispatchedAfter = -1, inTx = 0;
  // A MessagesMail (so mailIn takes its sendIn path) whose outbox is this stub: no messages module needed here.
  const asMessagesMail = (sendIn: (tx: unknown, m: { to: string }) => Promise<unknown>) => Object.assign(Object.create(MessagesMail.prototype), { send: async () => { throw new Error("send must not be called: sendIn is the app's path"); }, sendIn });
  const withSendIn = asMessagesMail(async (_tx, m) => { inTx++; if (m.to !== R_EMAIL) throw new Error("not the caller"); return { messageId: "m-1", held: true, dispatch: async () => { dispatchedAfter = notes(); } }; });
  const n0 = notes();
  const viaIn = await new RetainerPreview(db, svc, files, withSendIn as never).sendTest(R, tpl.id, {});
  ok("FO-5p D5 pass: with the app's sender, the note and the outbox row are written in one transaction and the email is dispatched only after its commit (the note is already visible then); a held email is said (held: true)",
    inTx === 1 && notes() === n0 + 1 && dispatchedAfter === n0 + 1 && viaIn.held === true && viaIn.sentTo === R_EMAIL, { inTx, dispatchedAfter, n0, viaIn });
  const refusing = asMessagesMail(async () => { throw new Error("the outbox refused it"); });
  const n1 = notes();
  const refusedIn = await refusal(() => new RetainerPreview(db, svc, files, refusing as never).sendTest(R, tpl.id, {}));
  ok("FO-5p D5 fail: when the outbox refuses the email inside the transaction, the note rolls back with it (round 2, Nit 7: the note is the proof)",
    refusedIn !== null && notes() === n1, refusedIn);

  // ------------------------------------------------------------------------------------- the mark on its own
  const plain = markPreview(buildDocx(["One line"]));
  ok("FO-5p mark: a document with no header gets one header holding the mark, typed in [Content_Types].xml and linked in its rels",
    marksEverySection(plain).unmarked.length === 0 && /header9\d\.xml" ContentType="application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.header\+xml"/.test(new PizZip(plain).file("[Content_Types].xml")!.asText()));
} catch (e) {
  ok("FO-5p: the check ran to its end", false, String((e as Error)?.stack ?? e).slice(0, 800));
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
