// C10.2 The finished story (DEMO.md checkpoint 3, the M3 gate; P-93, P-322), phase 1: the Visitor visa family case taken
// from case opening to a recorded submission, then a thin second case left on release 1. Demo › Load the finished story
// (POST /api/demo/checkpoints/finished-story, a job: 202, then GET /api/demo/status) empties the demo, loads the
// configured checkpoint (C10.1) and runs two of its steps that only this load asks for (features/checkpoint/125, 200).
// Every write here goes through the product's own HTTP routes, as the person who would act: the case officer moves the
// case and prepares it, the client answers and re-confirms their own facts, the representative of record reviews each
// filing. No SQL write and no faked state, so the load is itself a walk of the journey (J7): a step a rule refuses stays
// where it is and the result says the rule's words and the open bug that holds it. Values come from
// samples/finished-story.json, all Sample. No model call (US$0).
import { readFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
// QA-1080: the one synthetic statement whose saved AI read is committed (p2/runs, by these exact bytes); one maker of them.
import { fundsPdf } from "../../acceptance/lib/fixtures.ts";
import { countryOptions } from "../../engine/runtime/client-words.ts";
import { STUDIO } from "./core.ts";
import type { DemoFrontOfficeFile } from "./demo-front-office.ts";
import { sampleFamilyFile } from "./sample-case.ts";
import type { StoryValidated } from "./sample-validated.ts";

export type StorySample = {
  move_reason: string; answers: { facts: Record<string, unknown> };
  by_kind: { text: string; digits: string; yes_no: boolean; date: string; month: string; expiry: string; number: string; email: string; phone: unknown; address: unknown };
  passport: { document_type: string; words: string };
  /** IR-2d: the rest of each person's checklist, received as synthetic specimens; the types named stay Requested. */
  documents: { words: string; leave_requested: string[]; fee_receipt_type: string };
  /** IR-2d: IRCC's Transaction Approved page as a synthetic specimen, uploaded as each recorded filing's fee receipt. */
  fee_receipt_page: { words: string; file_name: string };
  /** QA-1080: one document whose saved AI read is replayed (US$0) and left for a person's Confirm & use (scene 9). */
  saved_read: { document_type: string; fact: string; file_name: string };
  /** SE-1: what each specimen's page shows, by document kind (Sample fields, the watermark). */
  specimens: { watermark: string; notice: string; kinds: SpecimenKind[]; other: SpecimenKind };
  signed_scan_words: string; review_note: string; pass_reason: string;
  record: { our_reference_prefix: string; application_number_prefix: string; uci_prefix: string; fee_receipt: string };
  thin_case: { reference: string; principal: string; client: string };
  paper_line: { person: string; form: string; reason: string; split_reason: string };
  /** SE-3: two more Visitor visa cases at two other stages (features/checkpoint/210-more-cases.ts). */
  more_cases: MoreCases;
};
/** SE-3 (A629, design/sample-estate-2026-12.md §2b): a case of the golden copy at "collecting documents" (docs) and one at
 *  "Ready to file, not submitted" (ready); each person's own facts by their name on the case, all Sample. */
export type MoreCase = { reference: string; client: string; representative: string; principal: string;
  people: { role: string; displayName: string }[]; facts: Record<string, Record<string, unknown>> };
export type MoreCases = { docs: MoreCase & { receive_share: number; due_today: number }; ready: MoreCase };
/** SE-1: one document kind's page: `match` finds it in the specimen's words; `name_field` marks a person's name. */
export type SpecimenKind = { key: string; match: string[]; title: string; fields: { label: string; value: string; name_field?: boolean }[] };
export const storySample = (): StorySample => JSON.parse(readFileSync(join(STUDIO, "samples", "finished-story.json"), "utf8"));

/** PL-16b: a pick list the Sample record leaves open. On one of IRCC's three country lists (birth, citizenship, passport
 *  issuer; PL-16 sorts them A to Z, so their first entry is Afghanistan) it takes the Sample family's own country for that
 *  fact, else their country of residence, found on the list by key or label ("India", the issuer's "IND"); a country the
 *  list does not hold is sent as it is, never swapped for another. Every other pick list keeps its first entry, as before.
 *  The same rule as the acceptance helpers' `option` (acceptance/lib/m3.ts). */
export function familyOption(q: { fact: string; options: { key: string; label?: string }[] | null }): string {
  const opts = q.options ?? [], ircc = countryOptions(q.fact), keys = new Set((ircc ?? []).map((o) => o.key));
  const [first] = opts;
  if (!ircc || !opts.length || !opts.every((o) => keys.has(o.key))) return first?.key ?? "";
  const everyone = sampleFamilyFile().everyone, own = everyone[q.fact], family = typeof own === "string" ? own : everyone["person.current_residence_country"];
  if (typeof family !== "string") return first.key;
  const want = family.trim().toLowerCase();
  return opts.find((o) => o.key.toLowerCase() === want)?.key ?? opts.find((o) => (o.label ?? "").trim().toLowerCase() === want)?.key ?? family;
}

/** One stage of the story as the result and the Demo menu show it. */
export type StoryStage = { key: string; title: string; status: "done" | "partial" | "waiting"; shows: string; why: string | null };
type Reply = { status: number; body: unknown };
// What this story reads of each route's answer (the routes' own shapes, only the fields used here).
type CaseView = { team?: { officers?: { id: string }[]; representative?: { id: string } | null }; client?: string; pin?: { revision: number; release_version: number } };
type ReleaseView = { combination: string; current: { version: number; label: string; revision: number }; target: { version: number } | null };
type Moved = { version: number; label: string; words: string; from: { label: string } };
type Item = { id: string; kind: string; form?: string; subject: string; channel?: string; signature?: string; state: string; reason?: string; document_type?: string; validated?: { copy: string; current: boolean } | null };
type Prep = { people: Person[]; items: Item[]; version: string | number; portal?: string | null; portal_words?: string;
  filings: { id: string; label: string; status: string; applicants: { subject: string }[] }[];
  readiness: { filing: string; facts_hash?: string; blocks: { words: string }[]; warns: { code: string }[] }[];
  groups: { id: string; filings: string[] }[] };
type FormsView = { forms: { form: string; person: string; applies: boolean; readiness: { ready: boolean; missing: { label: string; reason: string }[] } }[] };
/** QA-165 (#1318): a form waits on no fact once every readiness line left is a mandatory form field a copy leaves empty
 *  ("left empty on the form"): no answer fills those; Ready to file names them (fields_left_empty, passed with a reason at the
 *  "ready" stage, or hand_write), as the copy's lock rule reads them (engine/runtime/forms.ts blocksLock). */
const waitsOnFact = (f: FormsView["forms"][number]) => f.readiness.missing.some((m) => m.reason !== "left empty on the form");
type SheetView = { sections: { key: string; version: string; entered: unknown; out_of_date: boolean }[] };
type ChecklistView = { today: string; due_today?: string; people: { label: string; lines: { id: string; document_type: string; label?: string; state: string }[] }[] };
export type Routes = { call: (actor: string, method: string, path: string, body?: unknown) => Promise<Reply>; upload: (actor: string, path: string, file: Buffer, name: string) => Promise<Reply> };

/** How long one route call may take (a copy's fill takes about a second; a busy server a few). */
const CALL_MS = 120_000;
/** The app's own routes on this server (STUDIO_PORT, as main.ts listens), called as a simulated person (x-actor). */
export function routesAt(port = Number(process.env.STUDIO_PORT ?? 4400)): Routes {
  const call = (actor: string, method: string, path: string, body?: unknown) => new Promise<Reply>((resolve, reject) => {
    const data = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const req = request({ host: "127.0.0.1", port, path: `/api${path}`, method, agent: false, headers: { "x-actor": actor, "content-type": "application/json", ...(data ? { "content-length": data.length } : {}) } }, (res) => {
      const chunks: Buffer[] = []; res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => { const t = Buffer.concat(chunks).toString("utf8"); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ } resolve({ status: res.statusCode ?? 0, body: j }); });
    });
    // Review m4: a call that hangs ends in words, so the load fails and its one-at-a-time claim is released.
    req.setTimeout(CALL_MS, () => req.destroy(new Error(`${method} ${path} did not answer within ${CALL_MS / 1000} s`)));
    req.on("error", reject); if (data) req.write(data); req.end();
  });
  const upload = async (actor: string, path: string, file: Buffer, name: string) => {
    const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(file)], { type: "application/pdf" }), name);
    const res = await fetch(`http://127.0.0.1:${port}/api${path}`, { method: "POST", headers: { "x-actor": actor }, body: fd, signal: AbortSignal.timeout(CALL_MS) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { call, upload };
}

/** A refusal in the route's own words (its problem detail). */
const words = (r: Reply) => { const b = r.body as { detail?: string; message?: string | string[] } | null; return String(b?.detail ?? (b?.message ? [b.message].flat().join("; ") : `HTTP ${r.status}`)).slice(0, 300); };
class Stop extends Error {}
const must = <T = unknown>(r: Reply, what: string): T => { if (r.status >= 300) throw new Stop(`${what}: ${words(r)}`); return r.body as T; };
/** A synthetic one-page PDF standing in for a scan, its own words saying what it is (Sample, never real). */
// CS-D1t (R1.67): a PDF that opens, as the case upload doors now check; its words stay in a comment too.
// SE-1 (A629 "impressing"; design/sample-estate-2026-12.md §3): the page shows them: the kind's title, Sample fields laid
// out like the real document and a large diagonal watermark, in PDF's standard Helvetica (no font embedded, no library).
// The kind and its lines are samples/finished-story.json `specimens`, found from the words the story already passes:
// "<words>: <person>", "<documents.words>: <line>, <person>" or "<words>: <form>". `{name}` is the person (never the
// word Sample: the residue list refuses it in a name), `{what}` the checklist line, `{form}` the form.
type SpecimenWords = Pick<StorySample, "specimens" | "documents" | "passport" | "fee_receipt_page" | "signed_scan_words">;
export const specimen = (text: string, s: SpecimenWords = storySample()) => {
  const sp = s.specimens, flat = text.replace(/[\r\n]/g, " ");
  // The story's own words open the text (they hold a colon themselves); what follows ": " is the person, line or form.
  const head = [s.documents.words, s.passport.words, s.fee_receipt_page.words, s.signed_scan_words].find((w) => flat === w || flat.startsWith(`${w}: `)) ?? flat;
  const rest = flat.slice(head.length).replace(/^: /, "").trim();
  const listed = head === s.documents.words, cut = rest.lastIndexOf(", ");
  const what = listed ? (cut < 0 ? rest : rest.slice(0, cut)) : rest, name = listed ? (cut < 0 ? "" : rest.slice(cut + 2)) : rest;
  const hay = (listed ? what : head).toLowerCase();
  const kind = sp.kinds.find((k) => k.match.some((m) => hay.includes(m.toLowerCase()))) ?? sp.other;
  const fill = (v: string) => v.replace(/\{name\}/g, name).replace(/\{what\}/g, what).replace(/\{form\}/g, rest);
  // A line whose value needs a person or a form the words do not carry is left off (never "Sample" in a name field).
  const lines = kind.fields.filter((f) => !(/\{name\}/.test(f.value) && !name) && !(/\{form\}/.test(f.value) && !rest)).map((f) => ({ label: f.label, value: fill(f.value) }));
  // Helvetica's WinAnsiEncoding: an em dash is byte 0x97; any other character outside Latin-1 is shown as "?".
  const pdfText = (t: string) => `(${t.replace(/\u2014/g, "\u0097").replace(/[^\x20-\x7e\u0097\u00a0-\u00ff]/g, "?").replace(/[\\()]/g, (c) => `\\${c}`)})`;
  const ops: string[] = [];
  // The watermark first, light grey and turned 45 degrees across the page, so the fields stay readable over it.
  ops.push("q 0.82 g BT /F2 38 Tf 0.7071 0.7071 -0.7071 0.7071 76 142 Tm", `${pdfText(sp.watermark)} Tj ET Q`);
  ops.push("q 0.2 0.2 0.2 RG 1.2 w 54 54 504 684 re S Q");   // the document's edge
  ops.push(`BT /F2 20 Tf 0.1 g 72 700 Td ${pdfText(fill(kind.title))} Tj ET`);
  ops.push(`BT /F1 10 Tf 0.35 g 72 682 Td ${pdfText(sp.notice)} Tj ET`, "q 0.4 G 0.8 w 72 670 m 540 670 l S Q");
  lines.forEach((l, i) => {
    const y = 642 - i * 26;
    ops.push(`BT /F2 10 Tf 0.3 g 72 ${y} Td ${pdfText(l.label)} Tj ET`, `BT /F1 12 Tf 0 g 230 ${y} Td ${pdfText(l.value)} Tj ET`);
    ops.push(`q 0.8 G 0.5 w 72 ${y - 8} m 540 ${y - 8} l S Q`);
  });
  ops.push(`BT /F1 8 Tf 0.4 g 72 72 Td ${pdfText(flat)} Tj ET`);
  const stream = ops.join("\n");
  const font = (base: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`, font("Helvetica"), font("Helvetica-Bold")];
  let out = `%PDF-1.4\n% ${flat.replace(/[^\x20-\x7e]/g, "?")}\n`; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out, "latin1")); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
};

/** The open bugs and rules a stage of this story waits on, named in its words (never faked around). */
export const HELD = {
  family: "QA-153: IMM 5645's parents and brothers and sisters are not asked, so their form fields stay empty on the copy",
  followUps: "QA-165 (1): the follow-up questions of a No (national identity document, US PR card) stay required, so they carry Sample values by kind of answer",
  // QA-316 (Lead 37, 9 Nov): no fixed count; the copy's own open form fields are read on each load (paperOpen below).
  paper: "Validate is a person's step in Adobe on the Mac: the Lead validates this copy and reads it back (P-349 row 12b's method, samples/validated-imm5257-paper.json); it is never simulated (P-46, P-171)",
  validate: "Validate is a person's step in Adobe Reader (P-46, P-171): never simulated, so a barcode PDF waits for a person",
  // GOLDEN-4OF4 (QA-1081, the demo script's scene 10): the Paper person's filing is the one the finished case leaves open.
  representative: "left for the representative of record's review on purpose: the finished case shows one filing waiting for the representative (QA-1081, the demo script's scene 10)",
  // QA-1080 (b), P-110, P-227, P-295: a saved review is replayed only for the same form edition and values.
  review: "No saved AI review of the family's forms matches the story's final values: one live review must first be recorded, its cost shown and approved; the story never calls AI",
} as const;

type Q = { subjectId: string; fact: string; label?: string; group: string | null; value_type: string; collected_from: string; required: boolean; hidden: boolean; shape: { datePrecision: string; phone: boolean }; options: { key: string; label?: string }[] | null; answer: { id: string; confirmed: boolean; awaits_client?: boolean; officer?: { by: string; at: string } | null } | null; rows: { row: string; answer: { id: string; confirmed?: boolean; awaits_client?: boolean; officer?: { by: string; at: string } | null } | null }[] };
type Section = { subjectId: string; section: string; questions: Q[]; group: { required: boolean; rows: number; none_apply: { id: string; confirmed?: boolean } | null } | null };
type Person = { subject: string; label: string; role: string; age: number | null; applies: boolean };

/** Takes the family case (opened on release 1 by the configured checkpoint) to a recorded submission on release 2. */
export type StoryOptions = {
  /** Lead 37 (9 Nov): the Paper copy's validated file when a person validated it in Adobe on the Mac (api/src/sample-validated.ts
   *  storyValidatedFile, read-only); the story sends it through the product's upload door itself. */
  validatedFile?: (person: string) => Promise<StoryValidated>;
  /** SE-3: run only these stages (a partial run of the story on another case); left out, every stage runs. */
  only?: string[];
  /** SE-3: each person's own facts by their name on the case (a person added with no record: names, date of birth). */
  facts?: Record<string, Record<string, unknown>>;
  /** SE-3 (collecting documents): every open line is requested, only this share of them received (the passport page
   *  first, in the checklist's order), and `due_today` of the lines left Requested are due on the firm's today, the
   *  earliest day the request door takes (a past due date is refused, case-checklist.ts dueOf). */
  documents?: { receive_share: number; due_today: number };
};
export async function finishFamilyCase(r: Routes, caseId: string, s: StorySample = storySample(), opts: StoryOptions = {}): Promise<{ stages: StoryStage[]; release: number | null; recorded: number }> {
  const stages: StoryStage[] = [];
  const kase = must<CaseView>(await r.call("user-O", "GET", `/runtime/cases/${caseId}`), "Read the case");
  const officer: string = kase.team?.officers?.[0]?.id ?? "user-O", rep: string | null = kase.team?.representative?.id ?? null, client: string = kase.client ?? "user-P";
  const get = async <T,>(path: string, who = officer) => must<T>(await r.call(who, "GET", path), `Read ${path.split("/").slice(-1)[0]}`);
  const prepare = () => get<Prep>(`/runtime/cases/${caseId}/prepare`);
  let stopped: string | null = null, release: number | null = null, recorded = 0, paperRead = false;
  const stage = async (key: string, title: string, f: () => Promise<Omit<StoryStage, "key" | "title">>) => {
    if (opts.only && !opts.only.includes(key)) return;
    if (stopped) { stages.push({ key, title, status: "waiting", shows: "Not reached", why: `Waits for "${stopped}".` }); return; }
    try { stages.push({ key, title, ...(await f()) }); }
    catch (e) { if (!(e instanceof Stop)) throw e; stages.push({ key, title, status: "waiting", shows: "Stopped here", why: e.message }); stopped = title; }
  };

  // C9.5: the case officer adopts the newer release with a reason (one new pin revision; work already done is kept).
  await stage("move", "The family case moves to release 2 (C9.5)", async () => {
    const view = await get<ReleaseView>(`/runtime/cases/${caseId}/release-update`);
    if (!view.target) { release = view.current?.version ?? null; if ((release ?? 0) < 2) throw new Stop(`No newer release to move to: ${view.combination} is on ${view.current?.label} (release 2 is row 9 of the configured checkpoint)`); return { status: "done", shows: `Already on ${view.current.label}`, why: null }; }
    const moved = must<Moved>(await r.call(officer, "POST", `/runtime/cases/${caseId}/release-update`, { target_version: view.target.version, from_revision: view.current.revision, reason: s.move_reason }), "Move to the newer release");
    release = moved.version;
    return { status: "done", shows: `The case officer moved the case from ${moved.from.label} to ${moved.label}, the Visitor visa's release ${moved.version}, with a reason. ${moved.words}`, why: null };
  });

  // C6.1–C6.3, C6.18: each fact the new release asks is answered by its person: the client for themselves and the minor
  // (P-78), the case officer on another adult's behalf with a reason, then the client re-confirms; the officer confirms
  // each section.
  const byKind: string[] = [], byKindLabels = new Set<string>();
  await stage("facts", "Facts answered and confirmed by the right people (C6.1–C6.3, C6.18)", async () => {
    const people = new Map<string, Person>((await prepare()).people.map((p) => [p.subject, p]));
    const own = (q: Q) => opts.facts?.[people.get(q.subjectId.split("/")[0])?.label ?? ""];
    const valueOf = (q: Q): unknown => {
      const mine = own(q);
      if (mine && q.fact in mine) return mine[q.fact];
      if (q.fact in s.answers.facts) return s.answers.facts[q.fact];
      byKind.push(q.fact); byKindLabels.add(q.label ?? q.fact);
      const k = s.by_kind;
      return q.options?.length ? familyOption(q) : q.shape.phone ? k.phone : q.value_type === "yes_no" ? k.yes_no : /expiry/.test(q.fact) ? k.expiry
        : q.value_type === "date" ? (q.shape.datePrecision === "month" ? k.month : k.date) : q.value_type === "number" ? k.number : q.value_type === "address" ? k.address : /email/.test(q.fact) ? k.email : k.text;
    };
    let answered = 0, byClient = 0, onBehalf = 0, reconfirmed = 0, confirmed = 0;
    const put = async (q: Q, value: unknown, row: string | null) => {
      const p = people.get(q.subjectId.split("/")[0]), own = q.collected_from === "client_questionnaire";
      // Break M1: the answer route takes no "on behalf" or reason; an answer the officer types for another adult's own fact
      // is marked for that person to re-confirm (C6.18), which the client does below, as the product records it.
      const asClient = own && (!p || p.role === "principal" || (p.age ?? 0) < 18), behalf = own && !asClient;
      const body = { value, expectedId: row ? null : q.answer?.id ?? null, ...(row ? { row } : {}) };
      const path = `/runtime/cases/${caseId}/answers/${q.subjectId}/${q.fact}`;
      let a = await r.call(asClient ? client : officer, "PUT", path, body);
      // A text Sample the release's own checks refuse (a UCI is digits only) is given again as digits, once.
      if (a.status < 300 && value === s.by_kind.text && ((a.body as { answer?: { problems?: unknown[] } } | null)?.answer?.problems ?? []).length) a = await r.call(asClient ? client : officer, "PUT", path, { ...body, value: s.by_kind.digits, expectedId: row ? null : (a.body as { answer?: { id?: string } } | null)?.answer?.id ?? null });
      if (a.status >= 300) throw new Stop(`${q.fact} for ${p?.label ?? "the application"}: ${words(a)}`);
      answered++; if (asClient) byClient++; if (behalf) onBehalf++;
    };
    for (let pass = 0; pass < 4; pass++) {
      const forms = (await get<FormsView>(`/runtime/cases/${caseId}/forms`)).forms;
      if (pass > 0 && forms.every((f) => !f.applies || !waitsOnFact(f))) break;
      const v = await get<{ sections: Section[] }>(`/runtime/cases/${caseId}/questionnaire?mode=agent`);
      for (const sec of v.sections) for (const q of sec.questions.filter((x) => x.required && !x.hidden)) {
        // Set when the person was added from the Sample record; SE-3's people, added by name only, are given theirs.
        if (q.fact === "person.date_of_birth" && !q.subjectId.includes("/") && !own(q)?.[q.fact]) continue;
        // A question of a repeating group is answered in each row it has (a group with none is "none apply" below); a
        // section can hold plain questions beside its group (the UCI beside previous countries of residence).
        if (q.group) { for (const row of q.rows.filter((x) => !x.answer)) await put(q, valueOf(q), row.row); }
        else if (!q.answer) await put(q, valueOf(q), null);
      }
      for (const sec of v.sections.filter((x) => x.group?.required && x.group.rows === 0 && !x.group.none_apply))
        must(await r.call(officer, "PUT", `/runtime/cases/${caseId}/groups/${sec.subjectId}/${sec.section}/none-apply`, { noneApply: true, expectedId: null }), `"None apply" on ${sec.section}`);
      const after = await get<{ sections: Section[] }>(`/runtime/cases/${caseId}/questionnaire?mode=agent`);
      for (const q of after.sections.flatMap((x) => x.questions)) for (const a of [q.answer, ...q.rows.map((x) => x.answer)]) if (a?.awaits_client) { must(await r.call(client, "POST", `/runtime/cases/${caseId}/answers/${a.id}/reconfirm`, {}), "The client re-confirms an answer the officer entered"); reconfirmed++; }
      // Each person's sections confirmed from a fresh read (the re-confirmations above change what the officer reviews).
      for (const subject of [...new Set(after.sections.map((x) => x.subjectId))]) for (const sec of (await get<{ sections: Section[] }>(`/runtime/cases/${caseId}/questionnaire?mode=agent`)).sections.filter((x) => x.subjectId === subject)) {
        const seen = [...sec.questions.flatMap((q) => [q.answer?.id, ...q.rows.map((x) => x.answer?.id)]), sec.group?.none_apply?.id].filter(Boolean);
        // B155: a section whose only answer is its group's "none apply" (a person's brothers and sisters) is confirmed too.
        if (!seen.length || (sec.questions.every((q) => (!q.answer || q.answer.confirmed) && q.rows.every((x) => !x.answer || x.answer.confirmed)) && (!sec.group?.none_apply || sec.group.none_apply.confirmed))) continue;
        must(await r.call(officer, "POST", `/runtime/cases/${caseId}/sections/${sec.section}/confirm`, { subjectId: sec.subjectId, seen }), `Confirm the section ${sec.section}`); confirmed++;
      }
    }
    const now = (await get<FormsView>(`/runtime/cases/${caseId}/forms`)).forms.filter((f) => f.applies);
    const left = now.filter(waitsOnFact), empty = now.reduce((n, f) => n + f.readiness.missing.filter((m) => m.reason === "left empty on the form").length, 0);
    const by = [byClient && `${byClient} by the client`, onBehalf && `${onBehalf} by the case officer for another adult`, answered - byClient - onBehalf && `${answered - byClient - onBehalf} by the case officer`].filter(Boolean).join(", ");
    const kinds = [...byKindLabels];
    // C6.18 when no background answer the officer types on release 2 waits for the client (C10.2, #1482: IMM 5257's details
    // boxes are asked only after a Yes, the form's own Validate): the background answers the officer recorded on release 1
    // (the configured checkpoint, for every person it holds a record for), each re-confirmed by the client before the move,
    // are said as they stand on the case, never as this stage's own (review R4-M1: the count names no person).
    const earlier = reconfirmed ? 0 : (await get<{ sections: Section[] }>(`/runtime/cases/${caseId}/questionnaire?mode=agent`)).sections
      .flatMap((x) => x.questions).flatMap((q) => [q.answer, ...q.rows.map((x) => x.answer)]).filter((a) => a?.officer && !a.awaits_client).length;
    const reconfirmWords = reconfirmed ? `the ${reconfirmed} background answer${reconfirmed === 1 ? "" : "s"} among the officer's marked for the client to re-confirm, re-confirmed by the client (C6.18)`
      : earlier ? `no background answer the case officer typed on release 2 waited for the client; the ${earlier} background answer${earlier === 1 ? "" : "s"} the case officer recorded on release 1 (the configured checkpoint) ${earlier === 1 ? "was" : "were"} re-confirmed by the client before the move (C6.18)` : "no answer marked for the client to re-confirm";
    const said = `${answered} answer${answered === 1 ? "" : "s"} typed (${by || "none needed"}), ${reconfirmWords}, ${confirmed} section${confirmed === 1 ? "" : "s"} confirmed by the case officer${kinds.length ? `; ${kinds.length} question${kinds.length === 1 ? "" : "s"} the Sample record does not hold took a Sample value by kind of answer (for example: ${kinds.slice(0, 3).map((k) => `"${k}"`).join(", ")})` : ""}`;
    if (left.length) throw new Stop(`Still not ready after ${said}: ${left.slice(0, 3).map((f) => `${f.form} for ${f.person} (${f.readiness.missing.filter((m) => m.reason !== "left empty on the form").slice(0, 2).map((m) => m.label).join(", ")})`).join("; ")}`);
    const followUps = byKind.some((f) => /national_id_|us_green_card_/.test(f));
    return { status: "done", shows: `Every form of release 2 waits on no fact for every person: ${said}.${empty ? ` ${empty} mandatory form field${empty === 1 ? "" : "s"} no answer fills ${empty === 1 ? "is" : "are"} named on Ready to file (QA-165).` : ""}${followUps ? ` ${HELD.followUps}.` : ""}`, why: null };
  });

  // C11.6 (P-380 Q3, the tech lead's ruling of 8 Nov 09:44 IST): one person's IMM 5257 on Paper with a written reason,
  // its copy made for a person to validate in Adobe; Validate is never simulated, so this filing waits for it.
  await stage("paper", "One person's IMM 5257 on Paper with a reason; its copy made to validate in Adobe (C11.6, C7.7)", async () => {
    const pl = s.paper_line, p = await prepare();
    const who = p.people.find((x) => x.label === pl.person);
    const item = who ? p.items.find((i) => i.kind === "form" && i.form === pl.form && i.subject === who.subject) : undefined;
    if (!who || !item) throw new Stop(`${pl.form} for ${pl.person} is not on this case's release 2`);
    if (item.channel !== "PAPER") must(await r.call(officer, "PATCH", `/runtime/items/${item.id}/channel`, { channel: "PAPER", reason: pl.reason, version: p.version }), `File ${pl.form} for ${pl.person} on Paper`);
    const copy = await copyOf(r, officer, caseId, { form: pl.form, subject: who.subject });
    // P-349 row 12b's method: the copy a person validated in Adobe on the Mac is read back through the product's upload
    // door, as the case officer would upload it; then it is printed and signed in pen (B132), in that order.
    const v: StoryValidated = await (opts.validatedFile?.(pl.person) ?? Promise.resolve({ kind: "none" as const, words: "No validated copy is looked for on this load." }));
    if (v.kind === "found" && v.copyId === copy) must(await r.upload(officer, `/runtime/form-copies/${copy}/validated`, v.bytes, v.name), `Read back the validated copy of ${pl.form} for ${pl.person}`);
    const after = (await prepare()).items.find((i) => i.id === item.id);
    if (after?.validated?.current) {
      must(await r.call(officer, "POST", `/runtime/items/${item.id}/sign-steps/print`, { copy: after.validated.copy }), `Print the validated copy of ${pl.form}`);
      must(await r.call(officer, "POST", `/runtime/items/${item.id}/sign-steps/sign_in_pen`, {}), `Sign ${pl.form} in pen`);
      paperRead = true;
      return { status: "done", shows: `${pl.form} for ${pl.person} filed on Paper by the case officer with a written reason; its copy validated in Adobe on the Mac and read back through the upload door, printed with its barcode page and signed in pen`, why: null };
    }
    // QA-316: the copy's own open mandatory form fields, read now (the product's list), never a fixed number.
    const open = ((await get<{ forms: { form: string; subject_id: string; fields_open?: unknown[] }[] }>(`/runtime/cases/${caseId}/forms`)).forms.find((f) => f.form === pl.form && f.subject_id === who.subject)?.fields_open ?? []).length;
    const held = v.kind === "found" ? `The validated file is for another copy of ${pl.form}, so it is not read back.` : v.words;
    return { status: "partial", shows: `${pl.form} for ${pl.person} filed on Paper by the case officer with a written reason; its copy made (${copy ? "generated" : "not made"}, ${open ? `${open} mandatory form field${open === 1 ? "" : "s"} left open on it` : "no mandatory form field left open on it"}); it waits for its validated copy`, why: `${held} Validate is never simulated (P-46, P-171). Until then this person's filing cannot be Ready to file (P-315).` };
  });

  // C7.3, C7.1, C7.7: the Online form's answer sheet, section by section "Entered in the portal"; a copy of each PDF form.
  await stage("forms", "Forms filled and the IMM 5257 Online answer sheet entered (C7.1, C7.3, C7.7)", async () => {
    let p = await prepare();
    let ticked = 0, copies = 0;
    const online = p.items.filter((i) => i.kind === "form" && i.channel === "ONLINE");
    for (const i of online) {
      const sheet = await get<SheetView>(`/runtime/items/${i.id}/answer-sheet`);
      for (const sec of sheet.sections) {
        if (sec.entered && !sec.out_of_date) continue;
        must(await r.call(officer, "POST", `/runtime/items/${i.id}/screens/${sec.key}/entered`, { version: sec.version }), `Tick "Entered in the portal" on ${i.form}`); ticked++;
      }
    }
    for (const i of p.items.filter((x) => x.kind === "form" && x.channel !== "ONLINE" && x.signature !== "HAND_SCANNED")) if (await copyOf(r, officer, caseId, i)) copies++;
    // QA-1081: an Online form's PDF is a copy for checking, never filed (P-145), but Forms shows its newest copy: the one the
    // configured checkpoint made on release 1 reads "Out of date" after the move and the new facts, so one is made from
    // today's facts too, as the case officer would press "Generate a new copy".
    let checking = 0;
    for (const i of online) if (await copyOf(r, officer, caseId, i)) checking++;
    p = await prepare();
    const notDone = p.items.filter((i) => i.kind === "form" && i.channel === "ONLINE" && i.state !== "done");
    // A barcode copy still waiting for its Validate (never one already read back: its own words name Validate too).
    const toValidate = p.items.filter((i) => i.kind === "form" && i.channel !== "ONLINE" && !i.validated?.current && /press Validate|Validate it in Adobe/.test(i.reason ?? ""));
    const forms = [...new Set(p.items.filter((i) => i.kind === "form" && i.channel !== "ONLINE" && i.signature !== "HAND_SCANNED").map((i) => i.form ?? ""))].sort();
    const why = [notDone.length ? `${notDone.length} of ${online.length} Online IMM 5257 items stay To do: ${[...new Set(notDone.map((i) => i.reason ?? ""))].join(" ")}` : "" /* QA-309: each item names what it waits on */, toValidate.length ? `${toValidate.length} barcode PDF${toValidate.length === 1 ? "" : "s"} not read back: ${HELD.validate}.` : ""].filter(Boolean).join(" ");
    // Review m6 (9 Nov): QA-153 is said with what the stage shows, never as something it still waits on (it waits on nothing for it).
    return { status: notDone.length || toValidate.length ? "partial" : "done", shows: `${online.length} Online IMM 5257 answer sheet${online.length === 1 ? "" : "s"}, ${ticked} section${ticked === 1 ? "" : "s"} ticked "Entered in the portal" by the case officer; ${copies} PDF cop${copies === 1 ? "y" : "ies"} filled from the confirmed facts (${forms.join(", ")}), and ${checking} cop${checking === 1 ? "y" : "ies"} of the Online IMM 5257 for checking, not for filing${forms.includes("IMM 5645") ? `; ${HELD.family}` : ""}`, why: why || null };
  });

  // C8.1: IMM 5476 printed, signed by hand, its scan uploaded, in that order.
  await stage("signed", "IMM 5476 printed, signed by hand and its scan uploaded (C8.1)", async () => {
    const items = (await prepare()).items.filter((i) => i.kind === "form" && i.signature === "HAND_SCANNED");
    for (const i of items.filter((x) => !["ready", "done"].includes(x.state))) {
      const copy = await copyOf(r, officer, caseId, i);
      must(await r.call(officer, "POST", `/runtime/items/${i.id}/sign-steps/print`, { copy }), `Print ${i.form}`);
      must(await r.call(officer, "POST", `/runtime/items/${i.id}/sign-steps/signed`, {}), `Mark ${i.form} signed`);
      must(await r.upload(officer, `/runtime/items/${i.id}/signed-scan`, specimen(`${s.signed_scan_words}: ${i.form}`), `${(i.form ?? "form").replace(/\s/g, "")}-signed-sample.pdf`), `Upload the signed scan of ${i.form}`);
    }
    const after = (await prepare()).items.filter((i) => i.kind === "form" && i.signature === "HAND_SCANNED");
    const ready = after.filter((i) => ["ready", "done"].includes(i.state)).length;
    return { status: ready === after.length && after.length ? "done" : "partial", shows: `${ready} of ${after.length} IMM 5476 copies printed, signed and their scans uploaded (synthetic scans, Sample)`, why: ready === after.length ? null : after.filter((i) => !["ready", "done"].includes(i.state)).map((i) => i.reason).join(" ") };
  });

  // C6.4: each person's checklist. The passport page is requested and received for everyone (a synthetic specimen);
  // IR-2d (Lead 44 on #5580): so the demo reads as a finished journey, every other line still open is requested and
  // received too, as a person would (request, then upload), each a synthetic specimen saying what it stands for; the
  // types samples/finished-story.json names in documents.leave_requested are requested only, so the list shows a line
  // still awaited. A line a person marked not applicable or waived is left as it is; a refusal stops here in its words.
  await stage("documents", "Documents: each person's checklist, most lines received (C6.4)", async () => {
    let passports = 0, others = 0, asked = 0, savedBytes = false;
    // SE-3 (review round 1, I1): a case not submitted (a partial run) has paid nothing, so its fee receipt line stays Requested.
    const leave = new Set([...s.documents.leave_requested, ...(opts.only ? [s.documents.fee_receipt_type] : [])]);
    const cl = await get<ChecklistView>(`/runtime/cases/${caseId}/checklist`);
    // Review N3: each line's state is read again before its upload, since one upload may also meet another line (a set).
    const stateOf = async (id: string) => (await get<ChecklistView>(`/runtime/cases/${caseId}/checklist`)).people.flatMap((x) => x.lines).find((x) => x.id === id)?.state;
    // SE-3: a case still collecting receives only a share of its open lines (passport pages first, the fee receipt last:
    // nothing is paid before filing); the rest stay Requested.
    const plan = opts.documents, open = cl.people.flatMap((person) => person.lines.filter((x) => ["not_requested", "requested", "rejected"].includes(x.state)).map((l) => ({ person, l })));
    const rank = (t: string) => (t === s.passport.document_type ? 0 : t === s.documents.fee_receipt_type ? 2 : 1);
    if (plan) open.sort((a, b) => rank(a.l.document_type) - rank(b.l.document_type));
    const receive = plan ? Math.floor(open.length * plan.receive_share) : open.length;
    let dueToday = 0;
    for (const [n, { person, l }] of open.entries()) {
        const passport = l.document_type === s.passport.document_type, what = l.label ?? l.document_type, later = n >= receive;
        const due = later && plan && dueToday < plan.due_today && cl.due_today ? cl.due_today : undefined;
        if (l.state === "not_requested") { must(await r.call(officer, "POST", `/runtime/checklist-lines/${l.id}/request`, due ? { due_on: due } : {}), `Request ${person.label}'s ${what}`); asked++; if (due) dueToday++; }
        if (later) continue;
        if (!passport && leave.has(l.document_type)) continue;
        if (!passport && (await stateOf(l.id)) === "received") continue;
        // Review N4: the fee payment receipt line carries the same Transaction Approved page the filings' records carry.
        const fee = l.document_type === s.documents.fee_receipt_type;
        const text = passport ? `${s.passport.words}: ${person.label}` : fee ? `${s.fee_receipt_page.words}: ${person.label}` : `${s.documents.words}: ${what}, ${person.label}`;
        // QA-1080: the first person's line of the saved read's type gets the statement its committed read was made of.
        const saved = !savedBytes && !opts.only && l.document_type === s.saved_read.document_type;   // the family case only
        const name = passport ? "passport-page-sample.pdf" : fee ? s.fee_receipt_page.file_name : saved ? s.saved_read.file_name : `${l.document_type.replace(/[^a-z0-9]+/gi, "-").slice(0, 60)}-sample.pdf`;
        must(await r.upload(officer, `/runtime/checklist-lines/${l.id}/documents`, saved ? fundsPdf() : specimen(text), name), `Upload ${person.label}'s ${what}`);
        if (saved) savedBytes = true;
        if (passport) passports++; else others++;
      }
    const after = (await get<ChecklistView>(`/runtime/cases/${caseId}/checklist`)).people;
    const lines = after.flatMap((x) => x.lines), got = lines.filter((l) => l.state === "received").length, waiting = lines.filter((l) => l.state === "requested").length;
    if (plan) return { status: "done", shows: `Collecting documents: ${after.length} people's checklists, ${lines.length} lines; ${got} received (${passports} passport pages and ${others} other documents, synthetic, Sample), ${waiting} still Requested, ${dueToday} of them due today`, why: null };
    return { status: "done", shows: `${after.length} people's checklists, ${lines.length} lines; ${got} received (${passports} passport pages and ${others} other documents uploaded now, ${asked} lines requested first; synthetic, Sample); ${waiting} still requested; the rest's warnings are passed with a reason on each filing`, why: null };
  });

  // C7.6: the representative of record reviews each filing; the case officer passes the remaining warnings with a
  // reason and presses Ready to file.
  await stage("ready", "Every filing reaches Ready to file (C7.6, C7.7)", async () => {
    if (!rep) throw new Stop("The case has no representative of record to review its filings");
    const held: string[] = [];
    const paperSubject = (await prepare()).people.find((x) => x.label === s.paper_line.person)?.subject;
    const pin = (await get<CaseView>(`/runtime/cases/${caseId}`)).pin?.revision;
    for (const f of (await prepare()).filings) {
      if (f.status === "ready_to_file") continue;
      const rd = (await prepare()).readiness.find((x) => x.filing === f.id);
      // A block is never passed (P-315): the filing waits, said in its own words, and the others go on.
      if (rd?.blocks.length) { held.push(`${f.label}: ${rd.blocks.map((b) => b.words).join(" ")}`); continue; }
      // GOLDEN-4OF4 (Film 1, 16 Dec): where the validated Paper copy is kept (the Mac) nothing blocks this filing, and it was
      // recorded with the others (4 of 4, the golden check FAIL). It is the filing the finished case leaves open, on every
      // machine: the representative's review is a person's step the story does not take for it.
      if (paperSubject && f.applicants.some((a) => a.subject === paperSubject)) { held.push(`${f.label}: ${HELD.representative}.`); continue; }
      must(await r.call(rep, "POST", `/runtime/filings/${f.id}/review`, { note: s.review_note, facts_hash: rd?.facts_hash, pin_revision: pin }), `The representative reviews ${f.label}`);
      const warns = ((await prepare()).readiness.find((x) => x.filing === f.id)?.warns ?? []).map((w) => w.code);
      for (const code of [...new Set(warns)]) must(await r.call(officer, "POST", `/runtime/filings/${f.id}/warnings/${code}/pass`, { reason: s.pass_reason }), `Pass the warning ${code} on ${f.label}`);
      must(await r.call(officer, "POST", `/runtime/filings/${f.id}/ready`, {}), `Ready to file: ${f.label}`);
    }
    const filings = (await prepare()).filings, ready = filings.filter((f) => f.status === "ready_to_file").length;
    // C7.5: the rules checks' findings warn and never stop Ready to file; any still open is said, never hidden.
    const open = (await get<{ findings: { state: string; quote: string }[] }>(`/runtime/cases/${caseId}/findings`)).findings.filter((x) => x.state === "open");
    return { status: ready === filings.length ? "done" : "partial", shows: `${ready} of ${filings.length} filings Ready to file: each reviewed by the representative of record, its open warnings (documents not collected) passed by the case officer with a reason; ${open.length ? `${open.length} open Review finding${open.length === 1 ? "" : "s"}` : "no open Review finding"}`, why: [...held, ...open.slice(0, 2).map((x) => x.quote)].join(" ") || null };
  });

  // C8.2 (BR-11): one "Record the submission" records the whole submission group: the family's filings go together.
  await stage("record", "The submission is recorded: portal, our reference, a Sample application number and a Sample UCI (C8.2)", async () => {
    const today = (await get<ChecklistView>(`/runtime/cases/${caseId}/checklist`)).today;
    let p = await prepare();
    // BR-11 records a whole group, and only when every filing in it is Ready to file (C8.2-1): a filing still waiting
    // (the Paper IMM 5257 above) is split out of the family's group first, with a reason, by the product's own step.
    const split: string[] = [];
    for (const f of p.filings.filter((x) => x.status !== "ready_to_file")) {
      const g = p.groups.find((x) => x.filings.includes(f.id) && x.filings.length > 1);
      if (!g) continue;
      must(await r.call(officer, "POST", `/runtime/groups/${g.id}/split`, { filing: f.id, reason: s.paper_line.split_reason, version: p.version }), `Split ${f.label} out of the family's submission`);
      split.push(f.label); p = await prepare();
    }
    const group = p.groups.find((g) => g.filings.every((id) => p.filings.find((f) => f.id === id)?.status === "ready_to_file"));
    if (!group) throw new Stop("No submission group has every filing Ready to file");
    const subjectOf = (id: string) => p.filings.find((f) => f.id === id)!.applicants[0].subject;
    const k = s.record;
    const done = must<{ recorded?: string[] }>(await r.call(officer, "PATCH", `/runtime/groups/${group.id}/record`, {
      filings: group.filings.map((id, n) => ({ filing: id, our_reference: `${k.our_reference_prefix}-${n + 1}`, submitted_on: today, application_number: `${k.application_number_prefix}${n + 1}`, fee_receipt: k.fee_receipt })),
      ucis: group.filings.map((id, n) => ({ subject: subjectOf(id), uci: `${k.uci_prefix}${n + 1}` })), version: p.version }), "Record the submission");
    recorded = (done.recorded ?? []).length;
    // IR-2d: the fee receipt's evidence on each recorded filing (feeReceiptPages); a page refused after the record is
    // saved never reads as a stop: the record stands, the stage is partial and names each page not stored (review I1).
    const pages = await feeReceiptPages(r, officer, (done.recorded ?? []).map((id) => ({ id, label: p.filings.find((f) => f.id === id)?.label ?? "a filing" })), s);
    // Break M2: Done only when every filing of the case is recorded; any other, however it came apart, is named.
    const left = (await prepare()).filings.filter((f) => f.status !== "submitted").map((f) => `${f.label} (${f.status.replace(/_/g, " ")})`);
    const why = [left.length ? `Not recorded yet: ${left.join(", ")}${split.length ? `; split out by the story, ${paperRead ? `its validated copy read back, ${HELD.representative}` : `waiting for its validated copy (${HELD.paper})`}` : ""}.` : "", pages.missed.length ? `Recorded, but a fee receipt page was not stored: ${pages.missed.join("; ")}.` : ""].filter(Boolean).join(" ");
    return { status: left.length || pages.missed.length ? "partial" : "done", shows: `${recorded} filings recorded as submitted on ${today} (${p.portal_words ?? p.portal}), one action for the family's submission group (BR-11): each Ready to file first, each with our reference, its own Sample application number and each person's Sample UCI; ${pages.stored} fee receipt page${pages.stored === 1 ? "" : "s"} (Transaction Approved, synthetic, Sample) uploaded; the filings are read-only now${split.length ? `; split out with a reason, to file on its own later: ${split.join(", ")}` : ""}`, why: why || null };
  });
  // QA-1080 (demo scene 9, C6.5): the guardrail to show. "Fill this from documents" on the section that asks the saved
  // read's fact replays the committed AI read of the statement uploaded above (US$0, no model call), and nobody presses
  // Confirm & use: the value waits for a person. Last, after the record, so the filings' facts and reviews are as before;
  // a refusal is said, never thrown (the record is saved).
  await stage("guardrail", "A value read from a document waits for Confirm & use (C6.5)", async () => {
    const k = s.saved_read;
    const sec = (await get<{ sections: Section[] }>(`/runtime/cases/${caseId}/questionnaire?mode=agent`)).sections.find((x) => x.questions.some((q) => q.fact === k.fact));
    if (!sec) return { status: "partial", shows: "No section of this case asks for the value", why: `${k.fact} is not asked on this release. ${HELD.review}.` };
    const res = await r.call(officer, "POST", `/runtime/cases/${caseId}/sections/${sec.section}/fill-from-documents`, { subjectId: sec.subjectId, mode: "replay" });
    if (res.status >= 300) return { status: "partial", shows: "The document was not read", why: `${words(res)} ${HELD.review}.` };
    const b = res.body as { cost_usd?: number; proposals?: { fact: string; state: string; replayed: boolean; differs?: boolean }[] } | null;
    const p = (b?.proposals ?? []).find((x) => x.fact === k.fact && x.state === "proposed" && x.replayed);
    return { status: "partial", shows: p ? `One value from a saved AI read (replayed, US$${b?.cost_usd ?? 0}) waits for Confirm & use${p.differs ? "; it differs from the current answer, so Confirm & use would open a check" : ""}` : "No value waits for Confirm & use",
      why: `${p ? "" : "The saved read proposed nothing for this fact. "}${HELD.review}.` };
  });
  return { stages, release, recorded };
}

