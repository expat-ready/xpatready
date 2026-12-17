// PL-2 (G3, design/production-look-research-2026-12-08.md §3): the golden demo copy (api/src/demo-golden.ts,
// tools/demo-golden.sh). On an isolated copy with the local sign-in. In the nightly set like every suite (the nightly run
// takes all of them each night on main), so a night that breaks the golden story is red. No browser, no model call (US$0).
//   pass: after the one command, the Owner's pipeline has values in >= 4 stages; the family case has >= 3 of its filings
//         submitted; no open lead or prospect name matches samples/demo-residue-names.json; the walk residue written
//         before is closed or lost (never deleted), each with one audit line; GET /api/demo/golden gives the
//         "Last reset" time and the golden check; a second run sweeps nothing and passes again. QA-1081: no form copy of the
//         family case is "Out of date" (Forms' newest copy of each applying form); its readiness names only the fourth
//         filing, with no "Must fix" but the representative's review and the validated-copy line. QA1082-WON-PROSPECT: the
//         board shows the seeded prospects, Retainer sent >= 1, and one Won – client (E_SIGNED) for each lead the file signs,
//         each retainer reading Signed (fails on main before it: 0 won). GOLDEN-PRIYA-WON: two signed leads (Tomas Novak
//         and Priya Raman), one unsigned on Retainer sent (Grace Mensah).
//   fail: the refusal: PLATFORM_ENVIRONMENT test, production or unset, or a non-demo workspace, refuses; the command
//         against a port where no copy answers changes nothing (exit 3); before the sweep the check finds the residue
//         (ok false; the sweep is what clears it); a finish without RESET is refused. QA-1081: a newest copy out of date is
//         named; a Must fix other than the two left on purpose is named; the thin case (release 1, nothing submitted) does
//         not read finished.
//   QA-1080 (demo scene 9, the guardrail): pass: one Documents line of the family case holds a value from a saved AI
//         read, replayed, awaiting Confirm & use; the spend ledger is the same after the reset as before (no model call).
//         fail: the thin case (nothing uploaded) holds no such value; a ledger with one more line reads as changed.
//         (b), a saved AI review that replays on Review, waits on a recorded live review of the story's values (Lead).
//   zsh studio/tools/isolated.sh pl2_golden 4691 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pl2_golden.ts 4691 xr_studio_pl2_golden
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkGolden, familyReadiness, familyReads, goldenRefusal, MIN_SUBMITTED, MIN_VALUED_STAGES, outOfDateCopies, readFamily, readResidue, residueHit, type PrepareRead } from "../api/src/demo-golden-check.ts";
import { readDemoFrontOffice } from "../api/src/demo-front-office.ts";
import { LEDGER_DIR } from "../../p2/policy.ts";

