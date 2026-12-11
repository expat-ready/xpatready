// SA4-TAXNUM (R1.21; SA-4-60, -61; BACKLOG row SA4-TAXNUM, QA-1068): a firm's sales-tax numbers, kept in its own row of
// platform_firm_tax (walled, PF-12) for every invoice we issue it. Format only, never a registry check.
//   * A firm with a Canadian business address records its GST/HST number (a Quebec address also its QST number), or
//     declares it is not registered for them. A firm outside Canada is not asked (409 NOT_ASKED).
//   * GST/HST: the CRA's program account format, cited in compliance-trace.md SA4-TX1 (canada.ca "Find out if you need a
//     program account", page date 2026-09-03, read 2026-12-11): "Your unique 9-digit BN", "A 2-letter program
//     identifier", "A 4-digit reference number", example "123456789 RT 0001"; GST/HST's identifier is RT. Official.
//   * QST: "1234567890 TQ 0001" is Sample (SA4-TX2): canada.ca gives no QST format ("To confirm a QST number, go to
//     Revenu Québec."), and Revenu Québec's own page was not read. Labelled Sample on screen.
//   * Only the firm's Owner changes them (agent/subscription:cancel, Owner only in PF-3's catalogue); each change is one
//     audit line with before and after. An invoice keeps the numbers it was issued with (stand-in.ts takes a copy at
//     issue), so a change applies from the next invoice. Our Super Admin's change (system console) is not built here.
// What an invoice must carry: Unconfirmed: no counsel.
import type { PrismaClient } from "@prisma/client";
import { firmScope } from "../firm-scope.ts";
import { z } from "zod";
import { strict } from "../http/input.ts";
import { problem } from "../identity/keys.ts";
import type { StaffContext } from "../identity/keys.ts";
import type { BillingPorts } from "./webhook.ts";

/** The CRA's GST/HST account number: 9-digit BN, RT, 4-digit reference (spaces optional on input, any letter case). */
export const GST_HST_FORMAT = /^\s*([0-9]{9})\s*RT\s*([0-9]{4})\s*$/i;
/** Quebec's QST number, Sample format (not cited): 10 digits, TQ, 4 digits. */
export const QST_FORMAT_SAMPLE = /^\s*([0-9]{10})\s*TQ\s*([0-9]{4})\s*$/i;
export const GST_HST_WORDS = "Enter your GST/HST account number as 9 digits, RT and 4 digits, for example 123456789 RT 0001.";
export const QST_WORDS = "Enter your QST number as 10 digits, TQ and 4 digits, for example 1234567890 TQ 0001 (Sample format).";
export const NOT_ASKED_WORDS = "Only firms with a Canadian business address record Canadian sales tax numbers.";

/** The stored form of a number ("123456789 RT 0001"), or null when it is not in the format. */
export const gstHstOf = (v: string) => { const m = GST_HST_FORMAT.exec(v); return m ? `${m[1]} RT ${m[2]}` : null; };
export const qstOf = (v: string) => { const m = QST_FORMAT_SAMPLE.exec(v); return m ? `${m[1]} TQ ${m[2]}` : null; };

const number = z.string().max(40).nullable().optional();
/** `version` is the record's version as the page read it (null: nothing recorded yet). STANDARDS §4: a stale save is 409. */
export const TaxNumbersBody = strict({ notRegistered: z.boolean(), gstHstNumber: number, qstNumber: number, version: z.string().max(40).nullable() });
export type TaxNumbersInput = z.infer<typeof TaxNumbersBody>;
export const STALE_WORDS = "These numbers were changed since you opened them (another tab or another person). Nothing was saved. Check the numbers now shown, then save again if they still need a change.";

type Tax = { gstHstNumber: string | null; qstNumber: string | null; notRegistered: boolean; version: string | null };
type Firm = { countryCode: string; businessAddress: unknown };
const NONE: Tax = { gstHstNumber: null, qstNumber: null, notRegistered: false, version: null };
/** The firm's row in platform_firm_tax (none: nothing recorded yet). */
export async function taxOf(db: Pick<PrismaClient, "platformFirmTax">, firmId: string): Promise<Tax> {
  const r = await db.platformFirmTax.findFirst({ where: firmScope(firmId) });
  return r ? { gstHstNumber: r.gstHstNumber, qstNumber: r.qstNumber, notRegistered: r.notRegistered, version: r.updatedAt.toISOString() } : NONE;
}
const provinceOf = (f: Pick<Firm, "businessAddress">) => { const p = (f.businessAddress as { province_state?: unknown } | null)?.province_state; return typeof p === "string" ? p : null; };

