// Runtime contract (runtime lane, R1 thin slice, P-67): request shapes of the case, people, answer, row and confirm
// endpoints, shared by the API and later the web renderer (STANDARDS §6: contract first, zod). Answer values follow the
// shapes the PDF filler already reads (p5/transforms.ts Address and Phone), so a stored answer is written unchanged.
import { z } from "zod";

/** A case role is a person role key of the shared library (S5, M3: no list in code). The runtime accepts a role only
 *  when the case's pinned release lists it in "Who can be in this application", within its maximum. */
export type CaseRole = string;

/** P-72 and P-78 (founder, 23 Oct: confirmed by who answered): a person's own answers and the principal's answers for a
 *  minor child count as confirmed; the principal's answers for an adult show "answered by the principal" and become
 *  confirmed when that adult confirms on their own link (not built in R1a) or the officer presses "Confirm section".
 *  The age and the fact it is read from are Sample until the immigration expert confirms them. Unconfirmed: no counsel.
 *  C6.16 (challenge m5): the same age decides who may get their own link and the privacy tick; Sample, Unconfirmed: no
 *  counsel (the age of majority is 19 in some provinces and territories). */
export const MINOR = { birthDateField: "person.date_of_birth", underAge: 18 } as const;

/** Text a person types: no NUL or other control characters (PostgreSQL refuses NUL; a refusal must be a 400, not a 500). */
/** Invisible characters a person never means to type (break report m1–m4): C0 and C1 controls, DEL, zero-width marks
 *  (not the emoji joiner), line and paragraph separators, bidi overrides and isolates, the byte-order mark. Tab, line
 *  feed and carriage return stay allowed in answers (long text). */
export const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/;
/** Half of a surrogate pair on its own: not a character; PostgreSQL refuses it (a 500 before, break report m1). */
export const LONE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const clean = (x: string) => !INVISIBLE.test(x) && !/[\t\n\r]/.test(x) && !LONE.test(x);
const text = (missing: string, min: number, max: number) => z.string({ message: missing }).trim().min(min, missing).max(max, `Keep it to ${max} characters.`).refine(clean, "Remove the control or invisible characters from this text.");
/** An idempotency key: visible ASCII only, so it is stored and compared exactly. */
const idemKey = z.string({ message: "An idempotency key is text." }).trim().min(8, "An idempotency key has at least 8 characters.").max(128, "An idempotency key has at most 128 characters.").regex(/^[\x21-\x7e]+$/, "An idempotency key is letters, digits and punctuation, without spaces.");

/** A24-1 (P-492, CS-7): how words name a case: the firm's own reference when it gave one (optional since A24-1), else its
 *  case number. Cases opened before A24-1 all have a reference, so their words are unchanged. */
export const caseName = (c: { reference: string | null; caseNumber: string }): string => c.reference ?? c.caseNumber;
/** A24-1 (CS-7, AG-7-3): the case number's shape, C-<year opened>-<5-digit running number> (more digits past 99999, never
 *  a leading zero there, so one running number has one spelling; break m2). The database checks the same shape. */
export const CASE_NUMBER = /^C-[1-9]\d{3}-(\d{5}|[1-9]\d{5,})$/;
/** Break M1: a firm's own reference never looks like a case number (any letter case, any digits), so two cases are never
 *  named alike in words (caseName). */
const LIKE_CASE_NUMBER = /^\s*c\s*-\s*\d+\s*-\s*\d+\s*$/i;

/** A24-1 (CS-7, CS-8): one row of GET /api/runtime/cases. `client` is the simulated login that answers; `client_name` the
 *  client person's name (the principal when the case opened, as on the case page; not a stage's client-facing name);
 *  `filings` the active filings of the current stage (0 before Prepare); `people` only on one client's page (client=). */
export type CaseListRow = { id: string; case_number: string; reference: string | null; combination: string; status: string; created_at: Date | string;
  client: string; client_name: string | null; filings: number; people?: { label: string; role: string }[] };

/** CORP-FILTERS (R1.80, P-1040): the Clients and Cases lists' kind filter. None given: every kind. */
export const ListKind = z.enum(["individual", "corporate"], { message: "Give kind once: individual or corporate." });
export type ListKind = z.infer<typeof ListKind>;

/** CS-K1: GET /api/runtime/clients?query=&page= (clients.ts). The search text is cleaned there (control and invisible
 *  characters dropped, LIKE's wildcards taken literally); a page is a whole number from 1. */
export const ClientListQuery = z.object({
  kind: ListKind.optional(),
  query: z.string({ message: "Search by a name or a client code." }).max(400, "Keep the search to 200 characters.").optional(),
  page: z.string({ message: "A page is a whole number from 1." }).regex(/^\d{1,5}$/, "A page is a whole number from 1.").optional(),
});

/** CS-K1s (R1.72, QA-593): GET /api/runtime/clients/:id/offer (clients.ts offer), the "Open a case?" card's read, from
 *  FO-8's one offer rule (case-clients/prospect-won.ts offerOf). Ids and names only: never the prospect's answers (its
 *  e-mail, phone or residence). Strict both ways, so a field added by mistake fails the read's own parse. `detail` is
 *  the opening's own refusal words (prospect-won.ts OFFER_REFUSED), shown as they are. */
/** FO-98c: one person who is a live contact of a COMPANY client's company, with each live role (one row per role in
 *  fo_company_contact, grouped by person here); the person with a live PRIMARY row first, then the earliest added. */
export const CONTACT_ROLES = ["PRIMARY", "SIGNATORY", "HR", "BILLING", "OTHER"] as const;
export const CompanyContact = z.strictObject({ personId: z.string(), name: z.string(), roles: z.array(z.enum(CONTACT_ROLES)) });
export type CompanyContact = z.infer<typeof CompanyContact>;
export const OFFER_GONE = ["NO_OFFER", "USED", "WITHDRAWN", "CHANGED"] as const;
export const ClientOfferView = z.union([
  z.strictObject({ offer: z.strictObject({
    /** The program the prospect was interested in, while a case can open on it; null: the prospect named none. */
    combination: z.strictObject({ id: z.string(), label: z.string() }).nullable(),
    /** The principal applicant the opening pre-fills (the client's name); null: the name is outside the opening's limits. */
    principalName: z.string().nullable(),
    /** The representative of record the signed retainer names; null: none named (the opening uses the firm's own). */
    representative: z.strictObject({ staffId: z.string(), name: z.string() }).nullable(),
    wonVia: z.enum(["E_SIGNED", "SIGNED_OFFLINE", "CONVERTED"]),
    prospectNumber: z.string().nullable(),
    /** FO-98c: a COMPANY client's offer (absent for a PERSON client). `principalName` is then always null: the principal is
     *  chosen from `contacts` (BR-1), never the company's name. `programs`: what a case may open on when the offer names
     *  no program (released, startable, not of a Corporate pathway, BR-3); null when the offer names one. */
    company: z.strictObject({ contacts: z.array(CompanyContact), programs: z.array(z.strictObject({ id: z.string(), label: z.string() })).nullable() }).optional(),
    /** R1.72 (QA-1548): a PERSON client's offer that names no program: what a case may open on (the same list as the
     *  company's and New case's). Absent when the offer names one, and for a company (its list is under `company`). */
    programs: z.array(z.strictObject({ id: z.string(), label: z.string() })).optional(),
  }) }),
  z.strictObject({ offer: z.null(), reason: z.enum(OFFER_GONE), detail: z.string() }),
]);
export type ClientOfferView = z.infer<typeof ClientOfferView>;

/** RQ-03: what "New case" on the client page offers (GET clients/:id/new-case): the programs a case may open on for this
 *  client (startable, and never a Corporate pathway's: a person is never its client, RQ-04; a company's opens from the LMIA
 *  file, FO-98c BR-3), and the principal the opening pre-fills: the client's own name (null when it is outside a
 *  principal's limits, so the page asks for one), or, for a company, its contacts to choose from. */
export const NewCaseOptionsView = z.strictObject({
  programs: z.array(z.strictObject({ id: z.string(), label: z.string() })),
  principalName: z.string().nullable(),
  contacts: z.array(CompanyContact).nullable(),
});
export type NewCaseOptionsView = z.infer<typeof NewCaseOptionsView>;

/** A person of the firm on the case side: a Sample actor id (`user-R`), or, IJ-2, a staff member's id in lower case (a person
 *  invited or signed up, who has no actor id; api/src/firms.ts caseIdOfStaff). Whether they are in the firm is the server's check. */
