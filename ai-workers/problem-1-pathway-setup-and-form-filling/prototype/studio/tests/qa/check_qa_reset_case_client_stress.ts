// qa after-merge 15 Dec (RESET-CASE-CLIENT, #7229): Demo › Reset to the six, repeated, with FO-8's won-prospect poll
// at its fastest (PROSPECT_WON_POLL_MS=200, the floor), so the poll's tick lands inside every reset. No model call (US$0).
// The copy holds two workspaces (the demo one, key "demo", and another); "the live workspace" is the demo one.
//   pass: after each of 8 resets no case_client row names a workspace that no longer exists, and within 10 s the won
//         prospect has exactly one client in the live workspace (made by system:prospect.won), never two;
//   fail: a second reset sent while one runs is refused (409) and leaves no orphan client either.
//   zsh studio/tools/isolated.sh qa_rcc 4474 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=200 \
//     && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_reset_case_client_stress.ts 4474 xr_studio_qa_rcc
import { execFileSync } from "node:child_process";

const PORT = Number(process.argv[2] ?? 4474), DB = process.argv[3] ?? "xr_studio_qa_rcc";
const PSQL = process.env.PSQL ?? "/opt/homebrew/opt/postgresql@18/bin/psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const n = (q: string) => Number(sql(q) || 0);
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`); };
const call = async (path: string, body: unknown) => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method: "POST", headers: { "x-actor": "user-A", "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const orphanClients = () => n(`select count(*) from case_client where workspace_id not in (select id from workspace)`);
const wonClients = () => sql(`select c.workspace_id = (select id from workspace where key = 'demo') from case_client c where c.created_by = 'system:prospect.won'`).split("\n").filter(Boolean);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const ROUNDS = 8;
  const seen: unknown[] = [];
  for (let i = 1; i <= ROUNDS; i++) {
    const r = await call("/demo/reset-to-six", { confirm: "RESET" });
    const orphan = orphanClients();
    for (let t = 0; t < 20 && wonClients().length < 1; t++) await sleep(500);
    await sleep(1000);
    const won = wonClients();
    seen.push({ round: i, status: r.status, orphan, won });
    ok(`pass: reset ${i}/${ROUNDS} (poll every 200 ms): no case client of a deleted workspace; the won prospect has exactly one client, in the live workspace`,
      r.status < 300 && orphan === 0 && won.length === 1 && won[0] === "t", { status: r.status, orphan, won, msg: r.status >= 300 ? r.body : undefined });
  }
  const [a, b] = await Promise.all([call("/demo/reset-to-six", { confirm: "RESET" }), call("/demo/reset-to-six", { confirm: "RESET" })]);
  await sleep(3000);
  const statuses = [a.status, b.status].sort();
  ok("fail: two resets at once: one runs, the other is refused 409; no orphan client and one won client after", statuses[0] < 300 && statuses[1] === 409 && orphanClients() === 0 && wonClients().length === 1, { statuses, orphan: orphanClients(), won: wonClients() });
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
