// PL-16 CLIENT-WORDS (audit fix 5; UX-10, UX-11; P-473 (2), P-170): the client's questions in the client's words, and
// countries picked from IRCC's own lists. Done when (BACKLOG PL-16): a scan of the client questionnaire finds no question
// over 20 words; the three country fields (citizenship, birth, passport issuer) are pick lists; staff views keep IRCC's
// wording. PL-16-RELAND: a country goes in and reads back as itself (India, never the list's first entry, Afghanistan;
// Kenya from the middle of the list). Three parts, a pass and a fail per rule:
//   1. pure: engine/runtime/client-words.ts (wording rules, drafted words, the lists' keys) and the generator's --check;
//   2. API: the configured checkpoint (every released pathway, a family of three: principal, spouse, child): the client's
//      view read as Client A is scanned; the Agent view of the same case keeps the official words;
//   3. browser at 1440 and 375 px: a client part with the three countries shows three pick lists and "Why we ask" with
//      the form's own words; axe-core 0 serious or critical on the page.
// Loads the configured checkpoint (saved AI answers only, about 2 minutes, US$0, live AI off). Never the demo.
//   zsh studio/tools/isolated.sh screens_pl16 4462 start && tsx studio/tests/check_pl16_client_words.ts 4462 xr_studio_screens_pl16
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";
import { clientQuestion, clientWhy, COUNTRY_LIST_OF, countryOptions, DRAFTED, MAX_CLIENT_WORDS, wordCount } from "../engine/runtime/client-words.ts";
import { COUNTRY_LISTS } from "../engine/runtime/country-lists.ts";
import { codeFor } from "../../p5/transforms.ts";
import { client, recorder } from "./runtime/api.ts";
import { FAMILY_ANSWERS, irccList, picked, sample } from "../acceptance/lib/m3.ts"; // PL-16-RELAND: the Sample answers every pack puts
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);
const OFFICER = "user-O", AUTHOR = "user-A", CLIENT = "user-P";
const COUNTRIES = Object.keys(COUNTRY_LIST_OF);
const you = { self: true }, them = { self: false };

