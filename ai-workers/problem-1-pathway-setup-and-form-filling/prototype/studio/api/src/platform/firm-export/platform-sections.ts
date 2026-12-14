// PF-11 part 1: the platform's own sections (firm profile, staff, roles, licences, settings, offices, terms, consents and
// withdrawals, messages and templates, complaints), each table whole for the firm, every column but those named like a
// secret (ports/audit.ts SECRET_FIELD), columns from the datamodel so an empty table keeps its header; never masked
// (AG-16-20). PF-11x-p2 (A601): every other platform firm table too (subscription, automations, custom fields, tasks, mail,
// imports, the register, support, the audit trail), or a reason in PLATFORM_LEFT_OUT. Client money: part 2b,
// api/src/client-money/export/. The front office: part 2, api/src/front-office/export/sections.ts. The case side: case-export/.
import { Prisma } from "@prisma/client";
import { SECRET_FIELD } from "../../../../ports/audit.ts";
import type { ExportColumn, ExportSection, ModuleExportInput } from "../../../../ports/firm-export.ts";
import type { Tx } from "./registry.ts";

type Model = { name: string; dbName: string | null; fields: readonly { name: string; dbName?: string | null; kind: string; type: string }[] };
const NUMBER = new Set(["Int", "Float", "Decimal", "BigInt"]);

/** A section's table: [section key, title, Prisma model (its client delegate is the name in lower camel case), the order
 *  for a table with no `id` column (its key fields)]. */
