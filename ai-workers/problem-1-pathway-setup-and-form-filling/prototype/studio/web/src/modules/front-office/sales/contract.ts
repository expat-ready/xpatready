// FO-4 part 1: the shapes the sales screens read, mirroring FO-2 part 1's answers (api/src/front-office/sales/leads.ts,
// public.ts) and PF-4's `GET /api/platform/me`. Parsed at the edge, so a changed answer fails loudly, not on a screen.
import { z } from "zod";
export type Problem = { status?: number; title?: string; detail?: string; code?: string; /** FO-7s3b part 1b: the entry a DUPLICATE ask names (Pay from trust's confirm). */ duplicateOf?: string; /** FO-7s3b part 1b: what a NOT_AVAILABLE refusal read under the lock. */ availableMinor?: number; fields?: Record<string, string>; ownerStaffId?: string; matches?: unknown[]; /** FO-4c: a Corporate Engage's 409 COMPANY_MATCH offers. */ offers?: unknown[]; issues?: string[]; agreementWarning?: { code: string; words: string } };
/** A refused answer as Problem Details, or a plain one when the body is not (a proxy page, an empty 502). */
export function problemOf(data: unknown, status: number): Problem {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    const fields = d.fields && typeof d.fields === "object" ? Object.fromEntries(Object.entries(d.fields as Record<string, unknown>).filter(([, v]) => typeof v === "string")) as Record<string, string> : undefined;
    // FO-3c-warn review m4: the consult record's no-record answer carries the agreement warning ({ code, words }).
    const w = d.agreementWarning as { code?: unknown; words?: unknown } | null | undefined;
    const agreementWarning = w && typeof w.code === "string" && typeof w.words === "string" ? { code: w.code, words: w.words } : undefined;
    return { agreementWarning, status, title: typeof d.title === "string" ? d.title : undefined, detail: typeof d.detail === "string" ? d.detail : undefined, code: typeof d.code === "string" ? d.code : undefined, duplicateOf: typeof d.duplicateOf === "string" ? d.duplicateOf : undefined, availableMinor: typeof d.availableMinor === "number" && Number.isInteger(d.availableMinor) ? d.availableMinor : undefined, fields, ownerStaffId: typeof d.ownerStaffId === "string" ? d.ownerStaffId : undefined, matches: Array.isArray(d.matches) ? d.matches : undefined, offers: Array.isArray(d.offers) ? d.offers : undefined, issues: Array.isArray(d.issues) ? d.issues.filter((i): i is string => typeof i === "string") : undefined };   // FO-3st1 part 2: "<field>: <words>" (review M3)
  }
  return { status, detail: status >= 500 ? "Something went wrong on our side. Please try again." : `The request was refused (${status}).` };
}
export const Me = z.object({ staffId: z.string(), firmId: z.string(), firmKey: z.string(), displayName: z.string(), email: z.string().optional() /* IR-3: the header never shows its prefix as a name */, actorId: z.string().optional() /* QA-1302: the case side's id for this person (the firm's pages act as them) */, roles: z.array(z.string()), keys: z.array(z.string()) });
export type Me = z.infer<typeof Me>;
const when = z.string().nullable();
export const LeadRow = z.object({
  id: z.string(), number: z.string(), name: z.string(), state: z.string(), source: z.string(), interestedIn: z.string().nullable(),
  ownerStaffId: z.string().nullable(), owner: z.string().nullable(), arrivedAt: z.string(), possibleMatch: z.boolean(), fixNumber: z.boolean(),
  handedFrom: z.string().nullable().optional(),   // AG1-LEAVER (AG-1-50): a leaver's hand-over left it unassigned
});
export type LeadRow = z.infer<typeof LeadRow>;
export const LeadRows = z.array(LeadRow);
export const Lead = z.object({
  id: z.string(), number: z.string(), label: z.string(), state: z.string(), door: z.string(), source: z.string(), sourceDetail: z.string().nullable(),
  interestedIn: z.string().nullable(), ownerStaffId: z.string().nullable(), owner: z.string().nullable(), arrivedAt: z.string(), firstResponseAt: when,
  closeReason: z.string().nullable(), closeNote: z.string().nullable(), closedAt: when,
  person: z.object({ id: z.string(), givenNames: z.string().nullable(), familyName: z.string().nullable(), email: z.string().nullable(), phone: z.string().nullable(), fixNumber: z.boolean(), /** PF-31: the person's version, sent as If-Match. */ version: z.string().optional() }),
  possibleMatch: z.object({ personId: z.string().nullable(), line: z.string() }).nullable(),
  attribution: z.record(z.string(), z.unknown()).nullable(),
});
export type Lead = z.infer<typeof Lead>;
/** A change the viewer may no longer see (assigned away while "everyone sees all" is off) answers only that it is done. */
export const LeadChanged = z.union([Lead, z.object({ id: z.string(), done: z.literal(true) })]);
export const PublicForm = z.object({
  name: z.string(), thankYouText: z.string(), interestedIn: z.array(z.object({ id: z.string(), label: z.string() })),
  consentText: z.string().nullable(), submissionId: z.string(), loadStamp: z.string(),
});
export type PublicForm = z.infer<typeof PublicForm>;
export const Thanks = z.object({ thankYouText: z.string() });
/** The permission keys each button needs (concept §6 as ruled on #1813: reads use `agent/prospect:show`). */
export const KEY = { show: "agent/prospect:show", create: "agent/prospect:create", edit: "agent/prospect:edit", assign: "agent/prospect:assign", viewAll: "agent/prospect:view.all", lose: "agent/prospect:lose", convert: "agent/prospect:convert" } as const;
/** A stored code in plain words (EXPERIENCE §5): the lead's source and state. */
const WORDS: Record<string, string> = { WEBSITE: "Website form", OPEN: "Open", ENGAGED: "Engaged", CLOSED: "Closed" };
/** A known stored code in plain words; anything else (a source a person typed: "VIP event", "Event, Toronto") is shown
 *  exactly as typed (FO-4sf review m6). */
