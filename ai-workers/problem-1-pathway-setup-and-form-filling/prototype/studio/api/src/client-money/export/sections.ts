// PF-11 part 2b (Lead 31, 5 Dec; R1.22's narrowed clause "Owner downloads full data", P-916; SA-2-33, AG-16-20, AG-16-22):
// client money's sections of the firm's full data download (module `client-money`), registered from its own feature file
// (features/client-money-firm-export.ts) on the platform's PgFirmExport; no edit to client money's services. Every money_
// table, firm-scoped, read through part 1's tableSection (every column but those named like a secret, never masked): the
// payment settings and accounts, number series, invoices with their lines, credit notes, write-offs and payment plans with
// their instalments, payments, refunds (with the card refunds the processor could not complete and the card disputes' steps, CONNECT-DISPUTES-REFUNDS)
// and receipts, trust requests and the trust ledger, credit entries, operating ↔ trust
// moves, tax treatments and the saved monthly trust checks. Amounts stay whole minor units beside their own currency, never
// converted or summed (AG-16-22). Stored files: a payment's evidence file, with the fingerprint its upload record holds.
// Held back, with why (MONEY_HELD): an invoice's and a trust request's pay-link token hash (a credential; dropped by the
// secret-name rule) and a payment's or refund's retry key (idempotency_key: plumbing, no firm content). Left out on purpose:
// no table (MONEY_LEFT_OUT; the schema check fails a new money_ table until it is placed). Read-only.
import type { ModuleExportInput } from "../../../../ports/firm-export.ts";
import { tableSection, type TableSpec } from "../../platform/firm-export/platform-sections.ts";
import type { Tx } from "../../platform/firm-export/registry.ts";

export const CLIENT_MONEY_MODULE = "client-money";
/** The money_ tables left out on purpose, each with its reason (none today). */
export const MONEY_LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({});
/** Columns held back though not named like a secret, each with its reason. */
export const MONEY_HELD: Readonly<Record<string, string>> = Object.freeze({ idempotency_key: "a request's retry key: plumbing, no firm content" });
const held = Object.keys(MONEY_HELD);

/** Client money's tables, in the order a person reads them. */
export const MONEY_TABLES: readonly TableSpec[] = [
  ["payment-settings", "Payment settings", "MoneyPaymentSettings", ["firmId"]], ["payment-accounts", "Card payment accounts", "MoneyPaymentAccount"],
  ["number-series", "Invoice, receipt and request numbering", "MoneyNumberSeries", ["kind"]], ["tax-treatments", "Tax treatment of clients", "MoneyPartyTaxTreatment"],
  ["invoices", "Invoices", "MoneyInvoice"], ["invoice-lines", "Invoice lines", "MoneyInvoiceLine"], ["credit-notes", "Credit notes", "MoneyCreditNote"],
  ["write-offs", "Write-offs", "MoneyWriteOff"], ["payment-plans", "Payment plans", "MoneyPaymentPlan"], ["instalments", "Payment plan instalments", "MoneyInstalment"],
  ["payments", "Payments", "MoneyPayment", undefined, held], ["refunds", "Refunds", "MoneyRefund", undefined, held],
  ["refund-failures", "Card refunds the processor could not complete", "MoneyRefundFailure"], ["card-disputes", "Card disputes (chargebacks), each step", "MoneyCardDispute"],
  ["receipts", "Receipts", "MoneyReceipt"],
  ["trust-requests", "Trust (retainer) requests", "MoneyTrustRequest"], ["trust-entries", "Trust ledger entries", "MoneyTrustEntry"],
  ["credit-entries", "Money held to a client's credit", "MoneyCreditEntry"], ["move-batches", "Moves between operating and trust", "MoneyMoveBatch"],
  ["move-lines", "Move lines", "MoneyMoveLine"], ["monthly-checks", "Monthly trust checks", "MoneyMonthlyCheck"],
];

/** A stored file's name in the zip: the section, the row id, then the last part of its stored key (keeps its extension). */
const fileName = (prefix: string, id: string, key: string) => `${prefix}-${id}-${key.split("/").pop()!.replace(/[^A-Za-z0-9._-]/g, "_")}`.slice(0, 150);

/** Client money's exporter. */
export async function clientMoneySections(firmId: string, tx: Tx): Promise<ModuleExportInput> {
  const sections = [];
  for (const t of MONEY_TABLES) sections.push(await tableSection(tx, firmId, t));
  // A payment's evidence: an upload, whose fingerprint and scan answer are on its upload record (plat_file, the same firm).
  // Only a CLEAN file is listed: the export reads through PF-F3's scan gate, which refuses a file still being checked or
  // quarantined, and one refused file must not fail the whole download (review round 1, Important 1). A key with no record
  // (none is expected) cannot be checked either. Each file left out is named in the README.
  const pays = await tx.moneyPayment.findMany({ where: { firmId, evidenceFileKey: { not: null } }, orderBy: { id: "asc" }, select: { id: true, evidenceFileKey: true } });
  const recs = pays.length ? await tx.platFile.findMany({ where: { firmId, key: { in: pays.map((p) => p.evidenceFileKey!) } }, select: { key: true, sha256: true, scanState: true } }) : [];
  const recOf = new Map(recs.map((r) => [r.key, r])), files: { key: string; name: string; sha256: string }[] = [];
  const left = { "no upload record": [] as string[], "still being checked for viruses": [] as string[], "quarantined by the virus check": [] as string[] };
  for (const p of pays) {
    const r = recOf.get(p.evidenceFileKey!);
    if (!r) left["no upload record"].push(p.id);
    else if (r.scanState === "QUARANTINED") left["quarantined by the virus check"].push(p.id);
    else if (r.scanState !== "CLEAN") left["still being checked for viruses"].push(p.id);
    else files.push({ key: p.evidenceFileKey!, name: fileName("payment-evidence", p.id, p.evidenceFileKey!), sha256: r.sha256 });
  }
  const list = (ids: string[]) => `${ids.slice(0, 15).join(", ")}${ids.length > 15 ? ", …" : ""}`;
  const words = ["Amounts are whole minor units beside their own currency; nothing is converted or added across currencies. A payment's evidence file is included once the virus check passed it. An invoice's or trust request's pay link and a payment's retry key are not included.",
    ...Object.entries(left).filter(([, ids]) => ids.length).map(([why, ids]) => `${ids.length} payment evidence file(s) ${why === "no upload record" ? "have no upload record" : `are ${why}`} and are not in this download (payments ${list(ids)}).`)].join(" ");
  return { module: CLIENT_MONEY_MODULE, sections, files, words: words.slice(0, 2000) };
}
