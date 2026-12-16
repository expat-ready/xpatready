// CS-98b part 1 (R1.98; AG-17-3, -7, -8, -9, -10, -11, -18, -87, BR-6, BR-16): the request and reply shapes of the LMIA
// file's set-up routes (api/src/case-delivery/corporate/). Strict: an unknown field is refused by name, never dropped.
// No immigration value lives here: streams, occupations, regions and thresholds are keys of the release's rule tables.
import { z } from "zod";
import { INVISIBLE, LONE } from "./runtime.ts";

const clean = (x: string) => !INVISIBLE.test(x) && !/[\t\n\r]/.test(x) && !LONE.test(x);
const text = (missing: string, min: number, max: number) => z.string({ message: missing }).trim().min(min, missing).max(max, `Keep it to ${max} characters.`).refine(clean, "Remove the control or invisible characters from this text.");
const longText = (missing: string, max: number) => z.string({ message: missing }).trim().min(1, missing).max(max, `Keep it to ${max} characters.`).refine((x) => !INVISIBLE.test(x) && !LONE.test(x), "Remove the control or invisible characters from this text.");
const uuid = (m: string) => z.string({ message: m }).uuid(m);
const cents = (m: string) => z.number({ message: m }).int(m).positive(m).max(100_000_000, m);
const day = z.string({ message: "Give a date (YYYY-MM-DD)." }).regex(/^\d{4}-\d{2}-\d{2}$/, "Give a date (YYYY-MM-DD).")
  .refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d && d >= "1900-01-01"; }, "Give a real date (YYYY-MM-DD).");   // utc-day: round-trips the typed YYYY-MM-DD through UTC midnight to reject dates like 2027-02-30; no clock is read
/** A reason a person reads later: some letters or digits (CS-C1a's rule). The code REASON_REQUIRED marks a missing one. */
type Ctx = { addIssue: (i: { code: "custom"; message: string; params?: Record<string, unknown> }) => void };
export const corpReason = z.unknown().transform((v, ctx: Ctx) => {
  const r = typeof v === "string" ? v.trim() : "";
  if (r && !clean(r)) { ctx.addIssue({ code: "custom", message: "Remove the control or invisible characters from this text." }); return z.NEVER; }
  if (r.length < 5 || !/[\p{L}\p{N}]/u.test(r)) { ctx.addIssue({ code: "custom", message: "Say why (at least 5 characters).", params: { code: "REASON_REQUIRED" } }); return z.NEVER; }
  if (r.length > 300) { ctx.addIssue({ code: "custom", message: "Keep it to 300 characters." }); return z.NEVER; }
  return r;
});

/** AG-17-3: a work location of the employer, with region codes from the release's region list. */
export const CorpLocationBody = z.strictObject({
  label: text("Name the location.", 1, 120),
  address: text("Give the street address.", 3, 300),
  province: text("Choose the province or territory.", 2, 10),
  regionCodes: z.array(text("A region code.", 1, 60)).max(10, "At most 10 region codes.").default([]),
  /** The same-location offer (AG-17-3): true adds it as new after the offer was shown; it never blocks. */
  addAsNew: z.boolean().optional(),
});
export type CorpLocationBody = z.infer<typeof CorpLocationBody>;

/** AG-17-8: the stream proposal's input (a read; nothing is written). */
export const CorpStreamProposalBody = z.strictObject({
  locationId: uuid("Choose the work location."),
  hourlyWageMinor: cents("Give the hourly wage in cents."),
  wageCurrency: z.string().regex(/^[A-Z]{3}$/, "A currency of three capitals.").default("CAD"),
});

/** Sample until the LMIA pre-filing questionnaire exists (AG17-D33; Lead 61 on #1882): the workforce at the location. */
const Workforce = z.strictObject({
  total: z.number({ message: "Give the number of employees." }).int().min(0).max(10_000_000),
  lowWage: z.number({ message: "Give the number of low-wage temporary foreign workers." }).int().min(0).max(10_000_000),
}).refine((w) => w.lowWage <= w.total, { message: "Low-wage workers cannot be more than all employees.", path: ["lowWage"] });

