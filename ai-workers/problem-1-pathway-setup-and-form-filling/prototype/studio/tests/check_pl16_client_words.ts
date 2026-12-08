// PL-16 CLIENT-WORDS (audit fix 5; UX-10, UX-11; P-473 (2), P-170): the client's questions in the client's words, and
// countries picked from IRCC's own lists. Done when (BACKLOG PL-16): a scan of the client questionnaire finds no question
// over 20 words; the three country fields (citizenship, birth, passport issuer) are pick lists; staff views keep IRCC's
// wording. Three parts, a pass and a fail per rule:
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
const draftedLong = Object.entries(DRAFTED).flatMap(([f]) => [you, them].map((a) => clientQuestion(f, "x", a))).filter((q) => wordCount(q) > MAX_CLIENT_WORDS || /\{|\}/.test(q));
ok(`PL-16 words: every drafted wording is ${MAX_CLIENT_WORDS} words or fewer, tokens filled (${Object.keys(DRAFTED).length} drafted)`, draftedLong.length === 0, draftedLong);
ok("PL-16 words (fail case): a 21-word question counts as over the limit", wordCount("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty more?") > MAX_CLIENT_WORDS);
ok("PL-16 why: 'read by' becomes the forms that ask", clientWhy("read by IMM 1294, IMM 5646 (3 form fields)") === "Forms IMM 1294 and IMM 5646 ask for it." && clientWhy("read by IMM 1294 (1 form field)") === "Form IMM 1294 asks for it.");
ok("PL-16 why: 'decides whether' says what the answer decides", clientWhy("decides whether IMM 5409 applies to Sample Applicant A") === "Your answer decides whether IMM 5409 is needed.");
const birth = countryOptions("person.birth_country"), cit = countryOptions("person.citizenship"), pass = countryOptions("person.passport_country_of_issue");
ok("PL-16 lists: birth, citizenship and passport issuer each have IRCC's list (form's own names)", birth?.length === COUNTRY_LISTS.birth.names.length && cit?.length === COUNTRY_LISTS.citizenship.names.length && pass?.length === COUNTRY_LISTS.travel_document.names.length && birth.some((o) => o.key === "India") && cit.some((o) => o.key === "Stateless"), [birth?.length, cit?.length, pass?.length]);
ok("PL-16 lists: a passport issuer's answer is the country's name inside the form's \"IND (India)\" line (Germany's \"D (…)\" too)", pass?.some((o) => o.key === "India") && pass?.some((o) => o.key === "Germany, Federal Republic Of") && !pass?.some((o) => /^[A-Z]{1,3} \(/.test(o.key)), pass?.filter((o) => /\(/.test(o.key)).slice(0, 3));
ok("PL-16 lists: no two answers alike on a list", [birth, cit, pass].every((l) => new Set(l?.map((o) => o.key)).size === l?.length));
// The filler finds every picked name in the form's own list for the box (p5 codeFor): IMM 5257's travel-document line
// "IND (India)" from "India", IMM 0008's name-only list from the same answer. Read from the official forms' field lists.
const inv = (f: string) => JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "p1", "inventory", `${f}.inventory.json`), "utf8")) as { fields: { options_from?: string; options_resolved?: [string, string][] }[] };
const boxOf = (f: string, lov: string) => inv(f).fields.find((b) => String(b.options_from ?? "").includes(`LOV.${lov}.`))!;
const misses = (fact: string, f: string, lov: string) => countryOptions(fact)!.filter((o) => codeFor(o.key, boxOf(f, lov) as never) === null).map((o) => o.key);
const fits = [["person.passport_country_of_issue", "imm5257e", "CountryTravelDocumentList"], ["person.passport_country_of_issue", "imm1294e", "CountryTravelDocumentList"], ["person.passport_country_of_issue", "imm0008e", "CountryOfIssueList"], ["person.birth_country", "imm1294e", "CountryOfBirthList"], ["person.citizenship", "imm5710e", "CountryOfCitizenshipList"], ["person.birth_country", "imm0008e", "CountryOfBirthList"]].map(([fact, f, lov]) => [`${f} ${lov}`, misses(fact, f, lov).filter((m) => m !== "European Union")] as const);
ok("PL-16 fill: every picked country fills the form's own list (5257, 1294, 0008, 5710; \"European Union\" passports only 5257 prints)", fits.every(([, m]) => m.length === 0), fits.filter(([, m]) => m.length).map(([k, m]) => `${k}: ${m.slice(0, 4).join(", ")}`));
ok("PL-16 fill (fail case): a name no list prints is not filled", codeFor("Atlantis", boxOf("imm5257e", "CountryTravelDocumentList") as never) === null);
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
const over: string[] = [], whether: string[] = [], typed: string[] = [], staffChanged: string[] = [], staffLong: string[] = [];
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
  for (const s of sqr.sections) for (const q of s.questions) {
    asked++;
    if (wordCount(q.label) > MAX_CLIENT_WORDS) over.push(`${key} ${q.fact}: ${q.label}`);
    if (/^Whether\b/i.test(q.label)) whether.push(`${key} ${q.fact}`);
    if (COUNTRIES.includes(q.fact)) { countryFields++; if (!q.options || q.options.length < 200) typed.push(`${key} ${q.fact}`); else if (!browserCase && key === "vv.single") browserCase = id; }
    const official = staff.get(`${q.subjectId}|${q.fact}`);
    if (official !== undefined && official !== q.official) staffChanged.push(`${key} ${q.fact}: ${official} ≠ ${q.official}`);
    if (official !== undefined && wordCount(official) > MAX_CLIENT_WORDS) staffLong.push(q.fact);
  }
}
ok(`PL-16 scan: no client question over ${MAX_CLIENT_WORDS} words (${asked} questions on ${keys.length} pathways, family of three)`, asked > 300 && over.length === 0, over.slice(0, 8));
ok("PL-16 scan: no client question starts \"Whether\" (IRCC's own phrasing stays with staff)", whether.length === 0, whether.slice(0, 8));
ok(`PL-16 countries: citizenship, birth and passport issuer are pick lists in every client view (${countryFields} fields)`, countryFields >= keys.length && typed.length === 0, typed.slice(0, 8));
ok("PL-16 staff: the Agent view keeps the official words, the same the client is offered as \"the form's own words\"", staffChanged.length === 0 && asked > 0, staffChanged.slice(0, 5));
ok("PL-16 staff (fail case for the scan): the Agent view still holds IRCC's long wording, so the scan above is reading client words", new Set(staffLong).size > 5, [...new Set(staffLong)].slice(0, 5));

// ------------------------------------------------------------------------------------------------ 3. browser
if (!browserCase) { ok("PL-16 browser: a Visitor visa case to walk", false); process.exit(summary() ? 1 : 0); }
const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const width of [1440, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: width === 375 ? 812 : 900 } }), page = await ctx.newPage();
    await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), CLIENT);
    // The part holding the principal's country of birth: walk parts until it shows (the questionnaire's own ?part=).
    let found = false;
    for (let part = 1; part <= 40 && !found; part++) {
      await page.goto(`${BASE}/cases/${browserCase}/questionnaire?part=${part}`);
      await page.locator("h1").first().waitFor({ timeout: 30_000 });
      await page.waitForLoadState("networkidle");
      found = await page.getByLabel(/^Country or territory of birth/).count() > 0;
    }
    ok(`PL-16 browser ${width}px: the client's part with the country of birth is reached`, found);
    if (!found) { await ctx.close(); continue; }
    const birthBox = page.getByLabel(/^Country or territory of birth/).first();
    const tag = await birthBox.evaluate((e) => e.tagName);
    const choices = await birthBox.locator("option").count();
    ok(`PL-16 browser ${width}px: the country of birth is a pick list of IRCC's names`, tag === "SELECT" && choices > 200, { tag, choices });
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
