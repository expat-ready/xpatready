// SE-3 (founder A629 "one form, four cases"; design/sample-estate-2026-12.md §2b): after the golden reset the demo copy
// has four Visitor visa (IMM 5257) cases in four stages, read through the case API as the case officer. On an isolated
// copy with the local sign-in. No browser, no model call (US$0).
//   pass: after tools/demo-golden.sh (exit 0, its golden check PASS, inside its 15-minute loop): exactly 4 cases on the
//         Visitor visa, in 4 distinct stages: new (nothing received, no filing ready or submitted); collecting documents
//         (some lines received, >= 2 Requested, one of them due on the firm's today, no filing ready); Ready to file and
//         not submitted (every filing Ready to file, nothing recorded, its fee receipt line not received: nothing is paid
//         before filing); submitted with a
//         fee receipt (filings recorded, each with the receipt number and its Transaction Approved page); no person on any
//         case has a name on samples/demo-residue-names.json; a second run gives the same 4 references and no fifth.
//   fail: (unit, the stage reader on the routes' own shapes) a case with a document received is not "new"; a collecting
//         case with one Requested line, or none due today, is not "collecting"; a case Ready to file with its fee receipt
//         line received, or with a filing still in progress, is not "ready"; a filing submitted without its fee receipt
//         page is not "submitted"; three stages are not four; a fifth case is named.
//   Mutation: drop features/checkpoint/210-more-cases.ts → the "4 cases in 4 stages" line fails (2 cases).
//   zsh studio/tools/isolated.sh se3_four 4692 start PLATFORM_IDENTITY=local && tsx studio/tests/check_se3_four_cases.ts 4692 xr_studio_se3_four
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 4692), BASE = `http://localhost:${PORT}/api`, STUDIO = join(import.meta.dirname, "..");
if (PORT === 4400) { console.log("refused: this check resets the demo; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// ---- the stage reader (the routes' own shapes, only the fields read here)
type Filing = { id: string; status: string; record?: { fee_receipt?: string | null; fee_receipt_files?: unknown[]; reviewed_by?: { id: string } | null } | null };
type Prep = { filings: Filing[] };
type Checklist = { due_today?: string; people: { label: string; lines: { state: string; due_on?: string | null; document_type?: string }[] }[] };
/** The fee receipt's checklist line (samples/finished-story.json documents.fee_receipt_type). */
const FEE_LINE = "fee_payment_receipt";
export type CaseRead = { reference: string; prep: Prep; checklist: Checklist };
export type Stage = "new" | "collecting" | "ready" | "submitted" | "other";
export function stageOf(c: CaseRead): Stage {
  const f = c.prep.filings, lines = c.checklist.people.flatMap((p) => p.lines);
  const received = lines.filter((l) => l.state === "received").length, requested = lines.filter((l) => l.state === "requested");
  if (f.length && f.some((x) => x.status === "submitted") && f.filter((x) => x.status === "submitted").every((x) => !!x.record?.fee_receipt && (x.record.fee_receipt_files ?? []).length > 0)) return "submitted";
  // Review round 1 (I1): Ready to file is before any payment, so no fee receipt line is received yet.
  if (f.length && f.every((x) => x.status === "ready_to_file")) return lines.some((l) => l.document_type === FEE_LINE && l.state === "received") ? "other" : "ready";
  if (f.some((x) => ["ready_to_file", "submitted"].includes(x.status))) return "other";
  if (received === 0) return "new";
  if (requested.length >= 2 && requested.some((l) => !!c.checklist.due_today && l.due_on === c.checklist.due_today)) return "collecting";
  return "other";
}
export const fourStages = (cases: CaseRead[]) => cases.length === 4 && new Set(cases.map(stageOf)).size === 4 && !cases.some((c) => stageOf(c) === "other");

{
  const line = (state: string, due_on: string | null = "2026-12-29", document_type = "passport_information_page_copy") => ({ state, due_on, document_type });
  const read = (filings: Filing[], lines: { state: string; due_on: string | null; document_type: string }[], reference = "X"): CaseRead => ({ reference, prep: { filings }, checklist: { due_today: "2026-12-15", people: [{ label: "A", lines }] } });
  const nw = read([{ id: "1", status: "in_progress" }], [line("not_requested")]);
  const col = read([{ id: "1", status: "in_progress" }], [line("received"), line("requested", "2026-12-15"), line("requested")]);
  const rdy = read([{ id: "1", status: "ready_to_file" }], [line("received"), line("requested", "2026-12-29", FEE_LINE)]);
  const sub = read([{ id: "1", status: "submitted", record: { fee_receipt: "R-1", fee_receipt_files: [{}] } }], [line("received")]);
  ok("SE-3 pass (unit): new, collecting, ready and submitted read as four stages", stageOf(nw) === "new" && stageOf(col) === "collecting" && stageOf(rdy) === "ready" && stageOf(sub) === "submitted" && fourStages([nw, col, rdy, sub]));
  ok("SE-3 fail (unit): a case with a document received is not \"new\"", stageOf(read([{ id: "1", status: "in_progress" }], [line("received"), line("not_requested")])) !== "new");
  ok("SE-3 fail (unit): a case Ready to file with its fee receipt line received is not \"ready\" (nothing is paid before filing)", stageOf(read([{ id: "1", status: "ready_to_file" }], [line("received"), line("received", "2026-12-29", FEE_LINE)])) !== "ready");
  ok("SE-3 fail (unit): a case with one filing Ready to file and one still in progress is not \"ready\"", stageOf(read([{ id: "1", status: "ready_to_file" }, { id: "2", status: "in_progress" }], [line("received")])) !== "ready");
  ok("SE-3 fail (unit): a case collecting with one Requested line is not \"collecting\"", stageOf(read([{ id: "1", status: "in_progress" }], [line("received"), line("requested", "2026-12-15")])) !== "collecting");
  ok("SE-3 fail (unit): Requested lines none of them due today are not \"collecting\"", stageOf(read([{ id: "1", status: "in_progress" }], [line("received"), line("requested"), line("requested")])) !== "collecting");
  ok("SE-3 fail (unit): a filing submitted without its fee receipt page is not \"submitted\"", stageOf(read([{ id: "1", status: "submitted", record: { fee_receipt: "R-1", fee_receipt_files: [] } }], [])) !== "submitted");
  ok("SE-3 fail (unit): three stages, or a fifth case, are not four stages", !fourStages([nw, col, rdy]) && !fourStages([nw, col, rdy, sub, nw]) && !fourStages([nw, nw, rdy, sub]));
}

const get = async <T,>(path: string, who = "user-O"): Promise<T> => {
  const r = await fetch(`${BASE}${path}`, { headers: { "x-actor": who } }).catch(() => fetch(`${BASE}${path}`, { headers: { "x-actor": who } }));
  if (r.status >= 300) throw new Error(`GET ${path}: HTTP ${r.status}`);
  return await r.json() as T;
};
type CaseRow = { id: string; reference: string | null; combination: string; client_name?: string };
async function readAll(): Promise<{ rows: CaseRow[]; reads: CaseRead[]; names: string[] }> {
  const rows = (await get<{ cases: CaseRow[] }>("/runtime/cases")).cases.filter((c) => c.combination === "Visitor visa");
  const reads: CaseRead[] = [], names: string[] = [];
  for (const c of rows) {
    const prep = await get<Prep & { people: { label: string }[] }>(`/runtime/cases/${c.id}/prepare`);
    reads.push({ reference: c.reference ?? c.id, prep, checklist: await get<Checklist>(`/runtime/cases/${c.id}/checklist`) });
    names.push(...prep.people.map((p) => p.label), c.client_name ?? "");
  }
  return { rows, reads, names: names.filter(Boolean) };
}
const golden = () => { const t0 = Date.now(); const r = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_200_000 }); return { ...r, seconds: (Date.now() - t0) / 1000 }; };

