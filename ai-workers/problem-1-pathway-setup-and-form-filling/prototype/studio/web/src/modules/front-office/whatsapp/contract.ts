// FO-11u part 1 (concept screens/fo-11u-whatsapp/concept.md, approved P-940; row FO-11's screens part, L-11u): what the
// WhatsApp screens read and send, and their pure helpers. No imports from the app, so a test reads it in Node.
// The answers mirror L-11a PR 2 (#5791, branch claude/runtime-fo11-connect, `api/src/front-office/whatsapp/routes.ts`,
// `accounts.ts` WhatsAppView, `contact.ts` ContactView and WordingPanel) as pushed on 7 Dec; the names follow theirs (concept
// §6: "renamed to theirs on merge"). Until #5791 is on main nothing in the app imports this file (scaffolding, concept §6b):
// the sections and the four one-line wiring edits come with the browser check once the routes are on main.
// Words, not codes (BR-11): no Meta id, key version, token text or wording id is said on the main path.
import { z } from "zod";

export const MANAGE_KEY = "agent/integration-whatsapp:manage";   // BR-1, SA-06: Owner and Admin
export const READ_KEY = "agent/client:show";                    // BR-9: read the person's section
export const RECORD_KEY = "agent/prospect:edit";                // BR-9: record an opt-in or an opt-out
export const PANEL_PATH = "/front-office/whatsapp";
export const CONNECT_PATH = `${PANEL_PATH}/connect`;            // step-up
export const TEMPLATES_PATH = `${PANEL_PATH}/templates`;
export const WORDING_PATH = `${PANEL_PATH}/opt-in-wording`;
export const contactPath = (personId: string) => `/front-office/people/${encodeURIComponent(personId)}/whatsapp/contact`;
export const WORDING_MAX = 4000;                                // BR-5: the port's limit
export const HOW = ["CALL", "IN_PERSON", "IN_WRITING"] as const;
export const HOW_WORDS: Record<(typeof HOW)[number], string> = { CALL: "on a call", IN_PERSON: "in person", IN_WRITING: "in writing" };

/** `GET /api/front-office/whatsapp` (and the answer of connect, sync and disconnect). */
export const Panel = z.object({
  connected: z.boolean(),
  status: z.enum(["CONNECTED", "FAILED"]).nullable(),
  displayPhone: z.string().nullable(),
  verifiedName: z.string().nullable(),
  wabaId: z.string().nullable(),
  phoneNumberId: z.string().nullable(),
  dataRegion: z.string().nullable(),
  storageWords: z.string().nullable(),
  privacyLine: z.string().nullable(),
  keyVersion: z.number().int().nullable(),
  connectedAt: z.string().nullable(),
  templatesSyncedAt: z.string().nullable(),
  templates: z.object({ approved: z.number().int().min(0), total: z.number().int().min(0) }),
  available: z.boolean(),
  appId: z.string().nullable(),
});
export type Panel = z.infer<typeof Panel>;

export const Wording = z.object({ id: z.string(), version: z.number().int().min(1), text: z.string(), publishedAt: z.string(), publishedBy: z.string() });
export type Wording = z.infer<typeof Wording>;
/** `GET …/whatsapp/opt-in-wording`: English only in this row (BR-5). */
export const WordingPanel = z.object({ byLocale: z.object({ en: z.object({ current: Wording.nullable(), older: z.array(Wording) }) }) });
export type WordingPanel = z.infer<typeof WordingPanel>;

export const OffCode = z.enum(["NOT_CONNECTED", "NEEDS_RECONNECTING", "NO_NUMBER", "NUMBER_STOPPED", "NO_WORDING", "NO_OPT_IN", "STOPPED_BY_STAFF", "OPTED_OUT_EARLIER_NUMBER", "OPTED_OUT"]);
export type OffCode = z.infer<typeof OffCode>;
/** `GET /api/front-office/people/:personId/whatsapp/contact`: the gate's answer for one person (BR-6), said by the server. */
export const Contact = z.object({
  numberDisplay: z.string().nullable(),
  optIn: z.object({ at: z.string(), version: z.number().int().nullable(), how: z.enum(HOW).nullable(), howWords: z.string().nullable(), by: z.string() }).nullable(),
  stopped: z.object({ at: z.string(), via: z.enum(["STOP", "STAFF", "OTHER"]) }).nullable(),
  offReason: z.object({ code: OffCode, at: z.string().nullable(), words: z.string() }).nullable(),
  wording: z.object({ id: z.string(), version: z.number().int(), text: z.string() }).nullable(),
  canRecord: z.boolean(),
  canStop: z.boolean(),
});
export type Contact = z.infer<typeof Contact>;