// ------------------------------------------------------------------------------------------------ 1. pure
ok("PL-16 words: a yes/no 'Whether the person …' becomes a question to you", clientQuestion("x.a", "Whether the person has ever used another name (nickname, maiden name, alias)", you) === "Have you ever used another name (nickname, maiden name, alias)?");
ok("PL-16 words: … and to 'they' when the client answers for someone else (same verb)", clientQuestion("x.a", "Whether the person has ever used another name", them) === "Have they ever used another name?");
ok("PL-16 words: a closing citation is left out of the client's question", clientQuestion("x.b", "Whether the person holds a national identity document (IMM 5257, Passport, Question 2).", you) === "Do you hold a national identity document?", clientQuestion("x.b", "Whether the person holds a national identity document (IMM 5257, Passport, Question 2).", you));
ok("PL-16 words: a noun label is put to you with the verb agreeing", clientQuestion("x.c", "Country or territory where the person currently resides", you) === "Country or territory where you currently reside");
ok("PL-16 words: 'the person or institution to be visited' is someone else and stays", clientQuestion("x.d", "Name of the person or institution to be visited in Canada", you) === "Name of the person or institution to be visited in Canada");
ok("PL-16 words: a non-person subject leads its own question", clientQuestion("x.e", "Whether the residential address is the same as the mailing address", you) === "Is the residential address the same as the mailing address?");
ok("PL-16 words: drafted words win, read for you and for them", clientQuestion("person.present_at_marriage_ceremony", "Whether the person was physically present at their own marriage ceremony (IMM 5707 (01-2023), Section A).", you) === "Were you physically present at your own marriage ceremony?" && clientQuestion("person.present_at_marriage_ceremony", "x", them) === "Were they physically present at their own marriage ceremony?");
const objects = ["If under 18: what is the custody arrangement for the person?", "Start date of one government position held by the person", "Activities carried out and/or positions held by the person within one organization"].map((x) => clientQuestion("x.o", x, them));
ok("PL-16 words (review I1): after a preposition the person is \"them\", never \"for they\" / \"by they\"", objects.every((x) => /\b(?:for|by) them\b/.test(x) && !/\b(?:for|by) they\b/.test(x)) && clientQuestion("person.consents_to_research_contact", "x", them).includes("contact them"), objects);
// Review I2-I5: drafted words that must keep what the official question covers (each word here is in the official question).
const keeps: [string, RegExp[]][] = [["person.gender_identifier_differs_from_documents", [/Canadian document/, /without one, your passport/]], ["person.consents_to_research_contact", [/research/, /performance measurement/, /evaluation/]], ["person.has_military_or_security_service", [/national service/, /reserves/, /volunteers/, /civil defence/, /security organization/, /police force/]], ["person.lived_elsewhere_past_5y", [/current residence/, /citizenship/]]];
const lost = keeps.flatMap(([f, rs]) => rs.filter((r) => !r.test(clientQuestion(f, "x", you))).map((r) => `${f}: ${r}`));
ok("PL-16 words (review I2-I5): the drafted words keep what the official question covers", lost.length === 0, lost);
ok("PL-16 why (break B5): a fact key is never in the client's \"Why we ask\"", clientWhy('Asked only when "Do you have a national identity document?" is Yes (waiting for person.has_national_id)') === 'Asked only when "Do you have a national identity document?" is Yes.' && clientWhy("Asked only when both are Yes (waiting for person.a_fact, person.b_fact)") === "Asked only when both are Yes." && clientWhy("Asked only when IMM 5257 asks it (false)") === "Asked only when IMM 5257 asks it." && clientWhy("Read by IMM 5257 (true form)") === "Read by IMM 5257 (true form).");
// Fresh review I1: an author's own wording, published in the release, wins over the drafted table (fail case: the
// same fact without it takes the drafted line).
ok("PL-16 words (fresh review I1): an author's question wording wins over the drafted table", clientQuestion("person.present_at_marriage_ceremony", "Were you at your own wedding?", { self: true, authored: true }) === "Were you at your own wedding?" && clientQuestion("person.present_at_marriage_ceremony", "Were you at your own wedding?", you) !== "Were you at your own wedding?");
// Fresh review N2: staff phrasing out of the client's words.
const n2 = [clientQuestion("person.trip_length_of_stay", "Length of stay of one trip, as stated by the person", them), clientQuestion("person.activity_description", "What the person was doing during one personal history period (e.g. working, studying, unemployed)", them), clientQuestion("person.activity_location", "City or town and country where one personal history period took place", you)];
ok("PL-16 words (fresh review N2): no \"as stated by\" or \"personal history period\" in client words", n2[0] === "Length of stay of one trip" && n2[1] === "What they were doing in this period (e.g. working, studying, unemployed)" && n2[2] === "City or town and country for this period", n2);
// Fresh review N1: a reason quoting a question quotes it as the client was asked it; other quoted words stay.
ok("PL-16 why (fresh review N1): a quoted question is reworded, a quoted value is not", clientWhy('Asked only when "Whether the person has a national ID" is "Yes"', (t) => (t === "Whether the person has a national ID" ? "Do you hold a national ID?" : t)) === 'Asked only when "Do you hold a national ID?" is "Yes".');
const draftedLong = Object.entries(DRAFTED).flatMap(([f]) => [you, them].map((a) => clientQuestion(f, "x", a))).filter((q) => wordCount(q) > MAX_CLIENT_WORDS || /\{|\}/.test(q));
ok(`PL-16 words: every drafted wording is ${MAX_CLIENT_WORDS} words or fewer, tokens filled (${Object.keys(DRAFTED).length} drafted)`, draftedLong.length === 0, draftedLong);
ok("PL-16 words (fail case): a 21-word question counts as over the limit", wordCount("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty more?") > MAX_CLIENT_WORDS);
ok("PL-16 why: 'read by' becomes the forms that ask", clientWhy("read by IMM 1294, IMM 5646 (3 form fields)") === "Forms IMM 1294 and IMM 5646 ask for it." && clientWhy("read by IMM 1294 (1 form field)") === "Form IMM 1294 asks for it.");
ok("PL-16 why: 'decides whether' says what the answer decides", clientWhy("decides whether IMM 5409 applies to Sample Applicant A") === "Your answer decides whether IMM 5409 is needed.");
const birth = countryOptions("person.birth_country"), cit = countryOptions("person.citizenship"), pass = countryOptions("person.passport_country_of_issue");
ok("PL-16 lists: birth, citizenship and passport issuer each have IRCC's list (form's own names)", birth?.length === COUNTRY_LISTS.birth.names.length && cit?.length === COUNTRY_LISTS.citizenship.names.length && pass?.length === COUNTRY_LISTS.travel_document.names.length && birth.some((o) => o.key === "India") && cit.some((o) => o.key === "Stateless"), [birth?.length, cit?.length, pass?.length]);
ok("PL-16 lists: a passport issuer's answer is the form's travel-document code (as passport reads and the release's conditions hold it), shown by name", pass?.find((o) => o.key === "ISR")?.label === "Israel" && pass?.find((o) => o.key === "TWN")?.label === "Taiwan" && pass?.find((o) => o.key === "D")?.label === "Germany, Federal Republic Of" && pass?.find((o) => o.key === "CHN")?.label === "China", pass?.slice(0, 3));
ok("PL-16 lists: lines sharing a code are answered by their whole line (Hong Kong is never \"CHN\")", pass?.find((o) => o.label === "China (Hong Kong SAR)")?.key === "CHN (China (Hong Kong SAR))");
ok("PL-16 lists: no two answers alike on a list", [birth, cit, pass].every((l) => new Set(l?.map((o) => o.key)).size === l?.length));
// The filler finds every picked name in the form's own list for the box (p5 codeFor): IMM 5257's travel-document line
// "IND (India)" from "India", IMM 0008's name-only list from the same answer. Read from the official forms' field lists.
const inv = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "p1", "inventory", `${f}.inventory.json`), "utf8")) as { fields: { options_from?: string; options_resolved?: [string, string][] }[] };
const boxOf = (f: string, lov: string) => inv(f).fields.find((b) => String(b.options_from ?? "").includes(`LOV.${lov}.`))!;
const misses = (fact: string, f: string, lov: string) => countryOptions(fact)!.filter((o) => codeFor(o.key, boxOf(f, lov) as never) === null).map((o) => o.key);
const fits = [["person.passport_country_of_issue", "imm5257e", "CountryTravelDocumentList"], ["person.passport_country_of_issue", "imm1294e", "CountryTravelDocumentList"], ["person.passport_country_of_issue", "imm0008e", "CountryOfIssueList"], ["person.passport_country_of_issue", "imm5710e", "CountryTravelDocumentList"], ["person.birth_country", "imm1294e", "CountryOfBirthList"], ["person.citizenship", "imm5710e", "CountryOfCitizenshipList"], ["person.birth_country", "imm0008e", "CountryOfBirthList"]].map(([fact, f, lov]) => [`${f} ${lov}`, misses(fact, f, lov).filter((m) => m !== "EUE")] as const);
ok("PL-16 fill: every picked country fills the form's own list (5257, 1294, 0008, 5710; \"European Union\" passports only 5257 prints)", fits.every(([, m]) => m.length === 0), fits.filter(([, m]) => m.length).map(([k, m]) => `${k}: ${m.slice(0, 4).join(", ")}`));
const lineCode = (f: string, lov: string, line: string) => boxOf(f, lov).options_resolved?.find(([l]) => l === line)?.[1];
ok("PL-16 fill (break B2): \"CHN\" fills mainland China's line on IMM 5257, never Hong Kong's", codeFor("CHN", boxOf("imm5257e", "CountryTravelDocumentList") as never) === lineCode("imm5257e", "CountryTravelDocumentList", "CHN (China)") && codeFor("CHN (China (Hong Kong SAR))", boxOf("imm5257e", "CountryTravelDocumentList") as never) === lineCode("imm5257e", "CountryTravelDocumentList", "CHN (China (Hong Kong SAR))"));
ok("PL-16 fill: a passport code fills a list that prints names only (IMM 0008), and a citizenship read as a code (\"ISR\") fills by name", codeFor("ISR", boxOf("imm0008e", "CountryOfIssueList") as never) === lineCode("imm0008e", "CountryOfIssueList", "Israel") && codeFor("ISR", boxOf("imm5710e", "CountryOfCitizenshipList") as never) === lineCode("imm5710e", "CountryOfCitizenshipList", "Israel"));
ok("PL-16 fill (fail case): a name no list prints is not filled", codeFor("Atlantis", boxOf("imm5257e", "CountryTravelDocumentList") as never) === null);
// PL-16-RELAND: the Sample answer for a country pick list is the family's own country found on the list, never its first entry.
ok("PL-16-RELAND sample: the Sample family's citizenship, birth and passport issuer are picked as India / \"IND\", not the list's first entry",
  picked({ fact: "person.citizenship", value_type: "country", options: cit }) === "India" && picked({ fact: "person.birth_country", value_type: "country", options: birth }) === "India"
    && picked({ fact: "person.passport_country_of_issue", value_type: "country", options: pass }) === "IND" && FAMILY_ANSWERS["person.passport_country_of_issue"] === "IND",
  [picked({ fact: "person.citizenship", value_type: "country", options: cit }), picked({ fact: "person.passport_country_of_issue", value_type: "country", options: pass })]);