export type TableSpec = readonly [string, string, string, (readonly string[] | undefined)?, (readonly string[])?];
// The 5th element: columns (database names) held back from this table though not named like a secret: a login secret's
// sha256, for one (part 2 review Major 2: a signer's one-time code and session).
/** The sections (PF-11x-p2's all-schema check reads them). */
export const PLATFORM_TABLES: readonly TableSpec[] = [
  ["firm-profile", "Firm profile", "PlatformFirm"], ["staff", "Staff", "PlatformStaff"], ["staff-roles", "Staff roles", "PlatformRoleGrant"],
  ["staff-licences", "Staff licences", "PlatformStaffCredential"], ["settings", "Firm settings", "PlatformFirmSetting"], ["sales-tax-numbers", "Sales tax numbers", "PlatformFirmTax", ["firmId"]], ["offices", "Offices", "PlatformOffice"],
  ["terms-accepted", "Terms accepted", "PlatformTermsAcceptance"], ["consents", "Message consents", "MsgConsent"], ["consent-withdrawals", "Consent withdrawals", "MsgConsentWithdrawal"],
  ["message-templates", "Message templates", "MsgTemplate"], ["message-template-versions", "Message template versions", "MsgTemplateVersion"], ["messages", "Messages sent", "MsgOutbox"],
  ["message-events", "Message events", "MsgEvent"], ["complaints", "Complaints", "PlatComplaint"], ["complaint-events", "Complaint handling steps", "PlatComplaintEvent"],
  // PF-11x-p2 (A601: every firm table or a stated reason): the rest of the platform's firm tables.
  ["subscriptions", "Subscription", "PlatformSubscription"], ["subscription-changes", "Subscription changes", "PlatformSubscriptionChange"],
  ["storage-over", "Storage over the plan", "PlatformStorageOver", ["firmId"]], ["limit-changes", "Limit changes applied to the firm", "PlatformLimitChangeFirm", ["changeId", "firmId"]],
  ["signup-links", "Sign-up links", "PlatformSignupLink"], ["staff-invitations", "Staff invitations", "PlatformInvitation"], ["sign-outs", "Staff signed out everywhere", "PlatformSessionRevocation"],
  ["staff-offices", "Staff offices", "PlatformStaffOffice", ["staffId"]], ["notification-preferences", "Notification preferences", "PlatformNotificationPreference", ["staffId", "group"]],
  ["account-manager", "Account manager", "PlatformFirmAccountManager", ["firmId"]], ["demo-firm", "Demo firm mark", "PlatformFirmDemo", ["firmId"]],
  ["web-address", "Web address", "PlatformFirmWebAddress", ["firmId"]], ["web-address-history", "Web address history", "PlatformFirmAddressHistory"],
  ["feature-usage", "Features used each day", "PlatformFeatureUsage", ["firmId", "feature", "day"]], ["banner-dismissals", "Notices closed by staff", "PlatBannerDismissal"],
  ["custom-fields", "Custom fields", "PlatCustomField"], ["custom-values", "Custom field values", "PlatCustomValue"], ["saved-views", "Saved views", "PlatSavedView"],
  ["tasks", "Tasks", "PlatTask"], ["stored-files", "Stored file records", "PlatFile"],
  ["automations", "Automations", "AutoRecipe"], ["automation-steps", "Automation steps", "AutoRecipeStep"], ["automation-runs", "Automation runs", "AutoRun"],
  ["automation-step-runs", "Automation step runs", "AutoStepRun"], ["bulk-sends", "Bulk sends", "AutoBulkSend"], ["bulk-recipients", "Bulk send recipients", "AutoBulkRecipient"],
  ["client-accounts", "Client portal accounts", "PlatClientAccount"], ["client-invitations", "Client portal invitations", "PlatClientInvitation"],
  // CP9-1: the employer-portal seats, roster files and the per-case switch (firm content, no secret column).
  ["client-seats", "Client portal seats", "PlatClientSeat"], ["client-roster-files", "Client portal roster files", "PlatClientRosterFile"],
  ["client-case-visibility", "Client portal case visibility", "PlatClientCaseVisibility"],
  // CP9-3: the files a scoped seat ("Only these files") may read (firm content, no secret column).
  ["client-seat-files", "Client portal seat files", "PlatClientSeatFile"],
  ["message-settings", "Message settings", "MsgFirm", ["firmId"]], ["consent-wordings", "Consent wordings", "MsgConsentWording"], ["suppressions", "Addresses not to message", "MsgSuppression"],
  ["notifications", "Notifications", "MsgNotification", undefined, ["idempotency_key"]], ["mailboxes", "Connected mailboxes", "MsgMailbox", undefined, ["sync_cursor"]],
  ["emails", "Emails", "MsgEmail"], ["unmatched-emails", "Emails not yet filed", "MsgUnmatched"], ["address-links", "Addresses linked to records", "MsgAddressLink"],
  ["import-batches", "Data imports", "PlatImportBatch"], ["import-rows", "Data import rows", "PlatImportRow"], ["import-mappings", "Data import column mappings", "PlatImportMapping"],
  ["import-attestations", "Data import attestations", "PlatImportAttestation"],
  ["legal-holds", "Legal holds", "PlatLegalHold"], ["breach-notices", "Breach notices", "PlatBreachNotice"],
  ["support-tickets", "Support tickets", "PlatformSupportTicket"], ["support-messages", "Support ticket messages", "PlatformSupportMessage"],
  ["person-exports", "One person's data downloads", "PlatformPersonExport"], ["firm-exports", "Full data downloads", "PlatformFirmExport"],
  ["audit-trail", "Audit trail", "AuditEvent"],
];

/** PF-11x-p2 (A601): the platform's firm tables left out on purpose, each with its reason (the all-schema check in
 *  tests/check_pf11x_p2_export_schema.ts compares every firm table with the exported tables plus these). */
