// IR-9 (investor-ready audit 7 Dec §5 row 9, plain words pass): a text scan of the screens the audit named (sign up and the
// invitation, Ready to file, the Activity log, the terms pages) finds none of the old strings: "CRITICAL:" reads "Must fix",
// "Expat Ready" reads "ExpatReady", no raw `lastSignInAt`, no case id in an activity line's sentence, and the terms version
// "sample-2026-11-15" reads "15 Nov 2026". A pass and a fail per rule. No server, no database (US$0).
//   tsx studio/tests/check_ir9_plain_words.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { csvCells, renderLine, type Row } from "../api/src/platform/audit/firm-read/render.ts";
import { plainWords, taggedWords } from "../web/src/runtime/plain-words.ts";
import { versionWords } from "../web/src/modules/platform/terms/contract.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 2000)}` : ""}`); };
const ROOT = new URL("..", import.meta.url).pathname;

// ------------------------------------------------------------------------------------------- "Expat Ready" in the web app
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|html)$/.test(n) ? [p] : []; });
const web = files(join(ROOT, "web/src")).concat(join(ROOT, "web/index.html")).filter((p) => { try { statSync(p); return true; } catch { return false; } });
const twoWords = web.filter((p) => readFileSync(p, "utf8").includes("Expat Ready"));
ok("IR-9 pass: no screen of the web app says \"Expat Ready\" in two words (the brand is ExpatReady)", web.length > 50 && twoWords.length === 0, twoWords.map((p) => p.slice(ROOT.length)));
// PL-15 NAME-ONE (P-945): the same folder scan, widened to every old name, any case, comments too. It lives here, in the
// web/src scanner that already runs for every web file, so PL-15 adds no scanner to the selection (check-select-suites:
// a page chooses fewer than 30 suites); check_pl15_one_name.ts keeps the tab, header and sign-in rules.
const OLD_NAMES = /Product Studio|Pathway Configurator|Expat Ready/i;
const oldHits = (texts: [string, string][]) => texts.flatMap(([p, t]) => t.split("\n").flatMap((line, i) => OLD_NAMES.test(line) ? [`${p}:${i + 1}: ${line.match(OLD_NAMES)?.[0]}`] : []));
const allWeb = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? allWeb(p) : /\.(tsx?|jsx?|html|css|json|md)$/.test(n) ? [p] : []; });
const webAll = allWeb(join(ROOT, "web/src")).concat(join(ROOT, "web/index.html"));
const oldFound = oldHits(webAll.map((p) => [p.slice(ROOT.length), readFileSync(p, "utf8")]));
ok(`PL-15 pass: a text scan of web/src and web/index.html (${webAll.length} files: code, styles, data and notes) finds no "Product Studio", "Pathway Configurator" or "Expat Ready"`, webAll.length > 100 && oldFound.length === 0, oldFound);
const caughtOld = oldHits([["a.tsx", "<p>Welcome to the Product Studio</p>"], ["b.ts", "ok\nconst t = \"pathway configurator\";"], ["c.html", "<title>Expat Ready</title>"], ["d.tsx", "<p>ExpatReady · Content</p>"]]);
ok("PL-15 fail: the scan catches \"Product Studio\", \"pathway configurator\" (lower case) and \"Expat Ready\", each on its own line; \"ExpatReady\" passes",
  caughtOld.length === 3 && caughtOld.includes("b.ts:2: pathway configurator") && !caughtOld.some((h) => h.startsWith("d.tsx")), caughtOld);
const signup = readFileSync(join(ROOT, "web/src/modules/platform/signup/signup-page.tsx"), "utf8");
ok("IR-9 pass: sign up's Country line says \"ExpatReady is for Canadian immigration work\"", signup.includes("ExpatReady is for Canadian immigration work"));