const CASE_USER_ID = /^(user-[A-Za-z0-9]{1,8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
export const NewCase = z.object({
  combinationId: z.string({ message: "Choose a released combination." }).uuid("Choose a released combination."),
  /** The firm's own reference, optional since A24-1 (CS-7): every case gets a case number at opening. Given, it keeps
   *  its rules (3 to 80 characters, unique within the firm); an empty text is still refused, so today's Open a case
   *  (which always sends the field) behaves as before until A24-2 makes the field optional on the screen. */
  reference: text("Give the case a reference of at least 3 characters.", 3, 80)
    .refine((x) => !LIKE_CASE_NUMBER.test(x), "Your own reference cannot look like a case number (C-2026-00042): the case number is given when the case opens.").nullish(),
  /** The simulated client login that answers the questionnaire. */
  clientActor: text("Name the client who answers the questionnaire.", 1, 40),
  /** CT-1s (Lead 34, #5309 q5): strict, so an unknown key under principal is refused with 400 naming it, never dropped.
   *  An `error` function, not `message`: an object's `message` would replace the key's name with "Name the principal applicant." */
  principal: z.strictObject({ displayName: text("Give the principal applicant a display name.", 2, 120) }, { error: (i) => (i.code === "unrecognized_keys" ? `Not a field of the principal applicant: ${i.keys.join(", ")}.` : "Name the principal applicant.") }),
  /** C6.11 (BR-20): the representative of record, a licensed user of the opener's firm. Left out: the firm's only
   *  representative (a firm with more than one must choose). */
  representative: z.string({ message: "Choose the representative of record." }).trim().regex(CASE_USER_ID, "Choose the representative of record.").optional(),
  /** C6.11: the case officers, users of the opener's firm with the case duty. Left out: the firm's case officers who are
   *  not representatives (in a solo firm, its one person). */
  caseOfficers: z.array(z.string().trim().regex(CASE_USER_ID, "Choose case officers from your firm."), { message: "Choose case officers from your firm." }).min(1, "Choose at least one case officer.").max(5, "A case has at most 5 case officers.").optional(),
  idempotencyKey: idemKey.optional(),
  /** CS-K1 (contract §5): an existing client of the opener's firm, reused (FO-8 and CS-98b pass it). Left out: a new client
   *  is made, named after the principal. Any id that is not a client of the firm (another firm's, or no id at all) is 404
   *  "No such client.", the same answer, so nothing is learned of another firm. */
  clientId: z.string({ message: "Name the client by its id." }).trim().max(64, "No such client.").optional(),
  /** C6.17 (BR-3, SA-1B-212): opening at a later stage of a route, each earlier stage ticked "Done before we started"
   *  (or not recorded), with its key details (optional; typed by their field, a wrong type is a 400 on the field). */
  earlier: z.array(z.object({
    stage: z.string({ message: "Name the earlier stage." }).regex(/^[a-z][a-z0-9_]{0,40}$/, "Name the earlier stage."),
    done_before: z.boolean({ message: "Say whether this stage was done before we started." }),
    key_details: z.record(z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/, "A key detail is named by its field."), z.union([z.string(), z.null()], { message: "Write a key detail as text." })).optional(),
  }, { message: "Each earlier stage is an object." }), { message: "Earlier stages are a list." }).max(10, "A route has at most 10 earlier stages.").optional(),
});

/** FO-8: the body of "Open a case?" (POST clients/:id/open-case). The opening's own fields, each optional where the offer
 *  pre-fills it (the combination, the principal, the representative); the client is the route's and the key is not taken,
 *  so neither is a field here. Strict: an unknown field is refused by name, never dropped. */
export const OpenCaseFromOffer = NewCase.omit({ clientId: true, idempotencyKey: true }).partial({ combinationId: true, principal: true }).extend({
  /** FO-98c (BR-1, BR-2): for a COMPANY client, the principal applicant is one of the company's live contacts, named by
   *  its person id (never a typed name, never the company); refused for a PERSON client. */
  principalContactId: z.string({ message: "Choose the principal applicant from the company's contacts." }).uuid("Choose the principal applicant from the company's contacts.").optional(),
}).strict();

/** RQ-03 (AG-7-78 r3, AG-7-1 r1(b), r10): the body of "New case" for an existing client (POST clients/:id/cases). The
 *  client is the route's; the program is chosen; the principal is the client's own name (typed only when that name is
 *  outside a principal's limits), or, for a COMPANY client, one of its live contacts. The create-request key makes a
 *  double click one case. Strict: an unknown field is refused by name, never dropped. */
/** RQ-07 part 2 (AG-7-53, AG-7-1 r9(b), P-492 (2)): the kinds a person picks for "New case from this case". Worker permit
 *  and stream changed are the system's own links (AG-7-55, AG-7-34), never chosen here. */
export const LINK_FROM_KINDS = ["REAPPLICATION_OF", "RELATED"] as const;
const LINK_FROM_KIND = `linkFrom.kind: one of ${LINK_FROM_KINDS.join(", ")}.`;
export const NewCaseLinkFrom = z.strictObject({
  caseId: z.string({ error: "linkFrom.caseId: the earlier case's id." }).uuid("linkFrom.caseId: the earlier case's id."),
  kind: z.enum(LINK_FROM_KINDS, { error: LINK_FROM_KIND }),
}, { error: "linkFrom: send caseId and kind, and nothing else." });
export type NewCaseLinkFrom = z.infer<typeof NewCaseLinkFrom>;
export const NewCaseForClient = NewCase.omit({ clientId: true }).partial({ principal: true }).extend({
  principalContactId: OpenCaseFromOffer.shape.principalContactId,
  /** RQ-07 part 2: open the new case already linked to an earlier case of the firm (the new case is the link's `from`),
   *  in the opening's own transaction; needs agent/case:edit as well as agent/case:create. */
  linkFrom: NewCaseLinkFrom.optional(),
}).strict();
export type NewCaseForClient = z.infer<typeof NewCaseForClient>;

/** C6.11 (BR-20, SI-9): the firm admin changes the representative of record, with a reason kept in the history; a new
 *  representative asks for a new IMM 5476 (BR-12). */
const teamUser = z.string({ message: "Choose a person of your firm." }).trim().regex(CASE_USER_ID, "Choose a person of your firm.");
/** A reason a person reads in the history: some letters or digits, not only marks or filler characters (break m1). */
const reason = (missing: string) => text(missing, 5, 300).refine((x) => /[\p{L}\p{N}]/u.test(x.replace(/[\u115f\u1160\u3164\uffa0]/g, "")), missing);
/** expectedRepresentative: the representative the person saw; a change made meanwhile by someone else is refused (break m4). */
export const ChangeRepresentative = z.object({ userId: teamUser, reason: reason("Say why the representative changes (at least 5 characters)."), expectedRepresentative: teamUser.nullable().optional() });
export const AddCaseOfficer = z.object({ userId: teamUser });
export const EndCaseOfficer = z.object({ reason: reason("Say why this case officer leaves the case (at least 5 characters).") });

export const NewPerson = z.object({
  role: z.string({ message: "Choose who the person is (a person the release lists)." }).trim().regex(/^[a-z][a-z0-9_]{1,40}$/, "Choose who the person is (a person the release lists).").refine((r) => r !== "principal", "The case already has its principal applicant."),
  displayName: text("Give the person a display name.", 2, 120),
  applies: z.boolean({ message: "Say whether the person is travelling (true or false)." }).default(true),
  /** The same key again answers with the person already added (a double press adds one person, QA-28). */
  idempotencyKey: idemKey.optional(),
});
export const UpdatePerson = z.object({ applies: z.boolean({ message: "Say whether the person is travelling (true or false)." }) });

/** Answer values stay small and flat: the largest real value (an address) is a few hundred characters. */
export const VALUE_LIMITS = { chars: 4000, depth: 3 } as const;
/** Any text in the value holds a control character other than tab, line feed or carriage return (QA-25). */
const bad = (x: string) => INVISIBLE.test(x) || LONE.test(x);
const hasControl = (v: unknown, d = 0): boolean => d <= VALUE_LIMITS.depth + 1 && (typeof v === "string" ? bad(v) : !!v && typeof v === "object" && Object.entries(v as Record<string, unknown>).some(([k, x]) => bad(k) || hasControl(x, d + 1)));
/** JSON length that never overflows the stack on a hostile, very deep value (that value is refused for its depth). */
const jsonLength = (v: unknown) => { try { return (JSON.stringify(v) ?? "").length; } catch { return Infinity; } };
const tooDeep = (v: unknown, d = 0): boolean => d > VALUE_LIMITS.depth || (!!v && typeof v === "object" && Object.values(v as Record<string, unknown>).some((x) => tooDeep(x, d + 1)));

/** One answer. expectedId is the id of the current answer the person saw (null when there was none): a different
 *  current answer means someone else changed it first (409 with the newer value). Invalid values are saved and flagged;
 *  validation never blocks saving (P-47). */
export const PutAnswer = z.object({
  value: z.unknown()
    .refine((v) => v !== undefined && v !== null && v !== "", "Give a value (to remove an answer, remove its row or leave it unanswered).")
    .refine((v) => !tooDeep(v), `An answer is at most ${VALUE_LIMITS.depth} levels deep.`)
    .refine((v) => jsonLength(v) <= VALUE_LIMITS.chars, `An answer is at most ${VALUE_LIMITS.chars} characters.`)
    .refine((v) => !hasControl(v), "Remove the control characters from this answer (invisible characters pasted with the text)."),
  expectedId: z.string({ message: "Send the id of the answer you saw, or null when there was none." }).uuid("Send the id of the answer you saw, or null when there was none.").nullable(),
  row: z.string().uuid("Name the row by its id.").optional(),
});

/** "None apply" for a repeating group (Lead, break M3, P-71/P-72): true when no entry applies to the person, false to
 *  say entries apply after all. expectedId: the group answer the person saw (null when none), as for an answer. */
export const NoneApply = z.object({
  noneApply: z.boolean({ message: "Say whether none apply (true) or entries apply (false)." }),
  expectedId: z.string({ message: "Send the id of the answer you saw, or null when there was none." }).uuid("Send the id of the answer you saw, or null when there was none.").nullable(),
});
export const NewRow = z.object({ group: z.string({ message: "Name the repeating group (its section)." }).trim().min(1, "Name the repeating group (its section).").max(80) });
/** "Confirm section" vouches for what the officer saw: the ids of the answers shown. Any answer that changed or arrived
 *  since is refused with 409 and listed, never confirmed unseen (STANDARDS §4). */
/** C6.18 (P-244): the client re-confirms an answer their case officer recorded; `value` is what the client has on screen
 *  (break M1 on #1246: a changed answer is saved, never re-confirmed as the officer's). */
export const Reconfirm = z.object({ value: z.unknown().optional() }).strict();
export const ConfirmSection = z.object({
  subjectId: z.string({ message: "Choose whose section to confirm." }).uuid("Choose whose section to confirm."),
  seen: z.array(z.string().uuid("Each reviewed answer is named by its id, as the questionnaire view gives it."), { message: "Send the ids of the answers you reviewed." }).max(500, "Send at most 500 reviewed answer ids; confirm a long section in parts."),
});

export const Address = z.object({ po_box: z.string().optional(), apt_unit: z.string().optional(), street_number: z.string().optional(), street_name: z.string().optional(), city: z.string().optional(), district: z.string().optional(), province: z.string().optional(), postal_code: z.string().optional(), country: z.string().optional() });
export const Phone = z.object({ type: z.string().optional(), country_code: z.string().optional(), number: z.string().optional(), extension: z.string().optional() });
/** QA-1127 (BIC-19): the address boxes the client's page draws, in its order, with their words (web QuestionField). */
export const ADDRESS_BOXES: readonly (readonly [string, string])[] = [["street_number", "Street number"], ["street_name", "Street name"], ["apt_unit", "Apartment or unit (optional)"], ["city", "City or town"], ["province", "Province, state or district (optional)"], ["postal_code", "Postal code (optional)"], ["country", "Country"]];
/** The address parts an answer must hold, each with the word its problem names ("Enter the city or town."). */
export const ADDRESS_NEEDS: readonly (readonly [string, string])[] = [["street_name", "street"], ["city", "city or town"], ["country", "country"]];
/** QA-1127 (review round 2): a part's later pieces of required questions still unanswered (their missing line is on piece
 *  1's part only, so "Still needed" names them once); a part holding one is not done. */
export const owedLater = (s: { questions: { required: boolean; hidden: boolean; answer: unknown; piece?: { index: number } }[] }): number =>
  s.questions.filter((q) => !!q.piece && q.piece.index > 1 && q.required && !q.hidden && !q.answer).length;
/** QA-1127 (review round 2): the list part (piece 1) a later piece of a list goes on from, among `parts`; null otherwise. */
export function listHeadOf<T extends { subjectId: string; section: string; list_piece?: { index: number } }>(s: T, parts: readonly T[]): T | null {
  return s.list_piece && s.list_piece.index > 1 ? parts.find((p) => p.subjectId === s.subjectId && p.section === s.section.replace(/~e\d+$/, "")) ?? null : null;
}
/** QA-1127 (BIC-19, "client pages hold at most five inputs per page"): the answer boxes one question draws on the client's
 *  page, counted as web/src/runtime/questionnaire.tsx QuestionField draws them (a yes/no or a list of choices is one; a date
 *  is day, month and year; a name is two boxes and its "no given name" tick; each choice of a "choose all" is a tick). A
 *  period history starts with no rows: it counts one. A piece of an address counts its own boxes. */
export function clientBoxes(q: Pick<ViewQuestion, "value_type" | "shape" | "options"> & { piece?: ViewQuestion["piece"] }): number {
  if (q.piece) return q.piece.boxes.length;
  if (q.shape.phone) return 2;
  switch (q.value_type) {
    case "address": return ADDRESS_BOXES.length;
    case "date": return q.shape.datePrecision === "month" ? 2 : 3;
    case "person_name": return 3;
    case "multi_choice": return Math.max(1, q.options?.length ?? 1);
    default: return 1;
  }
}

/** Words shown for an answer's confirmation (P-72, P-78, as P-242 and P-411 amend them: every declared answer fills the
 *  forms at once, marked by who gave it; "confirmed" says only whether it is still on the officer's Confirm list). */
export const CONFIRM_WORDS = {
  officer: "Confirmed by the officer",
  client_own: "Declared: the client's own answer; it fills the forms now",
  waits: "Waits for the officer's \"Confirm section\"",
  staff: "Declared: entered by staff; it fills the forms now and waits for the officer's \"Confirm section\"",
  by_principal: "Answered by the principal for an adult: declared, it fills the forms now and is confirmed before filing (the officer's \"Confirm section\")",
  /** C6.13: the principal is not the client (after Make principal): the client answered for them. */
  by_client: "Answered by the client for an adult: declared, it fills the forms now and is confirmed before filing (the officer's \"Confirm section\")",
  // C6.18 (P-244) with P-411: a background answer staff recorded (by phone or in person) fills the forms at once and
  // waits for the client, never for the officer.
  awaits_client: "Recorded by the case officer: it fills the forms now and waits for the client to re-confirm it before signing",
  /** C6.16 (P-78): an answer saved on the person's own link (channel own_link) is theirs. */
  person_own: "Declared: the person's own answer on their own link; it fills the forms now",
} as const;
/** P-411 (1): the principal's answer for an adult spouse or adult child, marked with that person's name. */
/** P-411 (1) also says the adult sees and confirms it before signing; that person's own confirmation is not built yet
 *  (B150 review m4), so the words name only what happens today: the officer's Confirm section before filing. */
export const byPrincipalFor = (name: string) => `Answered by the principal for ${name}: declared, it fills ${name}'s forms now and is confirmed before filing (the officer's "Confirm section")`;
/** C6.13 (BR-3b, break M1): after Make principal the client is not the principal; the client answered for this adult. */
export const byClientFor = (name: string) => `Answered by the client for ${name}: declared, it fills ${name}'s forms now and is confirmed before filing (the officer's "Confirm section")`;
/** Who gave the current answer (P-242, P-411): the mark shown beside it. Every mark fills the forms at once. */
export type AnswerMark = "confirmed" | "declared" | "by_principal" | "by_staff";

/** The questionnaire view (GET /api/runtime/cases/:id/questionnaire): what the engine computes and the web renderer
 *  reads, one shape for both (engine/runtime/case.ts caseView returns it). */
/** answered: who first gave the answer, when this version is the officer's confirmation of it (review M4). */
export type ViewAnswer = { id: string; value: unknown; status: "DECLARED" | "VERIFIED"; channel: string; by: string; at: string; answered: { channel: string; by: string; at: string } | null; problems: string[]; confirmed: boolean; why: string;
  /** C6.19 (additive): a copy from the same client's earlier case: its reference, who re-confirmed it here and when. */
  copied_from?: { reference: string; by: string; at: string };
  /** QA-1127 (additive): for an address, the answer part each format problem is about (message → part), so the
   *  client's page shows it on the piece that holds that part. */
  problem_parts?: Record<string, string>;
  /** P-242, P-411: whether the answer is written to the forms now (every current answer is), and who gave it. */
  fills: boolean; mark: AnswerMark;
  /** C6.18 (P-244), background answers only: the staff member who recorded it and when ("Officer"), or null when the
   *  client gave it; awaits_client while the client has not re-confirmed it. */
  officer?: { by: string; at: string } | null; awaits_client?: boolean };
export type ViewQuestion = {
  subjectId: string; about_label: string; fact: string; label: string; meaning: string; value_type: string;
  /** PL-16 (UX-10): in the client's view only, the question's official words when `label` is the client's wording; `why`
   *  is then in the client's words too. Staff views carry the official words as `label` and no `official`. */
  official?: string;
  shape: { maxLength: number; datePrecision: "day" | "month"; phone: boolean; money: boolean; choices: string[] | null };
  section: string; section_title: string; collected_from: string; required: boolean; hidden: boolean; why: string;
  /** The repeating group (its section) when the question is asked per row; capacity is the rows the forms hold. */
  group: string | null; capacity: number | null;
  answer: ViewAnswer | null;
  rows: { row: string; index: number; fits: boolean; answer: ViewAnswer | null }[];
  options: { key: string; label: string }[] | null; note: string | null;
  /** Country names offered while typing a country that has no answer list yet (the release's country list). */
  countries: string[] | null;
  /** Each form this fact fills, for whom (subject: the person's id, so two people with one name never mix) and how many form fields. */
  fills: { form: string; person: string; subject: string; boxes: number }[];
  /** C6.18 (P-244): a background question (engine/runtime/background.ts); only on the case's own views. */
  background?: boolean;
  /** QA-1127 (BIC-19), the client's view only: an address with more boxes than a part holds is asked in pieces, each in
   *  its own part; this piece shows only `boxes` (ADDRESS_BOXES keys) and saves the whole answer (the other boxes as they
   *  are). Piece 1 of `of` is the question's own place: counts, lists and checks read it, never a later piece. */
  piece?: { index: number; of: number; boxes: string[] };
};
/** A repeating group's own answer: "none apply" (value true) or "entries apply" (false), confirmed like an answer. */
export type ViewGroup = { required: boolean; client: boolean; rows: number; none_apply: (ViewAnswer & { value: boolean }) | null };
export type ViewSection = { subjectId: string; about_label: string; section: string; title: string; questions: ViewQuestion[]; answered: number; confirmed: number; invalid: number; missing: string[];
  /** When the section is a repeating group: its rows and its "none apply" answer (null otherwise). */
  group: ViewGroup | null;
  /** P-47 tier 2 (C4.4 part 2): the section's error summary, GOV.UK pattern, each line linked to its field. */
  problems: SectionProblem[];
  /** QA-1127 (BIC-19), the client's view only: a repeating group whose entry has more boxes than a part holds is asked in
   *  pieces, each a part of its own over the same entries. Piece 1 is the list (add an entry, remove one, "none apply");
   *  a later piece shows each entry's other questions, never the list's controls, and is not counted in the totals. */
  list_piece?: { index: number; of: number } };
/** One line of a section's error summary: an answer's problem (kind "field") or a section check that fired (kind "check"). */
export type SectionProblem = { kind: "field" | "check"; field: string; subjectId: string; row: string | null; label: string; message: string; check?: string };
/** A section check the case's answers trigger (RT-7, release data): a warning on the person's answers. It never blocks
 *  saving (P-71); a section check (group "section_check", severity warn or block) blocks "ready to file" for the forms the checked
 *  fact fills (P-47 tier 2, C4.4 part 2); every other group only warns (P-168). fact and section place it on the question it concerns; null when the check names no one question. */
export type ViewCheck = { id: string; severity: string; group?: string; message: string; subjectId: string; about_label: string; fact: string | null; section: string | null; illustrative: boolean };
export type QuestionnaireView = {
  mode: "sqr" | "agent"; sections: ViewSection[]; checks: ViewCheck[]; forms: { form: string; person: string; applies: boolean | string }[];
  /** Only when the view skips facts a document supplies (Preview, P-130): per person and document, the facts it fills. */
  from_documents?: { subjectId: string; document: string; facts: string[] }[];
  summary: { not_asked: number; questions: number; answered: number; confirmed: number; missing: number };
};

// ------------------------------------------------------------------ R1d: form copies (plan §8 RT-13…RT-17)
/** "Generate a copy": a new copy each time the officer asks (never on its own); the same key again answers with it. */
export const GenerateCopy = z.object({ idempotencyKey: idemKey.optional() });
/** A copy is locked when its validated copy was uploaded back or it was filed; a locked copy never changes (P-65 d). */
export const LOCK_KINDS = { validated_copy_uploaded: "Validated copy uploaded back", filed: "Filed" } as const;
export const LockCopy = z.object({ kind: z.enum(["validated_copy_uploaded", "filed"], { message: "Say how the copy was locked: validated copy uploaded back, or filed." }) });

/** One copy as the agent view shows it: its state, whether today's confirmed facts differ from those it read (out of
 *  date; on a locked copy: stale), and what changed. */
export type FormCopy = {
  id: string; status: "QUEUED" | "RUNNING" | "GENERATED" | "FAILED"; created_at: string; created_by: string; finished_at: string | null; error: string | null;
  locked: { kind: keyof typeof LOCK_KINDS; at: string; by: string } | null; out_of_date: boolean; stale: boolean; changed: string[];
  counts: { written: number; by_hand: number; not_on_form?: number; blank: number; not_written: number; by_a_person: number } | null; intact: boolean | null; person_steps: string[];
  /** P-145 (C7.7): a copy of a form the case's release files Online: IRCC's own PDF ("ircc_pdf") filled from the same
   *  confirmed facts, marked "Copy, not for filing", never locked, filed or counted. */
  copy_not_for_filing: boolean; source: "ircc_pdf";
  /** Form fields the officer writes by hand in Adobe, each with its question and why (review M3). */
  by_hand: { label: string; why: string }[];
  /** B81: answers the form prints no choice for (a person marked them on the form's choices step): nothing is written. */
  not_on_form?: { label: string; person: string | null; why: string }[];
  /** The copy's file is on disk and unchanged; false: it cannot be handed over (break m1). */
  file_ok: boolean;
  /** C-9, C-10 (P-144, P-171 (1)): the newest validated copy read back for this copy; current: the form's facts are
   *  unchanged since; otherwise "Out of date: validate again" (kept as history, never deleted).
   *  BK-19 (P-46): `barcodes`, the barcode check of that file (null: read back before BK-19); current only when matched. */
  validated: { at: string; by: string; current: boolean; words: string; read_back: { written: number; equal: number };
    barcodes: { checked: boolean; expected: number | null; decoded: number; matched: boolean | null; words: string; slots?: number; agree?: number } | null } | null;
  /** QA-285: with no current validated copy here, the words saying its validated file is kept elsewhere (the checkpoint's
   *  Sample, validated and read back on the Mac) while the form's facts are the ones validated; never counted as validated. */
  validated_elsewhere?: string | null;
};
/** One form for one person on the case: what a copy made now would write (the draft), whether it can be filed (P-71),
 *  and every copy made, newest first. */
/** C7.8 (B141): a form the case officer added to one filing ("Added by the case officer": who, when, why). */
export type AddedTag = { id: string; tag: string; kind: "fills" | "blank"; by: string; by_name?: string; at: string; reason: string | null; edition: string; words: string;
  /** BR-4: a newer edition in the library, as information (the added form stays frozen). */
  newer_edition?: string | null };
/** C7.8 (B141 BR-5, BR-7): a blank official PDF added to one filing: its download, its item and its completed copy. */
export type BlankForm = { addition: string; item: string | null; download: string; completed: { id: string; at: string } | null };
/** C7.8: one library form for one person on a filing (GET …/addable-forms): its kind in words, or why it is not added. */
export type AddableForm = { form: string; title: string; edition: string | null; kind: "fills" | "blank"; kind_words: string; blank_why: string | null; why_not: { code: string; words: string } | null };
export type AddableList = { filing: string; subject: string; person: string; people: { subject: string; label: string }[]; forms: AddableForm[]; empty: string };
/** C7.8: the form picked (GET …/addable-forms/:form): its coverage on this case (fills only), the channel and signature. */
export type AddableFormDetail = AddableForm & { subject: string; person: string;
  coverage: { fills: number; total: number; boxes: { box: string; caption: string; label: string; state: "fills" | "not_on_file" | "not_needed" }[] } | null;
  same_as: { subject: string; at: string; words: string } | null; channels: string[]; channel: string | null; channel_why: string; signature: string; signers: string[]; signers_words: string };
/** C7.8: an added form as stored (POST …/form-additions, POST …/remove). */
export type FormAddition = { id: string; filing: string; subject: string; person: string; form: string; kind: string; kind_words: string; edition: string; channel: string; signature: string; signature_reason: string | null;
  tag: string; added_by: string; added_at: string; reason: string | null; removed: { by: string | null; at: string; reason: string | null } | null };
export type CaseForm = {
  form: string; title: string; subject_id: string; person: string;
  /** C7.8: added by the case officer to this person's filing (null or absent: a release form). */
  added?: AddedTag | null;
  /** C7.8: a blank official PDF, filled by hand (no copy is made by the product). */
  blank?: BlankForm | null; /** draft: `written_now` the declared and confirmed answers a copy made now writes (P-242, P-411); `to_fix` the
   *  answered form fields left blank because the answer needs a fix (QA-122, or a Yes/No contradicting a recorded detail). */
  draft: { written_now: number; mapped: number; to_fix: number };
  readiness: Readiness; copies: FormCopy[];
  /** The evidence lane's fill trial for this form passed (P-65 (a)); until it does a copy is "Checked copy, not for filing". */
  trial_passed: boolean;
  /** S2 (SA-1B-174): why the filling is not proven for this edition and field map, in words; null when it is. */
  trial_why?: string | null;
  /** The form no longer applies to this person (for example marked not travelling); its copies stay listed (break M4). */
  applies: boolean;
  /** QA-391 (P-65, C9.5): when `applies` is false, why, in words (the person is not travelling, or the form's own rule
   *  reads No on the case's answers); its copies are kept and listed, never filed. Null while it applies. */
  applies_why?: string | null;
  /** P-143: the line's channel; P-145: a form filed Online gets a "Copy, not for filing" (never locked or filed). */
  channel: string; for_filing: boolean;
  /** C-9 (P-144): a barcode form filed by PDF upload or on paper needs a current validated copy before it is filed. */
  needs_validate: boolean;
  /** QA-165 part 2 (P-237, P-238): each mandatory field of IRCC's form that a copy made now would leave empty, with why
   *  ("needs an answer", "no question asks it yet", "fill it in Adobe", "filled by hand"); listed before the file is
   *  offered. It does not block "ready to file": P-237 stops only a barcode form whose own Validate fails, and P-238 makes
   *  missing facts a warning passed with a reason (L-SA3); the form's own Validate in Adobe asks for each. */
  fields_open: { box: string; label: string; reason: string; why: string }[];
};
/** QA-40: a form this case's release files Online: no PDF copy is made here, but the officer still sees it and for
 *  whom (P-113: an answer sheet in the portal's order; the browser extension fills it in a later wave). */
/** P-145, P-171 (3): whether a PDF copy (not for filing) is offered beside the answer sheet, and why not when it is not. */
export type CaseOnlineForm = { form: string; title: string; people: string[]; pdf_copy: boolean; why_no_copy: string | null };
/** QA-40 (P-114, W1-02): how a case names a form filed Online, in the same words as the configuration's channel. */
export const ONLINE_LATER_WAVE = "Online (later wave)";

/** V3 B1 (runtime side, P-297 (3)): each not retired combination's newest release as the "Open a case" dialog offers it,
 *  read with the same startable check that opening a case runs (api/src/runtime.ts), so the dialog never offers a release
 *  the server then refuses. `why` is the case officer's plain sentence (no field keys, no author's steps); the items
 *  themselves are the authors' to fix in Content. */
export type OpenableRelease = { combination_id: string; combination: string;
  /** QA-408 (cluster K): the combination's place, its name first and then the rest of its trail ("Outside Canada ·
   *  Retail › Temporary residence › Study permit"; placeOf), so two combinations with the same last level never read
   *  alike. `combination` stays the name alone (what the qa checks and the sort read). */
  place: string; version: number;
  /** QA-140: "Release N", the studio's own words for this release (releaseLabel). QA-158: a Demo release (C5.5). */
  label: string; demo: boolean; startable: boolean; items: number; why: string | null;
  /** C6.17 (BR-3): this combination is a later stage of a route: the route and its earlier stages, each with the key
   *  details it may record (Sample). Absent for a combination on no route or the first stage of one. */
  stage?: { route: string; route_label: string; key: string; name: string; earlier: { key: string; name: string; key_details: { field: string; label: string; type: "STRING" | "DATE"; same_every_stage: boolean }[] }[] } };
/** The one sentence a case officer reads when a release is not ready for cases (the dialog and the 409 say the same). */
export const notReadyForCases = (label: string, items: number) => `"${label}" is not ready for new cases: ${items === 1 ? "1 item" : `${items} items`} to fix in Content, by the people who set it up. Cases already open are not affected.`;
/** QA-38 (P-67): a new case opens on its combination's newest release (api/src/runtime.ts takes the highest version),
 *  so the New case list names that one per combination, whatever order the release list comes in. */
export function newestReleases<T extends { combination_id: string; version: number }>(rows: T[]): T[] {
  const newest = new Map<string, T>();
  for (const r of rows) { const had = newest.get(r.combination_id); if (!had || r.version > had.version) newest.set(r.combination_id, r); }
  return [...newest.values()];
}
/** P-71: what blocks filing one form for one person. missing: a required fact not answered, answered but not confirmed,
 *  or a section check that fired on a fact it reads (fact "check:<id>", label the check's words, P-47 tier 2);
 *  or confirmed with a problem (it would be written wrong); and a required repeating group with no entries unless
 *  "none apply" is confirmed for it (Lead, break M3), named by its section (fact "group:<section>"). */
export type Readiness = { ready: boolean; missing: { fact: string; label: string; about: string; reason: "not answered" | "not confirmed" | "waits for the client to re-confirm" | "needs a fix" | "a check fired" | "left empty on the form";
  /** B107: whose fact it is (the question's subject: a person's id, the case's, or "representative"), so who owes it is told by its own subject. */
  subject?: string;
  /** QA-165 (P-71): why, in the form's own words, when a form field holds it back: the fix a box refused with ("…is answered
   *  No, but … is recorded"), or why a field IRCC's form marks mandatory would be left empty ("filled by hand: …"). */
  why?: string;
  /** QA-165 (#1318): for "left empty on the form", every form field the line covers (a date's parts are one line). */
  boxes?: string[] }[] };
/** QA-76: the role labels a part can carry when no person stands behind it ("The application", "The representative"),
 *  written in the middle of a sentence ("About the representative", "for the representative"); a person's own name,
 *  even one starting with "The", is kept as it is. */
export const ROLE_PART_LABELS = new Set(["The application", "The representative"]);
export const inSentence = (label: string) => (ROLE_PART_LABELS.has(label) ? label.replace(/^The /, "the ") : label);
/** How a required repeating group with no entries is named where it blocks filing. */
export const groupLabel = (title: string) => `Entries in "${title}": add them, or say none apply`;

/** Which forms an answer fills, short enough for a household (Lead, R1d early look): one line per form, the person named
 *  when there is one, else how many people ("IMM 5257 for 6 people"); with counts, the form fields it fills (P-63). */
export function fillsText(fills: { form: string; person: string; subject?: string; boxes: number }[], counts = false): string {
  const byForm = new Map<string, { person: string; boxes: number }[]>();
  for (const f of fills) byForm.set(f.form, [...(byForm.get(f.form) ?? []), f]);
  return [...byForm].map(([form, list]) => {
    const n = list.reduce((s, x) => s + x.boxes, 0), fields = counts ? ` (${n} form field${n === 1 ? "" : "s"})` : "";
    return `${form} for ${list.length === 1 ? list[0].person : `${list.length} people`}${fields}`;
  }).join(", ");
}

/** Why a copy cannot be locked yet (P-71, Lead R1d early look): the same words in the API and on the button. */
export const notReady = (n: number) => `${n} fact${n === 1 ? "" : "s"} to answer or confirm before filing: do that, then generate a new copy.`;

/** C6.12 (M3-B; M3 case view r5c §"New", BR-1, BR-16, BR-18): a case's filings, submission groups and fee lines, derived
 *  on each read from the pinned release and the case's people (engine/runtime/filings.ts). Money in whole cents, CAD. */
export type FeeSource = { page: string; url: string; quote: string; quote_kind: "IRCC's words" | "summary of the Lead-checked record"; read: string; checked: string };
export type FilingApplicant = { subject: string; label: string; role: string; mode: "applying" | "declared_only" };
/** C11.12: `mode` co_filed is a sponsorship (always in the principal's submission, never split); on_principal is kept
 *  for rows stored before C11.12 and written by no code. `owner`: whose filing it is (its subject). */
export type CaseFiling = { id: string; combination: string; label: string; mode: "files_own" | "on_principal" | "co_filed"; owner?: { subject: string; label: string; role: string }; applicants: FilingApplicant[]; group: string;
  status: "NOT_STARTED"; number: string | null };
export type SubmissionGroup = { id: string; kind: "family" | "separate"; label: string; filings: string[]; splittable: boolean; why: string;
  totals: { line: string; label: string; people: number; per_person_cents: number; list_cents: number; family_max_cents: number; family_from: number; total_cents: number; cap_applied: boolean; why: string; source: FeeSource }[];
  /** C11.12 BR-10: null when the combination's fees are not worked out (never CAD 0). */
  total_cents: number | null };
/** `waiting`: the fact the line waits for (not counted until answered, G15); `source`: an exemption's own IRCC page. */
/** `person`: whose fee line it is (C11.12: several people share the principal's filing; `payer` is who pays it). */
export type FeeLine = { filing: string; person: string; payer: string; line: string; label: string; amount_cents: number; exempt: boolean; why: string; waiting?: string; source?: FeeSource };
export type NotFiling = { subject: string; label: string; role: string; why: string };
export type CaseFilings =
  | { derived: true; combination: string; label: string; filings: CaseFiling[]; groups: SubmissionGroup[]; fees: FeeLine[]; not_filing: NotFiling[]; currency: "CAD";
      /** C11.12 BR-10: false when the combination has no fee rule; then there are no fee lines and `fees_why` says so (never CAD 0). */
      fees_worked_out: boolean; fees_why: string | null; basis: string; why: string | null; version: string }
  | { derived: false; combination: string; why: string };

/** G13 (QA-140): a release in the same words in the studio and on a case: "Release N", N being the content pack release
 *  the studio shows (else the combination's released version). */
export const releaseLabel = (r: { version: number; packVersion?: { version: number } | null }) => `Release ${r.packVersion?.version ?? r.version}`;
/** QA-408 (cluster K): a combination's place as a person reads it in a list: its name first (what tells two apart), then
 *  the rest of its trail ("Visitor visa · Retail › Temporary residence › Visitors"), the Forms library's order
 *  (web/src/pages/library-forms.tsx nameFirst). A trail of one part is the name alone. */
export const placeOf = (trail: string) => { const parts = trail.split(" › "), name = parts.pop()!; return parts.length ? `${name} · ${parts.join(" › ")}` : name; };

// ------------------------------------------------------------------ C9.5 adopt a newer release (B145)

/** C9.5 (BR-5): move a case to the newest release of its combination: the release and pin revision the person read, and
 *  one reason (pre-filled "Adopting the current release", 3 to 500 characters). */
export const RELEASE_MOVE_REASON = "Adopting the current release";
export const ReleaseMove = z.object({
  target_version: z.number({ message: "Send the release you read (Read the list again)." }).int().positive(),
  from_revision: z.number({ message: "Send the pin revision you read (Read the list again)." }).int().positive(),
  reason: text("Say why this case moves to the new release (at least 3 characters).", 3, 500).refine((x) => /[\p{L}\p{N}]/u.test(x), "Say why this case moves to the new release, in words."),
});
export type ReleaseChangeLine = { what: string; kind: string; who: string[]; before: string; after: string };
/** `fillable`: Fill (a new copy on the new release) is the next step for this line. */
export type ReleaseEffectLine = { id: string; what: string; who: string; why: string; form?: string; subject?: string; fillable?: boolean };
/** QA-1241: a filing recorded as submitted: the release it was filed on and the day it was filed (`words`: "Stays on
 *  Release 7, as filed"; the screen adds the day). */
export type ReleaseStay = { filing: string; label: string; release: { version: number; label: string }; filed_on: string; words: string };
/** GET /runtime/cases/:id/release-update (computed, writes nothing). `target` null: the case is on the newest release. */
export type ReleaseUpdate = {
  case_id: string;
  current: { version: number; label: string; revision: number; pinned_at: string };
  target: { version: number; label: string; released_at: string; demo: boolean } | null;
  combination: string;
  changes: { forms: ReleaseChangeLine[]; documents: ReleaseChangeLine[]; questions: ReleaseChangeLine[]; eligibility: ReleaseChangeLine[] };
  fees: string;
  effects: { fill_again: ReleaseEffectLine[]; filed_another_way: ReleaseEffectLine[]; no_longer_required: ReleaseEffectLine[]; withdrawn: ReleaseEffectLine[]; kept_out_of_date: ReleaseEffectLine[]; unchanged: { count: number; words: string } };
  /** Filings the difference touches, with what it touches (the Ready to file warning reads the same). */
  touched: { filing: string; label: string; words: string[] }[];
  refused: { code: string; reason: string; item?: string } | null;
  /** QA-1241 (P-1021): the filings a move would take to the new release (those not yet submitted), and the filings
   *  recorded as submitted, each on the release it was filed on (the pin in force when it was recorded): a move never
   *  changes one. `changes`, `effects` and `touched` are about the open filings only. */
  moves: { filing: string; label: string }[];
  stays: ReleaseStay[];
  /** Whether this person may move the case (case staff of its firm); the list is shown either way. */
  can_move: boolean;
  reason_default: string;
};
/** After a move (pin revision 2 on): what it did to the work made before it that still waits (Prepare's groups). */
export type ReleaseLastMove = { from: { version: number; label: string; revision: number }; to: { version: number; label: string; revision: number }; at: string; reason: string | null; effects: ReleaseUpdate["effects"] };
/** POST …/release-update: the new pin and what the move did, for the toast. */
export type ReleaseMoved = { case_id: string; revision: number; version: number; label: string; from: { version: number; label: string; revision: number };
  /** C7.8: forms the case officer added that the new release holds itself (each replaced by the release's line). */
  added_forms_replaced?: { form: string; person: string }[];
  /** QA-1241: how many filings moved, and how many stayed on the release they were filed on (recorded as submitted). */
  moved: number; stayed: number;
  counts: { fill_again: number; filed_another_way: number; no_longer_required: number; withdrawn: number; kept_out_of_date: number }; words: string };

/** C6.17 A multi-stage case (B139; concept §6): one stage of a case as the strip, the stage panel and the dialog read it.
 *  `cannot_start_why`: a not-started stage whose combination is retired or whose newest release is not startable. Every
 *  deadline and key detail is Sample (P-412 F13). */
export type CaseStageView = { id: string; key: string; name: string; client_name: string; combination_id: string; combination: string; ord: number;
  state: "DONE_BEFORE" | "NOT_RECORDED" | "CURRENT" | "ENDED_NEXT_STARTED" | "NOT_STARTED"; words: string; cannot_start_why: string | null; started_from: "BEGIN" | "NEXT_STAGE" | null;
  started_at: string | null; ended_at: string | null; version: number;
  key_details: { field: string; label: string; type: "STRING" | "DATE"; value: string | null; by: string | null; same_every_stage: boolean }[];
  deadline: { label: string; due: string | null; why: string; sample: true;
    /** CS-DL1 (AG-7-94 r3): the date with its weekday and a "(weekend)" / "(closed day)" mark, never moved; Missed: before today in the firm's zone. */
    weekday?: string | null; mark?: "weekend" | "closed day" | null; shown?: string | null; missed?: boolean } | null };
export type CaseStages = { case_id: string; route: { key: string; label: string; basis: string } | null; stages: CaseStageView[]; current: string; next: string | null };
/** BR-4: what "Start next stage" will do, shown before the click. */
export type StartNextPreview = { from: { stage: string; name: string; client_name: string; version: number }; to: { stage: string; name: string; release_version: number; release: string } | null;
  refused: string | null; people: { subject: string; label: string; role: string; comes: boolean; words: string | null }[];
  counts: { person_answers_used: number; asked_again: number; new_questions: number; forms: number; documents: number };
  forms: string[]; documents: string[]; documents_basis: "checklist" | "release"; deadline: CaseStageView["deadline"]; key_details: CaseStageView["key_details"];
  unrecorded: { filing: string; person: string }[]; words: string };
export const StartNext = z.object({
  from_stage: z.string({ message: "Send the stage you read (Read the case again)." }).uuid("Send the stage you read (Read the case again)."),
  stage_version: z.number({ message: "Send the stage version you read (Read the case again)." }).int().positive(),
  key_details: z.record(z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/, "A key detail is named by its field."), z.union([z.string(), z.null()], { message: "Write a key detail as text." })).optional(),
  reason: z.string({ message: "Write the reason as text." }).trim().max(500, "Keep the reason to 500 characters.").refine((x) => !INVISIBLE.test(x) && !LONE.test(x), "Remove the control or invisible characters.").optional(),
});
export const StageKeyDetails = z.object({
  stage_version: z.number({ message: "Send the stage version you read (Read the case again)." }).int().positive(),
  key_details: z.record(z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/, "A key detail is named by its field."), z.union([z.string(), z.null()], { message: "Write a key detail as text." })),
});
// ------------------------------------------------------------------ C8.3 Representative review (B144, additive)
/** POST /runtime/cases/:id/reviews: the filings to send (BR-1); `now`: a solo firm's "Review now" (sent and opened). */
export const SendForReview = z.object({ filings: z.array(z.string(), { message: "Send filings as a list of filing ids." }), now: z.boolean().optional() });
/** POST /runtime/reviews/:id/open · …/checks · …/decision · …/reapprove (BR-3, BR-2, BR-4, BR-5, P-412). */
export const ReviewOpen = z.object({ filing: z.string().uuid({ message: "Name the filing (its id in this review)." }) });
export const ReviewTick = z.object({ filing: z.string().uuid({ message: "Name the filing (its id in this review)." }), item: z.string().min(1).max(200), ticked: z.boolean({ message: "Say ticked: true or false." }) });
export const ReviewDecision = z.object({
  filing: z.string().uuid({ message: "Name the filing (its id in this review)." }),
  verdict: z.enum(["approve", "send_back"], { message: "Say approve or send_back." }),
  form_hashes: z.record(z.string(), z.string().nullable()).optional(),
  confirm_unticked: z.boolean().optional(), self: z.boolean().optional(),
  reasons: z.array(z.object({ text: z.string(), item: z.string().nullable().optional(), check: z.string().nullable().optional() })).optional(),
});
export const ReviewReapprove = z.object({ filing: z.string().uuid({ message: "Name the filing (its id in this review)." }), form_hashes: z.record(z.string(), z.string().nullable()).optional(), self: z.boolean().optional() });
export type ReviewRowStatus = "sent" | "under_review" | "approved" | "sent_back";
/** One changed fact (BR-6): before → after, who typed the new value and when (m4). */
export type ChangedSinceReview = { fact: string; label: string; person: string; was: unknown; now: unknown; was_words: string | null; now_words: string | null; typed_by: string | null; typed_by_name: string | null; typed_at: string | null };
/** One form's frozen stamp and its state on the page (B2, BR-7). */
export type FormStamp = { item: string; form: string; person: string; channel: string; waits: boolean;
  state: "to_check" | "checked" | "changed_since_review" | "approved" | "approval_withdrawn" | "sent_back" | "not_stamped_waits"; state_words: string; tooltip: string | null; withdrawn_words: string | null;
  file: { kind: string; sha256: string | null; words: string }; stamp: { at: string; by: string; file_kind: string; file_sha256: string | null } | null;
  live_hash: string | null; changes: ChangedSinceReview[]; facts: { label: string; person: string; value: unknown; value_words: string | null; typed_by_name: string | null; confirmed_by_name: string | null }[] };
