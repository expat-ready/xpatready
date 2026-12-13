// CS-98r checks (AG-17-6, AG-17-8, AG-17-23, AG-17-40, AG-17-5, AG-17 BR-4, BR-5; AGENTS rule 4, P-170, P-541, P-585 (3),
// P-496 (1), P-319; Amendment 6 / rev 16.7): the corporate rule tables as cited-or-Sample data on a release, end to end on the
// suites' fixture, each rule with a pass and a fail: the migration measured right after its own migration (DW7); a row with
// neither a source nor Sample is refused at import and by the database (DW1); the app role cannot write the tables (write
// wall); only an author proposes and a second person approves (DW5); a released snapshot carries the tables and its hash
// changes with one value, while a combination no row names keeps its fingerprint (DW2); a case pinned to release 1 keeps
// release 1's wage threshold after release 2 changes it (DW3); ruleAt never reads a row outside its dates (DW4, BR-5); no
// LMIA number in api/src or engine code (DW6, P-319's guard pattern). Every value here is a test fixture (1234 cents and
// the like), never an ESDC value; samples/lmia-rules.json holds the cited values of the r198 evidence file (R1.98). Rules only, no AI (US$0).
//   zsh studio/tools/isolated.sh runtime_cs98r 4436 start && tsx studio/tests/check_cs98r_lmia_rules.ts 4436 xr_studio_runtime_cs98r
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TABLES as RULE_TABLES, type RuleFile, type SourceRef } from "../contracts/library-corporate-rules.ts";
import { corporateRulesOf, corporateRulesWords, ruleAt, type SnapRules } from "../engine/corporate-rules.ts";
import { sourceEveryNumber } from "./fixtures/source-every-number.cjs";

