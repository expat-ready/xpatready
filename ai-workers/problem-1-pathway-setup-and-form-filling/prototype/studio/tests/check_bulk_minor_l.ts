// BULK-MINOR-L (bulk Minor lane L, runtime and engine; Founder desk 2's brief of 17 Dec): the rules of the lane's Minor
// fixes, read without a server: a FIX line and a fail-side line per row; each "main" line runs main 9787a65dd2's own
// expression (copied here) and shows it fails the same test. WIRED lines read the screen's or route's source and fail if
// it does not use the rule. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_l.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as L from "../web/src/runtime/minor-batch-l.ts";
import * as W from "./lib/writer-sweep.ts";
import { isDemoSnapshot, releaseBasisWords } from "../engine/validate.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const at = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

// ---- QA-243
{
  const mainAgentView = (c: unknown) => String(c); // main: questionnaire.tsx shown() joined p.country as stored
  ok("QA-243 FIX: a lower-case stored country reads \"Canada\", as in the employer drawer", L.countryWords("canada") === "Canada" && L.countryWords(" canada ") === "Canada", L.countryWords("canada"));
  ok("QA-243 fail side: a country already written with capitals is kept as written; nothing is not a word", L.countryWords("Netherlands, The") === "Netherlands, The" && L.countryWords("USA") === "USA" && L.countryWords(undefined) === "" && L.countryWords(7) === "");
  ok("QA-243 main: the Agent view's expression gives \"canada\" (lower case), so the line above fails on main", mainAgentView("canada") !== "Canada");
  const q = at("web/src/runtime/questionnaire.tsx"), e = at("web/src/runtime/employer.tsx");
  ok("QA-243 WIRED: the Agent view's address and the employer drawer's address both use countryWords", /p\.postal_code, countryWords\(p\.country\)\]/.test(q) && /countryWords\(a\.country\)\]/.test(e));
}

