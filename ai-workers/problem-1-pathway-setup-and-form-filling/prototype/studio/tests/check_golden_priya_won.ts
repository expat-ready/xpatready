// GOLDEN-PRIYA-WON (R1.80; QA-1362, Major on Film 1's path): the family whose case the investor film opens, Priya Raman
// (the demo front office's lead 0007), is a won, signed client in the golden copy, and every screen says so alike:
//   * the Prospects board (GET /api/front-office/prospects, the Owner's read): her prospect on "Won – client" (a WON
//     stage), won by her retainer signed online (E_SIGNED), whose one retainer reads Signed (its card's read);
//   * Clients (GET /api/runtime/clients and /:id): one client record for her, made from that same won prospect
//     (prospect_id), holding the family case; its "Open a case?" offer is used (the case was opened from it);
//   * the case page (GET /api/runtime/cases/:id): the family case (its firm reference SAMPLE-VV-FAMILY-1, the film's
//     C-2026-00001) names that same client record;
//   and the server's own golden check (GET /api/demo/golden, check.familyClient) reads her won and signed.
// Two parts:
//   unit (no copy): demo-golden-check.ts wonAndSigned passes only a client from a prospect on a WON stage with a Signed
//     retainer; the Sample file signs Priya's retainer (finished-story.ts wonInFrontOffice).
//   copy (with a port): after tools/demo-golden.sh (exit 0) the three screens' reads above. Fail-side (the PR's mutation):
//     with her retainer not signed (her prospect left on RETAINER_SENT) the same command exits 1.
// No browser, no model call (US$0). Sample data (AGENTS rule 4).
//   zsh studio/tools/isolated.sh rt_gpw 4437 start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx studio/tests/check_golden_priya_won.ts 4437 xr_studio_rt_gpw
//   (unit part only, no copy: the same command with no port; tsx needs --tsconfig studio/api/tsconfig.json, as run-suites.sh gives it)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { readDemoFrontOffice } from "../api/src/demo-front-office.ts";
import { wonAndSigned } from "../api/src/demo-golden-check.ts";
import { wonInFrontOffice } from "../api/src/finished-story.ts";
import { FAST_SEND_QUEUE, jobsQueuePolls } from "../api/src/platform/jobs/platform-jobs.ts";
import { SEND_QUEUE } from "../api/src/platform/messages/send/messages.ts";
import { SAMPLE_CASE } from "../api/src/sample-cases.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const PRINCIPAL = SAMPLE_CASE.principal, REFERENCE = SAMPLE_CASE.reference;

// ---- unit: the rule and the Sample file
ok("U1 pass: a client from a prospect on a WON stage with a Signed retainer is won and signed", wonAndSigned({ prospect: "P-00006", stageKind: "WON", retainers: ["SIGNED"] }));
ok("U2 fail-side: the prospect still on Retainer sent (QA-1362's case) is not", !wonAndSigned({ prospect: "P-00006", stageKind: "ACTIVE", retainers: ["SENT"] }));
ok("U3 fail-side: won with no Signed retainer (Convert by hand) is not \"signed\"", !wonAndSigned({ prospect: "P-00006", stageKind: "WON", retainers: [] }) && !wonAndSigned({ prospect: "P-00006", stageKind: "WON", retainers: ["WITHDRAWN"] }));
ok("U4 fail-side: a client opened with no prospect (a plain new case) is not", !wonAndSigned({ prospect: null, stageKind: null, retainers: [] }));
const lead = readDemoFrontOffice().leads.find((l) => `${l.givenNames} ${l.familyName}` === PRINCIPAL);
ok(`U5 the Sample file signs ${PRINCIPAL}'s retainer (lead ${lead?.requestId.slice(-4)}), so the front office wins her`, lead?.retainer?.signed === true && wonInFrontOffice(PRINCIPAL), lead?.retainer);
ok("U6 only the email send queue polls every 0.5 s, and only on a copy set to local; every other queue, staging (test), production and unset keep 2 s", JSON.stringify(jobsQueuePolls("local")) === JSON.stringify({ [SEND_QUEUE]: 0.5 }) && FAST_SEND_QUEUE === SEND_QUEUE && [jobsQueuePolls("test"), jobsQueuePolls("production"), jobsQueuePolls(undefined), jobsQueuePolls("LOCAL")].every((m) => Object.keys(m).length === 0), [jobsQueuePolls("local"), jobsQueuePolls("test")]);