const PORT = Number(process.argv[2] ?? 4436), DB = process.argv[3] ?? "xr_studio_runtime_cs98r";
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j };
};
const BIN = "/opt/homebrew/opt/postgresql@18/bin";
const as = (role: string, q: string, db = DB) => execFileSync(join(BIN, "psql"), [`postgresql://${role}@127.0.0.1:54329/${db}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => as("xr_studio", q);
const fails = (role: string, q: string) => { try { as(role, q); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
const words = (r: { body: any }) => String(r.body?.detail ?? r.body?.message ?? "");

// The fixture: test values (never ESDC's), applying to the LMIA combination and to wp.family (whose case flow AS-1g proves).
const KEY = "cs98r.test_rules", LM = "lm.high_wage", WP = "wp.family", OFFICER = "user-O";
const TABLES = ["corp_rule_wage_threshold", "corp_rule_prevailing_wage", "corp_rule_advertising", "corp_rule_restriction", "corp_rule_validity", "corp_rule_reference_list"];
const CITE = { url: "https://example.org/test-page", page: "Test section 1", quote: "Test words (fixture): the threshold is stated here.", date: "2026-12-01" };
const rules = (cents = 1234, applies = [LM, WP]) => ({
  key: KEY, label: "CS-98r test rules", note: "Test fixture (not ESDC values).",
  wage_thresholds: [{ applies_to: applies, effective_from: "2026-01-01", region: "ON", hourly_cents: cents, currency: "CAD", source_ref: CITE }, { applies_to: applies, effective_from: "2026-01-01", region: "BC", hourly_cents: null, currency: "CAD", source_ref: "Sample" }],
  advertising: [{ applies_to: applies, effective_from: "2026-01-01", channel_requirement: "REQUIRED", channel_kind: "test_channel", min_consecutive_days: 11, window_days: 22, stays_active_until_decision: true, source_ref: "Sample" }],
  restrictions: [{ applies_to: [LM], effective_from: "2026-01-01", kind: "LOW_WAGE_CAP", region: null, occupation_or_sector: "test_sector", exemptions: null, cap_share_percent: 12.5, small_employer_threshold: 3, source_ref: { none_published: "Test fixture: nothing published for this test sector." } }],
  validity: [{ applies_to: applies, effective_from: "2026-01-01", length: 7, unit: "MONTHS", reminder_days: [30, 5], source_ref: "Sample" }],
  reference_lists: [{ applies_to: applies, effective_from: "2026-01-01", list: "REGION", code: "ON", label: "Test region", flags: null, source_ref: "Sample" }],
});
const propose = (r: unknown, actor = "user-A") => call("POST", "/library/corporate-rules", { rules: r, reason: "Test: import the CS-98r test rules." }, actor);
const approve = (id: string, actor = "user-B") => call("POST", `/library/changes/${id}/approve`, { note: "Second person (CS-98r check)." }, actor);
async function release(id: string) {
  await sourceEveryNumber(PORT, id);
  await call("POST", `/combinations/${id}/submit`, {});
  const review = (await call("GET", `/combinations/${id}/review`)).body;
  const sme = ((review.submission?.changeSummary ?? []) as any[]).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
  if (sme.length) await call("POST", `/combinations/${id}/signoff`, { items: sme, action: "signed" }, "user-C");
  return call("POST", `/combinations/${id}/approve`, {}, "user-B");
}
const latest = (id: string) => sql(`select coalesce(max(id::text || '|' || sha256), '|') from config_release where combination_id='${id}' and version = (select max(version) from config_release where combination_id='${id}')`).split("|");
const rulesIn = (releaseId: string) => JSON.parse(sql(`select coalesce(snapshot->'corporate_rules', 'null') from config_release where id='${releaseId}'`)) as SnapRules[] | null;
/** Advisory locks in this database: [held, waiting]. The race tests wait on these, never on a fixed time (LR-151). */
const advisory = () => sql(`select count(*) filter (where granted) || '|' || count(*) filter (where not granted) from pg_locks where locktype = 'advisory' and database = (select oid from pg_database where datname = current_database())`).split("|").map(Number);
async function until(what: string, ready: () => boolean, tries = 3000) {
  for (let i = 0; i < tries; i++) { if (ready()) return; await new Promise((res) => setImmediate(res)); }
  throw new Error(`Gave up waiting: ${what}`);
}
const stored = () => sql(`select import_sha256 from corp_rule_set where key='${KEY}'`);
const storedOn = () => sql(`select w.hourly_cents from corp_rule_wage_threshold w join corp_rule_set s on s.id = w.set_id where s.key='${KEY}' and w.region='ON'`);
const onTario = (rs: SnapRules[] | null, day = "2026-06-01") => ruleAt(rs, "wage_thresholds", (r) => r.region === "ON", day)?.hourly_cents;

(async () => {
  const served = (await call("GET", "/session")).body?.workspace?.id;
  const inDb = (() => { try { return sql(`select id from workspace where id='${served}'`); } catch { return ""; } })();
  if (!served || !inDb) { console.error(`STOP  the database ${DB} is not the one the server on port ${PORT} uses. Pass the copy's database: tsx <check> ${PORT} xr_studio_<name>.`); process.exit(2); }

  // DW7. The migration, measured right after its own migration on a scratch database (rev 16.7, Amendment 6): never assumed
  // to be the newest.
  {
    const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), NEW = "20261208230000_shared__cs98r_rule_tables";
    const SCR = `xr_studio_cs98r_mig_${process.pid}`, PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
    const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort(), before = all.filter((d) => d < NEW), after = all.filter((d) => d > NEW);
    const run = (d: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${SCR}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "pipe", "pipe"] });
    const on = (q: string) => as("xr_studio", q, SCR);
    execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", SCR], { stdio: "ignore" }); execFileSync(join(BIN, "createdb"), [...PG, SCR]);
    try {
      ok(`CS-98r DW7 pass (migration): its own stamp, later than every one before it (newest before: ${before.at(-1)})`, all.includes(NEW) && before.every((d) => d < NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
      for (const d of before) run(d);
      ok("CS-98r DW7 fail (migration): before it, no corp_rule_ table or function exists", on(`select count(*) from pg_class where relname like 'corp_rule_%'`) === "0" && on(`select count(*) from pg_proc where proname like 'corp_rule_%'`) === "0");
      run(NEW);
      ok("CS-98r DW7 pass (migration): right after it, the six rule tables carry their cited-or-Sample checks; xr_app may select but not insert", on(`select count(*) from pg_constraint where conname like 'corp_rule_%_cited'`) === "6"
        && on(`select string_agg(has_table_privilege('xr_app', t, 'SELECT')::text || has_table_privilege('xr_app', t, 'INSERT')::text, ',') from unnest(array['corp_rule_set','${TABLES.join("','")}']) t`) === Array(7).fill("truefalse").join(","));
      ok("CS-98r DW7 pass (migration): every function it adds is named corp_rule_*", on(`select string_agg(proname, ',') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'corp_rule%'`) === "corp_rule_cited");
      ok("CS-98r DW7 fail (migration): it does not apply twice", (() => { try { run(NEW); return false; } catch (e) { return /already exists/.test(String((e as { stderr?: Buffer }).stderr)); } })());
      for (const d of after) run(d);
      mkdirSync(join(STUDIO, "var"), { recursive: true });
      const cfg = join(STUDIO, "var", `cs98r-${process.pid}.config.ts`);
      writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(join(STUDIO, "prisma", "schema"))}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: "postgresql://xr_studio@127.0.0.1:54329/${SCR}" } });\n`);
      const r = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", join(STUDIO, "prisma", "schema"), "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
      rmSync(cfg, { force: true });
      ok("CS-98r DW7 pass (migration): migrate diff from every migration to the schema is empty", r.status === 0, `${r.stdout}${r.stderr}`.slice(-400));
    } finally { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", SCR]); }
  }

  sql(`delete from corp_rule_set where key like 'cs98r.%' or key = 'corporate_rules.lmia'`);   // platform-wide rows the demo reset does not touch
  await call("POST", "/demo/reset", { confirm: "RESET" });
  const l = await call("POST", "/demo/load", {});
  if (l.status >= 300) { console.error("STOP  the sample did not load", l.body); process.exit(2); }
  const lm = sql(`select id from combination where combination_key='${LM}'`), wp = sql(`select id from combination where combination_key='${WP}'`);
  const other = sql(`select id from combination where combination_key not in ('${LM}', '${WP}') and retired_at is null order by combination_key limit 1`);
  if (!lm || !wp || !other) { console.error("STOP  the fixture has no lm.high_wage, wp.family or a third combination"); process.exit(2); }
  const otherSha0 = (await call("GET", `/combinations/${other}/config?mode=draft`)).body?.sha256;

  // DW1. A row with neither source_ref nor Sample is refused at import (naming it) and by the database.
  const bare = rules(); delete (bare.wage_thresholds[1] as { source_ref?: unknown }).source_ref;
  let r = await propose(bare);
  ok("CS-98r DW1 fail (uncited): a row with neither source_ref nor Sample is refused (400 RULES_UNCITED) naming its table and row, nothing proposed", r.status === 400 && r.body?.code === "RULES_UNCITED" && /wage_thresholds row 2/.test(words(r)) && sql(`select count(*) from library_change where kind='corporate_rules'`) === "0", [r.status, r.body?.code, words(r)]);
  const half = rules(); (half.wage_thresholds[0] as any).source_ref = { ...CITE, quote: "​" };
  r = await propose(half);
  ok("CS-98r DW1 fail (uncited): a citation with a URL but an invisible quote is no citation (400)", r.status === 400, [r.status, words(r)]);
  const emptyCited = rules(); (emptyCited.wage_thresholds[0] as any).hourly_cents = null;
  r = await propose(emptyCited);
  ok("CS-98r DW1 fail (value): a cited row whose value is empty is refused (only a Sample or none-published row leaves a value not known)", r.status === 400 && /is cited but a value is empty/.test(words(r)), words(r));
  const twice = rules(); twice.wage_thresholds.push({ ...twice.wage_thresholds[0], effective_from: "2026-06-01", source_ref: "Sample" } as never);
  r = await propose(twice);
  ok("CS-98r DW1 fail (BR-5): two threshold rows for one province current on one day are refused", r.status === 400 && /same rule for one combination on one day/.test(words(r)), words(r));
  const cased = rules(); cased.wage_thresholds[1] = { ...cased.wage_thresholds[1], region: "on" };
  r = await propose(cased);
  ok("CS-98r DW1 fail (BR-5, breaker m1): ON and on are one province: two current rows are refused", r.status === 400 && /same rule for one combination on one day/.test(words(r)), words(r));
  const userinfo = await Promise.all(["https://canada.ca@evil.example/x", "https://localhost.:1/x"].map((url) => { const g = rules(); (g.wage_thresholds[0] as any).source_ref = { ...CITE, url }; return propose(g); }));
  ok("CS-98r DW1 fail (citation, breaker m2): a URL with a user name before the host, or a bare host with a port, is refused (400 each)", userinfo.every((x) => x.status === 400), userinfo.map((x) => x.status));
  const narrow = rules(); narrow.advertising[0] = { ...narrow.advertising[0], min_consecutive_days: 90, window_days: 10 };
  r = await propose(narrow);
  ok("CS-98r DW1 fail (shape, breaker m4): 90 consecutive days inside a 10-day window are refused", r.status === 400 && /do not fit inside its window/.test(words(r)), words(r));
  const nowhere = rules(1234, ["lm.nowhere"]);
  r = await propose(nowhere);
  ok("CS-98r DW1 fail (combination): rules naming a combination that does not exist are refused (400 RULES_COMBINATION)", r.status === 400 && r.body?.code === "RULES_COMBINATION", words(r));
  const set = sql(`insert into corp_rule_set (id, key, label, import_sha256, imported_by) values (gen_random_uuid(), 'cs98r.db', 'x', 'x', 'x') returning id`).split("\n")[0];
  const row = (cols: string, vals: string) => fails("xr_studio", `insert into corp_rule_wage_threshold (id, set_id, position, applies_to, effective_from, region, currency, hourly_cents${cols}) values (gen_random_uuid(), '${set}', 0, '{x}', '2026-01-01', 'ON', 'CAD', 1${vals})`);
  ok("CS-98r DW1 fail (database): a row neither cited nor Sample nor none published is refused by its table's check", /corp_rule_wage_threshold_cited/.test(row("", "")));
  ok("CS-98r DW1 fail (database): a URL without a quote, or a none-published row with a blank reason, is refused", /_cited/.test(row(", citation_url, citation_date", ", 'https://example.org/x', '2026-01-01'")) && /_cited/.test(row(", none_published, none_published_reason", ", true, ' '")));
  ok("CS-98r DW1 fail (database): a row both cited and Sample is refused (exactly one)", /_cited/.test(row(", citation_url, citation_quote, citation_date, sample", ", 'https://example.org/x', 'Test words.', '2026-01-01', true")));
  ok("CS-98r DW1 pass (database): the same row labelled Sample, or cited with URL, quote and date, is accepted", row(", sample", ", true") === "" && row(", citation_url, citation_quote, citation_date", ", 'https://example.org/x', 'Test words.', '2026-01-01'") === "");

  // The write wall (P-588 (1)): the app role reads the rule tables and cannot write them; the named bypass role can.
  ok("CS-98r pass (wall): the app role xr_app reads every rule table", fails("xr_app", ["corp_rule_set", ...TABLES].map((t) => `select count(*) from ${t};`).join(" ")) === "");
  const denied = [`insert into corp_rule_set (id, key, label, import_sha256, imported_by) values (gen_random_uuid(), 'cs98r.app', 'x', 'x', 'x')`, ...TABLES.map((t) => `update ${t} set position = 1`), ...TABLES.map((t) => `delete from ${t}`), `truncate corp_rule_wage_threshold`].map((q) => fails("xr_app", q));
  ok("CS-98r fail (wall): the app role cannot insert, update, delete or truncate a rule table (permission denied)", denied.every((e) => /permission denied/.test(e)), denied.filter((e) => !/permission denied/.test(e)).map((e) => e.slice(0, 80)));
  ok("CS-98r pass (wall): only the named bypass role writes them (the app reaches it by SET ROLE, as asBypass does)", fails("xr_app", `set role xr_staff_bypass; update corp_rule_set set label = 'by bypass' where key = 'cs98r.db'`) === "");
  sql(`delete from corp_rule_set where key = 'cs98r.db'`);

  // DW5. Only an author proposes; the proposer cannot approve; a second person's approval writes the rows (one audit line each).
  r = await propose(rules(), "user-O");
  ok("CS-98r DW5 fail (duty): a firm's case officer cannot propose rules (403), nothing proposed", r.status === 403 && sql(`select count(*) from library_change where kind='corporate_rules'`) === "0", [r.status, words(r)]);
  r = await propose(rules());
  const id1 = r.body?.id;
  ok("CS-98r DW5 pass: the author's import waits for a second person; nothing written yet", r.status === 201 && sql(`select status from library_change where id='${id1}'`) === "WAITING" && sql(`select count(*) from corp_rule_set where key='${KEY}'`) === "0", [r.status, words(r)]);
  const self = await approve(id1, "user-A");
  ok("CS-98r DW5 fail: the proposer cannot approve their own import; nothing written", self.status >= 400 && sql(`select count(*) from corp_rule_set where key='${KEY}'`) === "0", [self.status, words(self)]);
  r = await approve(id1);
  ok("CS-98r DW5 pass: a second person's approval writes every row (2 thresholds, 1 advertising, 1 restriction, 1 validity, 1 list entry)", r.status < 300 && sql(`select (select count(*) from corp_rule_wage_threshold) || ',' || (select count(*) from corp_rule_advertising) || ',' || (select count(*) from corp_rule_restriction) || ',' || (select count(*) from corp_rule_validity) || ',' || (select count(*) from corp_rule_reference_list)`) === "2,1,1,1,1", [r.status, words(r)]);
  ok("CS-98r DW5 pass: one proposed and one approved audit line for the import", sql(`select string_agg(action || ':' || n, ',' order by action) from (select action, count(*) n from audit_event where entity='corporate rules' and entity_key='${KEY}' group by action) x`) === "approved:1,proposed:1");
  const listed = (await call("GET", "/library/corporate-rules", undefined, "user-B")).body?.sets?.find((x: any) => x.key === KEY);
  ok("CS-98r pass (list): the library lists the rows back in the file's shape (cited, Sample and none published as imported)", listed?.wage_thresholds?.[0]?.source_ref?.quote === CITE.quote && listed?.wage_thresholds?.[1]?.source_ref === "Sample" && listed?.wage_thresholds?.[1]?.hourly_cents === null && /nothing published/.test(listed?.restrictions?.[0]?.source_ref?.none_published ?? ""), listed?.wage_thresholds);

  // DW2. The snapshot carries the tables; the release freezes them; the hash changes with one value; others keep theirs.
  const draft1 = (await call("GET", `/combinations/${lm}/config?mode=draft`)).body;
  ok("CS-98r DW2 pass (snapshot): lm.high_wage's draft carries corporate_rules with its own rows (the low-wage cap applies to it only)", draft1?.snapshot?.corporate_rules?.[0]?.key === KEY && draft1.snapshot.corporate_rules[0].restrictions.length === 1, draft1?.snapshot?.corporate_rules);
  const wpDraft = (await call("GET", `/combinations/${wp}/config?mode=draft`)).body?.snapshot?.corporate_rules?.[0];
  ok("CS-98r DW2 pass (applies_to): wp.family carries only the rows that name it (no low-wage cap)", wpDraft?.restrictions?.length === 0 && wpDraft?.wage_thresholds?.length === 2);
  ok("CS-98r DW2 fail (no rows): a combination no row names writes no corporate_rules key, and its fingerprint is unchanged", !("corporate_rules" in ((await call("GET", `/combinations/${other}/config?mode=draft`)).body?.snapshot ?? {})) && (await call("GET", `/combinations/${other}/config?mode=draft`)).body?.sha256 === otherSha0);
  const line = ((await call("GET", `/combinations/${lm}`)).body?.draft?.changes ?? []).filter((x: any) => x.kind === "Corporate rules");
  ok("CS-98r DW2 pass (review): the release names the rules once, in words with each value's source, for the expert's sign-off", line.length === 1 && line[0].needs_sme && /wage threshold ON from 2026-01-01: 1234 cents an hour CAD \[https:\/\/example\.org\/test-page/.test(line[0].label) && /BC .*not known CAD \[Sample\]/.test(line[0].label), line);
  // Before its set-up (CS-98r-2, at the end of this check) lm.high_wage has no line, so it is refused "Nothing to release
  // yet"; the release of the tables is proven here on wp.family, which the same rows name.
  const lmRel = await release(lm);
  ok("CS-98r DW2 (before its set-up): lm.high_wage with no line is refused as \"Nothing to release yet\"; its draft carries the tables", lmRel.status === 409 && /Nothing to release yet/.test(words(lmRel)), [lmRel.status, words(lmRel)]);
  const [wp0, wpSha0] = latest(wp);
  r = await release(wp);
  const [wp1, wpSha1] = latest(wp);
  ok("CS-98r DW2 pass (release 1): wp.family's release carries the tables, and its fingerprint differs from the release before", r.status < 300 && wp1 !== wp0 && wpSha1 !== wpSha0 && onTario(rulesIn(wp1)) === 1234 && rulesIn(wp0) === null, [r.status, words(r)]);
  ok("CS-98r DW2 pass (release 1): the import is released with it", sql(`select status from library_change where id='${id1}'`) === "RELEASED");
  r = await propose(rules());
  ok("CS-98r DW2 fail (same file): importing the same rules again changes nothing (409), so the hash is stable", r.status === 409 && /already in the library exactly/.test(words(r)), [r.status, words(r)]);

  // DW3. A case opened on wp.family after its release 1 is pinned to it; one threshold changes in release 2; the case keeps release 1's.
  const open = await call("POST", "/runtime/cases", { combinationId: wp, reference: `CS98R-${Date.now()}`, clientActor: "user-Q", principal: { displayName: "Sample Applicant A" } }, OFFICER);
  const caseId = open.body?.id ?? open.body?.case?.id;
  const pin = () => sql(`select config_release_id from pack_work_pin where case_id='${caseId}' order by revision desc limit 1`);
  ok("CS-98r DW3 pass (pin): a case opened after release 1 is pinned to it, whose ON threshold reads 1234", !!caseId && pin() === wp1 && onTario(corporateRulesOf({ corporate_rules: rulesIn(wp1) ?? undefined })) === 1234, [r.status, open.status, words(open)]);
  r = await propose(rules(1235));
  r = r.status < 300 ? await approve(r.body.id) : r;
  const draft2 = (await call("GET", `/combinations/${wp}/config?mode=draft`)).body;
  ok("CS-98r DW2 fail (one value): one threshold 1234 → 1235 cents changes the draft's fingerprint from release 1's", r.status < 300 && !!draft2?.sha256 && draft2.sha256 !== wpSha1 && onTario(draft2?.snapshot?.corporate_rules) === 1235, [r.status, words(r)]);
  const pub = (await call("GET", `/combinations/${wp}/config?mode=published`)).body;
  ok("CS-98r DW3 fail (published view): 1235 approved but not released does not reach the published view; it still reads release 1's 1234", onTario(pub?.snapshot?.corporate_rules) === 1234 && pub?.release?.sha256 === wpSha1, pub?.release?.sha256);
  r = await release(wp);
  const [wp2] = latest(wp);
  ok("CS-98r DW3 pass (release 2): release 2 carries 1235", r.status < 300 && wp2 !== wp1 && onTario(rulesIn(wp2)) === 1235, [r.status, words(r)]);
  ok("CS-98r DW3 pass (AG-17-5, P-496 (1)): the case is still pinned to release 1, whose ON threshold still reads 1234", pin() === wp1 && onTario(corporateRulesOf({ corporate_rules: rulesIn(pin()) ?? undefined })) === 1234);
  const prep1 = await call("GET", `/runtime/cases/${caseId}/prepare`, undefined, OFFICER);
  sql(`update config_release set snapshot = jsonb_set(snapshot, '{corporate_rules,0,wage_thresholds,0,hourly_cents}', '1299') where id='${wp1}'`);
  const prep2 = await call("GET", `/runtime/cases/${caseId}/prepare`, undefined, OFFICER);
  sql(`update config_release set snapshot = jsonb_set(snapshot, '{corporate_rules,0,wage_thresholds,0,hourly_cents}', '1234') where id='${wp1}'`);
  ok("CS-98r DW3 pass/fail (pinned copy): the case prepares from release 1, and release 1's threshold edited underneath its fingerprint is refused (409)", prep1.status < 300 && prep2.status === 409 && /no longer matches its fingerprint/.test(words(prep2)), [prep1.status, prep2.status, words(prep2)]);

  // Review I-1: an approved import holds its key until a release carries it; its proposer can withdraw it, and the rules it
  // replaced come back, so a key is never locked for good (lm.high_wage cannot release on main today).
  {
    let x = await propose(rules(1240)); const held = x.body?.id; await approve(held);
    x = await propose(rules(1241));
    ok("CS-98r I-1 fail (held key): while an approved import waits for a release, the next import is refused (409 RULES_AWAIT_RELEASE) naming the release", x.status === 409 && x.body?.code === "RULES_AWAIT_RELEASE" && /proposer withdraws it/.test(words(x)), [x.status, words(x)]);
    let wd = await call("POST", `/library/changes/${held}/withdraw`, { note: "Test: not mine (CS-98r)." }, "user-B");
    ok("CS-98r I-1 fail (withdraw approved): another person cannot withdraw it (403); it stays applied", wd.status === 403 && sql(`select status from library_change where id='${held}'`) === "APPROVED" && storedOn() === "1240", [wd.status, words(wd)]);
    wd = await call("POST", `/library/changes/${held}/withdraw`, { note: "Test: 1240 was a typo (CS-98r)." });
    const back = (await call("GET", `/combinations/${wp}/config?mode=draft`)).body;
    ok("CS-98r I-1 pass (withdraw approved): its proposer withdraws it; release 2's 1235 comes back, and the draft's fingerprint is release 2's again", wd.status < 300 && sql(`select status from library_change where id='${held}'`) === "WITHDRAWN" && storedOn() === "1235" && back?.sha256 === latest(wp)[1], [wd.status, words(wd), storedOn()]);
    x = await propose(rules(1241));
    ok("CS-98r I-1 pass (never locked): after the withdraw, the corrected import waits (201)", x.status === 201, [x.status, words(x)]);
    // Review I-3: the approval checks again that the stored set is the one the proposal saw.
    const was = stored(); sql(`update corp_rule_set set import_sha256 = 'changed-under-the-proposal' where key='${KEY}'`);
    const late = await approve(x.body?.id);
    sql(`update corp_rule_set set import_sha256 = '${was}' where key='${KEY}'`);
    ok("CS-98r I-3 fail (recheck): rules changed in the library after the proposal are not applied at approval (409 Changed since); it still waits", late.status === 409 && /changed in the library after the import was proposed/.test(words(late)) && sql(`select status from library_change where id='${x.body?.id}'`) === "WAITING" && storedOn() === "1235", [late.status, words(late)]);
    await call("POST", `/library/changes/${x.body?.id}/withdraw`, { note: "Test: withdrawn (CS-98r)." });
  }

  // Review I-2: BR-5 across files: another set cannot make a second row current for one rule on one day.
  {
    const otherSet = (region: string) => ({ ...rules(2222, [WP]), key: "cs98r.other_rules", label: "CS-98r other rules", wage_thresholds: [{ applies_to: [WP], effective_from: "2026-03-01", region, hourly_cents: 2222, currency: "CAD", source_ref: "Sample" }], advertising: [], restrictions: [], validity: [], reference_lists: [] });
    let x = await propose(otherSet("ON"));
    ok("CS-98r I-2 fail (BR-5 across files): a second set's ON threshold for wp.family current on a day the first set's is refused (400), naming the other set", x.status === 400 && /"cs98r\.test_rules"'s wage_thresholds row 1 are the same rule/.test(words(x)), [x.status, words(x)]);
    x = await propose(otherSet("QC"));
    ok("CS-98r I-2 pass (BR-5 across files): the same set for another province waits (201)", x.status === 201, [x.status, words(x)]);
    if (x.body?.id) await call("POST", `/library/changes/${x.body.id}/withdraw`, { note: "Test: withdrawn (CS-98r)." });
    const two: SnapRules[] = [{ key: "a", label: "a", sha256: "a", wage_thresholds: [{ applies_to: [WP], effective_from: "2026-01-01", region: "ON", hourly_cents: 1, currency: "CAD", source_ref: "Sample" }], prevailing_wages: [], advertising: [], restrictions: [], validity: [], reference_lists: [] }, { key: "b", label: "b", sha256: "b", wage_thresholds: [{ applies_to: [WP], effective_from: "2026-01-01", region: "ON", hourly_cents: 2, currency: "CAD", source_ref: "Sample" }], prevailing_wages: [], advertising: [], restrictions: [], validity: [], reference_lists: [] }];
    ok("CS-98r I-2 fail (ruleAt): two current rows for one rule are never read by picking one (an error, not a silent first)", (() => { try { onTario(two); return false; } catch (e) { return /Two wage_thresholds rows are current/.test(String(e)); } })());
  }

  // Review I-3: a release built its snapshot before its transaction; the rules changing in that window (a withdraw or
  // another apply, both under the key's lock) refuse the release, on the combination's release and on the shared release.
  for (const via of ["combination", "shared"] as const) {
    const cents = via === "combination" ? 1236 : 1237;
    const x = await propose(rules(cents)); const id = x.body?.id; await approve(id);
    await sourceEveryNumber(PORT, wp); await call("POST", `/combinations/${wp}/submit`, {});
    const sme = (((await call("GET", `/combinations/${wp}/review`)).body?.submission?.changeSummary ?? []) as any[]).filter((y) => y.needs_sme).map((y) => `${y.kind}|${y.key}`);
    if (sme.length) await call("POST", `/combinations/${wp}/signoff`, { items: sme, action: "signed" }, "user-C");
    const was = stored(), [relBefore] = latest(wp);
    const changes = via === "shared" ? (await call("GET", "/draft", undefined, "user-B")).body?.changes : undefined;
    const go = () => (via === "combination" ? call("POST", `/combinations/${wp}/approve`, {}, "user-B") : call("POST", "/pack/release", { expectedChanges: changes }, "user-B"));
    const holder = spawn(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-X", "-q"], { stdio: ["pipe", "ignore", "ignore"] });
    holder.stdin.write(`select pg_advisory_lock(hashtext('corporate_rules:${KEY}'));\n`);
    await until("the holder has the key's lock", () => advisory()[0] >= 1);
    const pending = go();
    await until("the release has built its snapshot and waits for the key's lock", () => advisory()[1] >= 1);
    sql(`update corp_rule_set set import_sha256 = 'changed-under-the-release' where key='${KEY}'`);
    holder.stdin.write("select pg_advisory_unlock_all();\n\\q\n"); holder.stdin.end();
    const raced = await pending;
    ok(`CS-98r I-3 fail (release race, ${via} release): rules changed after the release built its snapshot refuse it (409 RULES_CHANGED), nothing released`, raced.status === 409 && /corporate rules "cs98r\.test_rules" changed while/.test(words(raced)) && latest(wp)[0] === relBefore && sql(`select status from library_change where id='${id}'`) === "APPROVED", [raced.status, words(raced)]);
    sql(`update corp_rule_set set import_sha256 = '${was}' where key='${KEY}'`);
    const again = await go();
    ok(`CS-98r I-3 pass (release race, ${via} release): with the rules as the snapshot saw them, the release goes through and carries ${cents}`, again.status < 300 && onTario(rulesIn(latest(wp)[0])) === cents && sql(`select status from library_change where id='${id}'`) === "RELEASED", [again.status, words(again)]);
  }

  // Breaker R2-M1: a withdraw puts back the rules it replaced only when they clash with no file approved since (BR-5 across
  // files); R2-m1: two clashing files approved at the same moment never both apply (one lock for every rule write).
  {
    const pe = (key: string, cents: number, from: string, to?: string) => ({ key, label: `CS-98r ${key}`, wage_thresholds: [{ applies_to: [WP], effective_from: from, ...(to ? { effective_to: to } : {}), region: "PE", hourly_cents: cents, currency: "CAD", source_ref: "Sample" }] });
    let now: SnapRules[] | undefined;
    const draft = async () => { now = (await call("GET", `/combinations/${wp}/config?mode=draft`)).body?.snapshot?.corporate_rules; };
    const peOn = (day: string) => ruleAt(corporateRulesOf({ corporate_rules: now }), "wage_thresholds", (r) => r.region === "PE", day)?.hourly_cents;
    let x = await propose(pe("cs98r.r2a", 500, "2026-01-01")); await approve(x.body?.id);
    const relA = await release(wp);
    x = await propose(pe("cs98r.r2a", 500, "2026-01-01", "2026-03-01")); const v2 = x.body?.id; const a2 = await approve(v2);
    x = await propose(pe("cs98r.r2b", 600, "2026-03-01")); const b = x.body?.id; const b1 = await approve(b);
    let wd = await call("POST", `/library/changes/${v2}/withdraw`, { note: "Test: v2 was wrong (CS-98r R2)." });
    await draft();
    ok("CS-98r R2-M1 fail (withdraw restores a clash): withdrawing r2a v2 would bring back its open-ended PE row over r2b's from 1 March: refused (409), nothing restored, one PE row current on 1 June", relA.status < 300 && a2.status < 300 && b1.status < 300 && wd.status === 409 && /clash with another file approved since/.test(words(wd)) && sql(`select status from library_change where id='${v2}'`) === "APPROVED" && peOn("2026-06-01") === 600, [relA.status, a2.status, b1.status, wd.status, words(wd)]);
    wd = await call("POST", `/library/changes/${b}/withdraw`, { note: "Test: r2b out first (CS-98r R2)." });
    const wd2 = await call("POST", `/library/changes/${v2}/withdraw`, { note: "Test: v2 was wrong (CS-98r R2)." });
    await draft();
    ok("CS-98r R2-M1 pass (withdraw restores): with r2b withdrawn first, withdrawing r2a v2 brings back its open-ended 500", wd.status < 300 && wd2.status < 300 && peOn("2026-06-01") === 500, [wd.status, wd2.status, words(wd2)]);
    const yt = (key: string, cents: number) => ({ key, label: `CS-98r ${key}`, wage_thresholds: [{ applies_to: [WP], effective_from: "2026-01-01", region: "YT", hourly_cents: cents, currency: "CAD", source_ref: "Sample" }] });
    const ra = (await propose(yt("cs98r.race_a", 700))).body?.id, rb = (await propose(yt("cs98r.race_b", 800))).body?.id;
    const both = await Promise.all([approve(ra), approve(rb)]);
    const applied = Number(sql(`select count(*) from corp_rule_set where key in ('cs98r.race_a','cs98r.race_b')`));
    ok("CS-98r R2-m1 fail/pass (approvals at the same moment): of two clashing files approved together, one applies (201) and the other is refused (409) and still waits", both.map((y) => y.status).sort().join(",") === "201,409" && applied === 1, [both.map((y) => [y.status, words(y)]), applied]);
    for (const id of [ra, rb]) await call("POST", `/library/changes/${id}/withdraw`, { note: "Test: withdrawn (CS-98r R2)." });
    // Reviewer R2-I-1: the release is the last door: two current rows for one rule written underneath every check (here by
    // SQL) refuse the release, so no pinned case ever reads a release that ruleAt cannot answer.
    const [relBefore] = latest(wp);
    sql(`insert into corp_rule_wage_threshold (id, set_id, position, applies_to, effective_from, region, currency, sample) select gen_random_uuid(), set_id, 99, applies_to, effective_from, region, currency, true from corp_rule_wage_threshold w join corp_rule_set s on s.id = w.set_id where s.key = 'cs98r.r2a' limit 1`);
    const clashRel = await release(wp);
    ok("CS-98r R2-I-1 fail (release with two current rows): a release whose rules hold two current PE rows for wp.family on one day is refused (409 RULES_INVALID), nothing released", clashRel.status === 409 && /same rule/.test(words(clashRel)) && latest(wp)[0] === relBefore, [clashRel.status, words(clashRel)]);
    sql(`delete from corp_rule_wage_threshold where position = 99 and set_id = (select id from corp_rule_set where key = 'cs98r.r2a')`);
  }

  // DW4. ruleAt never reads a row outside its dates (BR-5).
  const dated: SnapRules[] = [{ key: "t", label: "t", sha256: "t", wage_thresholds: [{ applies_to: [WP], effective_from: "2026-01-01", effective_to: "2026-07-01", region: "ON", hourly_cents: 1, currency: "CAD", source_ref: "Sample" }, { applies_to: [WP], effective_from: "2026-07-01", region: "ON", hourly_cents: 2, currency: "CAD", source_ref: "Sample" }], prevailing_wages: [], advertising: [], restrictions: [], validity: [], reference_lists: [] }];
  ok("CS-98r DW4 pass (BR-5): on a day inside each row's dates, ruleAt gives that row (1 before 1 July, 2 from it)", onTario(dated, "2026-03-01") === 1 && onTario(dated, "2026-07-01") === 2);
  ok("CS-98r DW4 fail (BR-5): before the first row's effective_from, or with no rules, ruleAt gives no row", ruleAt(dated, "wage_thresholds", () => true, "2025-12-31") === null && ruleAt(corporateRulesOf({}), "wage_thresholds", () => true, "2026-03-01") === null);
  // Copilot on #6003: the Review words are never cut, so the expert's sign-off covers every row of a long file.
  const long: SnapRules = { key: "l", label: "Long", sha256: "l", wage_thresholds: [], prevailing_wages: [], advertising: [], restrictions: [], validity: [], reference_lists: Array.from({ length: 200 }, (_, n) => ({ applies_to: [WP], effective_from: "2026-01-01", list: "REGION" as const, code: `R${n}`, label: `Sample region number ${n} with a long name`, flags: null, source_ref: "Sample" as const })) };
  const longWords = corporateRulesWords(long);
  ok("CS-98r fail/pass (sign-off words, long file): a 200-row file's Review words name its last row and every row (never cut at a length)", longWords.length > 4000 && /region list: R199 "Sample region number 199/.test(longWords) && (longWords.match(/region list: R\d+/g) ?? []).length === 200, longWords.length);

  sql(`delete from corp_rule_set where key like 'cs98r.%'`);   // the fixture's rows would make the Sample file's ON row a second current row (I-2)
  // R1.98: the file itself imports whole, every rule value cited from ESDC's pages as read by the r198 evidence lane on
  // 6 Dec 2026 (product/evidence/r198-lmia-values-2026-12-06.md); only the region list (geography) stays Sample.
  type File = RuleFile;
  type Ex = Record<string, string | number | boolean>;
  type Cite = { url: string; page?: string; quote: string; date: string };
  const cite = (s: SourceRef): Cite | null => (s && s !== "Sample" && "url" in s ? s : null);
  const clone = (f: File): File => JSON.parse(JSON.stringify(f)) as File;
  const ex = (x: { exemptions: Ex | null }): Ex => x.exemptions ?? {};
  const omit = (o: Ex, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
  const sampleFile = JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "lmia-rules.json"), "utf8")) as File;
  type AnyRow = { t: (typeof RULE_TABLES)[number]; row: { applies_to: string[]; source_ref?: SourceRef; list?: string } };
  const allRows = (f: File): AnyRow[] => RULE_TABLES.flatMap((t) => (f[t] as AnyRow["row"][]).map((row) => ({ t, row })));
  const sampled = allRows(sampleFile).filter((x) => x.row.source_ref === "Sample");
  r = await propose(sampleFile);
  ok("R1.98 pass (cited file): samples/lmia-rules.json is proposed whole, its Sample rows counted", r.status === 201 && new RegExp(`${sampled.length} of ${allRows(sampleFile).length} rows Sample`).test(r.body?.label ?? ""), [r.status, words(r)]);
  if (r.body?.id) await call("POST", `/library/changes/${r.body.id}/withdraw`, { note: "Test: withdrawn (CS-98r)." });
  ok("R1.98 pass (cited file): only the region list (geography) is Sample; every rule table row is cited", sampled.length > 0 && sampled.every((x) => x.t === "reference_lists" && x.row.list === "REGION"), sampled.filter((x) => x.row.list !== "REGION").slice(0, 3));
  const f30 = (f: File) => new Set(f.restrictions.filter((x) => x.kind === "REFUSAL_TO_PROCESS").map((x) => x.region)).size === 30;
  const EVIDENCE = readFileSync(join(import.meta.dirname, "..", "..", "..", "product", "evidence", "r198-lmia-values-2026-12-06.md"), "utf8");
  const sid = new Map([...EVIDENCE.matchAll(/^\| (S\d) \| [^|]+\| (https:\/\/\S+) \|/gm)].map((m) => [m[2], m[1]]));
  // The quote sits, in quotation marks (Copilot on #6286), on an evidence line naming the row's own page; where the line tags it ("…" (S2)), that tag.
  const onItsPage = (s: Cite) => EVIDENCE.split("\n").some((l) => { if (!l.includes(`"${s.quote}"`) || !new RegExp(`\\b${sid.get(s.url)}\\b`).test(l)) return false; const tag = l.split(`"${s.quote}"`)[1]?.match(/^ \((S\d)/)?.[1]; return !tag || tag === sid.get(s.url); });
  const uncited = (f: File) => allRows(f).filter((x) => x.row.source_ref !== "Sample").filter((x) => { const s = cite(x.row.source_ref); return !s || !/^https:\/\/www\.canada\.ca\/en\/employment-social-development\/services\/foreign-workers\//.test(s.url) || !EVIDENCE.includes(s.url) || s.date !== "2026-12-06" || !EVIDENCE.includes(s.quote) || s.quote.trim().split(/\s+/).length < 3 || !onItsPage(s) || !s.page; }).map((x) => `${x.t}:${JSON.stringify(x.row.source_ref).slice(0, 80)}`);
  ok("R1.98 pass (sources): every cited row names an ESDC page of the evidence file, a section, the day read (6 Dec 2026) and a quote found word for word in it", uncited(sampleFile).length === 0, uncited(sampleFile).slice(0, 3));
  const planted = clone(sampleFile); (planted.validity[0].source_ref as Cite).quote = "valid for up to 9 months";
  ok("R1.98 fail (sources): a quote that is not in the evidence file is caught by the same check", uncited(planted).length === 1, uncited(planted));
  const moved = clone(sampleFile); (moved.validity[0].source_ref as Cite).url = (moved.wage_thresholds[0].source_ref as Cite).url;
  ok("R1.98 fail (sources): a real quote cited to another page of the evidence file is caught (breaker M1)", uncited(moved).length === 1, uncited(moved));
  // Each threshold equals the evidence file's table (both columns), so a value typed wrong fails here.
  const table = new Map(EVIDENCE.split("\n").map((l) => l.match(/^\| [A-Z][^|]+\| ([A-Z]{2}) \| (\d+\.\d{2}) \| (\d+\.\d{2}) \|$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => [m[1], { now: Math.round(Number(m[2]) * 100), prior: Math.round(Number(m[3]) * 100) }]));
  const wrong = (f: File) => f.wage_thresholds.filter((w) => { const e = table.get(w.region); const cur = w.effective_from === "2026-07-17" && w.effective_to === undefined, old = w.effective_from === "2025-06-27" && w.effective_to === "2026-07-17"; return !e || w.currency !== "CAD" || !(cur || old) || w.hourly_cents !== (cur ? e.now : e.prior); }).map((w) => `${w.region} ${w.effective_from} ${w.hourly_cents}`);
  ok("R1.98 pass (thresholds): 13 provinces and territories × 2 columns, each equal to the evidence table", table.size === 13 && sampleFile.wage_thresholds.length === 26 && wrong(sampleFile).length === 0, [table.size, wrong(sampleFile)]);
  const typo = clone(sampleFile); const onNow = typo.wage_thresholds.find((w) => w.region === "ON" && w.effective_from === "2026-07-17"); if (onNow) onNow.hourly_cents = (onNow.hourly_cents ?? 0) + 1;
  ok("R1.98 fail (thresholds): one cent off on Ontario's current threshold is caught", wrong(typo).length === 1, wrong(typo));
  const gap = clone(sampleFile); const bcNow = gap.wage_thresholds.find((w) => w.region === "BC" && w.effective_from === "2026-07-17"); if (bcNow) bcNow.effective_from = "2026-08-01"; const qc = gap.wage_thresholds.find((w) => w.region === "QC"); if (qc) qc.currency = "USD";
  ok("R1.98 fail (thresholds): a gap in British Columbia's dates and a USD currency are each caught (breaker M1)", wrong(gap).length === 2, wrong(gap));
  // Every other rule value against the evidence file: CMA rates, the 4 / 8 weeks, the 6 months, the 10% cap.
  const cmaRates = new Map([...EVIDENCE.matchAll(/(?:\*\*Refused \(≥ 6\.0\):\*\*|\*\*Not refused \(< 6\.0\):\*\*|·) ([^·*\n]+?) (\d+\.\d)(?= ·| \*\*|\.)/g)].map((m) => [m[1].trim(), Number(m[2])]));
  const weeks = (src: string) => Number(EVIDENCE.match(new RegExp(`"(\\d+) consecutive weeks" \\(${src}\\)`))?.[1]) * 7;
  const quoteOf = (s: SourceRef) => cite(s)?.quote ?? "";
  const offValues = (f: File) => [
    ...f.restrictions.filter((x) => { const rate = cmaRates.get(String(ex(x).cma)); return x.kind === "REFUSAL_TO_PROCESS" && !(rate !== undefined && rate >= 6 && rate === ex(x).unemployment_rate_percent); }).map((x) => `CMA ${ex(x).cma} ${ex(x).unemployment_rate_percent}`),
    ...f.restrictions.filter((x) => x.kind === "REFUSAL_TO_PROCESS" && ex(x).noc_42202 !== (x.effective_from >= "2026-11-06")).map((x) => `NOC 42202 on ${ex(x).cma} from ${x.effective_from}`),
    ...f.advertising.filter((a) => a.min_consecutive_days !== weeks((a.channel_kind ?? "").startsWith("high_wage.") ? "S2" : "S3")).map((a) => `${a.channel_kind} ${a.min_consecutive_days} days`),
    ...f.validity.filter((v) => `valid for up to ${v.length} months` !== quoteOf(v.source_ref) || v.unit !== "MONTHS").map((v) => `validity ${v.length}`),
    ...f.restrictions.filter((x) => x.kind === "LOW_WAGE_CAP" && x.occupation_or_sector === "low_wage.any" && !quoteOf(x.source_ref).includes(`${x.cap_share_percent}% cap`)).map((x) => `cap ${x.cap_share_percent}`),
    ...f.restrictions.filter((x) => x.kind === "LOW_WAGE_CAP" && x.occupation_or_sector !== "low_wage.any" && (x.cap_share_percent !== 20 || !/Cap for low-wage positions/.test(cite(x.source_ref)?.page ?? ""))).map((x) => `cap ${x.occupation_or_sector} ${x.cap_share_percent}`),
    ...f.advertising.filter((a) => a.window_days !== 90).map((a) => `${a.channel_kind} window ${a.window_days}`),
    ...allRows(f).filter((x) => JSON.stringify(x.row.applies_to) !== JSON.stringify(["lm.high_wage"])).map((x) => `${x.t} on ${x.row.applies_to}`),
  ];
  ok("R1.98 pass (values): 30 refused CMAs at their page rate, NOC 42202 exempt only from 6 Nov 2026, 4 / 8 weeks per stream, 6 months, the 10% cap", cmaRates.size === 41 && f30(sampleFile) && offValues(sampleFile).length === 0, [cmaRates.size, offValues(sampleFile).slice(0, 5)]);
  const restriction = (f: File, test: (x: File["restrictions"][number]) => boolean) => { const x = f.restrictions.find(test); if (!x) throw new Error("test fixture: no such restriction row"); return x; };
  const bent = clone(sampleFile);
  ex(restriction(bent, (x) => x.region === "cma.toronto")).unemployment_rate_percent = 5.5;
  ex(restriction(bent, (x) => x.region === "cma.oshawa" && x.effective_from === "2026-10-09")).noc_42202 = true;
  bent.advertising[3].min_consecutive_days = 28; bent.validity[0].length = 12;
  restriction(bent, (x) => x.occupation_or_sector === "naics:23").cap_share_percent = 25; bent.advertising[0].window_days = 120; bent.reference_lists[0].applies_to = ["wp.family"];
  ok("R1.98 fail (values): a wrong CMA rate, NOC 42202 exempt before 6 Nov, 4 weeks on a low-wage row, 12 months, and a 25% sector cap, a 120-day window and a row moved to another combination (breaker M1) are each caught", offValues(bent).length === 7, offValues(bent));
  // Breaker round 2 (M1b): the whole shape, so no row goes missing, moves or changes its dates, exemptions or kind. Each
  // expected entry is the evidence file's (section and date in the comment); the numbers above are read from it directly.
  const LOW_CAP_EXEMPT = { stream: "low_wage", on_farm_primary_agriculture: true, naics_62_caregiving: true, permanent_residence_only: true, short_duration_days_or_less: 120, seasonal_days_or_less: 270 }; // §5 "120 calendar days or less"; "270 calendar days"
  const REFUSAL_EXEMPT = { stream: "low_wage", primary_agriculture: true, naics_23: true, naics_311: true, naics_622: true, naics_623: true, in_home_caregivers: true, duration_days_or_less: 120, permanent_residence_only: true }; // §6 exempt list
  const CAPS = [["low_wage.any", 10, "2026-11-30"], ["naics:23", 20, "2026-11-30"], ["naics:311", 20, "2026-11-30"], ["naics:622", 20, "2026-11-30"], ["naics:623", 20, "2026-11-30"], ["noc:42202", 20, "2026-11-06"]]; // §5, page 2026-11-30; NOC 42202 from 6 Nov
  const KINDS = ["high_wage.job_bank", "high_wage.national", "high_wage.additional", "low_wage.job_bank", "low_wage.underrepresented_1", "low_wage.underrepresented_2"]; // §3: Job Bank + 2 more per stream
  const CMA_CODE: Record<string, string> = {"St. John's": "cma.st_johns", "Halifax": "cma.halifax", "Moncton": "cma.moncton", "Fredericton": "cma.fredericton", "Montréal": "cma.montreal", "Ottawa-Gatineau": "cma.ottawa_gatineau", "Kingston": "cma.kingston", "Belleville-Quinte West": "cma.belleville_quinte_west", "Peterborough": "cma.peterborough", "Oshawa": "cma.oshawa", "Toronto": "cma.toronto", "Hamilton": "cma.hamilton", "St. Catharines-Niagara": "cma.st_catharines_niagara", "Kitchener-Cambridge-Waterloo": "cma.kitchener_cambridge_waterloo", "Brantford": "cma.brantford", "Guelph": "cma.guelph", "London": "cma.london", "Windsor": "cma.windsor", "Barrie": "cma.barrie", "Greater Sudbury": "cma.greater_sudbury", "Regina": "cma.regina", "Saskatoon": "cma.saskatoon", "Lethbridge": "cma.lethbridge", "Calgary": "cma.calgary", "Red Deer": "cma.red_deer", "Edmonton": "cma.edmonton", "Kelowna": "cma.kelowna", "Abbotsford-Mission": "cma.abbotsford_mission", "Vancouver": "cma.vancouver", "Nanaimo": "cma.nanaimo"}; // the region code of each refused CMA (geography: its name in lower case)
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const offShape = (f: File) => {
    const out: string[] = [], refusal = f.restrictions.filter((x) => x.kind === "REFUSAL_TO_PROCESS"), caps = f.restrictions.filter((x) => x.kind === "LOW_WAGE_CAP");
    const refused = [...cmaRates].filter(([, rate]) => rate >= 6).map(([n]) => n);
    for (const n of refused) { const rows = refusal.filter((x) => ex(x).cma === n).map((x) => `${x.effective_from}..${x.effective_to}:${ex(x).noc_42202}`); if (!same(rows, ["2026-10-09..2026-11-06:false", "2026-11-06..2027-01-08:true"])) out.push(`CMA ${n}: ${rows.join(" ") || "missing"}`); } // §6: 9 Oct 2026 – 7 Jan 2027; NOC 42202 from 6 Nov
    if (refusal.length !== refused.length * 2 || new Set(refusal.map((x) => `${x.region}|${ex(x).cma}`)).size !== refused.length) out.push(`refusal rows ${refusal.length}, one region per CMA`);
    refusal.forEach((x) => { if (!same(omit(ex(x), ["cma", "unemployment_rate_percent", "noc_42202"]), REFUSAL_EXEMPT)) out.push(`refusal exemptions of ${ex(x).cma}`); });
    // Fresh reviewer I-1: the key the case side reads (region), no occupation, and the refusal page (S4) on every row.
    refusal.forEach((x) => { if (CMA_CODE[String(ex(x).cma)] !== x.region || x.occupation_or_sector !== null || sid.get(cite(x.source_ref)?.url ?? "") !== "S4") out.push(`refusal row ${x.region} (${ex(x).cma}): code, occupation or page`); });
    if (Object.keys(CMA_CODE).length !== refused.length || refused.some((n) => !CMA_CODE[n])) out.push("CMA codes against the evidence list");
    if (!same(caps.map((x) => [x.occupation_or_sector, x.cap_share_percent, x.effective_from]), CAPS)) out.push("cap rows");
    caps.forEach((x) => { if (x.small_employer_threshold !== 10 || x.effective_to !== undefined || !same(x.exemptions, x.occupation_or_sector === "low_wage.any" ? LOW_CAP_EXEMPT : { stream: "low_wage" })) out.push(`cap ${x.occupation_or_sector}: small employer, dates or exemptions`); }); // §5 fewer than 10 counted as 10
    if (!same(f.advertising.map((a) => [a.channel_kind, a.channel_requirement, a.effective_from, a.effective_to, a.stays_active_until_decision]), KINDS.map((k) => [k, "REQUIRED", k.startsWith("high") ? "2026-11-27" : "2026-11-30", undefined, false]))) out.push("advertising rows"); // S2 2026-11-27, S3 2026-11-30
    if (!same(f.reference_lists.filter((x) => x.list === "CHANNEL_KIND").map((x) => [x.code, x.flags?.stream, x.effective_from]), KINDS.map((k) => [k, k.split(".")[0], k.startsWith("high") ? "2026-11-27" : "2026-11-30"]))) out.push("channel kind list");
    if (!same(f.validity.map((v) => [v.effective_from, v.effective_to, v.length, v.unit]), [["2024-05-01", undefined, 6, "MONTHS"]])) out.push("validity row"); // §8: received as of 1 May 2024
    if (f.reference_lists.filter((x) => x.list === "REGION").length !== 13 || f.prevailing_wages.length !== 0) out.push("region list or prevailing wages");
    return out;
  };
  ok("R1.98 pass (shape): each refused CMA has exactly its two rows (9 Oct – 6 Nov, 6 Nov – 8 Jan), the exemptions, caps, advertising kinds and dates, channel list and validity date as the evidence file says", offShape(sampleFile).length === 0, offShape(sampleFile));
  const N = (edit: (f: File) => void) => { const f = clone(sampleFile); edit(f); return offShape(f).length + uncited(f).length > 0; };
  const refusals = (f: File) => f.restrictions.filter((x) => x.kind === "REFUSAL_TO_PROCESS");
  const caught = [
    N((f) => { f.restrictions = f.restrictions.filter((x) => !(x.region === "cma.toronto" && x.effective_from === "2026-11-06")); }),
    N((f) => refusals(f).forEach((x) => { if (x.effective_to === "2026-11-06") x.effective_to = "2026-12-01"; else x.effective_from = "2026-12-01"; })),
    N((f) => { refusals(f)[0].effective_from = "2026-07-01"; }),
    N((f) => { restriction(f, (x) => x.kind === "REFUSAL_TO_PROCESS" && x.effective_to === "2027-01-08").effective_to = "2027-06-30"; }),
    N((f) => { const t = ex(restriction(f, (x) => x.region === "cma.toronto")); t.cma = "Oshawa"; t.unemployment_rate_percent = 9.8; }),
    N((f) => { ex(restriction(f, (x) => x.occupation_or_sector === "low_wage.any")).seasonal_days_or_less = 365; }),
    N((f) => { restriction(f, (x) => x.occupation_or_sector === "low_wage.any").small_employer_threshold = 50; }),
    N((f) => { f.restrictions = f.restrictions.filter((x) => x.occupation_or_sector !== "noc:42202"); }),
    N((f) => { restriction(f, (x) => x.occupation_or_sector === "noc:42202").effective_from = "2026-01-01"; }),
    N((f) => { ex(refusals(f)[0]).primary_agriculture = false; }),
    N((f) => { ex(refusals(f)[0]).stream = "high_wage"; }),
    N((f) => { f.advertising[3].channel_requirement = "ONE_OF"; }),
    N((f) => { f.advertising[0].effective_from = "2027-01-01"; }),
    N((f) => { f.validity[0].effective_from = "2026-11-01"; }),
    N((f) => { f.advertising.splice(4, 1); }),
    N((f) => { f.reference_lists = f.reference_lists.filter((x) => x.list !== "CHANNEL_KIND"); }),
    N((f) => { (f.advertising[0].source_ref as Cite).url = (f.advertising[3].source_ref as Cite).url; }),
    N((f) => f.restrictions.forEach((x) => { if (x.region === "cma.vancouver") x.region = "cma.vancover"; })),
    N((f) => f.restrictions.forEach((x) => { if (x.region === "cma.toronto") x.region = "cma.oshawa"; else if (x.region === "cma.oshawa") x.region = "cma.toronto"; })),
    N((f) => { refusals(f)[0].occupation_or_sector = "noc:12345"; }),
    N((f) => { const x = refusals(f)[0]; x.source_ref = { ...(f.restrictions[0].source_ref as Cite) }; }),
    N((f) => { (f.validity[0].source_ref as Cite).quote = "months"; }),
  ];
  ok("R1.98 fail (shape): each of the breaker's 17 round-2 wrong files is caught (a missing, moved or widened refusal row, a renamed CMA, cap and refusal exemptions, small employer, a missing or early NOC 42202 cap, stream, ONE_OF, advertising and validity dates, a missing advertising row or channel list, a high-wage quote cited to the low-wage page) and the fresh reviewer's 5 (a misspelt or swapped CMA code, an occupation on a refusal row, a refusal row cited to the cap sentence, a one-word quote)", caught.every(Boolean), caught.map((c, i) => c ? "" : `N${i + 1}`).filter(Boolean));
  // On a date in each column, ruleAt reads the page's figure for that date (P-496 (1): a later column never rewrites an earlier one).
  const asRelease: SnapRules[] = [{ ...sampleFile, sha256: "x" }];
  const on = (d: string) => ruleAt(asRelease, "wage_thresholds", (w) => w.region === "ON", d)?.hourly_cents;
  ok("R1.98 pass/fail (dates): Ontario reads the older column on 16 Jul 2026 and the newer from 17 Jul 2026; none before 27 Jun 2025", on("2026-07-16") === table.get("ON")?.prior && on("2026-07-17") === table.get("ON")?.now && on("2025-06-26") === undefined, [on("2026-07-16"), on("2026-07-17"), on("2025-06-26")]);

  // DW6. No LMIA number in api/src or engine code (P-319's guard pattern): the rules are data.
  const ROOT = join(import.meta.dirname, "..");
  const LMIA = /\b\w*(hourly|wage|threshold|cap_?share|consecutive_?days|lmia|per_?position|small_?employer|reminder_?days|positive_?validity)\w*\s*(:|=|===?|!==?|>=?|<=?)\s*-?([2-9]|\d{2,})/i;
  const hits = (text: string) => text.split("\n").map((t, i) => [i + 1, t.replace(/\/\/.*$/, "")] as const).filter(([, t]) => LMIA.test(t)).map(([n]) => n);
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : []; });
  const found = ["api/src", "engine"].flatMap((d) => walk(join(ROOT, d))).flatMap((p) => hits(readFileSync(p, "utf8")).map((n) => `${p.slice(ROOT.length + 1)}:${n}`));
  ok("CS-98r DW6 pass (guard): no wage, threshold, cap or advertising-day number is written in api/src or engine code", found.length === 0, found.slice(0, 5));
  const stand = ["const rule = { hourlyCents: 3500 };", "if (wage >= 2850) high();", "const t = { threshold: 34 };", "if (minConsecutiveDays < 28) x();", "const c = { capShare: 20 };", "const f = { perPositionFee: 1000 };", "const e = { smallEmployerThreshold: 10 };", "const r = { reminderDays: 30 };", "if (positiveValidityMonths > 18) x();"];
  ok("CS-98r DW6 fail (guard): the same check finds each planted stand-in in code; a comment is not code", stand.every((t) => hits(t).length === 1) && hits("// threshold: 34 in a comment").length === 0, stand.filter((t) => !hits(t).length));

  // CS-98r-2 (BACKLOG row CS-98r-2; Lead 12 on #5845, option A): lm.high_wage released through the configurator's own path,
  // its LMIA Online filing an online-only form line (G5/P-248 "an online-only form"; P-171 (3)) with no field map, its
  // one document line Sample, its fee line from samples/fee-table.json with ESDC's words. The values are the data files'.
  {
    type Src = { page: string; url: string; quote: string; read: string };
    const LIB = JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "form-library-sample.json"), "utf8")).online_only as { forms: { combination: string; formKey: string; title: string; account: string; number?: string; source: Src }[]; document_lines: { combination: string; documentTypeKey: string; appliesToRoles: string[]; attachMode: string; providedBy: string; sourceQuote: string }[]; sections: { combination: string; section: string }[] };
    const emp = LIB.forms.find((f) => f.combination === LM)!, doc = LIB.document_lines.find((d) => d.combination === LM)!;
    const code = emp.formKey.replace(/^([A-Z]+)\s*(\d)/, "$1 $2");   // the library's spelling of a form number (normaliseCode: "EMP 5626")
    // The engine's rule first (pure): only a line marked online-only skips the field map; a PDF line without one is asked for it.
    const { formsWithoutFieldMap } = await import("../engine/programs.ts");
    const { channelProblems } = await import("../engine/channels.ts");
    ok("CS-98r-2 pass (engine): an online-only line asks for no field map", formsWithoutFieldMap({ forms: [{ form_number: "T 1", form_kind: "data_form", online_only_filing: true, channel: "ONLINE" }], field_maps: [] } as unknown as Parameters<typeof formsWithoutFieldMap>[0]).length === 0);
    ok("CS-98r-2 fail (engine): a PDF line without a map is still asked for one, beside an online-only line", formsWithoutFieldMap({ forms: [{ form_number: "T 1", form_kind: "data_form", online_only_filing: true, channel: "ONLINE" }, { form_number: "T 2", form_kind: "data_form" }], field_maps: [] } as unknown as Parameters<typeof formsWithoutFieldMap>[0]).map((f) => f.form_number).join() === "T 2");
    const chan = (channel?: string, account: string | null = "LMIA_ONLINE", portal: string | null = "LMIA_ONLINE") => channelProblems({ forms: [{ form_number: "T 1", form_kind: "data_form", online_only_filing: true, online_only_account: account, ...(channel ? { channel } : {}) }], canonical_fields: [], field_maps: [], combination: { portal } } as unknown as Parameters<typeof channelProblems>[0]).filter((p) => p.level === "error");
    ok("CS-98r-2 pass/fail (engine): an online-only line filed Online has no channel error; filed as a PDF upload it is refused", chan("ONLINE").length === 0 && chan().some((p) => /filed only in its online system/.test(p.message)), [chan("ONLINE"), chan()]);
    ok("CS-98r-2 fail (engine, Lead 14 option A): an online-only line on a combination filed in another system, in none, or with no system recorded is refused, naming it", /filed only in LMIA Online \(ESDC\), and this combination is filed in IRCC Portal/.test(chan("ONLINE", "LMIA_ONLINE", "IRCC_PORTAL")[0]?.message ?? "") && /filed in no online system/.test(chan("ONLINE", "LMIA_ONLINE", null)[0]?.message ?? "") && /this combination is filed on paper, with no online system/.test(chan("ONLINE", "LMIA_ONLINE", "PAPER")[0]?.message ?? "") && /an online system the library does not name/.test(chan("ONLINE", null)[0]?.message ?? ""), [chan("ONLINE", "LMIA_ONLINE", "IRCC_PORTAL"), chan("ONLINE", null)]);

    // The library: an author adds the online-only form with its official page, words and date; a second add and a page
    // off canada.ca are refused.
    sql(`delete from gov_form_def where form_key='${code}' and not exists (select 1 from combination_form f where f.gov_form_def_id = gov_form_def.id)`);
    r = await call("POST", "/library/forms/online-only", { formKey: emp.formKey, title: emp.title, account: emp.account, source: { ...emp.source, url: "https://example.org/lmia" } });
    ok("CS-98r-2 fail (library): an online-only form cited to a page off canada.ca is refused (400) and nothing is added", r.status === 400 && sql(`select count(*) from gov_form_def where form_key='${code}'`) === "0", [r.status, words(r)]);
    r = await call("POST", "/library/forms/online-only", { formKey: emp.formKey, title: emp.title, account: emp.account, source: emp.source }, "user-Q");
    ok("CS-98r-2 fail (library): a person without the author duty cannot add one", r.status === 403, [r.status, words(r)]);
    r = await call("POST", "/library/forms/online-only", { formKey: emp.formKey, title: emp.title, account: emp.account, source: emp.source });
    ok("CS-98r-2 pass (library): EMP5626 is added online-only, no edition, with its canada.ca page, quote and date in the audit line", r.status === 201 && r.body?.online_only === true && sql(`select draft_from || '|' || (select count(*) from form_edition e where e.gov_form_def_id = d.id) from gov_form_def d where form_key='${code}'`) === "ONLINE_ONLY|0"
      && sql(`select count(*) from audit_event where entity='form' and entity_key='${code}' and detail->'source'->>'quote' = '${emp.source.quote.replace(/'/g, "''")}' and detail->'source'->>'read' = '${emp.source.read}'`) === "1", [r.status, r.body]);
    r = await call("POST", "/library/forms/online-only", { formKey: emp.formKey, title: emp.title, account: emp.account, source: emp.source });
    ok("CS-98r-2 fail (library): adding it again is refused (409)", r.status === 409, [r.status, words(r)]);
    // Breaker r1: an impossible or future date, a quote of invisible characters, and a form the library deleted are refused.
    const bad = await Promise.all([{ read: "2026-02-30" }, { read: "2099-01-01" }, { quote: "\u200b".repeat(12) }, { quote: "\u3164".repeat(12) }, { quote: "Apply using \u202eenilnO AIML today" }, { quote: "Employers must apply\u3164\u3164 using LMIA Online." }, { page: "Section \u202eenilnO AIML" }, { url: "https://www.canada.ca/" + "a".repeat(300) }].map((x) => call("POST", "/library/forms/online-only", { formKey: "EMP 9901", title: "Test form", account: "LMIA_ONLINE", source: { ...emp.source, ...x } })));
    ok("CS-98r-2 fail (library, breaker r1 m2, m3): an impossible date, a future date, a quote with no words (zero-width or Hangul filler), a quote with a direction override or filler, a page name with an override and an address over 300 characters are each refused (breaker r2 minor 3, r3 minors 1-2, review r3 Nit 3) (400), nothing added", bad.every((x) => x.status === 400) && sql(`select count(*) from gov_form_def where form_key='EMP 9901'`) === "0", bad.map((x) => [x.status, words(x)]));
    sql(`insert into library_form_deletion (id, workspace_id, form_key, deleted_by) select gen_random_uuid(), workspace_id, 'EMP 9902', 'user-A' from combination where id='${lm}'`);
    r = await call("POST", "/library/forms/online-only", { formKey: "EMP 9902", title: "Test form", account: "LMIA_ONLINE", source: emp.source });
    const soft = await call("POST", "/library/forms/online-only", { formKey: "EMP 9903", title: "Test\u00ADform title", account: "LMIA_ONLINE", source: { ...emp.source, quote: "Apply using LMIA On\u00ADline with a Job Bank for employers account." } });
    ok("CS-98r-2 pass (library, review r3 Question 1): a soft hyphen copied from a page is accepted", soft.status === 201, [soft.status, words(soft)]);
    sql(`delete from gov_form_def where form_key='EMP 9903'`); // review r4 Nit 2
    ok("CS-98r-2 fail (library, breaker r1 Major 1): a form the library deleted is not brought back as online-only (409)", r.status === 409 && /deleted from the library/.test(words(r)), [r.status, words(r)]);
    // Breaker r1 Major 1: an online-only form joins only a combination filed in its own system (wp.family is filed in none).
    r = await call("POST", `/combinations/${wp}/forms`, { formKey: code });
    ok("CS-98r-2 fail (line, breaker r1 Major 1): EMP5626 (LMIA Online) is refused on a combination filed in another system (409), no line", r.status === 409 && /is filed only in LMIA Online \(ESDC\), and this combination is filed in no online system/.test(words(r)) && sql(`select count(*) from combination_form f join gov_form_def d on d.id = f.gov_form_def_id where f.combination_id='${wp}' and d.form_key='${code}'`) === "0", [r.status, words(r)]);

    // The release: the document line alone (the filing line removed) is refused; the line filed as a PDF upload is refused;
    // an unmapped PDF line beside it is refused; then, filed Online, it releases.
    r = await call("POST", `/combinations/${lm}/requirements`, { documentTypeKey: doc.documentTypeKey, appliesToRoles: doc.appliesToRoles, attachMode: doc.attachMode, providedBy: doc.providedBy, sourceQuote: doc.sourceQuote });
    ok("CS-98r-2 pass (document line): the Sample document line is added", r.status < 300 && /^Sample:/.test(sql(`select source_quote from document_requirement where combination_id='${lm}' and status <> 'RETIRED' limit 1`)), [r.status, words(r)]);
    const sec = LIB.sections.find((x) => x.combination === LM)!;
    r = await call("POST", `/combinations/${lm}/sections/${sec.section}`, {});
    ok("CS-98r-2 pass (questions): the employer is asked the library's Contact details section (Sample, BR-8: the role that files has questions)", r.status < 300, [r.status, words(r)]);
    r = await release(lm);
    ok("CS-98r-2 fail (no filing line): with the document line only, the release is refused (No form line yet)", r.status === 409 && /No form line yet/.test(words(r)) && latest(lm)[0] === "", [r.status, words(r)]);
    r = await call("POST", `/combinations/${lm}/forms`, { formKey: emp.formKey });
    ok("CS-98r-2 pass (line): EMP5626 is attached from the library with no file", r.status < 300 && sql(`select count(*) from combination_form f join gov_form_def d on d.id = f.gov_form_def_id where f.combination_id='${lm}' and d.form_key='${code}'`) !== "0", [r.status, words(r)]);
    r = await release(lm);
    ok("CS-98r-2 fail (channel): its line left as a PDF upload is refused: it is filed only in its online system", r.status >= 400 && latest(lm)[0] === "" && /filed only in its online system/.test(JSON.stringify((await call("GET", `/combinations/${lm}`)).body?.draft?.problems ?? [])), [r.status, words(r)]);
    r = await call("PATCH", `/combinations/${lm}/forms/${encodeURIComponent(code)}/channel`, { channel: "ONLINE" });
    ok("CS-98r-2 pass (channel): its line is set Online", r.status < 300, [r.status, words(r)]);
    const pdf = sql(`select d.form_key from gov_form_def d join form_edition e on e.gov_form_def_id = d.id where d.form_kind = 'data_form' and e.channel = 'PDF' and not exists (select 1 from form_field_map m join form_edition x on x.id = m.form_edition_id where x.gov_form_def_id = d.id) order by d.form_key limit 1`);
    const att = pdf ? await call("POST", `/combinations/${lm}/forms`, { formKey: pdf }) : { status: 0, body: null };
    r = await release(lm);
    ok(`CS-98r-2 fail (a PDF line still needs its map): with ${pdf || "no unmapped PDF form"} attached unmapped beside it, the release is refused and names it, never EMP5626`, att.status < 300 && r.status >= 400 && latest(lm)[0] === "" && new RegExp(`${pdf}: No form fields mapped yet`).test(words(r)) && !new RegExp(`${code}: No form fields mapped`).test(words(r)), [att.status, r.status, words(r)]);
    if (att.status < 300 && pdf) await call("DELETE", `/combinations/${lm}/forms/${encodeURIComponent(pdf)}`, {});
    // Breaker r1/r2 Major 1 (Lead 14, option A): the account changed after the line was attached is caught at the release,
    // whichever path put the line there (the form's system is gov_form_def.online_account, released on the line).
    const acc1 = await call("PATCH", `/combinations/${lm}/account`, { from: "LMIA_ONLINE", account: "IRCC_PORTAL" });
    r = await release(lm);
    ok("CS-98r-2 fail (release, breaker r2 Major 1): with the combination switched to the IRCC Portal after attaching, the release is refused and names both systems", acc1.status < 300 && r.status >= 400 && latest(lm)[0] === "" && new RegExp(`${code} is filed only in LMIA Online \\(ESDC\\), and this combination is filed in IRCC Portal`).test(words(r)), [acc1.status, words(acc1), r.status, words(r)]);
    const acc2 = await call("PATCH", `/combinations/${lm}/account`, { from: "IRCC_PORTAL", account: "LMIA_ONLINE" });
    ok("CS-98r-2 pass (library, Lead 14 option A): the form's online system is stored on the library form", acc2.status < 300 && sql(`select online_account from gov_form_def where form_key='${code}'`) === "LMIA_ONLINE", [acc2.status, words(acc2)]);
    r = await release(lm);
    const [lmRelId] = latest(lm);
    const line1 = lmRelId ? JSON.parse(sql(`select x from config_release r, jsonb_array_elements(r.snapshot->'forms') x where r.id='${lmRelId}' and x->>'form_number' = '${code}'`)) : null;
    ok("CS-98r-2 pass (release): lm.high_wage releases through submit, sign-off and approval; its release carries EMP5626 filed Online, marked online-only, and the Sample document line", r.status < 300 && !!lmRelId && line1?.channel === "ONLINE" && line1?.online_only_filing === true && line1?.online_only_account === "LMIA_ONLINE"
      && sql(`select count(*) from config_release r, jsonb_array_elements(r.snapshot->'document_requirements') x where r.id='${lmRelId}'`) === "1", [r.status, words(r), line1]);
    const change = ((await call("GET", `/combinations/${lm}/review`)).body?.submission?.changeSummary ?? []).find((x: { kind: string; key: string; needs_sme?: boolean; label?: string }) => x.kind === "Form" && x.key === code);
    ok("CS-98r-2 pass (sign-off, breaker r1 Major 1): the release's change line for EMP5626 needs the immigration expert and says online-only, no field map, and names its system", change?.needs_sme === true && /online-only: no PDF published, so no field map; filed Online in LMIA Online \(ESDC\)/.test(change?.label ?? ""), change);
    ok("CS-98r-2 pass (cited at sign-off, review r1 Nit 3): the released line carries the page's words and the date read; the uncited form number says Sample in the data", String(line1?.source_quote ?? "").includes(emp.source.quote) && String(line1?.source_quote ?? "").includes(emp.source.read) && /^Sample:/.test(emp.number ?? ""), line1?.source_quote);
    const fee = JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "fee-table.json"), "utf8")) as { lines: { key: string; basis: string; per_person_cad: number; source: Src }[]; combinations: Record<string, { lines: string[] } | undefined> };
    const feeLine = fee.lines.find((l) => fee.combinations[LM]?.lines.includes(l.key));
    ok("CS-98r-2 pass (fee): lm.high_wage's fee line is per position, in ESDC's words with its page and date read", feeLine?.basis === "per_position" && /^https:\/\/www\.canada\.ca\//.test(feeLine.source.url) && feeLine.source.quote.includes(`$${feeLine.per_person_cad.toLocaleString("en-CA")}`) && /^\d{4}-\d{2}-\d{2}$/.test(feeLine.source.read), feeLine);

    // A case opens on it (201) and Prepare makes the employer's filing.
    const lmCase = await call("POST", "/runtime/cases", { combinationId: lm, reference: `CS98R2-${Date.now()}`, clientActor: "user-Q", principal: { displayName: "Sample Employer A" } }, OFFICER);
    const lmCaseId = lmCase.body?.id ?? lmCase.body?.case?.id;
    ok("CS-98r-2 pass (open): Runtime.createCase on the released lm.high_wage → 201, pinned to its release", lmCase.status === 201 && !!lmCaseId && sql(`select config_release_id from pack_work_pin where case_id='${lmCaseId}' order by revision desc limit 1`) === lmRelId, [lmCase.status, words(lmCase)]);
    const prep = lmCaseId ? await call("GET", `/runtime/cases/${lmCaseId}/prepare`, undefined, OFFICER) : { status: 0, body: null };
    ok("CS-98r-2 pass (prepare): Prepare makes the employer's filing on the case", !!lmCaseId && prep.status < 300 && Number(sql(`select count(*) from filing where case_id='${lmCaseId}'`)) >= 1, [prep.status, words(prep)]);
  }

  sql(`delete from corp_rule_set where key like 'cs98r.%'`);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