// ------------------------------------------------------------------------------------------- Ready to file
const critical = "CRITICAL: IMM 5257 for the principal applicant: filled by hand: upload the completed copy.";
ok("IR-9 pass: a critical line's sentence is shown without \"CRITICAL:\" (the red Must fix tag says it)", plainWords(critical) === "IMM 5257 for the principal applicant: filled by hand: upload the completed copy.", plainWords(critical));
ok("IR-9 pass: a passed line's \"(CRITICAL)\" reads \"(Must fix)\"; a plain warning is unchanged", plainWords('A passed "Signed in pen" (CRITICAL) on a case') === 'A passed "Signed in pen" (Must fix) on a case' && plainWords("Missing signature") === "Missing signature");
const ready = readFileSync(join(ROOT, "web/src/runtime/readiness.tsx"), "utf8");
ok("IR-9 pass: the Ready to file list tags a critical line \"Must fix\" in red and shows every server sentence through plainWords",
  /critical: \{ words: "Must fix", tone: "danger"/.test(ready) && !/\{l\.words\}|\{p\.words\}/.test(ready) && (ready.match(/plainWords\(/g) ?? []).length >= 3
  && /isMustFix\(p\) \? <><Pill tone="danger"/.test(ready) && /\.map\(taggedWords\)/.test(ready));
ok("IR-9 fail: the sentence still starting \"CRITICAL:\" would be caught", /^CRITICAL:/.test(critical) && !/CRITICAL/.test(plainWords(critical)));

// ------------------------------------------------------------------------------------------- the Activity log
const row = (o: Partial<Row>): Row => ({ id: "l1", at: "2026-12-06T18:17:31.597Z", actor: "system:x", actor_type: "SYSTEM", action: "a", entity: "case", entity_key: null, case_id: null,
  correlation_id: null, support_session_id: null, summary: "", detail: null, ...o });
const signIn = renderLine(row({ entity: "platform_staff", summary: "A staff member signed in", detail: { lastSignInAt_before: null, lastSignInAt_after: "2026-12-06T18:17:31.597Z" } }), new Map());
ok("IR-9 pass: a sign-in line reads \"Last sign-in: (empty) → 6 Dec 2026, 18:17:31 UTC\", never the raw lastSignInAt; the raw before and after stay whole under Advanced",
  signIn.changes[0]?.words === "Last sign-in: (empty) → 6 Dec 2026, 18:17:31 UTC" && !JSON.stringify(signIn.changes).includes("lastSignInAt") && (signIn.advanced.detail as Record<string, unknown>).lastSignInAt_after === "2026-12-06T18:17:31.597Z", signIn.changes);
const setting = renderLine(row({ detail: { key: "firm.time_zone", from: "America/Toronto", to: "America/Vancouver" } }), new Map());
ok("IR-9 pass: a field already in words is unchanged (\"firm.time_zone: America/Toronto → America/Vancouver\")", setting.changes[0]?.words === "firm.time_zone: America/Toronto → America/Vancouver", setting.changes);
const ID = "a85ee27a-1b2c-4d3e-8f90-0123456789ab";
const lines = [`Case officer marked a filing Ready to file on case a85ee27a (0 warnings passed with a reason)`, `Case officer took case ${ID} as its case officer (Unassigned cases)`,
  `Case officer passed "Signed in pen" (CRITICAL) on case a85ee27a: checked`].map((summary) => renderLine(row({ summary, case_id: ID }), new Map()));
ok("IR-9 pass: no activity line's sentence names a case by its id (\"on a case\"); the case stays in the raw detail",
  lines.every((l) => !/a85ee27a/.test(l.summary)) && lines[0].summary === "Case officer marked a filing Ready to file on a case (0 warnings passed with a reason)" && lines[1].summary.startsWith("Case officer took a case as") && lines.every((l) => l.advanced.caseId === ID), lines.map((l) => l.summary));
ok("IR-9 pass: a passed critical warning's line reads \"(Must fix)\", never \"(CRITICAL)\"", lines[2].summary === 'Case officer passed "Signed in pen" (Must fix) on a case: checked', lines[2].summary);
ok("IR-9 fail: words that only look like an id are kept (\"case officer\", \"a case 12 days old\")", renderLine(row({ summary: "The case officer read a case 12 days old" }), new Map()).summary === "The case officer read a case 12 days old");

// ------------------------------------------------------------------------------------------- the terms version
ok("IR-9 pass: the terms version \"sample-2026-11-15\" reads \"15 Nov 2026\"", versionWords("sample-2026-11-15") === "15 Nov 2026" && versionWords("2026-11-15") === "15 Nov 2026", versionWords("sample-2026-11-15"));
ok("IR-9 fail (review r1 N5): \"caseID\" reads \"Case ID\", never \"Case i d\"; a time to the second is kept (two changes in one minute never read the same)",
  renderLine(row({ detail: { caseID_from: "a", caseID_to: "b" } }), new Map()).changes[0]?.field === "Case ID"
  && renderLine(row({ detail: { at_from: "2026-12-06T18:17:01Z", at_to: "2026-12-06T18:17:59.999Z" } }), new Map()).changes[0]?.words === "at: 6 Dec 2026, 18:17:01 UTC → 6 Dec 2026, 18:17:59 UTC",
  renderLine(row({ detail: { caseID_from: "a", caseID_to: "b" } }), new Map()).changes);
const longCaps = `a${"A".repeat(50_000)}!`, t0 = Date.now(), longOut = renderLine(row({ detail: { [longCaps + "_from"]: 1, [longCaps + "_to"]: 2 } }), new Map()).changes[0]?.field;
ok("IR-9 fail (CodeQL #170): a field name of \"a\" and 50,000 capitals is read in well under a second (no runaway regular expression) and, not being a word, kept as it is",
  Date.now() - t0 < 1000 && longOut === longCaps, { ms: Date.now() - t0 });
ok("IR-9 fail (review r1 I3): a line whose case could not be read (no case_id) keeps its words, so the case is never lost; \"Case a85ee27a\" and \"case-a85ee27a\" are read too",
  renderLine(row({ summary: "Officer took case a85ee27a" }), new Map()).summary === "Officer took case a85ee27a"
  && renderLine(row({ summary: "Case a85ee27a: officer took case-a85ee27a", case_id: ID }), new Map()).summary === "A case: officer took a case");
const csv = csvCells(row({ summary: "Case officer marked a filing Ready to file on case a85ee27a", case_id: ID, detail: { lastSignInAt_before: null, lastSignInAt_after: "2026-12-06T18:17:31.597Z" } }), new Map());
ok("IR-9 pass (review r1 I3): the CSV export keeps the stored sentence and the raw change words in full (\"Names and changes in full; times in UTC\")",
  csv[5] === "Case officer marked a filing Ready to file on case a85ee27a" && csv[6] === "lastSignInAt: (empty) → 2026-12-06T18:17:31.597Z" && csv[9] === ID, csv.slice(5, 10));
ok("IR-9 pass (review r1 I2): a refusal's line keeps that it is critical (\"Must fix: …\"); a plain warning has no lead-in",
  taggedWords({ words: critical }) === "Must fix: IMM 5257 for the principal applicant: filled by hand: upload the completed copy." && taggedWords({ words: "Missing signature", severity: "warning" }) === "Missing signature");
ok("IR-9 fail: a version that is not a date, or an impossible date, is shown as stored", versionWords("v2.1") === "v2.1" && versionWords("sample-2026-02-31") === "sample-2026-02-31");
const termScreens = ["web/src/modules/platform/signup/signup-page.tsx", "web/src/modules/platform/terms/terms-gate.tsx", "web/src/modules/platform/terms/acceptances-page.tsx"].map((p) => readFileSync(join(ROOT, p), "utf8"));
ok("IR-9 pass: sign up, the terms gate and Terms accepted show the version through versionWords, never the stored text", termScreens.every((s) => s.includes("versionWords(") && !/\{(t|a)\.version(\.trim\(\))?\}/.test(s)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