/** IR-2d (Lead 44 on #5580): IRCC's Transaction Approved page (a synthetic one-page PDF, Sample) uploaded as each
 *  recorded filing's fee receipt through the product's own door (B149), as the case officer does once the fees are paid.
 *  A refusal is collected in its words with the filing's label, never thrown: the record is already saved (review I1). */
export async function feeReceiptPages(r: Pick<Routes, "upload">, officer: string, filings: { id: string; label: string }[], s: Pick<StorySample, "fee_receipt_page"> = storySample()): Promise<{ stored: number; missed: string[] }> {
  const out = { stored: 0, missed: [] as string[] };
  for (const f of filings) {
    const res = await r.upload(officer, `/runtime/filings/${f.id}/record/fee-receipt`, specimen(s.fee_receipt_page.words), s.fee_receipt_page.file_name);
    if (res.status >= 300) out.missed.push(`${f.label}: ${words(res)}`); else out.stored++;
  }
  return out;
}

/** A copy of one form for one person (C7.1), filled from the case's confirmed facts; waits for it, like a person would. */
async function copyOf(r: Routes, officer: string, caseId: string, i: { form?: string; subject: string }): Promise<string | null> {
  const key = `finished-story-${i.form}-${i.subject}`.replace(/[^A-Za-z0-9-]/g, "-").slice(0, 80);
  const made = await r.call(officer, "POST", `/runtime/cases/${caseId}/forms/${encodeURIComponent(i.form ?? "")}/${i.subject}/generate`, { idempotencyKey: key });
  const id = (made.body as { id?: string } | null)?.id;
  if (!id) throw new Stop(`Fill ${i.form}: ${words(made)}`);
  for (const until = Date.now() + 90_000; Date.now() < until;) {
    const st = ((await r.call(officer, "GET", `/runtime/form-copies/${id}`)).body as { status?: string } | null)?.status;
    if (st === "GENERATED") return id;
    if (st === "FAILED") throw new Stop(`Fill ${i.form}: the copy failed`);
    await new Promise((res) => setTimeout(res, 300));
  }
  throw new Stop(`Fill ${i.form}: still filling after 90 s`);
}