export const words = (code: string) => WORDS[code] ?? code;
/** FO-4sf (AG-2-23 rule 1): the Source filter's choices, the stored sources of the leads the person may see (leads.ts). */
export const LeadSources = z.object({ sources: z.array(z.string()) });
/** Why a person sees no Take it (BIC-18): their role may read leads but not work them. */
export const READ_ONLY_REASON = "You can read leads. Taking one needs a role that works leads: ask your firm's Owner or Admin.";
export const can = (me: Me | undefined, key: string) => !!me?.keys.includes(key);
/** Unassigned leads are seen by people who may see all leads or assign them (AG-2-13c rule 6; FO-2 common.ts). */
export const seesUnassigned = (me: Me | undefined) => can(me, KEY.viewAll) || can(me, KEY.assign);
// FO-4 part 2a: prospects, mirroring FO-2 part 3 (api/src/front-office/sales/prospects.ts) and FO-2b's board
// (corporate/service.ts `board()`, with FO-2 part 3's totals per currency: never one sum across currencies, R1.31).
const Money = z.object({ currency: z.string(), valueCents: z.number(), count: z.number() });
export type Money = z.infer<typeof Money>;
const Stage = z.object({ key: z.string(), label: z.string(), kind: z.string() });
export const Board = z.object({
  type: z.string(), totals: z.array(Money),
  stages: z.array(Stage.extend({ id: z.string(), totals: z.array(Money), prospects: z.array(z.object({ id: z.string(), number: z.string(), name: z.string(), ownerStaffId: z.string().nullable() })) })),
});
export type Board = z.infer<typeof Board>;
const reason = z.object({ key: z.string(), label: z.string() }).nullable();
export const ProspectRows = z.array(z.object({
  id: z.string(), number: z.string(), name: z.string(), ownerStaffId: z.string().nullable(), stage: Stage,
  valueCents: z.number().nullable(), currency: z.string(), engagedAt: z.string(), lostReason: reason, wonVia: z.string().nullable(),
  /** FO-15s (AG-3-36): the subject's assessment badge word, for a reader with the assessment view key. */ assessmentBadge: z.enum(["LIKELY_ELIGIBLE", "POSSIBLY_ELIGIBLE", "NOT_ELIGIBLE", "NOT_ASSESSED"]).nullable().optional(),
}));
export const Prospect = z.object({
  id: z.string(), number: z.string(), type: z.string(), leadId: z.string(), leadNumber: z.string(), ownerStaffId: z.string().nullable(), version: z.string(),
  /** PF-29f part p5: the person its tasks are on. */ contactPersonId: z.string().optional(),
  stage: Stage.extend({ id: z.string() }), person: z.object({ id: z.string(), name: z.string(), /** QA-779: the email and the person's version (If-Match). */ email: z.string().nullable().optional(), version: z.string().optional() }).nullable(), company: z.object({ id: z.string(), name: z.string() }).nullable(),
  valueCents: z.number().nullable(), currency: z.string(), wonVia: z.string().nullable(), retainerSigned: z.boolean(), lostReason: reason, lostNote: z.string().nullable(), engagedAt: z.string(),
  warning: z.string().optional(), again: z.boolean().optional(), message: z.string().optional(),
});
export type Prospect = z.infer<typeof Prospect>;
export const LostReasons = z.array(z.object({ id: z.string(), key: z.string(), label: z.string() }));
/** FO-4 Add a lead (AG-2-4 rules 4-6): the 409 KNOWN_PERSON's matches, each a person the adder may open (with one of
 *  their leads) or the nameless line for one they may not (`personId` null). */