const PORT = Number(process.argv[2] ?? 4691), DB = process.argv[3] ?? "xr_studio_pl2_golden", BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
if (PORT === 4400) { console.log("refused: this check resets the demo; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
// One retry on a connection error only (never on an HTTP answer): a keep-alive socket left idle while the command runs
// for minutes can be closed by the server, and the next write then fails with EPIPE.
const fetchOnce = (url: string, init: RequestInit) => fetch(url, init).catch(() => fetch(url, init));
const demo = async (method: string, path: string, body?: unknown, type = "application/json") => {
  const r = await fetchOnce(`${BASE}/api/demo/${path}`, { method, headers: { "x-actor": "user-A", "content-type": type }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};
const golden = (port = PORT) => spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(port)], { encoding: "utf8", timeout: 1_200_000 });
const file = readDemoFrontOffice(), pats = readResidue();
/** QA-1080 (3): the spend ledger as it stands (its file's checksum; "none" when no file yet). */
const ledgerSum = (dir = LEDGER_DIR) => { const f = join(dir, "spend.jsonl"); return existsSync(f) ? createHash("sha256").update(readFileSync(f)).digest("hex") : "none"; };
type Waiting = { fact: string; state: string; replayed: boolean; source?: { reader?: string } };
/** QA-1080 (1): the values of a case read from a document that wait for Confirm & use, replayed from a saved AI read,
 *  read as the case's officer (QA-1081's reader) on the drawer's own route; null when a route refuses. */
const waitingValues = async (caseId: string): Promise<Waiting[] | null> => {
  const get = async <T,>(who: string, path: string) => { const r = await fetchOnce(`${BASE}/api${path}`, { method: "GET", headers: { "x-actor": who } }); return r.status < 300 ? await r.json() as T : null; };
  const officer = (await get<{ team?: { officers?: { id: string }[] } }>("user-O", `/runtime/cases/${caseId}`))?.team?.officers?.[0]?.id ?? "user-O";
  const p = await get<{ proposals: Waiting[] }>(officer, `/runtime/cases/${caseId}/proposals`);
  return p ? p.proposals.filter((x) => x.state === "proposed" && x.replayed && x.source?.reader === "ai_vision") : null;
};
{
  const dir = mkdtempSync(join(tmpdir(), "qa1080-ledger-"));
  appendFileSync(join(dir, "spend.jsonl"), "{}\n"); const a = ledgerSum(dir); appendFileSync(join(dir, "spend.jsonl"), "{}\n");
  ok("QA-1080 fail: a ledger with one more line reads as changed", a !== ledgerSum(dir) && ledgerSum(join(dir, "none")) === "none");
  rmSync(dir, { recursive: true, force: true });
}

// ---- fail: the refusal (unit: the server reads the environment at each call)
ok("PL-2 fail: PLATFORM_ENVIRONMENT=test refuses", goldenRefusal({ PLATFORM_ENVIRONMENT: "test" }, true) !== null);
ok("PL-2 fail: PLATFORM_ENVIRONMENT=production refuses", goldenRefusal({ PLATFORM_ENVIRONMENT: "production" }, true) !== null);
ok("PL-2 fail: PLATFORM_ENVIRONMENT unset refuses", goldenRefusal({}, true) !== null);
ok("PL-2 fail: local but not the demo workspace refuses", goldenRefusal({ PLATFORM_ENVIRONMENT: "local" }, false) !== null);
ok("PL-2 pass: local and the demo workspace may run", goldenRefusal({ PLATFORM_ENVIRONMENT: "local" }, true) === null);
ok("PL-2 pass: the residue list matches a walk's name and none of the seed's", residueHit("Rae Walk (Sample)", pats) && residueHit("Lee Sample", pats)
  && file.leads.every((l) => !residueHit(`${l.givenNames} ${l.familyName}`, pats)));
// ---- QA-1081 fail twins (unit: the two reads on the routes' own shapes)
const copy = (out_of_date: boolean) => ({ out_of_date, stale: false, locked: null });
ok("QA-1081 fail: a form whose newest copy is out of date is named (the Online IMM 5257 on main)", outOfDateCopies({ forms: [{ form: "IMM 5257", person: "Client A", applies: true, copies: [copy(true)] }] }).join() === "IMM 5257 for Client A");
ok("QA-1081 pass: an earlier copy out of date, or a form that no longer applies, is not named", outOfDateCopies({ forms: [{ form: "IMM 5257", person: "Client A", applies: true, copies: [copy(false), copy(true)] }, { form: "IMM 5475", person: "Client A", applies: false, copies: [copy(true)] }] }).length === 0);
const prep = (extra: { code: string; item?: string; words: string; severity?: string }[], open = 1): PrepareRead => ({
  filings: [{ id: "f1", label: "Filing 1" }, { id: "f2", label: "Filing 2" }],
  figures: [{ filing: "f1", submitted: open < 2 }, { filing: "f2", submitted: false }], case_figure: { state_filing: "f2", score_filing: "f2" },
  readiness: [{ filing: "f1", blocks: [], warns: [] }, { filing: "f2", blocks: [{ code: "barcode_not_validated", item: "i1", words: "no validated copy" }],
    warns: [{ code: "representative_review", words: "not reviewed", severity: "critical" }, { code: "missing_signature", item: "i1", words: "IMM 5257 must be signed in pen by the person.", severity: "critical" }, { code: "hand_write", item: "i1", words: "write by hand", severity: "warning" }, ...extra] }] });
const fine = familyReadiness(prep([]));
ok("QA-1081 pass: one filing open, named by the header, waiting only for the representative's review and the validated copy", familyReads({ outOfDate: [], readiness: fine }) && fine.waitsFor.length === 2, fine);
const extra = familyReadiness(prep([{ code: "missing_signature", item: "i9", words: "Filing 2: another form must be signed", severity: "critical" }]));
ok("QA-1081 fail: any other Must fix is named and the case does not read finished", !familyReads({ outOfDate: [], readiness: extra }) && extra.mustFix.length === 1, extra);
ok("QA-1081 fail: two filings open does not read finished", !familyReads({ outOfDate: [], readiness: familyReadiness(prep([], 2)) }));
const unset = familyReadiness(prep([{ code: "missing_signature", item: "i1", words: "Filing 2: how IMM 5257 is signed is not set on the release's line", severity: "critical" }]));
ok("QA-1081 fail: a signature line of the barcode form other than \"signed in pen\" stays a Must fix (review N2)", unset.mustFix.length === 1 && !familyReads({ outOfDate: [], readiness: unset }), unset);
ok("QA-1081 fail: a copy out of date does not read finished", !familyReads({ outOfDate: ["IMM 5257 for Client A"], readiness: fine }));

const ledger0 = ledgerSum(); // before the first load of the story below
const none = golden(1);
ok("PL-2 fail: the command against a port where no copy answers exits 3 and changes nothing", none.status === 3, none.stdout + none.stderr);

try {
  // ---- setup: walk residue, written as a walk writes it (the Owner through the staff API): an engaged prospect and an open lead
  const firm = await db.platformFirm.findUniqueOrThrow({ where: { key: file.firmKey }, select: { id: true } });
  const ownerEmail = (await db.platformStaff.findFirstOrThrow({ where: { firmId: firm.id, actorId: file.ownerActorId }, select: { email: true } })).email;
  const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: file.firmKey, email: ownerEmail, secondStep: true }) });
  const tok = ((await signIn.json()) as { token?: string }).token;
  if (!tok) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const fo = async <T>(method: string, path: string, body?: unknown) => {
    const r = await fetchOnce(`${BASE}/api/front-office/${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: (await r.json().catch(() => null)) as T };
  };
  const walk = await fo<{ id: string }>("POST", "leads", { requestId: "0f2e7a10-9c1b-4d2e-8a3f-5b6c7d8e9f01", givenNames: "Rae", familyName: "Walk (Sample)", email: "rae.walk@example.invalid", phone: "+1 416 555 0191", source: "Walk", confirmedNew: true });
  const engaged = walk.body?.id ? await fo<{ id: string }>("POST", `leads/${walk.body.id}/engage`) : null;
  const open = await fo<{ id: string }>("POST", "leads", { requestId: "0f2e7a10-9c1b-4d2e-8a3f-5b6c7d8e9f02", givenNames: "Tia", familyName: "Test", email: "tia.test@example.invalid", phone: "+1 416 555 0192", source: "Walk", confirmedNew: true });
  ok("PL-2 setup: a walk's prospect and a walk's open lead are on the board", (walk.status === 201 || walk.status === 200) && !!engaged && engaged.status < 300 && open.status < 300, { walk, engaged, open });

  // ---- fail: the story alone leaves the residue (front-office rows survive every reset): the check finds it
  const started = await demo("POST", "checkpoints/finished-story", { confirm: "RESET" });
  let story: Record<string, any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any -- the status route's story, read loosely
  for (const until = Date.now() + 900_000; started.status === 202 && Date.now() < until;) {
    await new Promise((res) => setTimeout(res, 3000));
    story = (await demo("GET", "status")).body?.story ?? null;
    if (story?.state !== "running") break;
  }
  ok("PL-2 setup: the finished story loads", story?.state === "done", story?.error ?? story?.state);
  const ws = await db.workspace.findFirstOrThrow({ where: { key: "demo" }, select: { id: true } });
  const before = await checkGolden(db, ws.id, story?.cases?.family ?? null, file, pats);
  ok("PL-2 fail: before the sweep the check finds the residue names and is not ok", !before.ok && before.residueLeft.some((x) => /Walk/.test(x)) && before.residueLeft.some((x) => /Test/.test(x)), before);
  ok("PL-2 fail: a finish without RESET is refused (400) and sweeps nothing", (await demo("POST", "golden/finish", {})).status === 400
    && (await db.foLead.count({ where: { firmId: firm.id, state: "OPEN", person: { familyName: "Test" } } })) === 1);
  ok("PL-2 fail: a finish sent as a form post is refused (415)", (await demo("POST", "golden/finish", { confirm: "RESET" }, "application/x-www-form-urlencoded")).status === 415);

  // ---- pass: the one command
  const audits0 = await db.auditEvent.count({ where: { firmId: firm.id, action: { in: ["lead.closed", "prospect.lost"] } } });
  const run = golden();
  console.log(run.stdout.trim().split("\n").map((l) => `      ${l}`).join("\n"));
  ok("PL-2 pass: the one command exits 0 (PASS)", run.status === 0 && /PASS {2}golden demo copy/.test(run.stdout), run.stdout + run.stderr);
  // The server's own check (the case side is walled: this check's client sees no filing outside the app's firm scope).
  const last = await demo("GET", "golden");
  const after = (last.body?.golden?.check ?? { valuedStages: [], submitted: 0, filings: 0, residueLeft: ["no check"] }) as { valuedStages: string[]; submitted: number; filings: number; residueLeft: string[] };
  ok(`PL-2 pass: the pipeline has values in >= ${MIN_VALUED_STAGES} stages`, after.valuedStages.length >= MIN_VALUED_STAGES, after.valuedStages);
  ok(`PL-2 pass: the family case has >= ${MIN_SUBMITTED} of its filings submitted (${after.submitted} of ${after.filings})`, after.submitted >= MIN_SUBMITTED, after);
  ok("PL-2 pass: no open lead or prospect name matches the residue list", after.residueLeft.length === 0, after.residueLeft);
  type Row = { id: string; name: string; stage: { key: string }; valueCents: number | null; wonVia: string | null };
  const board = (await fo<Row[]>("GET", "prospects")).body ?? [];
  const seededProspects = file.leads.filter((l) => l.stage).length;   // QA1082-WON-PROSPECT: from the file (8: one on Retainer sent, two won)
  ok(`PL-2 pass: the Owner's board (the screen's read) shows no residue name, and the ${seededProspects} seeded prospects`, board.every((r) => !residueHit(r.name, pats)) && board.length === seededProspects, board.map((r) => r.name));
  ok("PL-2 pass (QA1082-WON-PROSPECT step 1): the pipeline shows Retainer sent >= 1", board.filter((r) => r.stage.key === "RETAINER_SENT").length >= 1, board.map((r) => r.stage.key));
  // GOLDEN-PRIYA-WON: one Won – client for each lead the file signs (by name), each checked as QA1082 step 2 checked its one.
  const signedNames = file.leads.filter((l) => l.retainer?.signed).map((l) => `${l.givenNames} ${l.familyName}`).sort();
  const won = board.filter((r) => r.stage.key === "RETAINER_SIGNED");
  ok(`PL-2 pass (QA1082-WON-PROSPECT step 2): the pipeline shows Won – client for exactly the ${signedNames.length} leads the file signs (${signedNames.join(", ")})`,
    signedNames.length >= 1 && JSON.stringify(won.map((r) => r.name).sort()) === JSON.stringify(signedNames), { won: won.map((r) => [r.name, r.wonVia]), signedNames });
  for (const w of won) {
    const signed = (await fo<{ id: string; status: string }[]>("GET", `prospects/${w.id}/retainers`)).body ?? [];
    ok(`PL-2 pass (QA1082-WON-PROSPECT step 2): ${w.name} won by the retainer signed online (E_SIGNED), whose one retainer reads Signed on its card`,
      w.wonVia === "E_SIGNED" && signed.length === 1 && signed[0].status === "SIGNED", { w, signed });
    // The seed's own signature, as J-54 walks it: both signers consented then signed (the client first), on the stand-in rail.
    const req = signed.length === 1 ? await db.foSignatureRequest.findFirst({ where: { firmId: firm.id, documentId: signed[0].id, status: "SIGNED" }, include: { signers: { orderBy: { signOrder: "asc" } }, evidence: true } }) : null;
    ok(`PL-2 pass (QA1082 step 2): ${w.name}'s signature request is SIGNED on the stand-in rail (FAKE): the client, then the representative, each after their consent; the sealed copy and audit file are stored`,
      req?.provider === "FAKE" && req.signers.length === 2 && req.signers[0].role === "CLIENT" && req.signers.every((x) => x.consentedAt && x.signedAt && x.consentTextVersion) && req.signers[0].signedAt! <= req.signers[1].signedAt! && !!req.evidence?.sealedSha256 && !!req.evidence.auditSha256,
      req && { provider: req.provider, signers: req.signers.map((x) => [x.role, !!x.consentedAt, !!x.signedAt]), evidence: !!req.evidence });
    // FO-8's catch-up (case-clients/live.ts, every 10 s) makes the won prospect a client, as for a person's signature.
    let client = 0;
    for (let i = 0; i < 40 && !client; i++) { client = await db.caseClient.count({ where: { firmId: firm.id, prospectId: w.id } }); if (!client) await new Promise((r) => setTimeout(r, 500)); }
    // RESET-CASE-CLIENT (Lead 3 on #7229): every client row counted, with its workspace (and whether it still exists) and its
    // creating actor, so a count other than 1 names its cause in the log.
    const clientRows = await db.$queryRaw<{ id: string; workspace_id: string; workspace_exists: boolean; created_by: string; created_at: Date }[]>`
      select c.id::text as id, c.workspace_id::text as workspace_id, exists (select 1 from workspace w where w.id = c.workspace_id) as workspace_exists, c.created_by, c.created_at
        from case_client c where c.firm_id = ${firm.id}::uuid and c.prospect_id = ${w.id}::uuid order by c.created_at`;
    console.log(`PL-2 won prospect's client rows, ${w.name} (${clientRows.length}): ${JSON.stringify(clientRows)}`);
    ok(`PL-2 pass (QA1082 step 2): ${w.name}'s won prospect became a client (FO-8's catch-up)`, client === 1, { client, rows: clientRows });
  }
  const kept = await db.foLead.findMany({ where: { firmId: firm.id, person: { familyName: { in: ["Walk (Sample)", "Test"] } } }, select: { state: true, prospects: { select: { stage: { select: { kind: true } } } } } });
  ok("PL-2 pass: the residue is closed or lost, never deleted", kept.length === 2 && kept.some((l) => l.state === "CLOSED") && kept.some((l) => l.prospects.some((p) => p.stage.kind === "LOST")), kept);
  const audits1 = await db.auditEvent.count({ where: { firmId: firm.id, action: { in: ["lead.closed", "prospect.lost"] } } });
  ok("PL-2 pass: each change wrote its audit line (one close, one lost)", audits1 - audits0 === 2, { audits0, audits1 });
  ok("PL-2 pass: GET /api/demo/golden gives the Last reset time and the golden check", last.status === 200 && typeof last.body?.lastReset === "string" && last.body?.golden?.ok === true
    && last.body.golden.at >= last.body.lastReset && last.body.allowed === true, last.body);

  // ---- QA-1081: the family case reads finished (the server's own reads, through the product's routes as the case officer)
  const g = last.body?.golden?.check as { outOfDate?: string[]; readiness?: { open: string[]; named: string[]; mustFix: string[]; waitsFor: string[] } } | undefined;
  ok("QA-1081 pass: no form copy of the family case is Out of date after the reset", Array.isArray(g?.outOfDate) && g!.outOfDate!.length === 0, g?.outOfDate);
  ok("QA-1081 pass: the case's readiness names only the fourth filing, no Must fix but the representative's review or the validated-copy line",
    !!g?.readiness && g.readiness.open.length === 1 && g.readiness.named.join() === g.readiness.open.join() && g.readiness.mustFix.length === 0 && (after.filings - after.submitted) === 1, g?.readiness);
  ok("QA-1081 pass: the script's words show in the command's output (read back, waiting)", /forms: no copy out of date/.test(run.stdout) && /readiness: open: .+; waits for /.test(run.stdout), run.stdout);
  const read = async <T,>(who: string, path: string) => { const r = await fetchOnce(`${BASE}/api${path}`, { method: "GET", headers: { "x-actor": who } }); return r.status < 300 ? await r.json() as T : null; };
  // The thin case of the story the command just loaded (each reset deletes the cases of the load before it).
  const thin = (await demo("GET", "status")).body?.story?.cases?.thin as string | undefined;
  const thinReads = thin ? await readFamily(read, thin) : null;
  ok("QA-1081 fail: the thin case (release 1, nothing answered or submitted) does not read finished: both routes answer and its Must fix lines are named",
    !!thinReads && !thinReads.outOfDate.includes("Forms could not be read") && !thinReads.readiness.mustFix.includes("Ready to file could not be read")
    && thinReads.readiness.open.length >= 1 && thinReads.readiness.mustFix.length > 0 && !familyReads(thinReads), thinReads);

  // ---- QA-1080: the guardrail to show (scene 9), and no model call
  const family = (await demo("GET", "status")).body?.story?.cases?.family as string | undefined;
  const waiting = family ? await waitingValues(family) : null;
  ok("QA-1080 pass: one Documents value of the family case, from a saved AI read (replayed), waits for Confirm & use", !!waiting && waiting.length === 1 && waiting[0].fact === "case.funds_available_cad", waiting);
  const thinWaiting = thin ? await waitingValues(thin) : null;
  ok("QA-1080 fail: the thin case (nothing uploaded) has no value waiting for Confirm & use", !!thinWaiting && thinWaiting.length === 0, thinWaiting);
  ok("QA-1080 pass: the spend ledger is unchanged by the reset (no model call, US$0)", ledgerSum() === ledger0, { before: ledger0, after: ledgerSum() });
  console.log("NOTE  QA-1080 (b): a saved AI review that replays on Review waits on one recorded live review of the story's final values (question to the tech lead on the PR)");

  // ---- pass: a second run sweeps nothing and passes
  const again = golden();
  ok("PL-2 pass: a second run sweeps nothing and passes", again.status === 0 && /residue: 0 leads closed, 0 prospects marked lost/.test(again.stdout), again.stdout + again.stderr);
  // Review Nit 1: the ledger the server writes is this one only when both share P2_LEDGER_DIR (run-suites and isolated.sh
  // pass it down); on the Mac's shared ledger an approved paid run of another lane during this check would fail it.
  ok("QA-1080 pass: the spend ledger is still unchanged after the second reset", ledgerSum() === ledger0, { before: ledger0, after: ledgerSum() });
} finally {
  await db.$disconnect();
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
