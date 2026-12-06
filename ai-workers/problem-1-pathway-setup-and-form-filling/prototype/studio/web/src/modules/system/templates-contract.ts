// PF-120 part 3b (R1.120; SA-5-48, -21, -22, -24, -25, -50, -61, -78; P-916): our console's Templates page's answers and
// words. The shapes are PF-120 part 1's and part 3a's (api/src/platform/messages/platform-templates/service.ts list and
// open, test-send.ts), read as answered; the page never judges a refusal: the server decides, the page says it in words.
import { z } from "zod";

export const TEMPLATE_KEYS = Object.freeze({
  list: "system/template:list", read: "system/template:read", edit: "system/template:edit",
  publish: "system/template:publish", testSend: "system/template:test-send",
});
export const PLATFORM_OWNER = "platform-owner";

export const KINDS = ["AUTOMATIC", "LIBRARY", "EXPATREADY_EMAIL"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_WORDS: Record<string, string> = { AUTOMATIC: "Automatic message", LIBRARY: "Library starter", EXPATREADY_EMAIL: "ExpatReady email" };
export const CHANNELS = ["EMAIL", "WHATSAPP"] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_WORDS: Record<string, string> = { EMAIL: "Email", WHATSAPP: "WhatsApp" };
export const LANGUAGES = ["en", "fr"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_WORDS: Record<string, string> = { en: "English", fr: "French" };
export const PURPOSE_WORDS: Record<string, string> = { TRANSACTIONAL: "Transactional", SERVICE: "Service", MARKETING: "Marketing" };
export const PRIORITY_WORDS: Record<string, string> = { MUST: "Must", GOOD: "Good to have" };
/** Sample limits, the server's (catalogue.ts LIMITS): said on the fields, decided by the server. */
export const LIMITS = { subject: 200, body: 10_000, note: 500 } as const;

const Fields = z.record(z.string(), z.array(z.string()));
const Entry = {
  key: z.string(), name: z.string(), kind: z.string(), owningModule: z.string(), recipient: z.string(), priority: z.string(),
  priorityFeature: z.string().nullable(), release: z.string(), channels: z.array(z.string()), defaultPurpose: z.string(),
  firingClass: z.number().nullable(), featureOnly: z.string().nullable(), fields: Fields, mustKeep: z.array(z.string()),
};
const Where = { channel: z.string(), language: z.string() };
export const TemplateRow = z.object({ ...Entry, published: z.array(z.object({ ...Where, version: z.number() })), drafts: z.array(z.object(Where)) });
export type TemplateRow = z.infer<typeof TemplateRow>;
export const TemplateList = z.object({ templates: z.array(TemplateRow) });

export const Version = z.object({ ...Where, version: z.number(), state: z.string(), subject: z.string().nullable(), body: z.string(), publishedAt: z.string(),
  author: z.string().nullable(), publisher: z.string().nullable(), note: z.string().nullable(), rollbackOf: z.number().nullable() });
export type Version = z.infer<typeof Version>;
export const Draft = z.object({ ...Where, draft: z.string(), subject: z.string().nullable(), body: z.string(), baseVersion: z.number(), author: z.string(), updatedAt: z.string() });
export type Draft = z.infer<typeof Draft>;
export const Template = z.object({ ...Entry, versions: z.array(Version), drafts: z.array(Draft) });
export type Template = z.infer<typeof Template>;
export const DraftSaved = z.object({ draft: z.string(), baseVersion: z.number() }).passthrough();
export const Published = z.object({ version: z.number() }).passthrough();
export const TestSent = z.object({ sentTo: z.string(), sent: z.union([z.literal("draft"), z.number()]), subject: z.string(), state: z.string() });
export type TestSent = z.infer<typeof TestSent>;

/** The list's filters (in the address): kind, module, channel and a search on name or key. */
export type Filters = { kind: string | null; module: string | null; channel: string | null; q: string | null };
export function filterTemplates(rows: TemplateRow[], f: Filters): TemplateRow[] {
  const q = f.q?.trim().toLowerCase() ?? "";
  return rows.filter((t) => (!f.kind || t.kind === f.kind) && (!f.module || t.owningModule === f.module) && (!f.channel || t.channels.includes(f.channel))
    && (!q || t.name.toLowerCase().includes(q) || t.key.toLowerCase().includes(q)));
}
/** The list's Published cell: English per channel ("Email v3 · WhatsApp v1"), "+ French v1" when one exists; null: none. */
export function publishedWords(t: Pick<TemplateRow, "channels" | "published">): string | null {
  const v = (c: string, l: string) => t.published.find((p) => p.channel === c && p.language === l)?.version;
  const en = t.channels.filter((c) => v(c, "en")).map((c) => `${CHANNEL_WORDS[c] ?? c} v${v(c, "en")}`);
  const fr = t.channels.filter((c) => v(c, "fr")).map((c) => `${t.channels.length > 1 ? `${CHANNEL_WORDS[c] ?? c} ` : ""}French v${v(c, "fr")}`);
  if (!en.length && !fr.length) return null;
  return [en.join(" · "), fr.length ? `+ ${fr.join(", ")}` : ""].filter(Boolean).join(" ");
}

/** BR-1, BR-2: what the signed-in person may do on one template (keys from /api/system/me; the server checks again). */
export function mayOn(kind: string, keys: string[], roles: string[]) {
  const ours = kind === "EXPATREADY_EMAIL", owner = roles.includes(PLATFORM_OWNER);
  const edit = keys.includes(TEMPLATE_KEYS.edit), publish = keys.includes(TEMPLATE_KEYS.publish);
  return { edit, publish: edit && publish && (!ours || owner), rollback: publish && (!ours || owner), test: keys.includes(TEMPLATE_KEYS.testSend), readOnlyOwner: ours && !owner && (edit || publish) };
}

/** The fields a draft may use in a channel (BR-7), must-keep ones marked. */
export const fieldsFor = (t: Pick<Template, "fields" | "mustKeep" | "kind">, channel: string) =>
  Object.entries(t.fields).filter(([, chans]) => chans.includes(channel)).map(([f]) => ({ field: f, mustKeep: t.kind === "EXPATREADY_EMAIL" && t.mustKeep.includes(f) }));
/** The preview's parts: plain text, and `{{ field }}` as a field (known in this channel or not). Never a filled value. */
export function previewParts(text: string, allowed: string[]): { text?: string; field?: string; known?: boolean }[] {
  const out: { text?: string; field?: string; known?: boolean }[] = [];
  // Breaker r1 m5: the server's own reading of a field mark (registry.ts FIELD_RE), so `{{ client-name }}` shows as a field
  // it would refuse, never as plain text.
  const re = /\{\{([^{}]*)\}\}/g; let at = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) { const f = m[1].trim(); if (m.index > at) out.push({ text: text.slice(at, m.index) }); out.push({ field: f, known: allowed.includes(f) }); at = m.index + m[0].length; }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}
/** A change note or reason the server would take: a letter or digit (PublishBody, reasonOf). */
export const hasWords = (v: string) => /[\p{L}\p{N}]/u.test(v);

export const TEMPLATES_COPY = {
  title: "Templates",
  lead: "ExpatReady's own messages: automatic messages, library starters and ExpatReady emails. Firms only ever get the published version.",
  empty: "No templates in the catalogue yet.",
  noMatch: "No templates match these filters.",
  loadFailed: "The templates could not be loaded.",
  notFound: "We can't find this template.",
  notPublished: "Not published",
  firmsGet: (n: number) => `Firms get version ${n}`,
  notYet: "Not published yet",
  readOnly: "Only a Platform Owner publishes or rolls back an ExpatReady email. You can edit the draft; a Platform Owner publishes it.",
  // Breaker r3 m10: what firms get is the published version now, not the draft's base.
  draftLine: (time: string, name: string, n: number, cur: number) => n ? `Draft saved ${time} by ${name}, on version ${n}. Firms ${n === cur ? "still " : ""}get version ${cur}.` : cur ? `Draft saved ${time} by ${name}, before anything was published. Firms get version ${cur}.` : `Draft saved ${time} by ${name}. Nothing is published yet, so firms get nothing.`,
  noDraft: (n: number) => n ? `No draft. Firms get version ${n}; edit the wording below and save a draft.` : "No draft and nothing published. Write the wording below and save a draft.",
  unsaved: "Unsaved changes.",
  saved: "Draft saved. Firms still get the published version.",
  publishTitle: (n: number) => `Publish version ${n}`,
  publishLead: "Firms get this wording from now on. Firms keep their own versions.",
  publishOurs: "This ExpatReady email applies to every send at once, with no notice to firms.",
  noteLabel: "Change note (what changed)",
  noteHint: `Up to ${LIMITS.note} characters. Kept with the version.`,
  noteNeeded: "A change note: say what changed.",
  published: (n: number) => `Version ${n} published. Firms get it from now on.`,
  rollbackTitle: (n: number) => `Roll back to version ${n}`,
  rollbackLead: (n: number, next: number, cur: number) => `Version ${n}'s wording is published again as version ${next}. Versions ${n} and ${cur} stay as they are.`,
  reasonLabel: "Reason",
  reasonHint: "Say why, for example 'Version 3 named the wrong deadline'.",
  reasonNeeded: "Write why you are rolling back.",
  rolledBack: (n: number, of: number) => `Version ${n} published (a rollback of version ${of}).`,
  testTitle: "Send me a test",
  testLead: (what: string) => `Sends ${what} in ExpatReady's email layout with Sample details, marked [Test].`,
  testTo: (to: string) => `To ${to} (your own address; a test goes to nobody else)`,
  testUnsaved: "Save the draft first: the test sends what is saved.",
  testQueued: (to: string) => `Test on its way to ${to}. It is marked [Test], uses ExpatReady's layout with Sample details, and goes to nobody else.`,
  testWhatsApp: "A WhatsApp template's test comes by email, with the WhatsApp text labelled.",
  compareTitle: "Compare and move your draft",
  compareLead: (base: number, cur: number, rollbackOf: number | null) => `Your draft was written ${base ? `on version ${base}` : "before anything was published"}. Version ${cur} is published now${rollbackOf ? ` (a rollback of version ${rollbackOf})` : ""}. Read it before you move your draft onto it.`,
  moveTo: (n: number) => `Move my draft onto version ${n}`,
  outdated: (base: number, cur: number) => `This draft was written ${base ? `on version ${base}` : "before anything was published"}; version ${cur} is published now. Compare it before you save or publish it.`,
  draftChanged: (who: string) => `${who} saved this draft after you opened it. Load the latest shows their draft in place of your unsaved typing. Nothing was saved.`,
  draftGone: "The draft you opened was published or removed after you opened it. Load the latest shows what firms get now. Nothing was saved.",
  leaveUnsaved: "Leave this template? Your unsaved typing will be lost.",
  moved: (n: number) => `Your draft now sits on version ${n}. Firms still get version ${n}.`,
  previewNote: "Fields are shown as fields; the test shows the real layout with Sample details.",
} as const;

/** The screen's own words for a code whose server words name an id or a field path (concept §5, m8, m10). */
export const CODE_WORDS: Record<string, string> = {
  // Review r1 n4: the server's words say "save the draft again", but on screen an out-of-date draft moves through Compare and move.
  DRAFT_OUTDATED: "This draft was written on an earlier version than the one published now. Compare them, then move your draft. Nothing was published.",
  NO_DRAFT: "There is no saved draft to publish. Edit the wording and save it first.",
  VERSION_NOT_FOUND: "That version no longer exists here. Load the latest.",
  SAME_VERSION: "That version is already the one firms get.",
  NOTHING_TO_SEND: "Nothing to send yet: save a draft first.",
  PLATFORM_OWNER_ONLY: "Only a Platform Owner publishes or rolls back an ExpatReady email. Nothing was published.",
};
/** The 409s that say the page is behind: Load the latest (or, for an out-of-date draft, Compare and move). */
export const STALE_CODES = new Set(["STALE_VERSION", "DRAFT_CHANGED", "VERSION_NOT_FOUND", "SAME_VERSION"]);
