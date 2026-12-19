// OPS-OUTBOX (R1.1, R1.5): why did one outbox row never reach the provider? A read-only one-off task that prints one
// msg_outbox row's state and the messages.send jobs that name it, so a silent outcome on staging can be named: the row
// SUPPRESSED or FAILED (messages.ts deliverFirm writes no log line for either), a messages.send handler that threw (pg-boss
// keeps the error on the job and the app logs only pg-boss's background "error" event), or jobs created and never run
// (no worker took them).
// First real use (Lead 93, 10 Dec): the staging first-Owner invitation, outbox af58f337 (firm 12f4dec8), was delivered,
// but only after about 30-40 minutes (queued 23:39Z 9 Dec, arrived about 00:1xZ 10 Dec) instead of within the sweep's
// few minutes; this tool's first run explains that delay (the job's created, started and completed times and retries).
//
// How to run it (staging; never needed locally): as the service's own image and settings, like tools/first-owner.ts, i.e.
// `aws ecs run-task` on the service's task definition with a command override, the service's own DATABASE_URL in scope:
//   node tools/outbox-state.js --firm <firm id> --outbox <outbox id>      (the deployed image: compiled, no tsx; DD-3)
//   tsx --tsconfig api/tsconfig.json tools/outbox-state.ts --firm <firm id> --outbox <outbox id>      (a local copy)
// Both ids are UUIDs (the firm's id, not its key). Read the task's output in its CloudWatch log stream.
//
// What it prints: the row's state, state_reason, class, channel, created_at, updated_at and sent_at; its msg_event kinds
// and times; every pg-boss job of queue messages.send whose data names that outbox id and that firm (state, retry count
// and limit, created, start-after, started and completed times, and the error's name and first 200 characters with any
// email address or link masked); and the messages.send queue's job counts by state (to tell "no worker" from "never
// queued"). It prints no address, body, subject, token or link. msg_outbox and msg_event are read inside the firm's scope
// (withFirm, the app's walled role); pg-boss's schema is read by the tool's own SELECT on DATABASE_URL, as the job runner
// connects. It writes nothing. Exit 0 found, 2 not found (or another firm's row), 1 an error or bad arguments (a failed job read still
// prints the row's lines first).
import { pathToFileURL } from "node:url";
import pg from "pg";
import { firmScope, withFirm } from "../api/src/platform/firm-scope.ts";

export const SEND_QUEUE = "messages.send";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ERROR_CHARS = 200;

export type OutboxStateArgs = { firm: string; outbox: string };

/** The arguments, or the usage words. */
export function argsOf(argv: string[]): OutboxStateArgs | string {
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined; };
  const known = new Set(["--firm", "--outbox"]), unknown = argv.filter((a) => a.startsWith("--") && !known.has(a));
  const firm = value("--firm"), outbox = value("--outbox");
  if (unknown.length || !firm || !outbox || !UUID.test(firm) || !UUID.test(outbox)) return "usage: outbox-state.ts --firm <firm id (uuid)> --outbox <outbox id (uuid)>";
  return { firm: firm.toLowerCase(), outbox: outbox.toLowerCase() };
}