/** QA-1307: a person's name as the Clients page shows it, for matching one person: spaces and letter case aside. */
export const personKey = (v: string) => v.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

/** QA-1307: whether the demo front office (samples/demo-front-office.json) signs this person's retainer, which wins the
 *  prospect and so makes them the firm's client (FO-8, case-clients/prospect-won.ts). */
export function wonInFrontOffice(name: string, file: Pick<DemoFrontOfficeFile, "leads"> = JSON.parse(readFileSync(join(STUDIO, "samples", "demo-front-office.json"), "utf8"))): boolean {
  return file.leads.some((l) => l.retainer?.signed === true && personKey(`${l.givenNames} ${l.familyName}`) === personKey(name));
}

/** QA-1307: `find` read again until it gives a client id, at most `waitMs` (then null). A won prospect's client is made by
 *  the won-prospect poll (case-clients/live.ts, about every 10 s), not at once when the retainer is signed. */
export async function waitForClient(find: () => Promise<string | null>, waitMs = 0, stepMs = 1_000): Promise<string | null> {
  const until = Date.now() + waitMs;
  for (;;) {
    const id = await find();
    if (id || Date.now() >= until) return id;
    await new Promise((res) => setTimeout(res, stepMs));
  }
}
/** How long the thin case waits for the won prospect's client: the poll's 10 s, a few times over. */
export const WON_CLIENT_WAIT_MS = 60_000;

