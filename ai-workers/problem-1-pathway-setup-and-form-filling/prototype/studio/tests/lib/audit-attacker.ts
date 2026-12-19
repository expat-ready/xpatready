// THE ATTACKER (GJ9, R1.80; Lead 21's ruling 1 on https://github.com/expat-ready/xpatready/pull/7870): what someone with
// the database owner's access could do to the audit trail, and nothing more. It is the ONLY write outside the product in
// tests/qa/check_qa_gj9_change_recovery_screens.ts: one line of a firm's own chain is changed in place, with the
// insert-only triggers bypassed (session_replication_role = replica), exactly as j_97's W3 does inline. The product's
// answer to it (Trust › Verify now says Needs attention) is the check's to read. Isolated copies only, never :4400.
import { execFileSync } from "node:child_process";

export type Forged = { seq: number; before: string };

/** Changes the summary of one line of the firm's chain (the second line, or the only one) as the attacker. */
export function forgeAuditLine(db: string, firmId: string, port: number): Forged {
  if (port === 4400 || db === "xr_studio" || db === "xr_studio_demo") throw new Error("the attacker never touches the demo");
  if (!/^[0-9a-f-]{36}$/.test(firmId)) throw new Error("firm id must be a uuid");
  const psql = (sql: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${db}`, "-Atc", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const [seq, before] = psql(`select seq || '|' || summary from audit_event where chain_key = '${firmId}' order by seq offset 1 limit 1`).split("|");
  if (!seq) throw new Error("the firm's chain has fewer than two lines");
  psql(`set session_replication_role = replica; update audit_event set summary = 'GJ9 attacker: forged line' where chain_key = '${firmId}' and seq = ${Number(seq)}`);
  return { seq: Number(seq), before: before ?? "" };
}
