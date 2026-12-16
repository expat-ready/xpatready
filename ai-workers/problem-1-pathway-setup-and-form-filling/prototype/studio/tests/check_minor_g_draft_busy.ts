// QA-615 (bulk Minor lane G; R1.59, FO-7b part 1a): a draft invoice's writes under load. Adding about 200 lines to one
// draft at once gave some 500s (Prisma P2028: the transaction could not start within 2 s) and 409 "Already exists" (a
// line's position taken at the same moment). Expected: each draft write runs with its transaction limits set, and a busy
// database answers a worded 503 (nothing was saved; try again), never a 500 or a duplicate-position 409.
// Each line a pass and a fail, against InvoiceDrafts itself with a stand-in database (the four writes: create, addLine,
// setBillTo, setCase), so the busy answers are certain, not timing. No server, no database, no network, US$0:
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_g_draft_busy.ts
import "reflect-metadata";
import { HttpException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { InvoiceDrafts, DRAFT_TX, draftBusy } from "../api/src/client-money/invoices/drafts.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const known = (code: string, message: string, meta: Record<string, unknown> = {}) => new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: "test", meta });
/** A stand-in PrismaClient whose $transaction records its options and fails as told. */
const db = (err: unknown) => { const seen: unknown[] = []; return { seen, client: { $transaction: async (_fn: unknown, opts?: unknown) => { seen.push(opts); throw err; } } }; };
const answer = async (p: Promise<unknown>) => { try { await p; return { status: 0, body: null as unknown }; } catch (e) { return e instanceof HttpException ? { status: e.getStatus(), body: e.getResponse() } : { status: 500, body: String((e as Error)?.message ?? e) }; } };
const ctx = { firmId: "00000000-0000-4000-8000-000000000001", staffId: "00000000-0000-4000-8000-000000000002" } as never;
const INV = "00000000-0000-4000-8000-0000000000aa", PERSON = "00000000-0000-4000-8000-0000000000bb";
const scope = async () => "ALL" as never;
const writes = (d: InvoiceDrafts) => [
  ["create", () => d.create(ctx, { personId: PERSON, currency: "CAD" })],
  ["addLine", () => d.addLine(ctx, INV, { kind: "FEE", description: "Professional fee (Sample)", unitMinor: 1000 })],
  ["setBillTo", () => d.setBillTo(ctx, INV, { province: "ON" })],
  ["setCase", () => d.setCase(ctx, INV, { caseId: null })],
] as const;
const worded = (r: { status: number; body: unknown }) => r.status === 503 && (r.body as { code?: string })?.code === "DRAFT_BUSY" && /nothing was saved\. Try again in a moment\./.test(String((r.body as { detail?: string })?.detail));

for (const [what, err] of [["P2028 (no start in time)", known("P2028", "Transaction API error: Unable to start a transaction in the given time.")],
  ["a duplicate line position at the same moment (P2002)", known("P2002", "Unique constraint failed on the fields: (`invoice_id`,`position`)", { modelName: "MoneyInvoiceLine", target: ["invoice_id", "position"] })]] as const) {
  for (const [name, call] of writes(new InvoiceDrafts(db(err).client as never, {} as never, undefined, undefined, scope))) {
    const r = await answer(call());
    ok(`QA-615 fail: ${name} on ${what} → a worded 503 DRAFT_BUSY ("nothing was saved. Try again in a moment."), never a 500 or 409`, worded(r), r);
  }
}
const limits = db(known("P2028", "x"));
for (const [, call] of writes(new InvoiceDrafts(limits.client as never, {} as never, undefined, undefined, scope))) await answer(call());
ok("QA-615 pass: every draft write runs its transaction with the limits set (maxWait 10 s, timeout 20 s)",
  limits.seen.length === 4 && limits.seen.every((o) => JSON.stringify(o) === JSON.stringify(DRAFT_TX)), limits.seen);
const other = await answer(Promise.reject(known("P2002", "Unique constraint failed on the fields: (`idempotency_key`)", { modelName: "MoneyPayment" })).catch(draftBusy));
const elsewhere = await answer(Promise.reject(known("P2002", "Unique constraint failed on the fields: (`stage_id`,`position`)", { modelName: "FoStage", target: ["stage_id", "position"] })).catch(draftBusy));
ok("QA-615 pass (review Nit 1): a position key of another table is not taken for the invoice line's (it stays a fault, not \"try again\")", elsewhere.status === 500, elsewhere);
const plain = await answer(Promise.reject(new Error("something else")).catch(draftBusy));
ok("QA-615 pass: anything else passes unchanged (another table's unique key, a plain error): a real fault is never hidden behind \"try again\"", other.status === 500 && plain.status === 500, [other, plain]);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