const currency = z.string().regex(/^[A-Z]{3}$/, "A currency of three capitals.");
/** No defaults here: CorpJobPatch makes each field optional, and a default would overwrite a stored value (review r1 I2). */
const JobFields = {
  locationId: uuid("Choose the work location."),
  occupationRef: text("Choose the occupation.", 1, 60),
  hourlyWageMinor: cents("Give the hourly wage in cents."),
  wageCurrency: currency,
  hoursPerWeek: z.number({ message: "Give the hours per week." }).min(0.01, "Give the hours per week.").max(168, "A week has 168 hours.").multipleOf(0.01, "Give the hours to two decimals at most."),
  overtimeRule: text("Give the overtime rule.", 1, 300),
  duties: longText("Describe the duties.", 4000),
  expectedStart: day,
  durationMonths: z.number({ message: "Give the duration in months." }).int().min(1, "At least one month.").max(120, "At most 120 months."),
  /** AG-17-10: required only when the release's prevailing-wage table holds no value for the occupation and region. */
  prevailingWageMinor: cents("Give the prevailing wage in cents.").optional(),
  prevailingWageSource: text("Say where the prevailing wage comes from.", 3, 500).optional(),
  workforce: Workforce.optional(),
};

/** "Open an LMIA file" (AG-17-4, -5, -7, -9): the confirmed stream's combination and the job, in one call. */
export const OpenLmiaFileBody = z.strictObject({
  ...JobFields,
  wageCurrency: currency.default("CAD"),
  combinationId: uuid("Choose the stream (a released combination)."),
  positionsRequested: z.number({ message: "Give the number of positions." }).int().min(1, "At least one position.").max(500, "At most 500 positions."),
  /** Why the chosen stream differs from the proposal (AG-17-9); required only then. */
  streamReason: corpReason.optional(),
  /** The simulated client login that answers the questionnaire (as every opening on the case side). */
  clientActor: text("Name the client who answers the questionnaire.", 1, 40),
  idempotencyKey: z.string().trim().min(8).max(128).regex(/^[\x21-\x7e]+$/).optional(),
});
export type OpenLmiaFileBody = z.infer<typeof OpenLmiaFileBody>;

/** Job details changed before submission (every field optional; the stream changes only by Change stream). */
export const CorpJobPatch = z.strictObject(Object.fromEntries(Object.entries(JobFields).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])) as { [K in keyof typeof JobFields]: z.ZodOptional<(typeof JobFields)[K]> })
  .refine((b) => Object.values(b).some((v) => v !== undefined), "Change at least one field.");

/** CS-98c (fresh3 I1): a code raised more than once (per channel, field or requirement) is passed by its fingerprint. */
const corpFingerprint = z.string().regex(/^[0-9a-f]{8,64}$/, "Give the warning's fingerprint from the warnings list.");
export const CorpWarningPassBody = z.strictObject({ reason: corpReason.optional(), fingerprint: corpFingerprint.optional() });
export const CorpWaiveBody = z.strictObject({ reason: corpReason, fingerprint: corpFingerprint.optional() });
export const CorpStepOverrideBody = z.strictObject({ step: z.enum(["EMPLOYER_ONBOARDING", "EMPLOYER_DOCUMENTS", "ADVERTISING_RECRUITMENT", "PREPARATION_QUALITY_CHECK"], { message: "Choose a later step before submission." }) });

/** BR-6: CRITICAL waives with a reason and agent/case:waive-deficiency; the others are acknowledged in one click. */
export type CorpLevel = "CRITICAL" | "MAJOR" | "MINOR" | "INFO";
export type CorpWarning = { code: string; level: CorpLevel; message: string; detail: Record<string, unknown>; fingerprint: string; passed: null | { reason: string | null; by: string; at: string } };
export type CorpSource = "Sample" | { none_published: string } | { url: string; page?: string; quote: string; date: string } | null;
export type CorpStreamProposal = {
  stream: "high_wage" | "low_wage" | null;
  /** The combinations the proposal points to (the threshold row's own), released in this workspace. */
  combinations: { id: string; key: string; label: string }[];
  threshold: null | { region: string; hourlyCents: number | null; currency: string; effectiveFrom: string; source: CorpSource; sample: boolean };
  why: string;
};
export type CorpItemStatus = "NOT_STARTED" | "IN_PROGRESS" | "DONE" | "PASSED" | "NOT_APPLICABLE";
export type CorpSummary = {
  header: { caseId: string; caseNumber: string; stream: string; streamProposed: string | null; positionsRequested: number; placed: null | { step: string; by: string; at: string } };
  steps: { step: string; label: string; status: "NOT_STARTED" | "IN_PROGRESS" | "DONE" | "NOT_APPLICABLE"; items: { key: string; label: string; status: CorpItemStatus; due: string | null; owner: "VIEWER" | "EMPLOYER" | "OTHER"; reason: string | null; link: string }[] }[];
  currentStep: string;
  whatsNext: { step: string; key: string; label: string; due: string | null; owner: "VIEWER" | "EMPLOYER" | "OTHER"; reason: string | null; link: string }[];
};