export type ReviewCheckView = { key: string; source: "default" | "program" | "confirmations" | "form"; wording: string; live: Record<string, unknown> | null; live_now: Record<string, unknown> | null; ticked: { by: string; name: string; at: string } | null };
/** One filing in one round (B1), with its own status and round number. */
export type ReviewRoundFiling = { filing: string; label: string; filing_round: number; status: ReviewRowStatus; status_words: string;
  opened: { by: string; name: string; at: string } | null; decided: { by: string; name: string; at: string; kind: string | null; reasons: { text: string; item?: string; check?: string }[] | null; confirmed_unticked: string[] | null } | null;
  forms: FormStamp[]; checks: ReviewCheckView[]; unticked: number; changed: number; withdrawn: string[]; latest: boolean; reapprovable: boolean; open_critical: string[];
  history: { round: number; filing_round: number; status: ReviewRowStatus; at: string; by: string | null; reasons: { text: string }[] | null }[] };
export type ReviewRound = { id: string; case_id: string; number: number; kind: "send" | "review_now" | "one_step" | "reapprove"; sent: { by: string; name: string; at: string };
  representative: { id: string | null; name: string | null }; can_decide: boolean; read_only_words: string | null; solo: boolean; filings: ReviewRoundFiling[]; rounds: { id: string; number: number; kind: string; at: string }[] };