/** An error text with every email address (anything around an @, a cut-short one too) and link masked, cut to ERROR_CHARS. */
export function maskText(s: string): string {
  return s.replace(/[^\s<>"'(),;:]+@[^\s<>"'(),;:]*/g, "<address>").replace(/\bhttps?:\/\/\S+/gi, "<link>").slice(0, ERROR_CHARS);
}

/** The reads the tool needs: msg_outbox and msg_event through the app's client (walled by firm), pg-boss's job table
 *  through a plain query on DATABASE_URL. */
export type OutboxReads = {
  db: {
    msgOutbox: { findFirst: (a: { where: Record<string, unknown>; select: Record<string, true> }) => Promise<OutboxRow | null> };
    msgEvent: { findMany: (a: { where: Record<string, unknown>; select: Record<string, true>; orderBy: Record<string, "asc"> }) => Promise<{ kind: string; occurredAt: Date }[]> };
  };
  jobs: (sql: string, params: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  /** pg-boss's schema (JOBS_SCHEMA in jobs/pgboss-jobs.ts). */
  schema?: string;
};
type OutboxRow = { state: string; stateReason: string | null; class: string; channel: string; createdAt: Date; updatedAt: Date; sentAt: Date | null };

const t = (d: unknown) => (d == null ? "-" : new Date(d as string | Date).toISOString());
const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`outbox-state: not a schema name: ${s}`); return `"${s}"`; };

/** The report: its lines and the exit code (0 found, 2 not found, 1 the job read failed: the row's lines are kept, as
 *  they are what a "no worker" diagnosis needs most). Reads only. */
export async function outboxState(r: OutboxReads, a: OutboxStateArgs): Promise<{ code: 0 | 1 | 2; lines: string[] }> {
  const where = firmScope(a.firm, { id: a.outbox });
  const { row, events } = await withFirm(a.firm, async () => {
    const row = await r.db.msgOutbox.findFirst({ where, select: { state: true, stateReason: true, class: true, channel: true, createdAt: true, updatedAt: true, sentAt: true } });
    const events = row ? await r.db.msgEvent.findMany({ where: firmScope(a.firm, { outboxId: a.outbox }), select: { kind: true, occurredAt: true }, orderBy: { occurredAt: "asc" } }) : [];
    return { row, events };
  });
  if (!row) return { code: 2, lines: [`outbox ${a.outbox}: not found in firm ${a.firm}`] };
  const lines = [
    `outbox ${a.outbox} (firm ${a.firm})`,
    `  state: ${row.state}`,
    `  state_reason: ${row.stateReason === null ? "-" : maskText(row.stateReason)}`,
    `  class: ${row.class}  channel: ${row.channel}`,
    `  created_at: ${t(row.createdAt)}  updated_at: ${t(row.updatedAt)}  sent_at: ${t(row.sentAt)}`,
    `msg_event: ${events.length}`,
    ...events.map((e) => `  ${e.kind} at ${t(e.occurredAt)}`),
  ];
  try { await jobLines(r, a, lines); } catch (e) {
    lines.push(`${SEND_QUEUE} jobs: pg-boss's job table could not be read (${e instanceof Error ? `${maskText(e.name)}: ${maskText(e.message)}` : "error"})`);
    return { code: 1, lines };
  }
  return { code: 0, lines };
}

/** The messages.send jobs naming the row, and the queue's counts by state, appended to lines. */
async function jobLines(r: OutboxReads, a: OutboxStateArgs, lines: string[]): Promise<void> {
  const s = ident(r.schema ?? "platform_jobs");
  const { rows: jobs } = await r.jobs(
    `select id::text as id, state::text as state, retry_count, retry_limit, created_on, start_after, started_on, completed_on,
            data->>'key' as key,
            -- a handler's throw is stored as {name, message, stack}; pg-boss's own expiry (timeout, lost heartbeat) as
            -- {"value": {"message": ...}} (pg-boss 12.38.0 dist/plans.js failJobsByTimeout): both are read
            coalesce(output->>'name', output->'value'->>'name') as error_name,
            coalesce(output->>'message', output->'value'->>'message', case when jsonb_typeof(output->'value') = 'string' then output->>'value' end) as error_message
       from ${s}.job
      where name = $1 and data->'payload'->>'outboxId' = $2 and lower(coalesce(data->>'firmId', data->'payload'->>'firmId', '')) = $3
      order by created_on, id`, [SEND_QUEUE, a.outbox, a.firm]);
  lines.push(`${SEND_QUEUE} jobs for this outbox: ${jobs.length}`);
  for (const j of jobs) {
    lines.push(`  job ${String(j.id)} key ${maskText(String(j.key ?? "-"))}: state ${String(j.state)}, retry ${String(j.retry_count)} of ${String(j.retry_limit)}`);
    lines.push(`    created ${t(j.created_on)}  start_after ${t(j.start_after)}  started ${t(j.started_on)}  completed ${t(j.completed_on)}`);
    if (j.error_name != null || j.error_message != null) lines.push(`    error: ${maskText(String(j.error_name ?? "Error"))}: ${maskText(String(j.error_message ?? ""))}`);
  }
  const { rows: counts } = await r.jobs(`select state::text as state, count(*)::int as n, min(created_on) as oldest from ${s}.job where name = $1 group by state order by state`, [SEND_QUEUE]);
  lines.push(`${SEND_QUEUE} queue (all firms, counts only): ${counts.length ? counts.map((c) => `${String(c.state)} ${String(c.n)} (oldest ${t(c.oldest)})`).join(", ") : "no jobs"}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = argsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(1); }
  const { Db, DATABASE_URL } = await import("../api/src/core.ts");
  const { JOBS_SCHEMA } = await import("../api/src/platform/jobs/pgboss-jobs.ts");
  const db = new Db(), pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1, application_name: "xr-outbox-state", options: "-c TimeZone=UTC -c default_transaction_read_only=on" });
  try {
    const out = await outboxState({ db: db as unknown as OutboxReads["db"], jobs: (q, p) => pool.query(q, p), schema: JOBS_SCHEMA }, args);
    for (const l of out.lines) console.log(l);
    process.exitCode = out.code;
  } catch (e) {
    console.error(`outbox-state failed (${e instanceof Error ? `${e.name}: ${maskText(e.message)}` : "error"})`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); await pool.end(); }
}