// ---- copy: the one command, then the three screens
const PORT = process.argv[2] ? Number(process.argv[2]) : null, DB = process.argv[3];
if (PORT) {
  if (PORT === 4400 || !DB) { console.log("refused: run on an isolated copy with its database name, never the demo (:4400)"); process.exit(2); }
  const BASE = `http://localhost:${PORT}/api`;
  const run = spawnSync("bash", [join(import.meta.dirname, "..", "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_080_000 });   // under run-suites.sh's 1200 s per suite
  const out = `${run.stdout}${run.stderr}`;
  console.log(out.trim().split("\n").map((l) => `   | ${l}`).join("\n"));
  ok("C1 demo-golden.sh exits 0", run.status === 0, run.status);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    const file = readDemoFrontOffice();
    const firm = await db.platformFirm.findUniqueOrThrow({ where: { key: file.firmKey }, select: { id: true } });
    const email = (await db.platformStaff.findFirstOrThrow({ where: { firmId: firm.id, actorId: file.ownerActorId }, select: { email: true } })).email;
    const signIn = await fetch(`${BASE}/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: file.firmKey, email, secondStep: true }) });
    const tok = ((await signIn.json()) as { token?: string }).token;
    if (!tok) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
    const get = async <T,>(path: string, headers: Record<string, string> = { authorization: `Bearer ${tok}` }) => { const r = await fetch(`${BASE}/${path}`, { headers }); return { status: r.status, body: (await r.json().catch(() => null)) as T }; };

    // The case page: the family case by its firm reference (the case table is walled, so read as its firm through the route).
    const [kase] = await db.$queryRaw<{ id: string }[]>`select id::text from runtime_case where firm_key = ${file.firmKey} and reference = ${REFERENCE}`;
    type CaseView = { case_number: string; reference: string; client_record: { id: string; number: string; display_name: string } | null };
    const page = kase ? await get<CaseView>(`runtime/cases/${kase.id}`, { "x-actor": "user-O" }) : null;
    const rec = page?.body?.client_record ?? null;
    ok(`S1 the case page: ${REFERENCE} (${page?.body?.case_number}) names ${PRINCIPAL}'s client record`, page?.status === 200 && rec?.display_name === PRINCIPAL && /^C-\d{4}-00001$/.test(page.body.case_number), page?.body && { case_number: page.body.case_number, client_record: rec });

    // Clients: her one record, from the won prospect, holding that case; its offer used.
    type ClientLine = { id: string; number: string; display_name: string; cases: number };
    const list = (await get<{ clients: ClientLine[] }>("runtime/clients")).body?.clients ?? [];
    const hers = list.filter((c) => c.display_name.trim().toLowerCase() === PRINCIPAL.toLowerCase());
    type ClientOne = { number: string; prospect_id: string | null; cases: { id: string; case_number: string }[] };
    const one = hers.length === 1 ? (await get<ClientOne>(`runtime/clients/${hers[0].id}`)).body : null;
    const offer = hers.length === 1 ? (await get<{ offer: unknown; reason?: string }>(`runtime/clients/${hers[0].id}/offer`)).body : null;
    ok(`S2 Clients: one record for ${PRINCIPAL}, the case page's, from a won prospect, holding the family case; its "Open a case?" offer used`,
      hers.length === 1 && hers[0].id === rec?.id && !!one?.prospect_id && one.cases.length === 1 && one.cases[0].id === kase?.id && one.cases[0].case_number === page?.body?.case_number && offer?.reason === "USED",
      { hers, one, offer });

    // The Prospects board: that same prospect, Won – client, signed online, its one retainer Signed.
    type Row = { id: string; number: string; name: string; stage: { key: string; label: string; kind: string }; wonVia: string | null };
    const board = (await get<Row[]>("front-office/prospects")).body ?? [];
    const p = board.find((r) => r.id === one?.prospect_id);
    const retainers = p ? (await get<{ status: string }[]>(`front-office/prospects/${p.id}/retainers`)).body ?? [] : [];
    ok(`S3 the Prospects board: ${PRINCIPAL}'s prospect (${p?.number}) is on "Won – client", won by her retainer signed online, its one retainer Signed`,
      p?.name === PRINCIPAL && p.stage.kind === "WON" && p.stage.label === "Won – client" && p.wonVia === "E_SIGNED" && retainers.length === 1 && retainers[0].status === "SIGNED",
      { p, retainers, board: board.map((r) => [r.name, r.stage.key]) });

    // One status: the server's own golden check reads the same client, prospect and Signed retainer.
    type Golden = { golden?: { check?: { familyClient?: { caseNumber: string | null; client: string | null; prospect: string | null; stage: string | null; retainer: string | null; won: boolean } } } };
    const fc = (await get<Golden>("demo/golden", { "x-actor": "user-A" })).body?.golden?.check?.familyClient ?? null;
    ok("S4 the golden check reads the same: the case's client won and signed, on all three screens alike",
      fc?.won === true && fc.caseNumber === page?.body?.case_number && fc.client === `${PRINCIPAL} (${rec?.number})` && fc.prospect === p?.number && fc.stage === "Won – client" && fc.retainer === "SIGNED", fc);
  } finally { await db.$disconnect(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