/** The firm's numbers as the billing page reads them. */
export function taxNumbersView(f: Firm, t: Tax) {
  const asked = f.countryCode === "CA", province = provinceOf(f);
  return {
    asked, quebec: province === "QC", addressSaved: province !== null,
    gstHstNumber: t.gstHstNumber, qstNumber: t.qstNumber, notRegistered: t.notRegistered, version: t.version,
    recorded: t.notRegistered || (!!t.gstHstNumber && (province !== "QC" || !!t.qstNumber)),
    formats: { gstHst: "Official" as const, qst: "Sample" as const },
  };
}

const fieldError = (fields: Record<string, string>) => problem(422, "Check the details", `${Object.keys(fields).length === 1 ? "One field needs" : "Fields need"} a change: ${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ")} Nothing was saved.`, { code: "INVALID", fields });

export class TaxNumbers {
  constructor(private readonly db: PrismaClient, private readonly ports: Pick<BillingPorts, "audit">) {}

  /** `b` is parsed at the route (PF-28: parseInput(TaxNumbersBody), 422 with the fields named). */
  async set(s: StaffContext, b: TaxNumbersInput) {
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: s.firmId } });
    if (firm.countryCode !== "CA") return problem(409, "Not asked", NOT_ASKED_WORDS, { code: "NOT_ASKED" });
    const province = provinceOf(firm);
    if (!province) return problem(409, "Business address needed", "Save your business address first: which numbers you need depends on your province.", { code: "ADDRESS_NEEDED" });
    const given = (v: string | null | undefined) => typeof v === "string" && v.trim() !== "";
    let gst: string | null = null, qst: string | null = null;
    if (b.notRegistered) {
      if (given(b.gstHstNumber) || given(b.qstNumber)) fieldError({ notRegistered: "A firm that is not registered gives no number. Clear the numbers, or untick \"not registered\"." });
    } else {
      const f: Record<string, string> = {};
      if (!given(b.gstHstNumber)) f.gstHstNumber = `This is required unless you declare you are not registered. ${GST_HST_WORDS}`;
      else if (!(gst = gstHstOf(b.gstHstNumber!))) f.gstHstNumber = `This is not in the CRA's format. ${GST_HST_WORDS}`;
      if (given(b.qstNumber) && !(qst = qstOf(b.qstNumber!))) f.qstNumber = `This is not in the expected format. ${QST_WORDS}`;
      else if (!given(b.qstNumber) && province === "QC") f.qstNumber = `A Quebec firm gives its QST number too, unless it declares it is not registered. ${QST_WORDS}`;
      if (Object.keys(f).length) fieldError(f);
    }
    // Break I1: the "before" is read inside the transaction, with the firm's row locked, so saves at the same time queue up and each audit line's before is the last one's after.
    const done = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM platform_firm WHERE id = ${s.firmId}::uuid FOR UPDATE`;
      const was = await taxOf(tx, s.firmId);
      // Copilot review / STANDARDS §4: the page's version must be the record's, or the save is refused with what is there now.
      if (was.version !== b.version) problem(409, "Changed meanwhile", STALE_WORDS, { code: "STALE", taxNumbers: taxNumbersView(firm, was) });
      const before = { gst_hst_number: was.gstHstNumber, qst_number: was.qstNumber, not_registered: was.notRegistered };
      const after = { gst_hst_number: gst, qst_number: qst, not_registered: b.notRegistered };
      if (before.gst_hst_number === after.gst_hst_number && before.qst_number === after.qst_number && before.not_registered === after.not_registered) return { changed: false, tax: was };
      const data = { gstHstNumber: gst, qstNumber: qst, notRegistered: b.notRegistered };
      const row = await tx.platformFirmTax.upsert({ where: { firmId: s.firmId }, create: { firmId: s.firmId, ...data }, update: data });
      await this.ports.audit.record(tx, { firmId: s.firmId, actor: `staff:${s.staffId}`, action: "platform.firm.tax_numbers_changed", entity: "platform_firm", entityKey: s.firmId, summary: "The firm's sales tax numbers were changed; they apply from the next invoice", detail: { province }, before, after });
      return { changed: true, tax: { ...data, version: row.updatedAt.toISOString() } };
    });
    if (!done.changed) return { saved: true, changed: false, taxNumbers: taxNumbersView(firm, done.tax) };
    return { saved: true, changed: true, taxNumbers: taxNumbersView(firm, done.tax), next: "Saved. Your numbers appear on your next invoice; invoices already issued keep the numbers they were issued with." };
  }
}