export const PLATFORM_LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({
  PlatClientCredential: "a client's portal password record (its hash, salt and hashing settings): a secret, never firm content",
  PlatClientPasswordReset: "a client's forgot-password links (CP1-PASSWORD): a token's hash, live 30 minutes and used once, a secret, never firm content; each request and reset is on the audit trail",
  MsgSendCounter: "the day's count of messages sent, kept to hold the sending limit (plumbing; each message is in messages.csv)",
  WebhookReceipt: "the payment and mail providers' delivery receipts, kept so a repeated delivery is handled once (plumbing)",
  ModuleEvent: "the events one module passes to another; each copies data already in its own section (plumbing)",
  PlatDataRequest: "our staff's register of personal data requests: the app has no read on it, only our staff's own functions (PF-21b break m1); opening it to a firm's download is a permission change, asked of the tech lead on PF-11x-p2's PR",
  PlatFirmDeletion: "the platform's record that a closed firm's data was purged (PF-11c part 2): written only after the firm is DELETED, when its download is closed, and it holds counts and archive keys, no firm content",
  PlatSupportSession: "our staff's support access sessions: the app has no read on it, only our staff's own functions (AUD-3b R8-I1); opening it to a firm's download is a permission change, asked of the tech lead on PF-11x-p2's PR",
});

const kindOf = (type: string): ExportColumn["kind"] => (NUMBER.has(type) ? "number" : type === "Boolean" ? "boolean" : type === "DateTime" ? "date" : "text");
const valueOf = (v: unknown, kind: ExportColumn["kind"]): string | number | boolean | null => {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (kind === "number") return Number(v);
  if (kind === "boolean") return Boolean(v);
  return typeof v === "string" ? v : JSON.stringify(v);
};

/** One table as a section: every scalar column but the secret-named ones, the rows ordered by id (else by the spec's key
 *  fields; settings by key). Part 2: the front office's exporter reads its tables through this too. */
export async function tableSection(tx: Tx, firmId: string, [key, title, model, order, held]: TableSpec): Promise<ExportSection> {
  const m = (Prisma.dmmf.datamodel.models as readonly Model[]).find((x) => x.name === model);
  if (!m) throw new Error(`firm export: no model ${model}`);
  const fields = m.fields.filter((f) => (f.kind === "scalar" || f.kind === "enum") && !SECRET_FIELD.test(f.dbName ?? f.name) && !held?.includes(f.dbName ?? f.name));
  // An amount in minor units (`<x>_minor` or `<x>_cents`) is a minor column naming its currency column: its own
  // `<x>_currency` when the table has one, else the table's `currency` (AG-16-22, port check; round 2 Minor 3).
  const names = new Set(fields.map((f) => f.dbName ?? f.name));
  const currencyOf = (k: string) => { const x = k.replace(/_(minor|cents)$/, ""); return x === k ? undefined : names.has(`${x}_currency`) ? `${x}_currency` : names.has("currency") ? "currency" : undefined; };
  const columns: ExportColumn[] = fields.map((f) => { const k = f.dbName ?? f.name, cur = NUMBER.has(f.type) ? currencyOf(k) : undefined;
    return f.kind === "enum" ? { key: k, kind: "text" } : cur ? { key: k, kind: "minor", currency: cur } : { key: k, kind: kindOf(f.type) }; });
  const where = model === "PlatformFirm" ? { id: firmId } : { firmId };
  const rows = await (tx as unknown as Record<string, { findMany(a: unknown): Promise<Record<string, unknown>[]> }>)[model[0].toLowerCase() + model.slice(1)].findMany({ where, orderBy: m.fields.some((f) => f.name === "id") ? { id: "asc" } : (order ?? ["key"]).map((k) => ({ [k]: "asc" })) });
  return { key, title, columns, rows: rows.map((r) => fields.map((f, i) => valueOf(r[f.name], columns[i].kind === "minor" ? "number" : columns[i].kind))) };
}

/** The platform module's exporter (registered by the feature file). */
export async function platformSections(firmId: string, tx: Tx): Promise<ModuleExportInput> {
  const sections: ExportSection[] = [];
  for (const t of PLATFORM_TABLES) sections.push(await tableSection(tx, firmId, t));
  return { module: "platform", sections, files: [], words: "Cases, forms and documents are under case-side/; the front office under front-office/; client money (invoices, payments, trust entries) under client-money/. A sign-in secret (a password's hash, a link's token) is never in this download." };
}