export type Tone = "info" | "ok" | "warn" | "danger";
export type Said = { title: string; words: string; step: "CONNECT" | "RECONNECT" | null; tone: Tone };

/** BR-3: the connection in words with one next step. `available: false` (no Meta app on this server) offers no step. */
export function saidOf(p: Panel): Said {
  if (!p.available) return { title: "Not available yet", words: "WhatsApp is not available on this server yet.", step: null, tone: "info" };
  if (!p.connected) return { title: "Not connected", words: "Connect your firm's own WhatsApp Business account to send reminders by WhatsApp.", step: "CONNECT", tone: "info" };
  const who = [p.verifiedName, p.displayPhone].filter(Boolean).join(", ");
  if (p.status !== "CONNECTED") return { title: "Needs reconnecting", words: `Meta refused your firm's access${who ? ` for ${who}` : ""}. Nothing goes by WhatsApp until you reconnect.`, step: "RECONNECT", tone: "danger" };
  // Concept BR-3 offers "Check again" when Connected; #5791 serves no check route, so there is no step here (named in the PR
  // body). Disconnect… is the section's own action under "More", never the next step.
  return { title: "Connected", words: who ? `Connected: ${who}.` : "Connected.", step: null, tone: "ok" };
}

/** BR-4: the templates line ("Only approved templates can be sent." is said beside it). */
export function templatesLine(p: Panel, when: (iso: string) => string): string {
  const { approved, total } = p.templates;
  const count = total === 0 ? "No templates yet." : `${approved} of ${total} template${total === 1 ? "" : "s"} approved by Meta.`;
  return p.templatesSyncedAt ? `${count} Last synced ${when(p.templatesSyncedAt)}.` : count;
}

/** BR-5: the wording field's own check before anything is sent (the server checks again). */
export function wordingProblem(text: string): string | null {
  const t = text.trim();
  if (!t) return "Write what a client agrees to.";
  if (t.length > WORDING_MAX) return `The wording is at most 4,000 characters (now ${t.length.toLocaleString("en-CA")}).`;
  return null;
}
/** BR-5: the next version a publish makes, and the words for a stale publish (409). */
export const nextVersion = (w: WordingPanel) => (w.byLocale.en.current?.version ?? 0) + 1;
export const staleWords = (published: number) => `Version ${published} was published meanwhile. Reload to see it.`;

/** BR-7: the person's opt-in line, with its evidence. */
export function optInLine(c: Contact, when: (iso: string) => string): string | null {
  if (!c.optIn) return null;
  return [`Opted in ${when(c.optIn.at)}`, c.optIn.version ? `wording version ${c.optIn.version}` : null, c.optIn.howWords, `recorded by ${c.optIn.by}`].filter(Boolean).join(" · ");
}

/** BR-7, BR-8, BR-9: the buttons the person's section offers; the server decides (`canRecord`, `canStop`), the screen never widens it. */
export const buttonsOf = (c: Contact) => ({ record: c.canRecord && !!c.wording && !!c.numberDisplay, stop: c.canStop });

/** BR-9: the section's title; a company prospect is about its primary contact. */
export const contactTitle = (contact: string, company: string | null) => (company ? `How we contact ${contact} for ${company}` : `How we contact ${contact}`);

/** BR-11: true when a sentence carries a code the main path must not show: one of the panel's Meta ids, the word WABA or
 *  keyVersion, or an UPPER_SNAKE code (an off code). It does not catch a bare number or a wording id: the sections never say those. */
export function carriesCode(words: string, p?: Panel): boolean {
  const ids = [p?.wabaId, p?.phoneNumberId, p?.appId].filter((x): x is string => !!x);
  return ids.some((id) => words.includes(id)) || /\bWABA\b|keyVersion|[A-Z]{2,}_[A-Z_]+/.test(words);
}
