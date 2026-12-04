// AUD-1c (R1.97) in PF-8r's restore drill, step 4d: every audit chain on the database at DATABASE_URL checked whole with
// AUD-1c's own verifier (api/src/platform/audit/chain/verify.ts: the hashes recomputed in SQL by the trigger's
// canonical form), plus committed lines in no chain. Read only; never a line's content in its output, only chain keys
// (a firm id, 'platform', 'sample:<workspace>') and seq numbers.
//   DATABASE_URL=postgresql://… tsx --tsconfig api/tsconfig.json tools/audit-chain-verify.ts
// Prints one line: "PASS <n> chain(s), <m> line(s) intact, none outside a chain", or "FAIL <the broken chains: firm or
// chain, from seq, to seq, reason>"; exit 0 only when every chain is intact and no line is outside one; exit 2 when it
// could not check.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chainKeys, unsealedLines, verifyChain } from "../api/src/platform/audit/chain/verify.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const url = process.env.DATABASE_URL;
if (!url) { console.log("FAIL DATABASE_URL is not set"); process.exit(2); }
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, options: "-c TimeZone=UTC" }) });
let code = 0;
try {
  const keys = await chainKeys(db);
  let read = 0; const broken: string[] = [];
  for (const k of keys) {
    const v = await verifyChain(db, k);
    read += v.read;
    if (!v.intact) broken.push(`${UUID.test(k) ? `firm ${k}` : `chain ${k}`} from seq ${v.fromSeq} to seq ${v.toSeq} (${v.reason})`);
  }
  const u = await unsealedLines(db, 0);
  if (u.count > 0) broken.push(`${u.count} line(s) in no chain`);
  if (broken.length) { console.log(`FAIL ${broken.length} of ${keys.length} chain(s) not intact: ${broken.slice(0, 5).join("; ")}${broken.length > 5 ? "; …" : ""}`); code = 1; }
  else console.log(`PASS ${keys.length} chain(s), ${read} line(s) intact, none outside a chain`);
} catch (e) {
  const said = String((e as Error)?.message || e).split("\n").map((l) => l.trim()).filter(Boolean).at(-1) ?? "no message";   // Prisma's cause is its last line
  console.log(`FAIL the verifier could not run: ${said.slice(0, 200)}`); code = 2;
} finally { await db.$disconnect(); }
process.exit(code);
