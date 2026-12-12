// PL-16c CLIENT-WORDS AS RELEASE CONTENT (CR-363; Lead 62's ruling on #5900 I1; P-473 (2), P-170). Done when (BACKLOG
// PL-16c): a case pinned to an older release keeps its wording and country lists after the seed changes (change the
// seed, re-read the case); an author's accepted wording wins over the seed; a DRAFTED wording is not shown to clients
// until accepted; the library screen shows the accept state (browser check); the migration runs after itself and has its
// rollback; check_case_engine.ts and PL-16's checks pass unchanged (run on their own). A pass and a fail per rule:
//   1. pure: engine/runtime/case.ts reads client wording and country lists from the snapshot, an older snapshot the
//      engine's tables; the fingerprint ignores the bookkeeping mark; a wording a person writes is checked;
//   2. API on the configured checkpoint (US$0, live AI off): release 1 carries both; the seed changes (new drafted
//      wording, a new country list version); release again; the old case keeps its release's, a new case reads the new;
//   3. browser at 1440 px: Shared library › Fields › <field> shows "Drafted", the author accepts, it shows "Accepted";
//      axe-core 0 serious or critical;
//   4. the migration: after main's newest, runs again, rolls back, runs again.
// Never the demo.
//   zsh studio/tools/isolated.sh screens_pl16c 4442 start && tsx studio/tests/check_pl16c_release_words.ts 4442 xr_studio_screens_pl16c
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { clientQuestion, COUNTRY_LIST_OF, countryOptions, DRAFTED } from "../engine/runtime/client-words.ts";
import { optionsOf, releasedWords } from "../engine/runtime/case.ts";
import { snapshotHash, type Snapshot } from "../engine/snapshot.ts";
import { diff } from "../engine/validate.ts";
import { clientWordsProblem, COUNTRY_LIST_SOURCE, countryListKey, seedReleaseContent } from "../api/src/library-client-words-seed.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);
const AUTHOR = "user-A", SME = "user-C", APPROVER = "user-B", OFFICER = "user-O", CLIENT = "user-P";
const STUDIO = join(import.meta.dirname, "..");
const you = { self: true };