const run = golden();
console.log(run.stdout.trim().split("\n").map((l) => `      ${l}`).join("\n"));
ok(`SE-3 pass: demo-golden.sh exits 0 and its golden check passes, inside its 15-minute loop (${Math.round(run.seconds)} s)`, run.status === 0 && /PASS {2}golden demo copy/.test(run.stdout) && run.seconds < 900, run.stdout + run.stderr);
const first = await readAll();
ok("SE-3 pass: 4 cases on the Visitor visa, read through the case API, in 4 distinct stages: new, collecting documents, Ready to file, submitted with a fee receipt",
  fourStages(first.reads), first.reads.map((c) => `${c.reference}: ${stageOf(c)}`));
const by = Object.fromEntries(first.reads.map((c) => [c.reference, stageOf(c)]));
ok("SE-3 pass: SAMPLE-VV-DOCS-1 is collecting documents and SAMPLE-VV-READY-1 is Ready to file, not submitted", by["SAMPLE-VV-DOCS-1"] === "collecting" && by["SAMPLE-VV-READY-1"] === "ready", by);
const ready = first.reads.find((c) => c.reference === "SAMPLE-VV-READY-1");
ok("SE-3 pass: the Ready to file case names no submission (nothing recorded)", !!ready && ready.prep.filings.every((f) => !f.record), ready?.prep.filings);
const fee = (ready?.checklist.people ?? []).flatMap((p) => p.lines).filter((l) => l.document_type === FEE_LINE);
ok("SE-3 pass (review round 1, I1): the Ready to file case's fee receipt line is there and not received (nothing paid before filing)", fee.length > 0 && fee.every((l) => l.state !== "received"), fee);
// The residue list as demo-golden-check.ts reads it (read here: that file imports the app's decorated core).
const pats = (JSON.parse(readFileSync(join(STUDIO, "samples", "demo-residue-names.json"), "utf8")) as { patterns: string[] }).patterns.map((p) => new RegExp(p, "i"));
const residueHit = (name: string) => pats.some((p) => p.test(name));
ok("SE-3 pass: no person or client on any case has a name on the residue list", first.names.length >= 4 && !first.names.some(residueHit), first.names.filter(residueHit));

const again = golden();
ok("SE-3 pass: a second demo-golden.sh exits 0", again.status === 0, again.stdout + again.stderr);
const second = await readAll();
const refs = (x: { reads: CaseRead[] }) => x.reads.map((c) => c.reference).sort().join(",");
ok("SE-3 pass: the second run gives the same 4 cases in the same stages, no fifth (idempotent)", second.reads.length === 4 && refs(second) === refs(first) && fourStages(second.reads), second.reads.map((c) => `${c.reference}: ${stageOf(c)}`));

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
