// QA-1307 (FILM-GOLDEN-CLIENTS): the golden demo copy lists each person once on Clients. Two parts:
//   unit (no copy): demo-golden-check.ts twiceAsClient names a person with two client records (same name and kind,
//     spaces and letter case aside; or the same front-office person under two names) and passes distinct people and a
//     company named like a person; finished-story.ts wonInFrontOffice finds the thin case's principal among the demo
//     front office's signed retainers; clientNamed finds the won prospect's client, waits for the poll, and gives up.
//   copy (with a port): after tools/demo-golden.sh (exit 0, its "clients: each person once" line), the Sample firm has
//     one client record for Tomas Novak, holding the thin case, and no person twice; fail-side: on main's seed (before
//     this row) the same command exits 1 with "listed twice: Tomas Novak (CL-00001, CL-00003)" (the PR's mutation line).
// No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh rt_gc 4432 start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx studio/tests/check_qa1307_golden_clients.ts 4432 xr_studio_rt_gc
//   (unit part only, no copy: the same command with no port; tsx needs --tsconfig studio/api/tsconfig.json, as run-suites.sh gives it)
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { twiceAsClient, type ClientRow } from "../api/src/demo-golden-check.ts";
import { clientNamed, storySample, wonInFrontOffice, type Routes } from "../api/src/finished-story.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const row = (n: number, name: string, fo: string | null = null, kind = "PERSON"): ClientRow => ({ clientNumber: n, displayName: name, displayKind: kind, foPersonId: fo });

// ---- unit: the check
ok("U1 fail-side: one person, two records (QA-1307's case) is named", JSON.stringify(twiceAsClient([row(3, "Tomas Novak"), row(1, "Tomas Novak"), row(2, "Amara Okafor")])) === JSON.stringify(["Tomas Novak (CL-00001, CL-00003)"]), twiceAsClient([row(3, "Tomas Novak"), row(1, "Tomas Novak")]));
ok("U2 fail-side: spaces and letter case aside", twiceAsClient([row(1, "Tomas  Novak "), row(4, "tomas novak")]).length === 1);
ok("U3 fail-side: the same front-office person under two names", twiceAsClient([row(1, "Tomas Novak", "0F0F0F0F-0000-4000-8000-000000000001"), row(5, "T. Novak", "0f0f0f0f-0000-4000-8000-000000000001")]).length === 1);
ok("U4 pass: distinct people, each once", twiceAsClient([row(1, "Tomas Novak"), row(2, "Amara Okafor"), row(3, "Rafael Ferreira")]).length === 0);
ok("U5 pass: a company and a person of one name are two clients", twiceAsClient([row(1, "Novak Studio", null, "COMPANY"), row(2, "Novak Studio")]).length === 0);
ok("U6 pass: no clients", twiceAsClient([]).length === 0);

// ---- unit: the seed
const principal = storySample().thin_case.principal;
ok("U7 the thin case's principal is won by the demo front office (why it must reuse the client)", wonInFrontOffice(principal), principal);
ok("U8 a person the front office does not win is not", !wonInFrontOffice("Rafael Ferreira") && !wonInFrontOffice("Priya Raman"));
type Seen = { actor: string; path: string };
const fake = (answers: (n: number) => unknown, seen: Seen[] = []): Pick<Routes, "call"> => ({
  call: async (actor, _m, path) => { seen.push({ actor, path }); return { status: 200, body: answers(seen.length) } as Awaited<ReturnType<Routes["call"]>>; },
});
const list = (...c: [string, string, string?][]) => ({ clients: c.map(([id, name, kind]) => ({ id, display_name: name, display_kind: kind ?? "PERSON" })) });
{
  const seen: Seen[] = [];
  const id = await clientNamed(fake(() => list(["c-3", "Tomas Novakova"], ["c-1", "tomas novak"]), seen), "user-O", "Tomas Novak");
  ok("U9 finds the person's client by name, as the case officer, on the Clients list's route", id === "c-1" && seen[0]?.actor === "user-O" && seen[0]?.path === "/runtime/clients?query=Tomas%20Novak", { id, seen });
}
{
  const id = await clientNamed(fake((n) => (n < 3 ? list() : list(["c-9", "Tomas Novak"]))), "user-O", "Tomas Novak", 2_000, 10);
  ok("U10 waits for the won-prospect poll to make the client", id === "c-9", id);
}
{
  const t0 = Date.now(), id = await clientNamed(fake(() => list(["c-2", "Tomas Novak", "COMPANY"])), "user-O", "Tomas Novak", 60, 10);
  ok("U11 none (a company of that name is not the person): null after the wait, so a new client is made as before", id === null && Date.now() - t0 < 2_000, id);
}

// ---- copy: the one command, then the Sample firm's clients
const PORT = process.argv[2] ? Number(process.argv[2]) : null, DB = process.argv[3];
if (PORT) {
  if (PORT === 4400 || !DB) { console.log("refused: run on an isolated copy with its database name, never the demo (:4400)"); process.exit(2); }
  const run = spawnSync("bash", [join(import.meta.dirname, "..", "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_200_000 });
  const out = `${run.stdout}${run.stderr}`;
  console.log(out.trim().split("\n").map((l) => `   | ${l}`).join("\n"));
  ok("C1 demo-golden.sh exits 0", run.status === 0, run.status);
  ok("C2 its check says each person once", /^clients: each person once$/m.test(out), out.split("\n").find((l) => l.startsWith("clients:")));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    // The database's own count, beside the check's: read as the table owner, every firm of the copy.
    const rows = await db.$queryRaw<{ firm_key: string; client_number: number; display_name: string; cases: bigint }[]>`
      select c.firm_key, c.client_number, c.display_name, (select count(*) from runtime_case k where k.client_id = c.id) as cases
      from case_client c where lower(c.display_name) = lower(${principal}) order by c.client_number`;
    ok(`C3 one client record for ${principal}`, rows.length === 1, rows.map((r) => ({ ...r, cases: Number(r.cases) })));
    ok(`C4 it holds the thin case (no "None yet" twin)`, rows.length === 1 && Number(rows[0].cases) === 1, rows.map((r) => Number(r.cases)));
    const all = await db.$queryRaw<{ firm_key: string; client_number: number; display_name: string; display_kind: string; fo_person_id: string | null }[]>`
      select firm_key, client_number, display_name, display_kind, fo_person_id from case_client order by firm_key, client_number`;
    const byFirm = new Map<string, ClientRow[]>();
    for (const r of all) byFirm.set(r.firm_key, [...(byFirm.get(r.firm_key) ?? []), row(r.client_number, r.display_name, r.fo_person_id, r.display_kind)]);
    const twice = [...byFirm.values()].flatMap(twiceAsClient);
    ok("C5 no person twice in any firm of the copy", all.length > 0 && twice.length === 0, { clients: all.length, twice });
  } finally { await db.$disconnect(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