// ------------------------------------------------------------------ CS-V1 part 2: the case-side bodies read by hand until now
// STANDARDS §6 (contract first): every body and query of these routes is read through a strict schema. A field that is
// not part of the request, a wrong type and an over-long value answer 400 naming the field; every request accepted
// before is still accepted, and the checks a route already made keep their words (they stay in the route, after this).
/** A value that is not text passes (the route's own check says what it must be); text is capped at `max` characters. */
const upTo = (max: number, words: string) => z.unknown().refine((v) => typeof v !== "string" || v.length <= max, words);
/** The same, counting the text as the route reads it (trimmed): padding a short text with spaces stays accepted. */
const upToTrimmed = (max: number, words: string) => z.unknown().refine((v) => typeof v !== "string" || v.trim().length <= max, words);
const notHere = (what: string) => ({ error: (i: { code: string; keys?: string[] }) => i.code === "unrecognized_keys" ? `Not part of ${what}: ${(i.keys ?? []).join(", ")}.` : `Send ${what} as an object.` });
/** POST /runtime/filings/:id/review (readiness.ts). */
export const FilingReviewBody = z.strictObject({
  facts_hash: upTo(64, "The facts_hash you read (Reload).").optional(),
  pin_revision: z.number({ error: "The pin revision you read (Reload)." }).int("The pin revision you read (Reload).").optional(),
  note: upToTrimmed(4000, "Keep the note to 400 characters.").optional(),
  self: z.boolean({ error: "self is true or false, or leave it out." }).optional(),
}, notHere("a review"));
/** POST /runtime/filings/:id/warnings/:code/pass (readiness.ts). */
export const WarningPassBody = z.strictObject({
  reason: upToTrimmed(3000, "Keep it to 300 characters.").optional(),
  key: upTo(100_000, "Send key as the warning line's key (text), or leave it out to pass every open line of this kind.").optional(),
}, notHere("passing a warning"));
const optText = (field: string, max: number) => z.union([z.string(), z.null()], { error: `Write ${field} as text, or leave it out.` }).refine((v) => v == null || v.length <= max, `Keep ${field} to ${max} characters.`).optional();
/** POST /runtime/filings/:id/form-additions (form-additions.ts). Reasons longer than 500 characters are kept to 500 as before. */
export const FormAdditionBody = z.strictObject({
  form: upTo(100, "Name the form to add, by its number.").optional(),
  subject: optText("subject", 100),
  channel: optText("channel", 40),
  signature: z.union([z.string().max(40, "signature is NONE (no signature) or left out."), z.boolean(), z.null()], { error: "signature is NONE (no signature) or left out." }).optional(),
  signature_reason: optText("signature_reason", 5000),
  reason: optText("reason", 5000),
  idempotency_key: optText("idempotency_key", 200),
}, notHere("adding a form"));
/** POST /runtime/form-additions/:id/remove (form-additions.ts). */
export const FormRemovalBody = z.strictObject({ reason: upTo(5000, "Keep the reason to 5000 characters.").optional() }, notHere("removing a form"));
/** ?q= and ?subject= on /runtime/filings/:id/addable-forms[/:form] (form-additions.ts): one value each, as text. */
export const AddableSearch = z.string({ error: "Give q once, as text." }).max(200, "Keep the search to 200 characters.").optional();
export const AddableSubject = z.string({ error: "Give subject once, as text." }).max(100, "Keep subject to 100 characters.").optional();
/** ?original= on /runtime/form-copies/:id/file (fill-case.ts): "1" is the original; anything else, or none, the copy. */
/** The whole query of those GETs: a key that is not one of theirs is refused, naming it (review of #2042). */
const onlyFilters = (keys: string) => ({ error: (i: { code: string; keys?: string[] }) => i.code === "unrecognized_keys" ? `Not a filter here: ${(i.keys ?? []).join(", ")} (only ${keys}).` : "Give the filters as a query." });
export const CopyFileOriginal = z.union([z.boolean(), z.string().max(10, "Give original once (original=1).")], { error: "Give original once (original=1)." }).optional().transform((v) => v === true || v === "1");

