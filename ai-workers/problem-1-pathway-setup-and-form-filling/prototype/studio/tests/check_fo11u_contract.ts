// FO-11u part 1, the contract (L-11u; concept screens/fo-11u-whatsapp/concept.md §3, §6): the screen side of L-11a PR 2's
// answers (#5791) and the pure helpers the WhatsApp sections will say, a pass and a fail per rule. Node only: no server, no
// database, no network, US$0. The browser check (tests/check_fo11u_whatsapp_browser.ts) comes with the sections once #5791
// is on main.
//   tsx studio/tests/check_fo11u_contract.ts
import { recorder } from "./runtime/api.ts";
import {
  buttonsOf, carriesCode, Contact, contactPath, contactTitle, nextVersion, optInLine, Panel, saidOf, staleWords,
  templatesLine, WordingPanel, wordingProblem,
} from "../web/src/modules/front-office/whatsapp/contract.ts";

const { ok, summary } = recorder();
const when = (iso: string) => iso.slice(0, 10);

// The answers as #5791 builds them (accounts.ts view(), routes.ts view() with no service, contact.ts read()): Sample data.
const none = { connected: false, status: null, displayPhone: null, verifiedName: null, wabaId: null, phoneNumberId: null, dataRegion: null, storageWords: null, privacyLine: null, keyVersion: null, connectedAt: null, templatesSyncedAt: null, templates: { approved: 0, total: 0 } };
const notHere = Panel.parse({ ...none, available: false, appId: null });
const notYet = Panel.parse({ ...none, available: true, appId: "1234567890" });
const live = Panel.parse({ ...none, connected: true, status: "CONNECTED", displayPhone: "+1 416-555-0142", verifiedName: "Sample Immigration (Sample)", wabaId: "102290129340398", phoneNumberId: "106540352242922", dataRegion: null, storageWords: "Meta stores messages in the United States.", privacyLine: "Meta processes WhatsApp messages in the United States.", keyVersion: 1, connectedAt: "2026-12-07T10:12:00.000Z", templatesSyncedAt: "2026-12-07T10:13:00.000Z", templates: { approved: 3, total: 5 }, available: true, appId: "1234567890" });
const broken = Panel.parse({ ...live, status: "FAILED" });

// ------------------------------------------------------------------------------------------------ the answers parse
ok("FO-11u C pass: #5791's three connection answers (no service, not connected, connected) parse", [notHere, notYet, live].every((p) => Panel.safeParse(p).success));
ok("FO-11u C fail: an answer carrying a status #5791 does not send (PENDING) is refused, not drawn", !Panel.safeParse({ ...live, status: "PENDING" }).success);
const empty = WordingPanel.parse({ byLocale: { en: { current: null, older: [] } } });
const w3 = WordingPanel.parse({ byLocale: { en: { current: { id: "w3", version: 3, text: "I agree to get reminders by WhatsApp.", publishedAt: "2026-12-07T09:00:00.000Z", publishedBy: "Owner R (Sample)" }, older: [] } } });
ok("FO-11u C pass: the wording answer parses with and without a current version", !!empty && !!w3);
ok("FO-11u C fail: a wording answer in another language shape is refused", !WordingPanel.safeParse({ byLocale: { fr: { current: null, older: [] } } }).success);
ok("FO-11u C pass: the person's contact path encodes the id", contactPath("a/b") === "/front-office/people/a%2Fb/whatsapp/contact");

// ------------------------------------------------------------------------------------------------ BR-3 status in words, one step
const s = [notHere, notYet, live, broken].map(saidOf);
ok("FO-11u BR-3 pass: Not connected offers Connect; Connected names the business and number and offers no step",
  s[1].step === "CONNECT" && s[2].title === "Connected" && s[2].step === null && /Sample Immigration \(Sample\), \+1 416-555-0142/.test(s[2].words), s);
ok("FO-11u BR-3 fail: a refused token says Needs reconnecting in red with Reconnect; a server without the service offers no step",
  s[3].title === "Needs reconnecting" && s[3].tone === "danger" && s[3].step === "RECONNECT" && s[0].step === null, s);

// ------------------------------------------------------------------------------------------------ BR-4 templates
ok("FO-11u BR-4 pass: the templates line counts the approved ones and says when they were synced", templatesLine(live, when) === "3 of 5 templates approved by Meta. Last synced 2026-12-07.", templatesLine(live, when));
ok("FO-11u BR-4 fail: with none synced it says so, no count of zero", templatesLine(notYet, when) === "No templates yet.", templatesLine(notYet, when));

