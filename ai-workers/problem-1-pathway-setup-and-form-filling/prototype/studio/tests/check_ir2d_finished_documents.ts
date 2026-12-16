// IR-2d (Lead 44 on #5580; investor-ready audit #5503 screens 8 and 10): after a reset, Demo › Load the finished story
// leaves the Sample family case as a finished journey: most of its checklist lines received (each a synthetic specimen,
// uploaded by the case officer through the product's own doors), the types samples/finished-story.json leaves out still
// Requested, and on every recorded filing a fee receipt page (IRCC's Transaction Approved page, synthetic, Sample),
// which is what the submission card shows. Read through the product's routes as the case officer (the screens' reads).
// One reset and one story load (about 5 minutes). Never the demo (:4400).
//   zsh studio/tools/isolated.sh rt_ir2d 4473 start && tsx studio/tests/check_ir2d_finished_documents.ts 4473
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 4473), STUDIO = join(import.meta.dirname, "..");
if (PORT === 4400) { console.log("refused: this check resets the demo and loads the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};
const sample = JSON.parse(readFileSync(join(STUDIO, "samples", "finished-story.json"), "utf8")) as { documents: { leave_requested: string[] }; fee_receipt_page: { file_name: string } };

// 1. A reset first (the row's "after a reset"), then the story, which starts from the emptied demo.
const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
ok("IR-2d-1 pass: the demo resets", reset.status < 300, reset.status);
const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
ok("IR-2d-2 pass: the finished story starts (202)", started.status === 202, started.status);
let story: Record<string, any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any -- the status route's story, read loosely
for (const until = Date.now() + 900_000; Date.now() < until;) {
  await new Promise((res) => setTimeout(res, 3000));
  story = (await call("GET", "/demo/status")).body?.story ?? null;
  if (story?.state !== "running") break;
}
ok("IR-2d-3 pass: the finished story is done", story?.state === "done", story?.error ?? story?.state);
const stage = (k: string) => (story?.stages ?? []).find((x: { key: string }) => x.key === k) as { status: string; shows: string; why: string | null } | undefined;
const caseId: string | null = story?.cases?.family ?? null;
ok("IR-2d-4 pass: the story names its family case", !!caseId, story?.cases);

// 2. The case's documents, as the case officer's Documents section reads them.
const cl = caseId ? (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, "user-O")).body : null;
const lines: { document_type: string; state: string }[] = (cl?.people ?? []).flatMap((p: { lines: unknown[] }) => p.lines);
const received = lines.filter((l) => l.state === "received").length;
const open = lines.filter((l) => ["not_requested", "requested", "rejected"].includes(l.state));
ok(`IR-2d-5 pass: most document lines are received (${received} of ${lines.length})`, lines.length > 0 && received * 4 >= lines.length * 3, { received, lines: lines.length, stage: stage("documents")?.shows });
ok("IR-2d-6 pass: no line is left Not requested", !lines.some((l) => l.state === "not_requested"), lines.filter((l) => l.state === "not_requested").map((l) => l.document_type));
const leave = new Set(sample.documents.leave_requested);
ok("IR-2d-7 pass: every line still open is Requested and of a type the sample file leaves out", open.every((l) => l.state === "requested" && leave.has(l.document_type)) && (leave.size === 0 || open.length > 0), open.map((l) => `${l.document_type}:${l.state}`));

// 3. The fee receipt on each recorded filing, as the submission card reads it (Prepare view, record.fee_receipt_files).
const prep = caseId ? (await call("GET", `/runtime/cases/${caseId}/prepare`, undefined, "user-O")).body : null;
const recorded: { label: string; record: { fee_receipt_files?: { file_name: string; media_type: string }[] } | null }[] = (prep?.filings ?? []).filter((f: { record?: unknown }) => !!f.record);
ok("IR-2d-8 pass: the family's filings are recorded", recorded.length >= 3, { recorded: recorded.length, stage: stage("record")?.status });
ok("IR-2d-9 pass: every recorded filing shows its fee receipt page (Transaction Approved, a PDF, the sample file's name)",
  recorded.length > 0 && recorded.every((f) => (f.record?.fee_receipt_files ?? []).some((x) => x.file_name === sample.fee_receipt_page.file_name && x.media_type === "application/pdf")),
  recorded.map((f) => `${f.label}: ${(f.record?.fee_receipt_files ?? []).map((x) => x.file_name).join(",") || "none"}`));
ok("IR-2d-10 pass: the record stage says the fee receipt pages were uploaded", /fee receipt page/.test(stage("record")?.shows ?? ""), stage("record")?.shows);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