// CS-C1a's case decision, withdrawal, close and reopen (case-close.ts): its checks and words exactly, moved into zod.
// A failed check carries its own code (params.code), so the route answers as before.
/** Sample until cited (AG-7-33 rules 3-4: APPROVED, REFUSED, or another value from the pack). */
export const DECISION_OUTCOMES = ["APPROVED", "REFUSED"] as const;
export const REASON_MAX = 1000, NOTE_MAX = 2000;
/** Words a person reads: no NUL or other control character but tab and new line (break m1). */
const BAD_TEXT = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
/** Spaces and invisible characters only count as empty (break m4). */
const blank = (t: string) => !t.replace(/[\s​-‍⁠﻿]/g, "");
type Ctx = { addIssue: (i: { code: "custom"; message: string; params?: Record<string, unknown> }) => void };
const caseReason = z.unknown().transform((v, ctx: Ctx) => {
  const r = typeof v === "string" ? v.trim() : "";
  if (BAD_TEXT.test(r)) { ctx.addIssue({ code: "custom", message: "Plain text only." }); return z.NEVER; }
  if (blank(r)) { ctx.addIssue({ code: "custom", message: "Give a reason.", params: { code: "REASON_REQUIRED" } }); return z.NEVER; }
  if (r.length > REASON_MAX) { ctx.addIssue({ code: "custom", message: `At most ${REASON_MAX} characters.` }); return z.NEVER; }
  return r;
});
const caseDate = z.unknown().transform((d, ctx: Ctx) => {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`)) || new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d || d < "1900-01-01" || d > "2200-12-31") {
    ctx.addIssue({ code: "custom", message: "A real date as YYYY-MM-DD." }); return z.NEVER;
  }
  return new Date(`${d}T00:00:00Z`);
});
/** POST /runtime/cases/:id/decisions. filingId stays a lookup (a missing or unknown one is "No such filing", 404). */
export const CaseDecisionBody = z.strictObject({
  idempotencyKey: z.unknown().transform((k, ctx: Ctx) => {
    if (k == null) return null;
    if (typeof k === "string" && /^[A-Za-z0-9._:-]{1,100}$/.test(k)) return k;
    ctx.addIssue({ code: "custom", message: "1-100 letters, digits, . _ : -" }); return z.NEVER;
  }).optional(),
  outcome: z.unknown().transform((o, ctx: Ctx) => {
    if (typeof o === "string" && (DECISION_OUTCOMES as readonly string[]).includes(o)) return o as (typeof DECISION_OUTCOMES)[number];
    ctx.addIssue({ code: "custom", message: `One of ${DECISION_OUTCOMES.join(", ")} (Sample list).` }); return z.NEVER;
  }),
  decidedOn: caseDate,
  note: z.unknown().transform((n, ctx: Ctx) => {
    if (n == null || n === "") return null;
    if (typeof n === "string" && n.trim().length <= NOTE_MAX && !BAD_TEXT.test(n)) return n.trim() || null;
    ctx.addIssue({ code: "custom", message: `Plain text, at most ${NOTE_MAX} characters.` }); return z.NEVER;
  }).optional(),
  filingId: upTo(200, "filingId: at most 200 characters.").optional(),
}, notHere("a decision"));
/** POST /runtime/cases/:id/withdraw. */
export const CaseWithdrawBody = z.strictObject({ reason: caseReason, withdrawnOn: caseDate }, notHere("a withdrawal"));
/** POST /runtime/cases/:id/close and /reopen: a reason. */
export const CaseReasonBody = z.strictObject({ reason: caseReason }, notHere("this request"));
// RQ-07 part 1 (AG-7-53): a link between two cases of one firm (case-links.ts). Kinds: AG-7-53 rule 1's three, plus
// RELATED (P-492 (2): a new engagement for the same household; Lead 6 on #6546).
export const CASE_LINK_KINDS = ["WORKER_PERMIT", "REAPPLICATION_OF", "STREAM_CHANGED", "RELATED"] as const;
/** POST /runtime/cases/:id/links: link this case (from) to another case of the firm (to). */
export const CaseLinkBody = z.strictObject({
  toCaseId: z.string({ error: "toCaseId: the other case's id." }).uuid("toCaseId: the other case's id."),
  kind: z.enum(CASE_LINK_KINDS, { error: `kind: one of ${CASE_LINK_KINDS.join(", ")}.` }),
}, notHere("a case link"));
/** GET /runtime/cases/:id/links: the case's links, both ways. `other.id` is null when the reader may not open the other
 *  case: they see its number only (AG-7-53 rule 6). */
export const CaseLinksView = z.object({
  caseId: z.string(),
  links: z.array(z.object({
    id: z.string(), kind: z.enum(CASE_LINK_KINDS), status: z.enum(["ACTIVE", "ENDED"]), direction: z.enum(["from", "to"]),
    other: z.object({ id: z.string().nullable(), caseNumber: z.string(), canOpen: z.boolean() }),
    createdBy: z.string(), createdAt: z.string(), endedAt: z.string().nullable(), endedBy: z.string().nullable(),
  })),
});
export type CaseLinksView = z.infer<typeof CaseLinksView>;
/** GET /runtime/cases/:id/decisions (CS-C1s): the case's decision and closing, for the case page's panel. Outcome words
 *  are Sample (`sample: true`) until cited from an official IRCC source (AG-7-33 rule 4). `can` is the case's state only;
 *  whether the person holds the key comes from /platform/me. */
const Day = z.string(), Stage = z.object({ id: z.string(), label: z.string() });
const Decision = z.object({ id: z.string(), outcome: z.string(), decidedOn: Day, note: z.string().nullable(), recordedAt: z.string(), recordedBy: z.object({ staffId: z.string(), name: z.string().nullable() }) });
export const CaseDecisionsView = z.object({
  case: z.object({ id: z.string(), caseNumber: z.string(), status: z.string(), closeOutcome: z.string().nullable(), closedAt: z.string().nullable(), closedReason: z.string().nullable(),
    withdrawnAt: z.string().nullable(), withdrawnOn: Day.nullable(), withdrawReason: z.string().nullable(), closedFromStage: Stage.nullable(), currentStage: Stage.nullable(), decisions: z.array(z.object({ person: z.string().nullable(), outcome: z.string() })) }),
  filings: z.array(z.object({ id: z.string(), person: z.string().nullable(), stage: Stage, current: z.boolean(), submitted: z.boolean(), submittedOn: Day.nullable(), latest: Decision.nullable(), earlier: z.array(Decision) })),
  outcomes: z.array(z.string()), sample: z.literal(true),
  can: z.object({ decide: z.array(z.string()), withdraw: z.boolean(), close: z.boolean(), reopen: z.boolean() }),
});
export type CaseDecisionsView = z.infer<typeof CaseDecisionsView>;
/** CS-NT1 part 4 (the case page's Notes and timeline panel) and CS-NT1t (a person's timeline: `prospect` lines, `caseId`): the shapes of the notes, history, timeline and people reads
 *  (api/src/case-notes). A staff member is { staffId, name } (name null when no staff record names them). */
const NoteWho = z.object({ staffId: z.string(), name: z.string().nullable() });
export const CaseNote = z.object({ id: z.string(), versionId: z.string(), version: z.number(), text: z.string(), visibility: z.enum(["INTERNAL", "CLIENT_VISIBLE"]), pinned: z.boolean(),
  author: NoteWho, lastChangedBy: NoteWho, writtenAt: z.string(), updatedAt: z.string(), edited: z.boolean(), canEditText: z.boolean() });
export type CaseNote = z.infer<typeof CaseNote>;
export const CaseNotesView = z.object({ notes: z.array(CaseNote), maxLength: z.number() });
export const CaseNoteHistory = z.object({ id: z.string(), versions: z.array(z.object({ versionId: z.string(), version: z.number(), text: z.string(), visibility: z.string(), pinned: z.boolean(), by: NoteWho, at: z.string() })) });
export type CaseNoteHistory = z.infer<typeof CaseNoteHistory>;
export const CaseTimelinePage = z.object({ lines: z.array(z.object({ at: z.string(), kind: z.enum(["NOTE", "DOCUMENT", "DECISION", "ACTIVITY"]), type: z.string(), actor: z.string(), actorName: z.string().nullable(),
  summary: z.string(), refId: z.string(), source: z.enum(["audit", "note", "prospect"]), caseId: z.string().nullable().optional(), caseNumber: z.string().nullable().optional(), visibility: z.string().optional(), pinned: z.boolean().optional() })), more: z.boolean(), nextCursor: z.string().nullable(), pageSize: z.number(), prospectOlderHidden: z.boolean().optional() });
export type CaseTimelinePage = z.infer<typeof CaseTimelinePage>;
export const CaseNotePeople = z.object({ people: z.array(z.object({ staffId: z.string(), name: z.string(), onCase: z.boolean() })) });
export type CaseNotePeople = z.infer<typeof CaseNotePeople>;
export const AddableQuery = z.strictObject({ q: AddableSearch, subject: AddableSubject }, onlyFilters("q, subject"));
export const AddableDetailQuery = z.strictObject({ subject: AddableSubject }, onlyFilters("subject"));
export const CopyFileQuery = z.strictObject({ original: CopyFileOriginal }, onlyFilters("original"));

// ------------------------------------------------------------------ CS-V1 part 3: the last five case-side inputs
// The same rule as part 2: a field that is not part of the request, a wrong type (a value given twice is a list) and an
// over-long value answer 400 naming the field; every request the screens and helpers send is still accepted, and the
// checks a route already made keep their words (they stay in the route, after this).
/** A refused write: the standard 400 naming each field, and nothing was stored (the parse comes before any read or write). */
export const nothingStored = (e: z.ZodError) => {
  const errors = e.issues.map((i) => ({ field: i.path.join(".") || "body", message: i.message }));
  return { type: "https://expatready.local/problems/validation", title: "Some details need fixing", status: 400, detail: `${errors.map((x) => x.message).join(" ")} Nothing was stored.`, errors };
};
/** POST /runtime/items/:id/pdf-copy (case-prepare.ts): the copy's idempotency key, checked as Generate checks it. */
export const PdfCopyBody = z.strictObject({ idempotencyKey: idemKey.nullish() }, notHere("a PDF copy"));
/** The printed copy a signing step or a signed scan names (B130): a generated copy's id; empty or null names none. */
const namedCopyId = z.union([z.string().max(100, "copy is the printed copy's id, at most 100 characters."), z.null()], { error: "Give copy once, as the printed copy's id (text), or leave it out." }).optional();
/** POST /runtime/items/:id/sign-steps/:key (sign-steps.ts). */
export const SignStepBody = z.strictObject({ copy: namedCopyId }, notHere("a signing step"));
/** POST /runtime/items/:id/signed-scan (sign-steps.ts): the upload's text fields (the file itself is "file", judged by its bytes). */
export const SignedScanFields = z.strictObject({ copy: namedCopyId }, notHere("a signed scan (send the file as \"file\" and, if you like, the printed copy's id as \"copy\")"));
/** GET /runtime/cases (runtime.ts Runtime.list): each filter once, as text. take keeps its default (50) and its limits
 *  (1 to 100; a value that is not a number is 50, as before); after is the `next` of the page read; client and q keep
 *  the route's own checks ("Name one client login."; q at most 80 characters once trimmed). */
export const CaseListQuery = z.strictObject({
  take: z.string({ error: "Give take once, as a number from 1 to 100." }).max(10, "Give take as a number from 1 to 100.").optional(),
  after: z.string({ error: "Give after once: the next value of the page you read." }).regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Give after as the next value of the page you read.").optional(),
  client: z.string({ error: "Name one client login." }).max(200, "Name one client login (at most 200 characters).").optional(),
  q: z.string({ error: "Search with one text." }).max(1000, "Search with at most 80 characters.").refine((v) => v.trim().length <= 80, "Search with at most 80 characters.").optional(),
  kind: ListKind.optional(),   // CORP-FILTERS: an employer's file or a case linked to one, or every other case
  /** CORP-FILTERS (breaker M2): keep only these cases (1 to 100 case ids, comma-separated), inside every other filter:
   *  the At-risk list asks which of its cases match a search or a kind in one request, however many cases the firm has. */
  ids: z.string({ error: "Give ids once: 1 to 100 case ids, comma-separated." }).regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(,[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}){0,99}$/i, "Give ids as 1 to 100 case ids, comma-separated.").optional(),
  /** SIGNIN-LANDING (R1.80): mine=1 keeps only the person's own open cases (client's file owner or an open team row),
   *  inside every other filter, whatever else their keys let them see (Home's My cases; case-access.ts staffOwnCaseWhere). */
  mine: z.literal("1", { error: "Give mine once: mine=1." }).optional(),
}, onlyFilters("take, after, client, q, kind, ids, mine"));
/** GET /runtime/cases/:id/questionnaire (runtime.ts): agent is the Agent view, pqr the people's questions, sqr (or
 *  client, or none) the Client questionnaire, as the route reads them. */
export const QUESTIONNAIRE_MODES = ["agent", "pqr", "sqr", "client"] as const;
export const QuestionnaireQuery = z.strictObject({ mode: z.enum(QUESTIONNAIRE_MODES, { error: "mode is agent, pqr, sqr or client (or leave it out for the Client questionnaire)." }).optional() }, onlyFilters("mode"));