// ------------------------------------------------------------------------------------------------ BR-5 the wording
ok("FO-11u BR-5 pass: publish makes version n+1 (1 with none, 4 after 3); a stale publish is said in words",
  nextVersion(empty) === 1 && nextVersion(w3) === 4 && staleWords(4) === "Version 4 was published meanwhile. Reload to see it.");
ok("FO-11u BR-5 fail: an empty or blank wording, or one over 4,000 characters, is refused on the field",
  wordingProblem("   ") === "Write what a client agrees to." && /at most 4,000 characters \(now 4,001\)/.test(wordingProblem("x".repeat(4001)) ?? "") && wordingProblem("I agree.") === null);

// ------------------------------------------------------------------------------------------------ BR-6/7/8 the person
const base = { numberDisplay: "+1 416-555-0199", optIn: null, stopped: null, offReason: null, wording: { id: "w3", version: 3, text: "I agree." }, canRecord: false, canStop: false };
const optedIn = Contact.parse({ ...base, optIn: { at: "2026-12-07T10:12:00.000Z", version: 3, how: "CALL", howWords: "on a call", by: "Staff T (Sample)" }, canStop: true });
const noYet = Contact.parse({ ...base, offReason: { code: "NO_OPT_IN", at: null, words: "No opt-in yet." }, canRecord: true });
const stopped = Contact.parse({ ...base, stopped: { at: "2026-12-06T08:00:00.000Z", via: "STOP" }, offReason: { code: "NUMBER_STOPPED", at: "2026-12-06T08:00:00.000Z", words: "This number replied STOP on 6 Dec 2026. WhatsApp cannot be restarted here." } });
const staff = Contact.parse({ ...base, stopped: { at: "2026-12-06T08:00:00.000Z", via: "STAFF" }, offReason: { code: "STOPPED_BY_STAFF", at: "2026-12-06T08:00:00.000Z", words: "Stopped by staff on 6 Dec 2026." }, canRecord: true });
const noNumber = Contact.parse({ ...base, numberDisplay: null, offReason: { code: "NO_NUMBER", at: null, words: "There is no WhatsApp number for this person." }, canRecord: true });
ok("FO-11u BR-7 pass: the opt-in line names the date, wording version, how and who recorded it",
  optInLine(optedIn, when) === "Opted in 2026-12-07 · wording version 3 · on a call · recorded by Staff T (Sample)", optInLine(optedIn, when));
ok("FO-11u BR-7 fail: no opt-in, no line; no number → no Record button", optInLine(noYet, when) === null && !buttonsOf(noNumber).record);
ok("FO-11u BR-8 pass: after Stop WhatsApp by staff, Record is offered again; while opted in, Stop is offered",
  buttonsOf(staff).record && !buttonsOf(staff).stop && buttonsOf(optedIn).stop && !buttonsOf(optedIn).record);
ok("FO-11u BR-8 fail: after a STOP reply on the current number, no Record button (the server's canRecord is false)", !buttonsOf(stopped).record && !buttonsOf(stopped).stop);
ok("FO-11u BR-8 fail: the screen never widens the server: canRecord true but no wording published → no Record button",
  !buttonsOf(Contact.parse({ ...base, wording: null, canRecord: true })).record);

// ------------------------------------------------------------------------------------------------ BR-9, BR-11
ok("FO-11u BR-9 pass: a person's section is about them; a company prospect's names its contact and the company",
  contactTitle("Client A", null) === "How we contact Client A" && contactTitle("Client A", "Company B (Sample)") === "How we contact Client A for Company B (Sample)");
const readOnly = Contact.parse({ ...optedIn, canRecord: false, canStop: false });
ok("FO-11u BR-9 fail: a read-only viewer sees the opt-in line but no Record and no Stop button",
  optInLine(readOnly, when) === optInLine(optedIn, when) && !buttonsOf(readOnly).record && !buttonsOf(readOnly).stop);
const said = [...[notHere, notYet, live, broken].map((p) => `${saidOf(p).title} ${saidOf(p).words}`), templatesLine(live, when), optInLine(optedIn, when) ?? ""];
ok("FO-11u BR-11 pass: no status sentence carries a Meta id, the key version or a code", said.every((x) => !carriesCode(x, live)), said);
ok("FO-11u BR-11 fail: the check catches a Meta id and a code", carriesCode("Connected: 102290129340398", live) && carriesCode("NUMBER_STOPPED", live));

process.exit(summary() ? 1 : 0);