// ------------------------------------------------------------------------------------------------ 1. pure
const FACT = "person.present_at_marriage_ceremony", CIT = "person.citizenship";
const snap = (extra: Partial<Snapshot> & { placements?: unknown[] }) => ({ canonical_fields: [{ id: FACT, value_type: "yes_no" }, { id: CIT, value_type: "country" }], placements: [], field_maps: [], ...extra }) as unknown as Snapshot;
const older = snap({}), frozenNone = snap({ client_words_from_release: true }), frozenAccepted = snap({ client_words_from_release: true, placements: [{ fact: FACT, client_question: "Were {you} at {your} own wedding?" }] });
const OFFICIAL = "Whether the person was at the event (IMM 5257, Question 1)";
const ask = (s: Snapshot) => clientQuestion(FACT, OFFICIAL, { self: true, ...releasedWords(s, FACT) });
ok("PL-16c words: a release's accepted wording reaches the client (read for \"you\")", ask(frozenAccepted) === "Were you at your own wedding?", ask(frozenAccepted));
ok("PL-16c words (fail case): a release that carries client wording but none accepted for the fact never shows the drafted table's", ask(frozenNone) === "Were you at the event?" && ask(frozenNone) !== clientQuestion(FACT, OFFICIAL, you), ask(frozenNone));
ok("PL-16c words (older release): a snapshot made before PL-16c reads the drafted table as before", ask(older) === clientQuestion(FACT, "x", you), ask(older));
const listed = snap({ country_lists: [{ fact: CIT, key: "ircc_country.citizenship", version: 2, source: "s", values: [{ key: "Zed", label: "Zed" }, { key: "Ay", label: "Ay" }] }] });
ok("PL-16c lists: a release's country list is the case's pick list (sorted by name), not the engine's", JSON.stringify(optionsOf(listed, CIT)) === JSON.stringify([{ key: "Ay", label: "Ay" }, { key: "Zed", label: "Zed" }]), optionsOf(listed, CIT));
ok("PL-16c lists (older release): no country_lists reads the engine's list", optionsOf(older, CIT)?.length === countryOptions(CIT)?.length);
ok("PL-16c lists (fail case): a release with lists but none for this fact gives no list (never the engine's)", optionsOf(snap({ country_lists: [{ fact: "person.birth_country", key: "k", version: 1, source: null, values: [{ key: "A", label: "A" }] }] }), CIT) === null);
const base = { contract_version: "combination-config/v0", combination: {}, mode: "published", canonical_fields: [], sections: [], placements: [], forms: [], field_maps: [], document_requirements: [], document_types: [], rules: [], derived_fields: [], checks: [], row_versions: {} } as unknown as Snapshot;
ok("PL-16c fingerprint: the bookkeeping mark changes no release fingerprint (an older release does not read as changed)", snapshotHash(base) === snapshotHash({ ...base, client_words_from_release: true }));
ok("PL-16c fingerprint (fail case): an accepted client wording does change it (it is release content)", snapshotHash({ ...base, placements: [{ fact: FACT }] }) !== snapshotHash({ ...base, placements: [{ fact: FACT, client_question: "Were {you} there?" }] }));
const changes = (a: Snapshot, b: Snapshot) => diff(a, b).map((c) => `${c.kind}|${c.change}|${c.label}`);
ok("PL-16c change list (review I1): a release made before PL-16c, against the same content with the mark, lists no change", changes(base, { ...base, client_words_from_release: true }).length === 0, changes(base, { ...base, client_words_from_release: true }));
const worded = changes(base, { ...base, placements: [{ lineage: FACT, fact: FACT, client_question: "Were {you} there?" }], country_lists: [{ fact: CIT, key: "ircc_country.citizenship", version: 2, source: "IMM 5257 (09-2023), x", values: [{ key: "A", label: "A" }] }] } as unknown as Snapshot);
ok("PL-16c change list (fail case; break M1, m8): an accepted wording and a country list are named in words for the expert (the words, the edition), never a raw key", worded.some((x) => x.startsWith("Client wording|added|") && x.includes('"Were {you} there?"')) && worded.some((x) => x.startsWith("Country list|added|") && x.includes("version 2 (1 entries), from IMM 5257 (09-2023)")) && !worded.some((x) => /country_lists changed|client_words_from_release/.test(x)), worded);
ok("PL-16c accept check: a plain question with {you} passes", clientWordsProblem("Were {you} at {your} own wedding?") === null);
ok("PL-16c accept check (fail cases): over 20 words, an unknown {slot}, a stray brace, empty", [`Were {you} ${"really ".repeat(20)}there?`, "Were {him} there?", "Were {you there?", "  "].every((t) => clientWordsProblem(t) !== null));
const unseen = ["\u200b", "\u3164", "Were {you} \u202Ethere?", "Were {you}\tthere?", "Were {you}\nthere?", `Were${"\u200bvery".repeat(25)} there?`, "12345", "???", "Were {you} there"];
ok("PL-16c accept check (break M1, m1, m2): invisible or blank characters, tabs, new lines, words joined by zero-width spaces, digits only, no question are refused", unseen.every((t) => clientWordsProblem(t) !== null), unseen.filter((t) => clientWordsProblem(t) === null));
ok("PL-16c source (P-170): the lists' citation is the one engine/runtime/country-lists.ts states", readFileSync(join(STUDIO, "engine/runtime/country-lists.ts"), "utf8").includes(COUNTRY_LIST_SOURCE.split(", ")[1]) && readFileSync(join(STUDIO, "engine/runtime/country-lists.ts"), "utf8").includes(COUNTRY_LIST_SOURCE.split("sha256 ")[1].split(",")[0]));