// ---- QA-429
{
  const people = [{ subject: "s-principal" }, { subject: "s-spouse" }, { subject: "s-child" }];
  const record: L.FilingRecordRead = { filings: [{ applicants: [{ subject: "s-principal", uci: "1122334455" }, { subject: "s-spouse", uci: " 1122334455 " }, { subject: "s-child", uci: null }] }] };
  const mainBoxes = (typed: Record<string, string>) => Object.fromEntries(people.map((p) => [p.subject, typed[p.subject] ?? ""])); // main: useState({}), no read
  const boxes = L.uciBoxes(people, record, {});
  ok("QA-429 FIX: each applying person's UCI box starts from their own UCI answer (BIC-01, asked once)", boxes["s-principal"] === "1122334455" && boxes["s-spouse"] === "1122334455", boxes);
  ok("QA-429 fail side: a person with no answer starts empty; a box the officer typed in (or cleared) keeps what they typed; no read yet is all empty",
    boxes["s-child"] === "" && L.uciBoxes(people, record, { "s-principal": "" })["s-principal"] === "" && L.uciBoxes(people, record, { "s-spouse": "99" })["s-spouse"] === "99" && Object.values(L.uciBoxes(people, undefined, {})).every((v) => v === ""));
  ok("QA-429 main: the dialog's boxes started empty for all three people, so the FIX line fails on main", mainBoxes({})["s-principal"] === "");
  const sub = at("web/src/runtime/submission.tsx");
  ok("QA-429 WIRED: Record the submission reads the filing record and shows uciBoxes in each UCI box", /\/runtime\/cases\/\$\{caseId\}\/filing-record/.test(sub) && /const ucis = uciBoxes\(people, answers\.data, typed\)/.test(sub) && /<Input value=\{ucis\[p\.subject\]/.test(sub));
}

// ---- QA-625
{
  // main: check_qa621 part 3 tested each line of api/src/**/*.ts alone with this expression, and read no SQL.
  const mainWhere = (src: W.Source[]) => [...new Set(src.flatMap(({ p, t }) => t.split("\n").some((l) => /\bcaseClient\.(create|createMany|upsert)\(|insert\s+into\s+case_client\b/i.test(l) && !/^\s*(\/\/|\*|\/\*\*)/.test(l)) ? [p] : []))].sort();
  const split = { p: "api/src/split.ts", t: "await tx.caseClient\n  .create({ data });" };
  const bracket = { p: "api/src/bracket.ts", t: "await db[\"caseClient\"].upsert({ where, create, update });" };
  const quoted = { p: "api/src/quoted.ts", t: "await db.$executeRaw`INSERT INTO \"case_client\" (id) VALUES (${id})`;" };
  const commented = { p: "api/src/commented.ts", t: "// await tx.caseClient.create({ data });\n/* insert into case_client */ const x = 1;" };
  const other = { p: "api/src/other.ts", t: "await tx.caseClientNote.create({ data }); await db.$queryRaw`select * from case_client`;" };
  const res = [W.prismaWriter("caseClient"), W.sqlInsert("case_client")];
  // Review r1 Important 1: a "/*" inside a line comment, a string or a regex literal is not a comment's start.
  const slashStarInComment = { p: "api/src/r1a.ts", t: "// see runs/*-requirements-live-*\nawait tx.caseClient.create({});\nconst y = 2; // a */ later" };
  const slashStarInString = { p: "api/src/r1b.ts", t: "const accept = \"*/*\";\nawait tx.caseClient.create({});\nconst q = 1; /* end */" };
  const slashStarInRegex = { p: "api/src/r1c.ts", t: "const re = /\\/*x/;\nawait db.caseClient.upsert({ where, create, update });\nconst z = 1; /* end */" };
  // Review r2 Important 5: a single-quoted SQL string is kept byte for byte (the printer copies it, never re-quotes it).
  const singleQuotedSql = { p: "api/src/r2.ts", t: "await tx.$executeRawUnsafe('INSERT INTO \"case_client\" (id) VALUES ($1)', id);" };
  ok("QA-625 FIX (review r2 I5): raw SQL in a single-quoted string naming the table in double quotes is found", JSON.stringify(W.writersIn([singleQuotedSql], res)) === JSON.stringify(["api/src/r2.ts"]), W.writersIn([singleQuotedSql], res));
  const hidden = [slashStarInComment, slashStarInString, slashStarInRegex];
  ok("QA-625 FIX (review r1 I1): a \"/*\" inside a line comment, a string or a regex literal hides no writer after it", JSON.stringify(W.writersIn(hidden, res)) === JSON.stringify(["api/src/r1a.ts", "api/src/r1b.ts", "api/src/r1c.ts"]), W.writersIn(hidden, res));
  const r1Strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (_, a: string) => a); // bfdd06c493's regex strip
  ok("QA-625 r1 (bfdd06c493's regex strip): it missed the first two, so the line above fails on it", W.writersIn([slashStarInComment, slashStarInString], res, r1Strip).length === 0, W.writersIn([slashStarInComment, slashStarInString], res, r1Strip));
  ok("QA-625 FIX: a writer split across lines, by bracket, or in raw SQL with the table in quotes is found", JSON.stringify(W.writersIn([split, bracket, quoted], res)) === JSON.stringify(["api/src/bracket.ts", "api/src/quoted.ts", "api/src/split.ts"]), W.writersIn([split, bracket, quoted], res));
  ok("QA-625 fail side: a commented-out writer, another model (caseClientNote) and a read are not writers", W.writersIn([commented, other], res).length === 0, W.writersIn([commented, other], res));
  ok("QA-625 main: main's line regex misses all three", mainWhere([split, bracket, quoted]).length === 0, mainWhere([split, bracket, quoted]));
  const trig = { p: "prisma/migrations/x/migration.sql", t: "CREATE OR REPLACE FUNCTION new_client_writer() RETURNS trigger LANGUAGE plpgsql AS $fn$\nBEGIN\n  INSERT INTO \"case_client\" (id) VALUES (gen_random_uuid());\n  RETURN NEW;\nEND $fn$;" };
  const block = { p: "prisma/migrations/y/migration.sql", t: "DO $$ BEGIN\n  insert into case_client (id)\n  values (gen_random_uuid()); END $$;" };
  const quiet = { p: "prisma/migrations/z/migration.sql", t: "-- INSERT INTO case_client is done by the app\nCREATE FUNCTION f() RETURNS int AS $$ select count(*) from case_client $$ LANGUAGE sql;" };
  ok("QA-625 FIX: the migrations' SQL is read: a trigger function that inserts is named by its function, a one-off block by its file", JSON.stringify(W.sqlWritersOf([trig, block], "case_client")) === JSON.stringify(["file:prisma/migrations/y/migration.sql", "fn:new_client_writer"]), W.sqlWritersOf([trig, block], "case_client"));
  ok("QA-625 fail side: a SQL comment and a function that only reads are not writers", W.sqlWritersOf([quiet], "case_client").length === 0, W.sqlWritersOf([quiet], "case_client"));
  const mainFiles = (paths: string[]) => paths.filter((x) => x.startsWith("api/src/") && x.endsWith(".ts")); // main's files(): api/src, .ts only
  ok("QA-625 main: main's sweep took only api/src's .ts files, so a migration's writer was never read", mainFiles([trig.p, block.p]).length === 0);
  const q621 = at("tests/check_qa621_persona_door_production.ts");
  ok("QA-625 WIRED: QA-621's part 3 uses the statement sweep for both tables and reads prisma/migrations", /writersIn\(src, \[prismaWriter\("caseClient"\), sqlInsert\("case_client"\)\]\)/.test(q621) && /writersIn\(src, \[prismaWriter\("case"\), sqlInsert\("runtime_case"\)\]\)/.test(q621) && /readTree\(STUDIO, "prisma\/migrations", \[".sql"\]\)/.test(q621));
}

// ---- QA-1086
{
  const dw7 = at("tests/check_csw3_firm_scope.ts");
  ok("QA-1086 WIRED: DW7 compares the lookup's count with the owner's own count of non-Sample cases in the workspace (at least the fixture's), never a fixed \"1\", and logs both",
    /othersByLookup === othersByOwner && Number\(othersByOwner\) >= 1/.test(dw7) && /\{ othersByLookup, othersByOwner \}/.test(dw7) && !/::uuid\[\]\)`, "xr_app"\) === "1"/.test(dw7));
}

// ---- QA-213
{
  const oneSampleCheck = { combination: { source_basis: "SOURCE_BACKED" }, checks: [{ illustrative: false }, { illustrative: true }] };
  const allSourced = { combination: { source_basis: "SOURCE_BACKED" }, checks: [{ illustrative: false }], sources: [{ sample: false }] };
  const sampleSource = { combination: { source_basis: "SOURCE_BACKED" }, checks: [], sources: [{ sample: true }] };
  const mainBasis = (b: string) => (b === "ILLUSTRATIVE" ? "Illustrative combination: not source-verified for this program; prototype only" : "Source-backed configuration; prototype only, not specialist-confirmed for production"); // main: studio.ts publishRow
  ok("QA-213 FIX: a source-backed combination released with one Sample check is labelled a Demo release, as isDemoSnapshot treats it", isDemoSnapshot(oneSampleCheck) && /^Demo release/.test(releaseBasisWords("SOURCE_BACKED", oneSampleCheck)) && /^Demo release/.test(releaseBasisWords("SOURCE_BACKED", sampleSource)), releaseBasisWords("SOURCE_BACKED", oneSampleCheck));
  ok("QA-213 fail side: every check sourced stays \"Source-backed configuration\"; a Sample combination stays \"Illustrative combination\"",
    /^Source-backed configuration/.test(releaseBasisWords("SOURCE_BACKED", allSourced)) && /^Illustrative combination/.test(releaseBasisWords("ILLUSTRATIVE", oneSampleCheck)));
  ok("QA-213 main: main's label read the combination's basis alone, so one Sample check left it \"Source-backed configuration\"", /^Source-backed configuration/.test(mainBasis("SOURCE_BACKED")));
  ok("QA-213 WIRED: the release's stored basis comes from releaseBasisWords(c.sourceBasis, snapshot)", /basis: releaseBasisWords\(c\.sourceBasis, snapshot\)/.test(at("api/src/studio.ts")));
}

process.exitCode = summary() ? 1 : 0;
