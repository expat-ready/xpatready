// MINOR-BATCH-F1 (forms Minors): QA-104, QA-106 and QA-109, each with a passing and a failing case. No database, no
// server, no model call (US$0): the attach path runs on an in-memory stand-in of the few tables it reads.
//   from prototype/: npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_forms_minor_f1.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addFormLine } from "../api/src/form-lines.ts";
import { formCan } from "../api/src/form-uses.ts";
import { rowActionOf } from "../api/src/form-row-action.ts";
import { batchCostWords } from "../contracts/ai-work.ts";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${!cond && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

// ── QA-104 (C1.7, P-61, P-62 §3): a new line's channel follows what the Form library records IRCC accepts.
type Accept = { account: string; channels: string[]; basis: string; quote: string | null; sourceUrl: string | null };
function standIn(accepts: Accept[], portalKey: string | null) {
  const created: Record<string, unknown>[] = [];
  const db = {
    govFormDef: { findUnique: async () => ({ retiredAt: null, formKind: "FORM", displayName: "Application for a study permit" }) },
    libraryChange: { findFirst: async () => null },
    combinationForm: { findMany: async () => [], createMany: async ({ data }: { data: Record<string, unknown>[] }) => { created.push(...data); return { count: data.length }; } },
    combination: { findUnique: async () => ({ portalKey }) },
    formEdition: { findMany: async () => [{ editionLabel: "IMM 1294 (09-2025)", accepts, form: { formKey: "IMM 1294" } }] },
  };
  return { db, created };
}
const line = { workspaceId: "w", combinationId: "c", govFormDefId: "d", formKey: "IMM 1294", origin: "AI_FOUND" as const, by: "u", sourceQuote: "Application for a study permit (IMM 1294)" };
const rec = (account: string, channels: string[]): Accept => ({ account, channels, basis: "SAMPLE_FIXTURE", quote: "Apply online.", sourceUrl: null });
const attach = async (accepts: Accept[], portal: string | null) => { const s = standIn(accepts, portal); await addFormLine(s.db as never, line); return s.created[0] as { channel?: string; signature?: string } | undefined; };

const online = await attach([rec("ANY", ["ONLINE"])], "IRCC_SECURE_ACCOUNT");
ok("C1.7 QA-104 pass: a form the library records IRCC accepts Online only is attached as Online, never PDF upload", online?.channel === "ONLINE" && online?.signature === "NONE", online);
const both = await attach([rec("ANY", ["ONLINE", "PDF_UPLOAD"])], "IRCC_SECURE_ACCOUNT");
ok("C1.7 QA-104 fail: when IRCC also accepts a PDF upload, the line stays a PDF upload (F1, P-102)", both?.channel === "PDF_UPLOAD", both);
const none = await attach([], "IRCC_SECURE_ACCOUNT");
ok("C1.7 QA-104 fail: with no record the line stays a PDF upload (Sample, release says why)", none?.channel === "PDF_UPLOAD", none);
const paper = await attach([rec("ANY", ["PAPER", "PDF_UPLOAD"])], "PAPER");
ok("C1.7 QA-104 pass: on a paper filing the line is filed on paper, signed with a pen", paper?.channel === "PAPER" && paper?.signature === "PEN", paper);
const otherAccount = await attach([rec("PR_PORTAL", ["ONLINE"])], "IRCC_SECURE_ACCOUNT");
ok("C1.7 QA-104 fail: another account's Online-only record never applies (C-3)", otherAccount?.channel === "PDF_UPLOAD", otherAccount);

// ── QA-109 (C3.7, P-52, P-116): never a greyed Delete that says "retire it instead" while Retire is refused too.
const draftUse = [{ label: "Study permit › Outside Canada (draft)" }];
const kept = formCan({ pending: null, approved: true, wasReleased: false, retiredAt: false, retiredOnlyOn: null, blocking: draftUse });
ok("C3.7 QA-109 pass: approved file, used by a draft only: Delete says to remove it there first, then retire it", /^Still used: Study permit › Outside Canada \(draft\)\. Remove it there first, then retire it: its approved official file is kept, never deleted\.$/.test(kept.delete ?? ""), kept);
ok("C3.7 QA-109 fail: while Retire is refused, Delete never points at it ('retire it instead')", !(kept.retire && /retire it instead/.test(kept.delete ?? "")), kept);
const free = formCan({ pending: null, approved: true, wasReleased: false, retiredAt: false, retiredOnlyOn: null, blocking: [] });
ok("C3.7 QA-109 fail: once nothing uses it, Retire is open and Delete still says retire it instead", free.retire === null && free.delete === "Its approved official file is kept, never deleted: retire it instead.", free);
const plain = formCan({ pending: null, approved: false, wasReleased: false, retiredAt: false, retiredOnlyOn: null, blocking: draftUse });
ok("C3.7 QA-109 fail: a form with nothing to keep, used by a draft: Delete still says remove it there first", plain.delete === "Still used: Study permit › Outside Canada (draft). Remove it there first." && /delete it instead/.test(plain.retire ?? ""), plain);
const retiredLine = formCan({ pending: null, approved: false, wasReleased: false, retiredAt: false, retiredOnlyOn: "Visitor visa", blocking: draftUse });
ok("C3.7 QA-109 pass: a retired line points to it and a draft uses it: remove it, then retire it", /Remove it there first, then retire it: a retired line on Visitor visa still points to it\./.test(retiredLine.delete ?? ""), retiredLine);

// ── FORM-RETIRE-RELEASED (C3.7, P-116; as QA-109): a released form a draft still uses never gets "it is retired" on
// Delete while Retire is refused; once nothing uses it the row offers Retire.
const row = (can: ReturnType<typeof formCan>, released: boolean) => rowActionOf(false, { key: "IMM 1294", label: "IMM 1294", trail: [], retired: false, released, uses: [], can, pending: null, history: [] } as never, null);
const relUsed = formCan({ pending: null, approved: false, wasReleased: true, retiredAt: false, retiredOnlyOn: null, blocking: draftUse });
ok("C3.7 FORM-RETIRE-RELEASED pass: released and used by a draft: Delete names the draft and says to remove it there first", relUsed.delete === "Still used: Study permit › Outside Canada (draft). Remove it there first, then retire it: it was released, so it is retired, never deleted (released versions and cases point to its exact edition).", relUsed);
ok("C3.7 FORM-RETIRE-RELEASED fail: never 'it is retired' on Delete while Retire is refused", !(relUsed.retire && /^It was released, so it is retired/.test(relUsed.delete ?? "")) && relUsed.retire === "Still used: Study permit › Outside Canada (draft).", relUsed);
const relUsedRow = row(relUsed, true);
ok("C3.7 FORM-RETIRE-RELEASED pass (row): the Form library row shows Retire, greyed with what still uses it", relUsedRow.kind === "RETIRE" && relUsedRow.why === "Still used: Study permit › Outside Canada (draft).", relUsedRow);
const relFree = formCan({ pending: null, approved: false, wasReleased: true, retiredAt: false, retiredOnlyOn: null, blocking: [] });
const relFreeRow = row(relFree, true);
ok("C3.7 FORM-RETIRE-RELEASED pass: released and unused: Retire is open; Delete still says it is retired, never deleted", relFree.retire === null && relFree.delete === "It was released, so it is retired, never deleted (released versions and cases point to its exact edition).", relFree);
ok("C3.7 FORM-RETIRE-RELEASED pass (row): once nothing uses it the row offers Retire, not greyed", relFreeRow.kind === "RETIRE" && relFreeRow.why === null, relFreeRow);

// ── QA-106 (C11.8, P-110, P-123 cost line): the AI work list says its cost in the run card's words.
const ended = batchCostWords({ spent_usd: 0.27, worstCaseUsd: 5.58, mode: "LIVE" }, false);
ok("C11.8 QA-106 pass: an ended finder run reads 'at most US$5.58 · US$0.27 spent'", ended === "at most US$5.58 · US$0.27 spent", ended);
ok("C11.8 QA-106 fail: never the bare 'US$0.27 / US$5.58'", !/US\$[\d.]+ \/ US\$/.test(ended), ended);
ok("C11.8 QA-106 pass: a running one says 'so far'", batchCostWords({ spent_usd: 0.1, worstCaseUsd: 5.58 }, true) === "at most US$5.58 · US$0.10 so far");
ok("C11.8 QA-106 pass: rules only says no AI, never 'US$0.00 / US$0.00'", batchCostWords({ spent_usd: 0, worstCaseUsd: 0, mode: "rules" }, false) === "US$0 · rules only, no AI");
ok("C11.8 QA-106 pass (review nit 1): a Saved run at US$0 says the run card's words", batchCostWords({ spent_usd: 0, worstCaseUsd: 0, mode: "REPLAY" }, false) === "US$0 · Saved, no new call");
ok("C11.8 QA-106 fail (review nit 1): a library-only run is never called rules only", batchCostWords({ spent_usd: 0, worstCaseUsd: 0, mode: "LOCAL" }, false) === "US$0 · no AI (library)");
const page = readFileSync(join(STUDIO, "web/src/pages/ai.tsx"), "utf8");
ok("C11.8 QA-106 fail (page source): the list's cost cell uses these words, not the bare pair", /batchCostWords\(b, active\(b\.status\)\)/.test(page) && !/spent_usd\.toFixed\(2\)\} \/ US\$/.test(page));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