// ------------------------------------------------------------------------------------------------ 2. API
type Q = { fact: string; label: string; options: { key: string; label: string }[] | null; subjectId: string; value_type: string };
type View = { sections: { subjectId: string; questions: Q[] }[] };
const has = sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'`) !== "0";
const loaded = has ? { status: 200 } : await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
const combo = sql(`select id from combination where combination_key='vv.single'`), ws = sql(`select workspace_id from combination where id='${combo}'`);
const releaseOf = (v?: number): Snapshot => JSON.parse(sql(`select snapshot from config_release where combination_id='${combo}' ${v ? `and version=${v}` : ""} order by version desc limit 1`));
const r1 = releaseOf(), v1 = Number(sql(`select max(version) from config_release where combination_id='${combo}'`));
const accepted1 = (r1.placements as { fact: string; client_question?: string }[]).filter((p) => p.client_question && p.fact in DRAFTED);
ok("PL-16c release: the checkpoint's release carries the accepted client wording and IRCC's country lists with their source", r1.client_words_from_release === true && accepted1.length > 0 && Object.keys(COUNTRY_LIST_OF).every((f) => !(r1.canonical_fields as { id: string }[]).some((x) => x.id === f) || r1.country_lists?.some((l) => l.fact === f && l.source === COUNTRY_LIST_SOURCE && l.values.length > 200)), { accepted: accepted1.length, lists: r1.country_lists?.map((l) => [l.fact, l.version, l.values.length]) });
const openCase = async (ref: string) => { const r = await call("POST", "/runtime/cases", { combinationId: combo, reference: `pl16c-${ref}-${Date.now()}`, clientActor: CLIENT, principal: { displayName: "Sample Applicant A" } }, OFFICER); return r.body?.id as string; };
const viewOf = async (id: string) => ((await call("GET", `/runtime/cases/${id}/questionnaire`, undefined, CLIENT)).body as View).sections.flatMap((s) => s.questions);
const caseA = await openCase("a"), qa1 = await viewOf(caseA);
const F = accepted1.map((p) => p.fact).find((f) => qa1.some((q) => q.fact === f)) ?? "";
const labelIn = (qs: Q[], fact: string) => qs.find((q) => q.fact === fact)?.label;
const optsIn = (qs: Q[], fact: string) => qs.find((q) => q.fact === fact)?.options?.map((o) => o.key) ?? [];
const fWords = labelIn(qa1, F);
ok("PL-16c case: the client reads the release's accepted wording", !!F && fWords === clientQuestion(F, "x", { self: true, released: accepted1.find((p) => p.fact === F)!.client_question }), { F, fWords });
// H: a client question with no client wording yet (not in the drafted table), shown in the case's own words.
const H = qa1.find((q) => !(q.fact in DRAFTED) && !(q.fact in COUNTRY_LIST_OF) && q.value_type === "text")?.fact ?? "";
const hWords = labelIn(qa1, H);

// Change the seed: new drafted words (for F, already accepted, and for H) and a new edition of the three lists.
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
const SEEDED_H = "Seed draft for {your} test question?", NEW_LAND = { key: "Sample Land", label: "Sample Land" };
const seeded = await seedReleaseContent(prisma as never, ws, { drafted: { ...DRAFTED, [F]: "Changed seed wording for {you}?", [H]: SEEDED_H }, options: (f) => [...(countryOptions(f) ?? []), NEW_LAND], source: `${COUNTRY_LIST_SOURCE}; Sample next edition (PL-16c test)` });
const placeOf = async (fact: string) => (await call("GET", `/library/fields/${encodeURIComponent(fact)}`, undefined, AUTHOR)).body?.placements?.[0] as { clientQuestionText: string | null; clientWordsStatus: string | null } | undefined;
const pF = await placeOf(F), pH = await placeOf(H);
ok("PL-16c seed: the author's accepted wording wins over a changed seed (stays ACCEPTED, its own words)", pF?.clientWordsStatus === "ACCEPTED" && pF.clientQuestionText === accepted1.find((p) => p.fact === F)!.client_question, pF);
ok("PL-16c seed (fail case): a fact without one gets the new seed's wording as DRAFTED", pH?.clientWordsStatus === "DRAFTED" && pH.clientQuestionText === SEEDED_H, { H, pH });
const versions = sql(`select version||':'||status from answer_list where workspace_id='${ws}' and answer_list_key='${countryListKey(CIT)}' order by version`).split("\n");
ok("PL-16c seed: a changed list is a new published version; the one before is superseded (one version per edition)", seeded.lists.length === 3 && versions.length >= 2 && versions.at(-1)!.endsWith(":PUBLISHED") && versions.slice(0, -1).every((v) => v.endsWith(":SUPERSEDED")), { versions, seeded });
const again = await seedReleaseContent(prisma as never, ws, { drafted: { ...DRAFTED, [F]: "Changed seed wording for {you}?", [H]: SEEDED_H }, options: (f) => [...(countryOptions(f) ?? []), NEW_LAND], source: `${COUNTRY_LIST_SOURCE}; Sample next edition (PL-16c test)` });
ok("PL-16c seed: running the same seed again changes nothing", again.drafted === 0 && again.redrafted === 0 && again.lists.length === 0, again);