export const KnownMatches = z.array(z.object({ personId: z.string().nullable(), name: z.string(), lead: z.string().optional() }));
export const Assignees = z.object({ oneUser: z.boolean(), assignees: z.array(z.object({ staffId: z.string(), displayName: z.string() })) });
/** An amount in its own currency (R1.31: amounts of different currencies are listed side by side, never added). */
/** Whole amounts without decimals; an amount with cents shows both places, exactly as stored, never rounded (FO-2pv). */
export const money = (cents: number, currency: string) => { const d = cents % 100 === 0 ? 0 : 2; return new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "code", minimumFractionDigits: d, maximumFractionDigits: d }).format(cents / 100); };
/** FO-2pv: what the Value panel offers (prospect-edit.ts `currencies`). */
export const ValueCurrencies = z.object({ default: z.string(), currencies: z.array(z.string()) });
// FO-4c (concept fo-4-sales addendum-fo-4c; AG-2-75, -77, -79; FO-2b's corporate routes, corporate/service.ts): a
// company's live contacts (`GET companies/:id/contacts`, also the answer of `POST companies/:id/contacts`) and the
// company match a Corporate Engage is refused with (409 COMPANY_MATCH `offers`; an offer the viewer may not see has no id).
export const CONTACT_ROLES = ["PRIMARY", "SIGNATORY", "HR", "BILLING", "OTHER"] as const;
/** A contact's role in plain words (EXPERIENCE §5); "HR" is the firm's own word for it. */
export const ROLE_WORDS: Record<string, string> = { PRIMARY: "Primary contact", SIGNATORY: "Signatory", HR: "HR", BILLING: "Billing", OTHER: "Other" };
export const CompanyContacts = z.object({
  company: z.object({ id: z.string(), name: z.string() }),
  contacts: z.array(z.object({ id: z.string(), personId: z.string(), name: z.string(), role: z.string() })),
});
export type CompanyContacts = z.infer<typeof CompanyContacts>;
export const CompanyOffers = z.array(z.object({ companyId: z.string().nullable(), name: z.string(), openProspects: z.array(z.object({ id: z.string(), number: z.string() })) }));
export type CompanyOffers = z.infer<typeof CompanyOffers>;