/** C10.2 row 16: the thin second case, opened on release 1 by the case officer (before release 2 goes out). QA-1307: when
 *  its principal is already the firm's client (won by the demo front office), the step opens it from that client's offer
 *  instead (features/checkpoint/125-thin-case.ts); this is the opening for a principal who is no client yet. */
export async function openThinCase(r: Routes, combinationId: string, s: StorySample = storySample()): Promise<{ caseId: string | null; release: number | null; why: string | null }> {
  const t = s.thin_case;
  const made = await r.call("user-O", "POST", "/runtime/cases", { combinationId, reference: t.reference, clientActor: t.client, principal: { displayName: t.principal }, idempotencyKey: "sample-vv-thin-1" });
  const b = made.body as { id?: string; pin?: { release_version?: number } } | null;
  return made.status < 300 ? { caseId: b?.id ?? null, release: b?.pin?.release_version ?? null, why: null } : { caseId: null, release: null, why: words(made) };
}

/** SE-3's stages per case: collecting documents stops after the documents; the other is taken to Ready to file and not
 *  recorded (no "record", no "guardrail"; neither moves release: both open on the newest one). */
export const MORE_STAGES = { docs: ["facts", "documents"], ready: ["facts", "forms", "signed", "documents", "ready"] } as const;
export type MoreCaseResult = { caseId: string | null; release: number | null; stages: StoryStage[]; why: string | null };