ok("PL-16-RELAND sample (fail case): an answer the list does not hold is sent as it is, never swapped for the first entry",
  picked({ fact: "person.citizenship", value_type: "country", options: [{ key: "Afghanistan", label: "Afghanistan" }, { key: "Kenya", label: "Kenya" }] }) === "India");
ok("PL-16-RELAND sample (fresh review 2, I1): a release's own country list for another fact keeps its first entry (a residence list holding only Canada gives \"Canada\", never \"India\")",
  sample({ fact: "person.current_residence_country", value_type: "country", shape: { datePrecision: "day", phone: false }, options: [{ key: "Canada", label: "Canada" }] }) === "Canada"
    && sample({ fact: "person.citizenship", value_type: "country", shape: { datePrecision: "day", phone: false }, options: cit }) === "India",
  sample({ fact: "person.current_residence_country", value_type: "country", shape: { datePrecision: "day", phone: false }, options: [{ key: "Canada", label: "Canada" }] }));
ok("PL-16-RELAND sample (CI on #6041, 9 Dec): a release's own list for citizenship or passport issuer (its library's keys) keeps its first entry, as on main, so the saved paid review's answers stay; IRCC's own list is picked",
  sample({ fact: "person.citizenship", value_type: "country", shape: { datePrecision: "day", phone: false }, options: [{ key: "afghanistan", label: "Afghanistan" }, { key: "india", label: "India" }] }) === "afghanistan"
    && sample({ fact: "person.passport_country_of_issue", value_type: "country", shape: { datePrecision: "day", phone: false }, options: [{ key: "afghanistan", label: "Afghanistan" }, { key: "india", label: "India" }] }) === "afghanistan"
    && irccList({ fact: "person.passport_country_of_issue", options: pass }) && irccList({ fact: "person.citizenship", options: cit }),
  [sample({ fact: "person.citizenship", value_type: "country", shape: { datePrecision: "day", phone: false }, options: [{ key: "afghanistan", label: "Afghanistan" }, { key: "india", label: "India" }] })]);