// Release again (submit, the SME signs, a different person approves), as the checkpoint does.
const release = async (why: string) => {
  const sub = await call("POST", `/combinations/${combo}/submit`, { note: why }, AUTHOR);
  const items = ((sub.body?.changeSummary ?? []) as { kind: string; key: string }[]).map((x) => `${x.kind}|${x.key}`);
  if (items.length) await call("POST", `/combinations/${combo}/signoff`, { items, action: "signed", note: "Signed by the PL-16c check as the SME." }, SME);
  const ap = await call("POST", `/combinations/${combo}/approve`, undefined, APPROVER);
  return { submit: sub.status, approve: ap.status, body: ap.status >= 300 ? ap.body : undefined };
};
const rel2 = await release("PL-16c check: the seed changed (new list edition, a new drafted wording).");
const caseB = await openCase("b"), qb = await viewOf(caseB);
ok("PL-16c release 2: made from the changed seed", rel2.approve < 300 && Number(sql(`select max(version) from config_release where combination_id='${combo}'`)) === v1 + 1, rel2);
ok("PL-16c new case: reads the new release's list (the new edition's entry is there)", optsIn(qb, CIT).includes(NEW_LAND.key), optsIn(qb, CIT).length);
ok("PL-16c new case: the accepted wording still wins over the changed seed", labelIn(qb, F) === fWords, labelIn(qb, F));
ok("PL-16c DRAFTED not shown: a drafted wording is not shown to clients until accepted", !!H && labelIn(qb, H) === hWords && labelIn(qb, H) !== clientQuestion(H, "x", { self: true, released: SEEDED_H }), { H, before: hWords, now: labelIn(qb, H) });
const qa2 = await viewOf(caseA);
ok("PL-16c pinned case: the case on the older release keeps its country list after the seed changed (no new edition's entry)", optsIn(qa2, CIT).length > 200 && !optsIn(qa2, CIT).includes(NEW_LAND.key) && JSON.stringify(optsIn(qa2, CIT)) === JSON.stringify(optsIn(qa1, CIT)));
ok("PL-16c pinned case: … and its wording", labelIn(qa2, F) === fWords && labelIn(qa2, H) === hWords);