/** SE-3 (A629 "one form, four cases"): one more Visitor visa case, opened by the case officer through the product's own
 *  route with `user-T` as representative of record (BR-20), its people added by name, then taken through the family
 *  story's own stages (finishFamilyCase, `only`) as far as its stage goes. A refusal is said, never thrown. */
export async function openMoreCase(r: Routes, combinationId: string, which: keyof MoreCases, s: StorySample = storySample()): Promise<MoreCaseResult> {
  const m = s.more_cases[which], key = m.reference.toLowerCase();
  const made = await r.call("user-O", "POST", "/runtime/cases", { combinationId, reference: m.reference, clientActor: m.client, representative: m.representative, principal: { displayName: m.principal }, idempotencyKey: key });
  const b = made.body as { id?: string; pin?: { release_version?: number } } | null;
  if (made.status >= 300 || !b?.id) return { caseId: null, release: null, stages: [], why: words(made) };
  for (const [n, p] of m.people.entries()) {
    const added = await r.call("user-O", "POST", `/runtime/cases/${b.id}/people`, { role: p.role, displayName: p.displayName, idempotencyKey: `${key}-person-${n + 1}` });
    if (added.status >= 300) return { caseId: b.id, release: b.pin?.release_version ?? null, stages: [], why: `Add ${p.displayName}: ${words(added)}` };
  }
  const plan = which === "docs" ? { receive_share: s.more_cases.docs.receive_share, due_today: s.more_cases.docs.due_today } : undefined;
  const out = await finishFamilyCase(r, b.id, s, { only: [...MORE_STAGES[which]], facts: m.facts, ...(plan ? { documents: plan } : {}) });
  const held = out.stages.filter((x) => x.status !== "done");
  return { caseId: b.id, release: b.pin?.release_version ?? null, stages: out.stages, why: held.length ? held.map((x) => `${x.title}: ${x.why ?? x.status}`).join(" ") : null };
}