ok("PL-16 lists (fail case): a country fact with no IRCC list here has none", countryOptions("person.travel_country") === null);
const gen = (() => { try { return { code: 0, out: execFileSync("node", [join(import.meta.dirname, "..", "tools", "country-lists.mjs"), "--check"], { encoding: "utf8" }) }; } catch (e) { return { code: (e as { status?: number }).status ?? 1, out: String((e as { stdout?: string }).stdout ?? "") }; } })();
ok("PL-16 lists: the committed lists are the form's own (generator --check)", gen.code === 0, gen.out.trim());

// ------------------------------------------------------------------------------------------------ 2. API
type Q = { fact: string; label: string; official?: string; why: string; value_type: string; hidden: boolean; options: { key: string; label: string }[] | null; subjectId: string };
type View = { sections: { subjectId: string; title: string; questions: Q[] }[] };
const has = sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='sp.outside'`) !== "0";
const loaded = has ? { status: 200 } : await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
const keys = sql(`select distinct c.combination_key from config_release r join combination c on c.id=r.combination_id order by 1`).split("\n").filter(Boolean);
const over: string[] = [], quotesOfficial: string[] = [], whether: string[] = [], typed: string[] = [], staffChanged: string[] = [], staffLong: string[] = [];
let asked = 0, countryFields = 0, browserCase: string | null = null;
for (const key of keys) {
  const combo = sql(`select id from combination where combination_key='${key}'`);
  const open = await call("POST", "/runtime/cases", { combinationId: combo, reference: `pl16-${key}-${Date.now()}`, clientActor: CLIENT, principal: { displayName: "Sample Applicant A" } }, OFFICER);
  const id: string | undefined = open.body?.id;
  if (!id) { ok(`${key}: a family case opens`, false, open); continue; }
  for (const [role, name] of [["spouse_or_partner", "Sample Spouse A"], ["child", "Sample Child T"]]) await call("POST", `/runtime/cases/${id}/people`, { role, displayName: name }, OFFICER);
  const sqr = (await call("GET", `/runtime/cases/${id}/questionnaire`, undefined, CLIENT)).body as View;
  const agent = (await call("GET", `/runtime/cases/${id}/questionnaire?mode=agent`, undefined, OFFICER)).body as View;
  const staff = new Map(agent.sections.flatMap((s) => s.questions.map((q) => [`${q.subjectId}|${q.fact}`, q.label] as const)));
  // Fresh review N1: a "Why we ask" quotes a question only in the words the client was asked it.
  // (A quoted question, ending "?", is one the client sees on the page in the same words.)
  const clientLabels = new Set(sqr.sections.flatMap((s) => s.questions.map((q) => q.label)));
  for (const s of sqr.sections) for (const q of s.questions) {
    asked++;
    for (const [, t] of (q.why ?? "").matchAll(/"([^"]+\?)"/g)) if (!clientLabels.has(t)) quotesOfficial.push(`${key} ${q.fact}: "${t}"`);
    if (wordCount(q.label) > MAX_CLIENT_WORDS) over.push(`${key} ${q.fact}: ${q.label}`);
    if (/^Whether\b/i.test(q.label)) whether.push(`${key} ${q.fact}`);
    if (COUNTRIES.includes(q.fact)) { countryFields++; if (!q.options || q.options.length < 200) typed.push(`${key} ${q.fact}`); else if (!browserCase && key === "vv.single") browserCase = id; }
    const official = staff.get(`${q.subjectId}|${q.fact}`);
    if (official !== undefined && official !== q.official) staffChanged.push(`${key} ${q.fact}: ${official} ≠ ${q.official}`);
    if (official !== undefined && wordCount(official) > MAX_CLIENT_WORDS) staffLong.push(q.fact);
  }
}
// Break B1: the release asks IMM 5257's Israeli-passport question only when the issuer is "ISR" (its condition); the pick
// list's answer must meet it. Saved as Client A through the product's route on the Visitor visa case.
let putFact: ((fact: string, value: string) => Promise<unknown>) | null = null;
if (browserCase) {
  const view = async () => (await call("GET", `/runtime/cases/${browserCase}/questionnaire`, undefined, CLIENT)).body as View;
  const v0 = await view(), principal = v0.sections[0]?.subjectId.split("/")[0];
  const put = async (fact: string, value: string) => { const q = (await view()).sections.flatMap((x) => x.questions).find((x) => x.subjectId === principal && x.fact === fact) as Q & { answer?: { id: string } | null }; return call("PUT", `/runtime/cases/${browserCase}/answers/${principal}/${fact}`, { value, expectedId: q?.answer?.id ?? null }, CLIENT); };
  putFact = put;
  const shownQ = async (fact: string) => (await view()).sections.flatMap((x) => x.questions).find((x) => x.subjectId === principal && x.fact === fact);
  const isr = pass?.find((o) => o.label === "Israel")?.key ?? "";
  const r1 = await put("person.passport_country_of_issue", isr), withIsr = await shownQ("person.national_israeli_passport");
  const r2 = await put("person.passport_country_of_issue", pass?.find((o) => o.label === "India")?.key ?? ""), withInd = await shownQ("person.national_israeli_passport");
  ok("PL-16 countries (break B1): picking Israel as the passport's issuer asks IMM 5257's Israeli-passport question", r1.status < 300 && !!withIsr && !withIsr.hidden, { r1: r1.status, withIsr: withIsr?.hidden });
  ok("PL-16 countries (break B1, fail case): picking India does not", r2.status < 300 && (!withInd || withInd.hidden), { r2: r2.status, withInd: withInd?.hidden });
  // PL-16-RELAND (#5900 reverted: "India answers read back as Afghanistan"). The shared Sample answers (acceptance/lib/m3.ts
  // `sample`, which fillEverything puts on every pack's case) answered a pick list with its first entry; once the three
  // country facts became IRCC's lists (A to Z) that was Afghanistan. India in, India back: each country question gets the
  // value `sample` gives it, saved through the client's route and read back in the client's and the Agent views.
  const agentQ = async (fact: string) => ((await call("GET", `/runtime/cases/${browserCase}/questionnaire?mode=agent`, undefined, OFFICER)).body as View).sections.flatMap((x) => x.questions).find((x) => x.subjectId === principal && x.fact === fact) as (Q & { answer?: { value: unknown } | null }) | undefined;
  const backs: Record<string, unknown> = {};
  for (const fact of COUNTRIES) {
    const q = (await shownQ(fact)) as Q & { shape: { datePrecision: string; phone: boolean } }, value = sample(q) as string, r = await put(fact, value);
    const mine = (await shownQ(fact)) as (Q & { answer?: { value: unknown } | null }) | undefined, theirs = await agentQ(fact);
    backs[fact] = { put: value, status: r.status, client: mine?.answer?.value, shown: mine?.options?.find((o) => o.key === mine?.answer?.value)?.label, agent: theirs?.answer?.value };
  }
  const india = (fact: string, key: string) => { const b = backs[fact] as { put: string; status: number; client: unknown; shown?: string; agent: unknown }; return b.put === key && b.status < 300 && b.client === key && b.agent === key && b.shown === "India"; };
  ok("PL-16-RELAND fail (#5900's bug): the Sample family's countries go in as India and read back as India, never Afghanistan (birth, citizenship; the passport's issuer as \"IND\", shown \"India\")",
    india("person.birth_country", "India") && india("person.citizenship", "India") && india("person.passport_country_of_issue", "IND") && !JSON.stringify(backs).includes("Afghanistan") && !JSON.stringify(backs).includes("AFG"), backs);
  // A country neither first nor last on its list: Kenya (the list's own name), and its passport code KEN, read back as put.
  const at = (l: { key: string }[] | null, key: string) => (l ?? []).findIndex((o) => o.key === key);
  const mid = [[cit, "Kenya"], [pass, "KEN"]].every(([l, k]) => { const i = at(l as { key: string }[], k as string); return i > 0 && i < (l as unknown[]).length - 1; });
  const rk = await put("person.citizenship", "Kenya"), rp = await put("person.passport_country_of_issue", "KEN");
  const kc = (await shownQ("person.citizenship")) as (Q & { answer?: { value: unknown } | null }) | undefined, kp = (await shownQ("person.passport_country_of_issue")) as (Q & { answer?: { value: unknown } | null }) | undefined;
  const ka = await agentQ("person.citizenship");
  ok("PL-16-RELAND pass: a country in the middle of the list (Kenya; passport \"KEN\") is saved and read back as itself, shown by its name, and fills IMM 5257's \"KEN (Kenya)\" line",
    mid && rk.status < 300 && rp.status < 300 && kc?.answer?.value === "Kenya" && ka?.answer?.value === "Kenya" && kp?.answer?.value === "KEN" && kp?.options?.find((o) => o.key === "KEN")?.label === "Kenya"
      && codeFor("KEN", boxOf("imm5257e", "CountryTravelDocumentList") as never) === lineCode("imm5257e", "CountryTravelDocumentList", "KEN (Kenya)"), { mid, rk: rk.status, rp: rp.status, cit: kc?.answer?.value, agent: ka?.answer?.value, pass: kp?.answer?.value });
  const r3 = await put("person.citizenship", "Atlantis"); // review N1, break B6: an answer saved before the list (not on it)
  ok("PL-16 countries: an answer not on the list can still be saved by the API (checked on the page below)", r3.status < 300, r3.status);
}
ok(`PL-16 scan: no client question over ${MAX_CLIENT_WORDS} words (${asked} questions on ${keys.length} pathways, family of three)`, asked > 300 && over.length === 0, over.slice(0, 8));
ok("PL-16 scan (fresh review N1): no client \"Why we ask\" quotes the form's wording of a question the client was asked in other words", quotesOfficial.length === 0, quotesOfficial.slice(0, 8));
ok("PL-16 scan: no client question starts \"Whether\" (IRCC's own phrasing stays with staff)", whether.length === 0, whether.slice(0, 8));
ok(`PL-16 countries: citizenship, birth and passport issuer are pick lists in every client view (${countryFields} fields)`, countryFields >= keys.length && typed.length === 0, typed.slice(0, 8));
ok("PL-16 staff: the Agent view keeps the official words, the same the client is offered as \"the form's own words\"", staffChanged.length === 0 && asked > 0, staffChanged.slice(0, 5));
ok("PL-16 staff (fail case for the scan): the Agent view still holds IRCC's long wording, so the scan above is reading client words", new Set(staffLong).size > 5, [...new Set(staffLong)].slice(0, 5));

// ------------------------------------------------------------------------------------------------ 3. browser
if (!browserCase) { ok("PL-16 browser: a Visitor visa case to walk", false); process.exit(summary() ? 1 : 0); }
const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const width of [1440, 375]) {
    await putFact?.("person.birth_country", "ISR"); // review round 2 N2: a passport read saves a code, not the list's name
    const ctx = await browser.newContext({ viewport: { width, height: width === 375 ? 812 : 900 } }), page = await ctx.newPage();
    await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), CLIENT);
    // The part holding a question: walk parts until it shows (the questionnaire's own ?part=). PL-17: the country of
    // citizenship and the country of birth may sit in different parts of Personal details, so each is reached on its own.
    const reach = async (label: RegExp) => {
      for (let part = 1; part <= 60; part++) {
        await page.goto(`${BASE}/cases/${browserCase}/questionnaire?part=${part}`);
        await page.locator("h1").first().waitFor({ timeout: 30_000 });
        await page.waitForLoadState("networkidle");
        if (await page.getByLabel(label).count() > 0) return true;
      }
      return false;
    };
    const citFound = await reach(/^Country of citizenship/);
    const citBox = page.getByLabel(/^Country of citizenship/).first();
    const saved = citFound ? await citBox.locator("option:checked").innerText().catch(() => "") : "";
    ok(`PL-16 browser ${width}px (review N1, break B6): an answer not on the list stays shown and says so`, citFound && (await citBox.inputValue()) === "Atlantis" && /not on the list/.test(saved), saved);
    const found = await reach(/^Country or territory of birth/);
    ok(`PL-16 browser ${width}px: the client's part with the country of birth is reached`, found);
    if (!found) { await ctx.close(); continue; }
    const birthBox = page.getByLabel(/^Country or territory of birth/).first();
    const tag = await birthBox.evaluate((e) => e.tagName);
    const choices = await birthBox.locator("option").count();
    ok(`PL-16 browser ${width}px: the country of birth is a pick list of IRCC's names`, tag === "SELECT" && choices > 200, { tag, choices });
    const asRead = await birthBox.locator("option:checked").innerText().catch(() => "");
    ok(`PL-16 browser ${width}px (review round 2 N2): a passport read's code is shown by its country's name`, asRead === "Israel (as saved: ISR)", asRead);
    await birthBox.selectOption("India");
    ok(`PL-16 browser ${width}px: a country is picked, never typed`, (await birthBox.inputValue()) === "India");
    const whys = page.locator("[data-why-we-ask]");
    ok(`PL-16 browser ${width}px: each question on the part has "Why we ask"`, await whys.count() > 0);
    await whys.first().locator("summary").click();
    ok(`PL-16 browser ${width}px: "Why we ask" opens on a reason`, (await whys.first().innerText()).length > "Why we ask".length + 5, await whys.first().innerText());
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`PL-16 browser ${width}px: axe-core finds 0 serious or critical problems`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`PL-16 browser ${width}px: no sideways scroll`, sideways <= 0, sideways);
    await ctx.close();
  }
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