// ------------------------------------------------------------------------------------------------ 3. browser: the library screen's accept state
const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage();
  await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), AUTHOR);
  await page.goto(`${BASE}/library/fields/${encodeURIComponent(H)}`);
  const panel = page.locator("[data-client-words]");
  await panel.waitFor({ timeout: 30_000 });
  const drafted = (await panel.getAttribute("data-client-words")) === "DRAFTED" && (await panel.getByText(/Drafted · Sample: not shown to clients/).count()) > 0;
  ok("PL-16c browser 1440px: the library screen shows a drafted client wording as Drafted, not shown to clients", drafted, await panel.innerText());
  const axe = await new AxeBuilder({ page }).include("[data-client-words]").analyze();
  const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok("PL-16c browser: axe-core finds no serious or critical issue in the client wording panel", bad.length === 0, bad.map((v) => v.id));
  const box = panel.getByLabel(/The question as the client reads it/);
  await box.fill("What is {your} test answer?");
  await panel.getByRole("button", { name: /Accept this wording/ }).click();
  await page.locator('[data-client-words="ACCEPTED"]').waitFor({ timeout: 15_000 });
  const acceptedNow = (await page.locator('[data-client-words="ACCEPTED"]').getByText(/Accepted: in the next release/).count()) > 0;
  const pH2 = await placeOf(H);
  ok("PL-16c browser: the author accepts their own wording; the screen shows Accepted (in the next release) and the placement is a draft version", acceptedNow && pH2?.clientWordsStatus === "ACCEPTED" && pH2.clientQuestionText === "What is {your} test answer?", pH2);
  await page.screenshot({ path: join(STUDIO, "var", "pl16c-library-accepted-1440.png"), fullPage: false }).catch(() => undefined);
  await ctx.close();
} finally { await browser.close(); }
const notAuthor = await call("POST", `/library/fields/${encodeURIComponent(H)}/client-words`, { text: "Is {your} answer this?" }, OFFICER);
ok("PL-16c accept (fail case): only the configuration author accepts client wording", notAuthor.status === 403, notAuthor.status);
const tooLong = await call("POST", `/library/fields/${encodeURIComponent(H)}/client-words`, { text: `Is {your} ${"long ".repeat(25)}answer?` }, AUTHOR);
ok("PL-16c accept (fail case): a wording over 20 words is refused in words", tooLong.status === 400 && /20 words/.test(JSON.stringify(tooLong.body)), tooLong.status);
const blank = await call("POST", `/library/fields/${encodeURIComponent(H)}/client-words`, { text: "\u200b" }, AUTHOR);
ok("PL-16c accept (break M1): a wording of invisible characters is refused", blank.status === 400, blank.status);
const noText = await call("POST", `/library/fields/${encodeURIComponent(H)}/client-words`, {}, AUTHOR);
ok("PL-16c accept (break m3): an accept without the words the person saw is refused", noText.status === 400, noText.status);
const stale = await call("POST", `/library/fields/${encodeURIComponent(H)}/client-words`, { text: "Is {your} answer this one?", seen: SEEDED_H }, AUTHOR);
ok("PL-16c accept (break m4): a stale page (the wording changed since it was read) is refused 409, nothing saved", stale.status === 409 && (await placeOf(H))?.clientQuestionText === "What is {your} test answer?", stale.status);
const rel3 = await release("PL-16c check: the author accepted a client wording.");
const caseC = await openCase("c"), qc = await viewOf(caseC);
ok("PL-16c accepted then released: a new case reads the accepted wording", rel3.approve < 300 && labelIn(qc, H) === "What is your test answer?", { rel3, now: labelIn(qc, H) });
ok("PL-16c pinned case: the release-2 case keeps release 2's words after release 3", labelIn(await viewOf(caseB), H) === hWords);
await prisma.$disconnect();

// ------------------------------------------------------------------------------------------------ 4. the migration
const MIG = join(STUDIO, "prisma", "migrations"), mine = "20261212090000_shared__pl16c_client_words";
const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
ok("PL-16c migration: after main's newest (20261211120000) and stamped after it", mine > "20261211120000" && all.includes(mine) && all.filter((d) => d < mine).includes("20261211120000_shared__sa4_taxnum"), all.slice(-3));
const psql = (file: string) => { try { execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, mine, file)], { stdio: ["ignore", "pipe", "pipe"] }); return 0; } catch (e) { return (e as { status?: number }).status ?? 1; } };
const cols = () => sql(`select count(*) from information_schema.columns where (table_name='section_question' and column_name in ('client_question_text','client_words_status','client_words_by','client_words_at')) or (table_name='answer_list' and column_name in ('for_fact','source_note'))`);
const twice = psql("migration.sql"), colsAfter = cols();
const back = psql("rollback.sql"), colsBack = cols();
const third = psql("migration.sql"), colsAgain = cols();
ok("PL-16c migration: runs again on a migrated database, rolls back, and runs again (6 columns, 0, 6)", twice === 0 && back === 0 && third === 0 && colsAfter === "6" && colsBack === "0" && colsAgain === "6", { twice, back, third, colsAfter, colsBack, colsAgain });
const badRow = (() => { try { sql(`update section_question set client_words_status='ACCEPTED', client_question_text='x' where id=(select id from section_question limit 1)`); return "written"; } catch { return "refused"; } })();
ok("PL-16c migration (fail case): the check refuses an ACCEPTED wording with nobody named", badRow === "refused", badRow);
const refuses = (set: string) => { try { sql(`update section_question set ${set} where id=(select id from section_question limit 1)`); return "written"; } catch { return "refused"; } };
const nullHole = refuses("client_words_status=null, client_question_text='x', client_words_by='user-A', client_words_at=now()");
const zeroWidth = refuses("client_words_status='DRAFTED', client_question_text=E'\\u200b', client_words_by=null, client_words_at=null");
ok("PL-16c migration (break m6, M1): the check refuses words with no status, and a zero-width wording", nullHole === "refused" && zeroWidth === "refused", { nullHole, zeroWidth });

process.exit(summary() ? 1 : 0);
