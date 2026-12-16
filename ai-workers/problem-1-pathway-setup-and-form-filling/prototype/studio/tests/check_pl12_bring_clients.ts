// PL-12 (CR-356, "Bring your clients"; narrowed by Lead 6, 13 Dec: AG18-CASE #6661 is the only case import target): a new
// firm brings 50 clients and 10 open matters through the one import engine's routes on an isolated copy (never :4400), and
// the two things PL-12 adds show it. Each line has a pass and a fail:
//   BC1 the dry runs list 60 CREATE rows: 50 people (person target) and 10 open cases (case target, AG18-CASE); nothing is
//       written by a dry run;
//   BC2 the runs make 50 people and 10 cases, each case on the program its row named (Visitor visa → vv.single, Study
//       permit → sp.outside: the configured Sample's programs), origin IMPORT, Not started;
//   BC3 a re-run adds nothing: the same people file again creates no one; the case batch cannot run twice (409);
//   BC4 a row whose program is unknown ("Golden passport", mapped to nothing) is SKIP with the engine's reason "No program
//       or service: not imported as a case" and makes no case: nothing is guessed (P-170; tech lead's answer 3, 14 Dec);
//   BC5 undo (tech lead's answer 2, 14 Dec: AG18-CASE's rule): the case batch's undo keeps the 10 cases, each listed Kept
//       with "is a case"; the people batch's undo then removes the 40 people no case uses and keeps the 10 a case uses;
//   BC6 the checklist: "Import your clients" is not done on the new firm before its first run, and done after; a run that
//       imported nothing (FAILED) does not tick it;
//   BC7 walls: firm B's Owner sees none of firm A's imports, people or cases, and firm B's checklist item stays not done;
//   BC8 Pricing shows "Bring your clients: CSV import of clients and open matters." in a browser at 1440 px, axe (WCAG 2.2
//       A/AA) finds no serious or critical violation; the line is absent from every plan card (one line, not per plan).
// Sample data only; US$0, no model call, live AI off, no Stripe call.
//   zsh studio/tools/isolated.sh screens_pl12 4741 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pl12_bring_clients.ts 4741 xr_studio_screens_pl12
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { ensureBookingWording, seedFirmFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { recorder } from "./runtime/api.ts";
import { NO_PROGRAM_LINE } from "../api/src/platform/import/engine.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4741), process.argv[3] ?? "xr_studio_screens_pl12"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const LINE = "Bring your clients: CSV import of clients and open matters.";
const { ok, summary } = recorder();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
async function call(tok: string | null, method: string, path: string, body?: unknown, csv?: string, actor?: string): Promise<Ans> {
  const headers: Record<string, string> = { ...(tok ? { authorization: `Bearer ${tok}` } : {}), ...(actor ? { "x-actor": actor } : {}) };
  if (csv !== undefined) headers["content-type"] = "text/csv"; else if (body !== undefined) headers["content-type"] = "application/json";
  const r = await fetch(`${BASE}/api${path}`, { method, headers, body: csv ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  return { status: r.status, body: b };
}
async function signIn(firmKey: string, email: string): Promise<string> {
  const r = await call(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${firmKey} (start the copy with PLATFORM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`); process.exit(2); }
  const pending = await call(r.body.token, "GET", "/platform/me/terms");   // PF-5t: a new firm's Owner accepts first
  const ids = ((pending.body?.pending ?? pending.body?.terms ?? []) as { id?: string; versionId?: string }[]).map((t) => t.versionId ?? t.id).filter(Boolean);
  if (ids.length) await call(r.body.token, "POST", "/platform/me/terms/accept", { versionIds: ids });
  return r.body.token as string;
}
/** A brand-new firm as sign-up leaves one (as IR-4's check makes it): the firm, its Owner, the front office's seed. */
async function newFirm(tag: string) {
  const key = `pl12-${tag}-${run}`, ownerEmail = `pl12-${tag}-owner-${run}@sample-firm.example.com`;
  const firm = await db.platformFirm.create({ data: { key, operatingName: `Sample Firm ${tag.toUpperCase()} ${run}`, countryCode: "CA", status: "ACTIVE", ownerEmail, contactEmail: ownerEmail } });
  const s = await db.platformStaff.create({ data: { firmId: firm.id, email: ownerEmail, displayName: `Sample Owner ${tag.toUpperCase()}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: s.id, role: "OWNER" as never, grantedBy: "test:pl12" } });
  // Sign-up leaves a new firm on a trial of its chosen plan (PF-5s; no Stripe call here): the Sample "team" plan.
  const plan = await db.platformPlan.findFirstOrThrow({ where: { code: "team" }, select: { id: true } });
  await db.platformSubscription.create({ data: { firmId: firm.id, planId: plan.id, status: "TRIAL" } });
  await db.$transaction((tx) => seedFirmFrontOffice(tx, firm.id));
  await db.$transaction((tx) => ensureBookingWording(tx, firm.id));
  const token = await signIn(key, ownerEmail);
  // The Owner saves their own licence record through My licence's route (AG1-LICENCE; Sample values, as the seed's): a
  // firm opens a case only with a default representative of record (firms.ts), here its one licensed Owner.
  const lic = await call(token, "PUT", `/platform/staff/${s.id}/credential`, { representativeType: "rcic", licensingBody: "CICC", licenceNumber: `R9${run.slice(-5)}` });
  if (lic.status >= 300) { console.error(`STOP  the Owner's licence was refused: ${lic.status} ${JSON.stringify(lic.body).slice(0, 300)}`); process.exit(2); }
  return { id: firm.id, key, token };
}
const ready = async (tok: string) => (await call(tok, "GET", "/platform/me/firm-ready")).body as { items: { key: string; done: boolean }[] };
const importDone = async (tok: string) => (await ready(tok)).items.find((i) => i.key === "import")?.done;
const settle = async (tok: string, id: string) => { const t = Date.now(); let v: Ans; do { v = await call(tok, "GET", `/platform/imports/${id}`); if (!["RUNNING", "UNDOING"].includes(v.body?.state)) return v.body; await new Promise((r) => setTimeout(r, 500)); } while (Date.now() - t < 120_000); return v.body; };
type Row = { row: number; outcome: string; recordId?: string | null; reasons: { field: string; rule: string; words: string }[] };
const rowsOf = async (tok: string, id: string, phase?: string): Promise<Row[]> => {
  const out: Row[] = [];
  for (let page = 1; page < 20; page++) { const r = await call(tok, "GET", `/platform/imports/${id}/rows?page=${page}${phase ? `&phase=${phase}` : ""}`); const rs = (r.body?.rows ?? []) as Row[]; out.push(...rs); if (rs.length === 0 || out.length >= (r.body?.total ?? 0)) break; }
  return out;
};
const count = (rs: Row[], o: string) => rs.filter((r) => r.outcome === o).length;

// ------------------------------------------------------------------------------------------------ set-up (Sample)
await seedSampleFirms(db);
const comboId = async (key: string) => (await db.combination.findFirst({ where: { combinationKey: key, retiredAt: null, releases: { some: {} } }, select: { id: true } }))?.id ?? null;
if (!(await comboId("vv.single")) || !(await comboId("sp.outside"))) { const l = await call(null, "POST", "/demo/load", { sample: "configured" }, undefined, "user-A"); if (l.status >= 300) { console.error("STOP  the configured Sample did not load", l.status); process.exit(2); } }
const VV = (await comboId("vv.single"))!, SP = (await comboId("sp.outside"))!;
const A = await newFirm("a"), B = await newFirm("b");
ok("setup: two new firms (A, B) with their Owners signed in; the configured Sample's Visitor visa and Study permit released", !!VV && !!SP && !!A.token && !!B.token, { VV, SP });

const people = Array.from({ length: 50 }, (_, i) => ({ given: `Client${i + 1}`, family: `Sample${run}`, email: `pl12-c${i + 1}-${run}@sample.invalid` }));
// AG18-PEOPLE (2) (#7107): "Client: yes" makes each person a case client, so the case rows find them (Lead 14 (1) stands).
const PEOPLE_CSV = ["First name,Last name,Email,Client", ...people.map((p) => `${p.given},${p.family},${p.email},yes`)].join("\n") + "\n";
const PEOPLE_COLS = { columns: { "First name": "givenNames", "Last name": "familyName", Email: "email", Client: "client" } };
const MATTERS: [string, string][] = Array.from({ length: 10 }, (_, i) => [people[i].email, i < 6 ? "Visitor visa" : "Study permit"]);
const CASE_ROWS = [...MATTERS.map(([e, p], i) => `${e},${p},OLD-${run}-${i + 1}`), `${people[10].email},Golden passport,OLD-${run}-11`];
const CASE_CSV = ["Client email,Program,Case number", ...CASE_ROWS].join("\n") + "\n";
const want: Record<string, string> = Object.fromEntries(MATTERS.map(([e, p]) => [e, p === "Visitor visa" ? VV : SP]));

try {
  // ------------------------------------------------------------------------------------------------ BC6 before
  ok("BC6 fail: a new firm's Owner sees \"Import your clients\" not done before any import", (await importDone(A.token)) === false, await ready(A.token));
  const att = await call(A.token, "POST", "/platform/imports/attestation", { version: "2026-11-25.1", confirm: true });
  ok("setup: firm A's Owner confirms the firm may import personal data (AG-18-49)", att.status < 300, att.body);

  // ------------------------------------------------------------------------------------------------ BC1, BC2: people
  const upP = await call(A.token, "POST", `/platform/imports?target=person&source=${encodeURIComponent("Old CRM clients")}`, undefined, PEOPLE_CSV);
  const dryP = await call(A.token, "POST", `/platform/imports/${upP.body?.id}/dry-run`, PEOPLE_COLS);
  const prevP = await rowsOf(A.token, upP.body?.id);
  const personCount = () => db.foPerson.count({ where: { firmId: A.id, email: { endsWith: `-${run}@sample.invalid` } } });
  ok("BC1 people: the dry run lists 50 CREATE rows and writes no one", upP.status === 201 && dryP.status < 300 && count(prevP, "CREATE") === 50 && prevP.length === 50 && (await personCount()) === 0, { up: upP.status, dry: dryP.body, n: prevP.length });
  await call(A.token, "POST", `/platform/imports/${upP.body.id}/run`, { dryRunHash: dryP.body.dryRunHash });
  const vP = await settle(A.token, upP.body.id);
  ok("BC2 people: the run makes 50 people in firm A, each a case client (COMPLETED, 50 created)", vP?.state === "COMPLETED" && vP?.counts?.created === 50 && (await personCount()) === 50
    && (await db.caseClient.count({ where: { firmId: A.id, displayKind: "PERSON", foPersonId: { in: (await db.foPerson.findMany({ where: { firmId: A.id, email: { endsWith: `-${run}@sample.invalid` } }, select: { id: true } })).map((x) => x.id) } } })) === 50, vP);
  ok("BC6 pass: once one import run has finished, firm A's checklist ticks \"Import your clients\"", (await importDone(A.token)) === true, await ready(A.token));

  // ------------------------------------------------------------------------------------------------ BC1, BC2, BC4: cases
  const upC = await call(A.token, "POST", `/platform/imports?target=case&source=${encodeURIComponent("Old CRM matters")}`, undefined, CASE_CSV);
  const PROGRAMS = { groups: [{ names: ["Visitor visa"], to: { kind: "PROGRAM", key: "vv.single" }, confirmed: true }, { names: ["Study permit"], to: { kind: "PROGRAM", key: "sp.outside" }, confirmed: true }, { names: ["Golden passport"], to: null, confirmed: false }] };
  const dryC = await call(A.token, "POST", `/platform/imports/${upC.body?.id}/dry-run`, { columns: { "Client email": "clientEmail", Program: "program", "Case number": "oldSystemNumber" }, programs: PROGRAMS });
  const prevC = await rowsOf(A.token, upC.body?.id);
  const caseCount = () => db.case.count({ where: { firmId: A.id, importBatchId: upC.body?.id } });
  ok("BC1 cases: the dry run lists 10 CREATE rows (60 CREATE with the people) and writes no case", upC.status === 201 && dryC.status < 300 && count(prevC, "CREATE") === 10 && count(prevC, "CREATE") + count(prevP, "CREATE") === 60 && (await caseCount()) === 0,
    { up: upC.status, dry: dryC.body, rows: prevC.map((r) => `${r.row}:${r.outcome}:${r.reasons.map((x) => x.words).join("|")}`) });
  const golden = prevC.find((r) => r.row === 11);
  ok("BC4: the row with an unknown program (\"Golden passport\", mapped to nothing) is SKIP with \"No program or service: not imported as a case\"; never guessed",
    !!golden && golden.outcome === "SKIP" && golden.reasons.some((x) => x.words === NO_PROGRAM_LINE), golden);
  await call(A.token, "POST", `/platform/imports/${upC.body.id}/run`, { dryRunHash: dryC.body.dryRunHash });
  const vC = await settle(A.token, upC.body.id);
  const made = await db.case.findMany({ where: { firmId: A.id, importBatchId: upC.body.id }, select: { id: true, combinationId: true, origin: true, automationState: true, client: { select: { foPersonId: true } } } });
  const emailOf = new Map((await db.foPerson.findMany({ where: { id: { in: made.map((m) => m.client?.foPersonId).filter((x): x is string => !!x) } }, select: { id: true, email: true } })).map((p) => [p.id, p.email]));
  const right = made.filter((m) => want[emailOf.get(m.client?.foPersonId ?? "") ?? ""] === m.combinationId).length;
  ok("BC2 cases: the run makes 10 cases, each on the program its row named (6 Visitor visa, 4 Study permit), imported, Not started",
    made.length === 10 && right === 10 && made.filter((m) => m.combinationId === VV).length === 6 && made.filter((m) => m.combinationId === SP).length === 4 && made.every((m) => m.origin === "IMPORT" && m.automationState === "NOT_STARTED"),
    { state: vC?.state, counts: vC?.counts, made: made.length, right, run: (await rowsOf(A.token, upC.body.id, "RUN")).filter((r) => r.outcome !== "CREATE").map((r) => `${r.row}:${r.outcome}:${r.reasons.map((x) => x.words).join("|")}`) });
  ok("BC4: the unknown program's row made no case (its client has none)", (await db.case.count({ where: { firmId: A.id, client: { foPersonId: (await db.foPerson.findFirst({ where: { firmId: A.id, email: people[10].email }, select: { id: true } }))?.id ?? "-" } } })) === 0);

  // ------------------------------------------------------------------------------------------------ BC3
  const again = await call(A.token, "POST", `/platform/imports/${upC.body.id}/run`, { dryRunHash: dryC.body.dryRunHash });
  ok("BC3 cases: the case batch cannot run twice (409 ALREADY_RUN) and still holds 10 cases", again.status === 409 && (await caseCount()) === 10, again.body);
  const upP2 = await call(A.token, "POST", `/platform/imports?target=person&source=${encodeURIComponent("Old CRM clients")}`, undefined, PEOPLE_CSV);
  const dryP2 = await call(A.token, "POST", `/platform/imports/${upP2.body?.id}/dry-run`, PEOPLE_COLS);
  const prevP2 = await rowsOf(A.token, upP2.body?.id);
  await call(A.token, "POST", `/platform/imports/${upP2.body.id}/run`, { dryRunHash: dryP2.body.dryRunHash });
  const vP2 = await settle(A.token, upP2.body.id);
  ok("BC3 people: the same file again lists no CREATE and its run adds no one (still 50 people)", count(prevP2, "CREATE") === 0 && vP2?.counts?.created === 0 && (await personCount()) === 50, { prev: prevP2.length, v: vP2 });

  // ------------------------------------------------------------------------------------------------ BC5 undo
  const undoC = await call(A.token, "POST", `/platform/imports/${upC.body.id}/undo`, { confirm: true });
  const uC = await settle(A.token, upC.body.id);
  const undoRows = await rowsOf(A.token, upC.body.id, "UNDO");
  ok("BC5 undo, cases: the case batch's undo ends and keeps the 10 cases, each listed Kept (SKIP) with \"is a case\"",
    undoC.status < 300 && uC?.state === "UNDONE" && undoRows.length === 10 && undoRows.every((r) => r.outcome === "SKIP" && r.reasons.some((x) => x.words.includes("is a case"))) && (await caseCount()) === 10,
    { undo: undoC.status, state: uC?.state, rows: undoRows.slice(0, 2) });
  const undoP = await call(A.token, "POST", `/platform/imports/${upP.body.id}/undo`, { confirm: true });
  const uP = await settle(A.token, upP.body.id);
  const undoPRows = await rowsOf(A.token, upP.body.id, "UNDO");
  const withCase = new Set(MATTERS.map(([e]) => e));
  const left = await db.foPerson.findMany({ where: { firmId: A.id, email: { endsWith: `-${run}@sample.invalid` } }, select: { email: true } });
  ok("BC5 undo, people: the people batch's undo removes the 40 people no case uses and keeps the 10 a case uses (listed Kept with its reason)",
    undoP.status < 300 && uP?.state === "UNDONE" && count(undoPRows, "CREATE") === 40 && count(undoPRows, "SKIP") === 10 && left.length === 10 && left.every((p) => withCase.has(p.email ?? "")),
    { undo: undoP.status, state: uP?.state, removed: count(undoPRows, "CREATE"), kept: count(undoPRows, "SKIP"), left: left.length });
  ok("BC6: an undo does not untick \"Import your clients\" (one run finished)", (await importDone(A.token)) === true);

  // ------------------------------------------------------------------------------------------------ BC6 fail, BC7 walls
  ok("BC7 walls: firm B's Owner lists none of firm A's imports", ((await call(B.token, "GET", "/platform/imports")).body?.imports ?? []).length === 0);
  ok("BC7 walls: firm B's Owner cannot open firm A's batch (404)", (await call(B.token, "GET", `/platform/imports/${upC.body.id}`)).status === 404);
  ok("BC7 walls: firm B holds none of firm A's people or cases", (await db.foPerson.count({ where: { firmId: B.id, email: { endsWith: `-${run}@sample.invalid` } } })) === 0 && (await db.case.count({ where: { firmId: B.id } })) === 0);
  ok("BC7 walls: firm B's checklist item stays not done after firm A's runs", (await importDone(B.token)) === false);
  await call(B.token, "POST", "/platform/imports/attestation", { version: "2026-11-25.1", confirm: true });
  const upF = await call(B.token, "POST", `/platform/imports?target=case&source=${encodeURIComponent("Nothing")}`, undefined, `Client email,Program\n${people[0].email},Visitor visa\n`);
  const dryF = await call(B.token, "POST", `/platform/imports/${upF.body?.id}/dry-run`, { columns: { "Client email": "clientEmail", Program: "program" }, programs: { groups: [{ names: ["Visitor visa"], to: { kind: "PROGRAM", key: "vv.single" }, confirmed: true }] } });
  await call(B.token, "POST", `/platform/imports/${upF.body?.id}/run`, { dryRunHash: dryF.body?.dryRunHash });
  const vF = await settle(B.token, upF.body?.id);
  ok("BC6 fail / BC7: firm B's case row naming firm A's client is an error (FAILED, nothing imported) and does not tick firm B's item",
    vF?.state === "FAILED" && (await importDone(B.token)) === false && (await db.case.count({ where: { firmId: B.id } })) === 0, vF);

  // ------------------------------------------------------------------------------------------------ BC8 Pricing
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" })).newPage();
    const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(`${BASE}/pricing`); await p.locator("[data-plan]").first().waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle");
    const line = p.locator('[data-offer="bring-clients"]');
    ok("BC8 pass: Pricing shows the one offer line, word for word", (await line.count()) === 1 && (await line.innerText()).trim() === LINE && await line.isVisible(), await line.count() ? await line.innerText() : null);
    ok("BC8 fail: the line is not repeated inside a plan card, and states no setup time (Sample until the founder states one)", (await p.locator("[data-plan] [data-offer]").count()) === 0 && !/\b(day|days|hour|hours|week|weeks)\b/i.test(await line.innerText()));
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok("BC8: axe finds no serious or critical WCAG A/AA violation on Pricing at 1440 px", bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
    ok("BC8: no page error on Pricing", errors.length === 0, errors);
  } finally { await browser.close(); }
} finally {
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
